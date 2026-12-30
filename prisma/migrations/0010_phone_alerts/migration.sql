-- Phones that asked to be told something: a customer about one order, or an owner about the day's sales.
-- An order's rows go when the order is over. Nothing here says who the person is.
CREATE TABLE "PushSub" ("id" TEXT PRIMARY KEY, "tenantId" TEXT NOT NULL REFERENCES "Tenant"("id") ON DELETE CASCADE, "orderId" TEXT REFERENCES "Order"("id") ON DELETE CASCADE, "staffId" TEXT REFERENCES "StaffUser"("id") ON DELETE CASCADE,
  "endpoint" TEXT NOT NULL, "p256dh" TEXT NOT NULL, "auth" TEXT NOT NULL, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, CHECK (("orderId" IS NULL) <> ("staffId" IS NULL)));
CREATE UNIQUE INDEX "PushSub_orderId_endpoint_key" ON "PushSub"("orderId", "endpoint");
CREATE UNIQUE INDEX "PushSub_staffId_endpoint_key" ON "PushSub"("staffId", "endpoint");
CREATE INDEX "PushSub_tenantId_idx" ON "PushSub"("tenantId");
GRANT SELECT, INSERT, UPDATE, DELETE ON "PushSub" TO platform_app;
ALTER TABLE "PushSub" ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_rows ON "PushSub" USING ("tenantId" = current_setting('app.tenant_id', true)) WITH CHECK ("tenantId" = current_setting('app.tenant_id', true));
