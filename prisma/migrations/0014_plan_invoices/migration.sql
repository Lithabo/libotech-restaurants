-- A LiboTech invoice for each month a kitchen has to pay for. One price covers the whole package, so all the kitchens of
-- one owner group share one due date, one plan and one invoice. The oldest kitchen that is on (or was on) holds the invoices.
CREATE TABLE "PlanInvoice" (
  "id" TEXT PRIMARY KEY, "tenantId" TEXT NOT NULL REFERENCES "Tenant"("id") ON DELETE CASCADE, "number" TEXT NOT NULL UNIQUE,
  -- Kept as they were on the day, so a later price or name change never alters an invoice that went out.
  "plan" TEXT NOT NULL, "planName" TEXT NOT NULL, "amountCents" INTEGER NOT NULL CHECK ("amountCents" > 0), "billTo" JSONB NOT NULL, "covers" TEXT NOT NULL DEFAULT '',
  "dueAt" TIMESTAMP(3) NOT NULL, "issuedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "paidAt" TIMESTAMP(3), "until" TIMESTAMP(3), "voidedAt" TIMESTAMP(3)
);
CREATE INDEX "PlanInvoice_tenantId_issuedAt_idx" ON "PlanInvoice"("tenantId", "issuedAt");
-- Never two invoices waiting for the same month.
CREATE UNIQUE INDEX "PlanInvoice_one_open" ON "PlanInvoice"("tenantId") WHERE "paidAt" IS NULL AND "voidedAt" IS NULL;
-- The app may write an invoice, move its date and cancel it. Only plan_extend can mark one as paid.
GRANT SELECT ON "PlanInvoice" TO platform_app;
GRANT INSERT ("id", "tenantId", "number", "plan", "planName", "amountCents", "billTo", "covers", "dueAt"), UPDATE ("dueAt", "voidedAt") ON "PlanInvoice" TO platform_app;
ALTER TABLE "PlanInvoice" ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_rows ON "PlanInvoice" USING ("tenantId" = current_setting('app.tenant_id', true)) WITH CHECK ("tenantId" = current_setting('app.tenant_id', true));

-- The kitchens that are paid for together with this one, itself included.
CREATE FUNCTION plan_account(p_kitchen TEXT) RETURNS SETOF TEXT LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT t."id" FROM "Tenant" t JOIN "Tenant" me ON me."id" = p_kitchen WHERE t."id" = me."id" OR (t."groupId" = me."groupId" AND t."state" <> 'PENDING')
$$;

-- Groups that are already here get one date (the latest any of them has, so nobody loses days) and the plan of the oldest kitchen.
UPDATE "Tenant" t SET "trialEndsAt" = g.trial, "paidUntil" = g.paid, "plan" = g.plan
FROM (SELECT "groupId", max("trialEndsAt") trial, max("paidUntil") paid, (array_agg("plan" ORDER BY "createdAt"))[1] plan FROM "Tenant" WHERE "groupId" IS NOT NULL AND "state" <> 'PENDING' GROUP BY "groupId") g
WHERE t."groupId" = g."groupId" AND t."state" <> 'PENDING';

-- As in 0013, for all the owner's kitchens at once, and the invoice that was waiting is now paid.
CREATE OR REPLACE FUNCTION plan_extend(p_kitchen TEXT) RETURNS TIMESTAMP LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE t "Tenant"; due TIMESTAMP; at TIMESTAMP := now() AT TIME ZONE 'UTC';
BEGIN
  PERFORM 1 FROM "Tenant" WHERE "id" IN (SELECT plan_account(p_kitchen)) ORDER BY "id" FOR UPDATE;
  SELECT * INTO t FROM "Tenant" WHERE "id" = p_kitchen;
  IF t."id" IS NULL THEN RAISE EXCEPTION 'no such kitchen'; END IF;
  due := greatest(t."trialEndsAt", t."paidUntil");
  IF due IS NULL OR date_trunc('day', due + interval '2 hours') + interval '4 days 2 hours' <= at THEN due := at; END IF;
  due := due + interval '1 month';
  UPDATE "Tenant" SET "paidUntil" = due WHERE "id" IN (SELECT plan_account(p_kitchen));
  UPDATE "PlanInvoice" SET "paidAt" = at, "until" = due WHERE "tenantId" IN (SELECT plan_account(p_kitchen)) AND "paidAt" IS NULL AND "voidedAt" IS NULL;
  RETURN due;
END $$;

-- As in 0004, and: a kitchen added to a group that is already on shares its dates and plan, and a new plan counts for the whole group.
CREATE OR REPLACE FUNCTION platform_set_kitchen(p_session TEXT, p_kitchen TEXT, p_state TEXT, p_plan TEXT) RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE who TEXT := platform_who(p_session); me "Tenant"; other "Tenant";
BEGIN
  SELECT * INTO me FROM "Tenant" WHERE "id" = p_kitchen FOR UPDATE;
  IF me."id" IS NULL THEN RAISE EXCEPTION 'no such kitchen'; END IF;
  IF p_state = 'ACTIVE' AND me."state" = 'PENDING' AND me."groupId" IS NOT NULL THEN
    SELECT * INTO other FROM "Tenant" WHERE "groupId" = me."groupId" AND "id" <> me."id" AND "state" <> 'PENDING' ORDER BY "createdAt", "id" LIMIT 1;
    IF other."id" IS NOT NULL THEN UPDATE "Tenant" SET "trialEndsAt" = other."trialEndsAt", "paidUntil" = other."paidUntil", "plan" = other."plan" WHERE "id" = me."id"; END IF;
  END IF;
  UPDATE "Tenant" SET "state" = coalesce(p_state::"KitchenState", "state"), "plan" = coalesce(p_plan, "plan"),
    "trialEndsAt" = CASE WHEN p_state = 'ACTIVE' AND "trialEndsAt" IS NULL AND "paidUntil" IS NULL AND other."id" IS NULL THEN (now() AT TIME ZONE 'UTC') + interval '14 days' ELSE "trialEndsAt" END
  WHERE "id" = p_kitchen;
  IF p_plan IS NOT NULL AND me."groupId" IS NOT NULL THEN UPDATE "Tenant" SET "plan" = p_plan WHERE "groupId" = me."groupId"; END IF;
  INSERT INTO "AuditLog" ("id", "tenantId", "actor", "action", "detail") VALUES (gen_random_uuid()::text, p_kitchen, who || ', LiboTech',
    CASE p_state WHEN 'ACTIVE' THEN 'Switched the kitchen on' WHEN 'SUSPENDED' THEN 'Switched the kitchen off' ELSE 'Changed the plan' END, coalesce(p_plan, ''));
END $$;

REVOKE EXECUTE ON FUNCTION plan_account FROM PUBLIC;
