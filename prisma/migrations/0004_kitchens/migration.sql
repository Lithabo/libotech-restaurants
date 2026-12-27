-- Many kitchens on one platform: sign-up and approval, people with PINs, the counter till, stock, and owners with several kitchens.
ALTER TYPE "StaffRole" ADD VALUE 'CASHIER';
ALTER TYPE "StaffRole" ADD VALUE 'DRIVER';
CREATE TYPE "KitchenState" AS ENUM ('PENDING', 'ACTIVE', 'SUSPENDED');
CREATE TYPE "OrderChannel" AS ENUM ('ONLINE', 'TILL');

ALTER TABLE "Tenant"
  ADD COLUMN "state" "KitchenState" NOT NULL DEFAULT 'ACTIVE',
  ADD COLUMN "plan" TEXT NOT NULL DEFAULT 'one',
  ADD COLUMN "kind" TEXT NOT NULL DEFAULT '',
  ADD COLUMN "trialEndsAt" TIMESTAMP(3),
  ADD COLUMN "groupId" TEXT;
CREATE INDEX "Tenant_groupId_idx" ON "Tenant"("groupId");

ALTER TABLE "StaffUser" ADD COLUMN "pinHash" TEXT, ALTER COLUMN "email" DROP NOT NULL, ALTER COLUMN "passwordHash" DROP NOT NULL;

CREATE TABLE "Shift" (
  "id" TEXT PRIMARY KEY, "tenantId" TEXT NOT NULL, "staffId" TEXT NOT NULL REFERENCES "StaffUser"("id") ON DELETE CASCADE,
  "sessionHash" TEXT UNIQUE, "openedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "floatCents" INTEGER NOT NULL DEFAULT 0,
  "closedAt" TIMESTAMP(3), "expectedCents" INTEGER, "countedCents" INTEGER, "cardCents" INTEGER
);
CREATE INDEX "Shift_tenantId_openedAt_idx" ON "Shift"("tenantId", "openedAt");
-- One person has one open drawer at a time.
CREATE UNIQUE INDEX "Shift_one_open" ON "Shift"("staffId") WHERE "closedAt" IS NULL;

ALTER TABLE "Order"
  ALTER COLUMN "customerId" DROP NOT NULL,
  ADD COLUMN "channel" "OrderChannel" NOT NULL DEFAULT 'ONLINE',
  ADD COLUMN "tableName" TEXT NOT NULL DEFAULT '',
  ADD COLUMN "takenBy" TEXT NOT NULL DEFAULT '',
  ADD COLUMN "shiftId" TEXT REFERENCES "Shift"("id") ON DELETE SET NULL;
CREATE INDEX "Order_shiftId_idx" ON "Order"("shiftId");
ALTER TABLE "Payment" ADD COLUMN "tenderedCents" INTEGER;

