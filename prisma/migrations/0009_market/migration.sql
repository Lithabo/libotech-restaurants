-- One site with every kitchen on it. Kitchens still own their orders, money and deliveries.
ALTER TABLE "Tenant" ADD COLUMN "listed" BOOLEAN NOT NULL DEFAULT true;
GRANT UPDATE ("listed") ON "Tenant" TO platform_app;
-- LiboTech's practice kitchen is not a real place to order from.
UPDATE "Tenant" SET "listed" = false WHERE "slug" = 'test-kitchen';
-- Which orders came through the shared site, so its worth to a kitchen can be measured.
ALTER TABLE "Order" ADD COLUMN "viaMarket" BOOLEAN NOT NULL DEFAULT false;

-- These read across kitchens, so they return only what each kitchen's own website already shows to everyone.
CREATE FUNCTION market_kitchens()
RETURNS TABLE ("id" TEXT, "slug" TEXT, "name" TEXT, "kind" TEXT, "address" TEXT, "photo" TEXT, "logo" TEXT, "paused" BOOLEAN, "delivery" BOOLEAN, "collection" BOOLEAN, "prep" INTEGER, "payable" BOOLEAN, "counter" BOOLEAN, "door" BOOLEAN, "sold" BIGINT, "hours" JSON, "special" JSON, "zones" JSON)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT t."id", t."slug", t."name", t."kind", t."address",
    coalesce(t."heroImageId", (SELECT m."imageId" FROM "MenuItem" m WHERE m."tenantId" = t."id" AND NOT m."archived" AND m."imageId" IS NOT NULL ORDER BY m."sort" LIMIT 1)), t."logoImageId",
    t."paused", t."deliveryEnabled", t."collectionEnabled", t."prepMinutes",
    EXISTS (SELECT 1 FROM "TenantSecret" s WHERE s."tenantId" = t."id" AND s."paystackSecretEnc" IS NOT NULL), t."payAtCounter", t."payAtDoor",
    (SELECT count(*) FROM "Order" o WHERE o."tenantId" = t."id" AND o."paidAt" > (now() AT TIME ZONE 'UTC') - interval '30 days'),
    (SELECT coalesce(json_agg(json_build_object('weekday', h."weekday", 'opens', h."opens", 'closes', h."closes", 'closed', h."closed")), '[]') FROM "OpeningHours" h WHERE h."tenantId" = t."id"),
    (SELECT coalesce(json_agg(json_build_object('date', h."date", 'opens', h."opens", 'closes', h."closes", 'closed', h."closed")), '[]') FROM "SpecialHours" h WHERE h."tenantId" = t."id"),
    (SELECT coalesce(json_agg(json_build_object('name', z."name", 'feeCents', z."feeCents", 'minutes', z."minutes") ORDER BY z."feeCents"), '[]') FROM "DeliveryZone" z WHERE z."tenantId" = t."id")
  FROM "Tenant" t
  WHERE t."state" = 'ACTIVE' AND t."listed" AND EXISTS (SELECT 1 FROM "MenuItem" m WHERE m."tenantId" = t."id" AND NOT m."archived")
$$;

-- Every word must appear in the meal, its section or its kitchen. No words means the most ordered meals.
CREATE FUNCTION market_meals(p_words TEXT[], p_each INTEGER, p_limit INTEGER)
RETURNS TABLE ("id" TEXT, "name" TEXT, "description" TEXT, "priceCents" INTEGER, "imageId" TEXT, "slug" TEXT, "kitchen" TEXT, "sold" BIGINT)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT x."id", x."name", x."description", x."priceCents", x."imageId", x."slug", x."kitchen", x."sold" FROM (
    SELECT m.*, row_number() OVER (PARTITION BY m."slug" ORDER BY m."sold" DESC, m."sort") AS place FROM (
      SELECT i."id", i."name", i."description", i."priceCents", i."imageId", i."sort", t."slug", t."name" AS "kitchen",
        (SELECT coalesce(sum(l."qty"), 0) FROM "OrderItem" l JOIN "Order" o ON o."id" = l."orderId" WHERE o."tenantId" = t."id" AND l."menuItemId" = i."id" AND o."paidAt" > (now() AT TIME ZONE 'UTC') - interval '30 days')::bigint AS "sold"
      FROM "MenuItem" i JOIN "Tenant" t ON t."id" = i."tenantId" JOIN "Category" c ON c."id" = i."categoryId"
      WHERE t."state" = 'ACTIVE' AND t."listed" AND NOT i."archived" AND i."available"
        AND NOT EXISTS (SELECT 1 FROM "RecipeLine" r JOIN "StockItem" s ON s."id" = r."stockItemId" WHERE r."menuItemId" = i."id" AND NOT s."archived" AND s."qty" < r."qty")
        AND NOT EXISTS (SELECT 1 FROM unnest(p_words) w WHERE position(w IN lower(i."name" || ' ' || i."description" || ' ' || c."name" || ' ' || t."name" || ' ' || t."kind")) = 0)
    ) m
  ) x WHERE x.place <= p_each ORDER BY x.place, x."sold" DESC LIMIT p_limit
$$;

-- Whose photo is this? Only for kitchens on the shared site.
CREATE FUNCTION market_photo(p_id TEXT) RETURNS TABLE ("id" TEXT, "slug" TEXT) LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT t."id", t."slug" FROM "Asset" a JOIN "Tenant" t ON t."id" = a."tenantId" WHERE a."id" = p_id AND t."state" = 'ACTIVE' AND t."listed"
$$;

REVOKE EXECUTE ON FUNCTION market_kitchens, market_meals, market_photo FROM PUBLIC;
GRANT EXECUTE ON FUNCTION market_kitchens, market_meals, market_photo TO platform_app;
