-- Ordering in a WhatsApp chat. A row is one customer's order in progress and goes after a day.
-- "id" is a hash of the kitchen and the sender, so no phone number, name or message is kept here.
CREATE TABLE "WaChat" ("id" TEXT PRIMARY KEY, "tenantId" TEXT NOT NULL REFERENCES "Tenant"("id") ON DELETE CASCADE, "code" TEXT NOT NULL UNIQUE,
  "data" JSONB NOT NULL, "seen" TEXT[] NOT NULL DEFAULT '{}', "sentAt" TIMESTAMP(3), "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE INDEX "WaChat_tenantId_updatedAt_idx" ON "WaChat"("tenantId", "updatedAt");
GRANT SELECT, INSERT, UPDATE, DELETE ON "WaChat" TO platform_app;
ALTER TABLE "WaChat" ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_rows ON "WaChat" USING ("tenantId" = current_setting('app.tenant_id', true)) WITH CHECK ("tenantId" = current_setting('app.tenant_id', true));
-- Off until the owner has connected a number and switched it on.
ALTER TABLE "Tenant" ADD COLUMN "whatsappBot" BOOLEAN NOT NULL DEFAULT false;
GRANT UPDATE ("whatsappBot") ON "Tenant" TO platform_app;
-- Proves that a message really came from WhatsApp.
ALTER TABLE "TenantSecret" ADD COLUMN "whatsappSecretEnc" TEXT;
