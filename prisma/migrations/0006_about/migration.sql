-- "About us" on a kitchen's website: a few words, one photo of the shop or team, and the owners.
-- Also the WhatsApp number and Instagram name customers can tap, a wide logo that already holds the name,
-- and a short note above the menu.
ALTER TABLE "Tenant" ADD COLUMN "aboutText" TEXT NOT NULL DEFAULT '', ADD COLUMN "aboutImageId" TEXT, ADD COLUMN "whatsapp" TEXT NOT NULL DEFAULT '', ADD COLUMN "instagram" TEXT NOT NULL DEFAULT '', ADD COLUMN "wordmarkImageId" TEXT, ADD COLUMN "menuNote" TEXT NOT NULL DEFAULT '';
GRANT UPDATE ("aboutText", "aboutImageId", "whatsapp", "instagram", "wordmarkImageId", "menuNote") ON "Tenant" TO platform_app;

CREATE TABLE "Person" ("id" TEXT PRIMARY KEY, "tenantId" TEXT NOT NULL REFERENCES "Tenant"("id") ON DELETE CASCADE, "name" TEXT NOT NULL, "role" TEXT NOT NULL DEFAULT 'Owner', "imageId" TEXT, "sort" INTEGER NOT NULL DEFAULT 0);
CREATE UNIQUE INDEX "Person_tenantId_name_key" ON "Person"("tenantId", "name");
GRANT SELECT, INSERT, UPDATE, DELETE ON "Person" TO platform_app;
ALTER TABLE "Person" ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_rows ON "Person" USING ("tenantId" = current_setting('app.tenant_id', true)) WITH CHECK ("tenantId" = current_setting('app.tenant_id', true));