CREATE TABLE "StockItem" (
  "id" TEXT PRIMARY KEY, "tenantId" TEXT NOT NULL, "name" TEXT NOT NULL, "unit" TEXT NOT NULL DEFAULT 'each',
  "qty" INTEGER NOT NULL DEFAULT 0, "lowAt" INTEGER NOT NULL DEFAULT 0, "archived" BOOLEAN NOT NULL DEFAULT false,
  CONSTRAINT unit_ok CHECK ("unit" IN ('each', 'g', 'ml'))
);
CREATE UNIQUE INDEX "StockItem_tenantId_name_key" ON "StockItem"("tenantId", "name");
CREATE TABLE "RecipeLine" (
  "id" TEXT PRIMARY KEY, "tenantId" TEXT NOT NULL, "menuItemId" TEXT NOT NULL REFERENCES "MenuItem"("id") ON DELETE CASCADE,
  "stockItemId" TEXT NOT NULL REFERENCES "StockItem"("id") ON DELETE CASCADE, "qty" INTEGER NOT NULL CHECK ("qty" > 0)
);
CREATE UNIQUE INDEX "RecipeLine_menuItemId_stockItemId_key" ON "RecipeLine"("menuItemId", "stockItemId");
CREATE TABLE "StockMove" (
  "id" TEXT PRIMARY KEY, "tenantId" TEXT NOT NULL, "stockItemId" TEXT NOT NULL REFERENCES "StockItem"("id") ON DELETE CASCADE,
  "delta" INTEGER NOT NULL, "reason" TEXT NOT NULL, "byName" TEXT NOT NULL DEFAULT '', "orderId" TEXT, "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "StockMove_stockItemId_at_idx" ON "StockMove"("stockItemId", "at");
CREATE INDEX "StockMove_orderId_idx" ON "StockMove"("orderId");

-- A one-minute pass that lets an owner step from one of their kitchens into another.
CREATE TABLE "Handoff" ("id" TEXT PRIMARY KEY, "tenantId" TEXT NOT NULL, "staffId" TEXT NOT NULL REFERENCES "StaffUser"("id") ON DELETE CASCADE, "expiresAt" TIMESTAMP(3) NOT NULL);

DO $$ DECLARE t TEXT; BEGIN
  FOREACH t IN ARRAY ARRAY['Shift', 'StockItem', 'RecipeLine', 'StockMove', 'Handoff'] LOOP
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON %I TO platform_app', t);
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY own_rows ON %I USING ("tenantId" = current_setting(''app.tenant_id'', true)) WITH CHECK ("tenantId" = current_setting(''app.tenant_id'', true))', t);
  END LOOP;
END $$;

-- LiboTech's own people.
CREATE TABLE "PlatformAdmin" ("id" TEXT PRIMARY KEY, "email" TEXT NOT NULL UNIQUE, "name" TEXT NOT NULL, "passwordHash" TEXT NOT NULL);
CREATE TABLE "PlatformSession" ("id" TEXT PRIMARY KEY, "adminId" TEXT NOT NULL REFERENCES "PlatformAdmin"("id") ON DELETE CASCADE, "expiresAt" TIMESTAMP(3) NOT NULL);
GRANT SELECT ON "PlatformAdmin" TO platform_app;
GRANT SELECT, INSERT, DELETE ON "PlatformSession" TO platform_app;

-- A kitchen can change its own details, but never its own approval, plan, trial or owner group.
REVOKE UPDATE ON "Tenant" FROM platform_app;
DO $$ DECLARE cols TEXT; BEGIN
  SELECT string_agg(quote_ident(column_name), ', ') INTO cols FROM information_schema.columns
  WHERE table_schema = 'public' AND table_name = 'Tenant' AND column_name NOT IN ('id', 'slug', 'state', 'plan', 'trialEndsAt', 'groupId', 'createdAt');
  EXECUTE 'GRANT UPDATE (' || cols || ') ON "Tenant" TO platform_app';
END $$;

-- The few jobs that reach across kitchens. Each runs with the owner's rights and checks for itself who is asking.
CREATE FUNCTION kitchen_make(p_slug TEXT, p_host TEXT, p_name TEXT, p_kind TEXT, p_plan TEXT, p_theme TEXT, p_address TEXT, p_phone TEXT, p_email TEXT, p_owner TEXT, p_hash TEXT, p_group TEXT)
RETURNS TEXT LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE k TEXT := gen_random_uuid()::text;
BEGIN
  IF p_slug !~ '^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$' OR p_host NOT LIKE p_slug || '.%' THEN RAISE EXCEPTION 'bad address'; END IF;
  INSERT INTO "Tenant" ("id", "slug", "name", "kind", "plan", "theme", "heroTitle", "heroText", "address", "phone", "email", "state", "groupId")
  VALUES (k, p_slug, p_name, p_kind, p_plan, p_theme, p_name, 'Order online for delivery or collection.', p_address, p_phone, p_email, 'PENDING', p_group);
  INSERT INTO "Domain" VALUES (p_host, k);
  INSERT INTO "TenantSecret" ("tenantId") VALUES (k);
  INSERT INTO "OpeningHours" ("id", "tenantId", "weekday", "opens", "closes") SELECT gen_random_uuid()::text, k, d, 600, 1260 FROM generate_series(0, 6) d;
  INSERT INTO "StaffUser" ("id", "tenantId", "email", "name", "role", "passwordHash") VALUES (gen_random_uuid()::text, k, p_email, p_owner, 'OWNER', p_hash);
  INSERT INTO "AuditLog" ("id", "tenantId", "actor", "action") VALUES (gen_random_uuid()::text, k, p_owner, 'Applied to join');
  RETURN k;
END $$;

CREATE FUNCTION kitchen_apply(p_slug TEXT, p_host TEXT, p_name TEXT, p_kind TEXT, p_plan TEXT, p_theme TEXT, p_address TEXT, p_phone TEXT, p_email TEXT, p_owner TEXT, p_hash TEXT)
RETURNS TEXT LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  SELECT kitchen_make(p_slug, p_host, p_name, p_kind, p_plan, p_theme, p_address, p_phone, p_email, p_owner, p_hash, NULL) $$;

CREATE FUNCTION platform_who(p_session TEXT) RETURNS TEXT LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE who TEXT;
BEGIN
  SELECT a."name" INTO who FROM "PlatformSession" s JOIN "PlatformAdmin" a ON a."id" = s."adminId" WHERE s."id" = p_session AND s."expiresAt" > (now() AT TIME ZONE 'UTC');
  IF who IS NULL THEN RAISE EXCEPTION 'not signed in'; END IF;
  RETURN who;
END $$;

CREATE FUNCTION platform_kitchens(p_session TEXT)
RETURNS TABLE ("id" TEXT, "slug" TEXT, "name" TEXT, "kind" TEXT, "plan" TEXT, "state" TEXT, "host" TEXT, "address" TEXT, "phone" TEXT, "email" TEXT, "owner" TEXT, "trialEndsAt" TIMESTAMP, "createdAt" TIMESTAMP, "groupId" TEXT, "orders" BIGINT, "cents" BIGINT, "lastOrder" TIMESTAMP, "meals" BIGINT, "people" BIGINT)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
#variable_conflict use_column
BEGIN
  PERFORM platform_who(p_session);
  RETURN QUERY SELECT t."id", t."slug", t."name", t."kind", t."plan", t."state"::text, (SELECT min(d."host") FROM "Domain" d WHERE d."tenantId" = t."id"), t."address", t."phone", t."email",
    (SELECT min(s."name") FROM "StaffUser" s WHERE s."tenantId" = t."id" AND s."role" = 'OWNER'), t."trialEndsAt"::timestamp, t."createdAt"::timestamp, t."groupId",
    count(o."id"), coalesce(sum(o."totalCents"), 0)::bigint, max(o."paidAt")::timestamp,
    (SELECT count(*) FROM "MenuItem" m WHERE m."tenantId" = t."id" AND NOT m."archived"), (SELECT count(*) FROM "StaffUser" s WHERE s."tenantId" = t."id" AND s."active")
  FROM "Tenant" t LEFT JOIN "Order" o ON o."tenantId" = t."id" AND o."paidAt" > (now() AT TIME ZONE 'UTC') - interval '30 days' AND o."status"::text NOT IN ('DECLINED', 'CANCELLED', 'PENDING_PAYMENT')
  GROUP BY t."id" ORDER BY t."createdAt" DESC;
END $$;

CREATE FUNCTION platform_set_kitchen(p_session TEXT, p_kitchen TEXT, p_state TEXT, p_plan TEXT) RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE who TEXT := platform_who(p_session);
BEGIN
  UPDATE "Tenant" SET "state" = coalesce(p_state::"KitchenState", "state"), "plan" = coalesce(p_plan, "plan"),
    "trialEndsAt" = CASE WHEN p_state = 'ACTIVE' AND "trialEndsAt" IS NULL THEN (now() AT TIME ZONE 'UTC') + interval '14 days' ELSE "trialEndsAt" END
  WHERE "id" = p_kitchen;
  IF NOT FOUND THEN RAISE EXCEPTION 'no such kitchen'; END IF;
  INSERT INTO "AuditLog" ("id", "tenantId", "actor", "action", "detail") VALUES (gen_random_uuid()::text, p_kitchen, who || ', LiboTech',
    CASE p_state WHEN 'ACTIVE' THEN 'Switched the kitchen on' WHEN 'SUSPENDED' THEN 'Switched the kitchen off' ELSE 'Changed the plan' END, coalesce(p_plan, ''));
END $$;

-- Who is this owner? Used by the three functions below. The answer comes from their own sign-in, not from the caller.
CREATE FUNCTION group_owner(p_session TEXT) RETURNS "StaffUser" LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE me "StaffUser";
BEGIN
  SELECT u.* INTO me FROM "StaffSession" s JOIN "StaffUser" u ON u."id" = s."staffId" WHERE s."id" = p_session AND s."expiresAt" > (now() AT TIME ZONE 'UTC') AND u."active" AND u."role" = 'OWNER';
  IF me."id" IS NULL THEN RAISE EXCEPTION 'not an owner'; END IF;
  RETURN me;
END $$;

CREATE FUNCTION group_kitchens(p_session TEXT, p_from TIMESTAMP)
RETURNS TABLE ("id" TEXT, "name" TEXT, "state" TEXT, "paused" BOOLEAN, "host" TEXT, "orders" BIGINT, "cents" BIGINT, "till" BIGINT, "waiting" BIGINT, "low" BIGINT, "meals" BIGINT)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
#variable_conflict use_column
DECLARE me "StaffUser" := group_owner(p_session);
BEGIN
  RETURN QUERY SELECT t."id", t."name", t."state"::text, t."paused", (SELECT min(d."host") FROM "Domain" d WHERE d."tenantId" = t."id"),
    count(o."id") FILTER (WHERE o."paidAt" >= p_from AND o."status"::text NOT IN ('DECLINED', 'CANCELLED', 'PENDING_PAYMENT')),
    coalesce(sum(o."totalCents") FILTER (WHERE o."paidAt" >= p_from AND o."status"::text NOT IN ('DECLINED', 'CANCELLED', 'PENDING_PAYMENT')), 0)::bigint,
    count(o."id") FILTER (WHERE o."paidAt" >= p_from AND o."channel" = 'TILL' AND o."status"::text NOT IN ('DECLINED', 'CANCELLED', 'PENDING_PAYMENT')),
    count(o."id") FILTER (WHERE o."status"::text IN ('RECEIVED', 'ACCEPTED')),
    (SELECT count(*) FROM "StockItem" s WHERE s."tenantId" = t."id" AND NOT s."archived" AND s."qty" <= s."lowAt"),
    (SELECT count(*) FROM "MenuItem" m WHERE m."tenantId" = t."id" AND NOT m."archived")
  FROM "Tenant" t LEFT JOIN "Order" o ON o."tenantId" = t."id"
  -- Being in the group is not enough: they must be an owner there too.
  WHERE t."id" = me."tenantId" OR (t."groupId" = (SELECT x."groupId" FROM "Tenant" x WHERE x."id" = me."tenantId")
    AND EXISTS (SELECT 1 FROM "StaffUser" u WHERE u."tenantId" = t."id" AND u."email" = me."email" AND u."role" = 'OWNER' AND u."active"))
  GROUP BY t."id" ORDER BY t."createdAt";
END $$;

CREATE FUNCTION group_add(p_session TEXT, p_slug TEXT, p_host TEXT, p_name TEXT, p_address TEXT) RETURNS TEXT LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE me "StaffUser" := group_owner(p_session); home "Tenant"; g TEXT;
BEGIN
  SELECT * INTO home FROM "Tenant" WHERE "id" = me."tenantId" FOR UPDATE;
  g := coalesce(home."groupId", gen_random_uuid()::text);
  UPDATE "Tenant" SET "groupId" = g WHERE "id" = home."id";
  RETURN kitchen_make(p_slug, p_host, p_name, home."kind", home."plan", home."theme", p_address, home."phone", me."email", me."name", me."passwordHash", g);
END $$;

CREATE FUNCTION group_enter(p_session TEXT, p_kitchen TEXT, p_pass TEXT) RETURNS TEXT LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE me "StaffUser" := group_owner(p_session); there TEXT;
BEGIN
  SELECT u."id" INTO there FROM "StaffUser" u JOIN "Tenant" t ON t."id" = u."tenantId"
  WHERE u."tenantId" = p_kitchen AND u."email" = me."email" AND u."role" = 'OWNER' AND u."active" AND t."groupId" = (SELECT x."groupId" FROM "Tenant" x WHERE x."id" = me."tenantId");
  IF there IS NULL THEN RAISE EXCEPTION 'not their kitchen'; END IF;
  INSERT INTO "Handoff" VALUES (p_pass, p_kitchen, there, (now() AT TIME ZONE 'UTC') + interval '1 minute');
  RETURN (SELECT min("host") FROM "Domain" WHERE "tenantId" = p_kitchen);
END $$;

REVOKE EXECUTE ON FUNCTION kitchen_make, kitchen_apply, platform_who, platform_kitchens, platform_set_kitchen, group_owner, group_kitchens, group_add, group_enter FROM PUBLIC;
GRANT EXECUTE ON FUNCTION kitchen_apply, platform_kitchens, platform_set_kitchen, group_kitchens, group_add, group_enter TO platform_app;
