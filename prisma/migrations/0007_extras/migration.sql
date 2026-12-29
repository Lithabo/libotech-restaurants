-- Extras an owner can switch on: catering requests, a map of the delivery areas, and a free meal after a number of orders.
-- "freeMealEvery" 0 means the reward is off. Orders before "freeMealFrom" do not count towards it.
ALTER TABLE "Tenant" ADD COLUMN "cateringEnabled" BOOLEAN NOT NULL DEFAULT false, ADD COLUMN "cateringText" TEXT NOT NULL DEFAULT '', ADD COLUMN "cateringImageId" TEXT,
  ADD COLUMN "lat" DOUBLE PRECISION, ADD COLUMN "lng" DOUBLE PRECISION,
  ADD COLUMN "freeMealEvery" INTEGER NOT NULL DEFAULT 0, ADD COLUMN "freeMealMaxCents" INTEGER NOT NULL DEFAULT 10000, ADD COLUMN "freeMealFrom" TIMESTAMP(3);
GRANT UPDATE ("cateringEnabled", "cateringText", "cateringImageId", "lat", "lng", "freeMealEvery", "freeMealMaxCents", "freeMealFrom") ON "Tenant" TO platform_app;
ALTER TABLE "DeliveryZone" ADD COLUMN "lat" DOUBLE PRECISION, ADD COLUMN "lng" DOUBLE PRECISION;
ALTER TABLE "Order" ADD COLUMN "freeMealCents" INTEGER NOT NULL DEFAULT 0;

CREATE TABLE "CateringRequest" ("id" TEXT PRIMARY KEY, "tenantId" TEXT NOT NULL REFERENCES "Tenant"("id") ON DELETE CASCADE, "name" TEXT NOT NULL, "phone" TEXT NOT NULL, "date" TEXT NOT NULL, "guests" INTEGER NOT NULL, "place" TEXT NOT NULL DEFAULT '', "message" TEXT NOT NULL DEFAULT '', "done" BOOLEAN NOT NULL DEFAULT false, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE INDEX "CateringRequest_tenantId_done_idx" ON "CateringRequest"("tenantId", "done");
GRANT SELECT, INSERT, UPDATE, DELETE ON "CateringRequest" TO platform_app;
ALTER TABLE "CateringRequest" ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_rows ON "CateringRequest" USING ("tenantId" = current_setting('app.tenant_id', true)) WITH CHECK ("tenantId" = current_setting('app.tenant_id', true));
