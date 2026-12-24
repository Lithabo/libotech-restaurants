-- The app connects as platform_app, which cannot bypass these policies.
DO $$ BEGIN IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'platform_app') THEN CREATE ROLE platform_app NOLOGIN NOBYPASSRLS; END IF; END $$;
GRANT USAGE ON SCHEMA public TO platform_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO platform_app;
REVOKE INSERT, UPDATE, DELETE ON "Domain" FROM platform_app;
REVOKE INSERT, DELETE ON "Tenant" FROM platform_app;

-- Public shop details must be readable before the restaurant is known.
ALTER TABLE "Tenant" ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_read ON "Tenant" FOR SELECT USING (true);
CREATE POLICY tenant_write ON "Tenant" FOR UPDATE USING ("id" = current_setting('app.tenant_id', true)) WITH CHECK ("id" = current_setting('app.tenant_id', true));

ALTER TABLE "TenantSecret" ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_rows ON "TenantSecret" USING ("tenantId" = current_setting('app.tenant_id', true)) WITH CHECK ("tenantId" = current_setting('app.tenant_id', true));
ALTER TABLE "OpeningHours" ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_rows ON "OpeningHours" USING ("tenantId" = current_setting('app.tenant_id', true)) WITH CHECK ("tenantId" = current_setting('app.tenant_id', true));
ALTER TABLE "SpecialHours" ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_rows ON "SpecialHours" USING ("tenantId" = current_setting('app.tenant_id', true)) WITH CHECK ("tenantId" = current_setting('app.tenant_id', true));
ALTER TABLE "DeliveryZone" ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_rows ON "DeliveryZone" USING ("tenantId" = current_setting('app.tenant_id', true)) WITH CHECK ("tenantId" = current_setting('app.tenant_id', true));
ALTER TABLE "StaffUser" ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_rows ON "StaffUser" USING ("tenantId" = current_setting('app.tenant_id', true)) WITH CHECK ("tenantId" = current_setting('app.tenant_id', true));
ALTER TABLE "StaffSession" ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_rows ON "StaffSession" USING ("tenantId" = current_setting('app.tenant_id', true)) WITH CHECK ("tenantId" = current_setting('app.tenant_id', true));
ALTER TABLE "Customer" ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_rows ON "Customer" USING ("tenantId" = current_setting('app.tenant_id', true)) WITH CHECK ("tenantId" = current_setting('app.tenant_id', true));
ALTER TABLE "CustomerSession" ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_rows ON "CustomerSession" USING ("tenantId" = current_setting('app.tenant_id', true)) WITH CHECK ("tenantId" = current_setting('app.tenant_id', true));
ALTER TABLE "LoginCode" ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_rows ON "LoginCode" USING ("tenantId" = current_setting('app.tenant_id', true)) WITH CHECK ("tenantId" = current_setting('app.tenant_id', true));
ALTER TABLE "Asset" ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_rows ON "Asset" USING ("tenantId" = current_setting('app.tenant_id', true)) WITH CHECK ("tenantId" = current_setting('app.tenant_id', true));
ALTER TABLE "Category" ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_rows ON "Category" USING ("tenantId" = current_setting('app.tenant_id', true)) WITH CHECK ("tenantId" = current_setting('app.tenant_id', true));
ALTER TABLE "MenuItem" ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_rows ON "MenuItem" USING ("tenantId" = current_setting('app.tenant_id', true)) WITH CHECK ("tenantId" = current_setting('app.tenant_id', true));
ALTER TABLE "OptionGroup" ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_rows ON "OptionGroup" USING ("tenantId" = current_setting('app.tenant_id', true)) WITH CHECK ("tenantId" = current_setting('app.tenant_id', true));
ALTER TABLE "Option" ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_rows ON "Option" USING ("tenantId" = current_setting('app.tenant_id', true)) WITH CHECK ("tenantId" = current_setting('app.tenant_id', true));
ALTER TABLE "Order" ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_rows ON "Order" USING ("tenantId" = current_setting('app.tenant_id', true)) WITH CHECK ("tenantId" = current_setting('app.tenant_id', true));
ALTER TABLE "OrderItem" ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_rows ON "OrderItem" USING ("tenantId" = current_setting('app.tenant_id', true)) WITH CHECK ("tenantId" = current_setting('app.tenant_id', true));
ALTER TABLE "OrderEvent" ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_rows ON "OrderEvent" USING ("tenantId" = current_setting('app.tenant_id', true)) WITH CHECK ("tenantId" = current_setting('app.tenant_id', true));
ALTER TABLE "Payment" ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_rows ON "Payment" USING ("tenantId" = current_setting('app.tenant_id', true)) WITH CHECK ("tenantId" = current_setting('app.tenant_id', true));
ALTER TABLE "WebhookEvent" ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_rows ON "WebhookEvent" USING ("tenantId" = current_setting('app.tenant_id', true)) WITH CHECK ("tenantId" = current_setting('app.tenant_id', true));
ALTER TABLE "Voucher" ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_rows ON "Voucher" USING ("tenantId" = current_setting('app.tenant_id', true)) WITH CHECK ("tenantId" = current_setting('app.tenant_id', true));
ALTER TABLE "VoucherUse" ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_rows ON "VoucherUse" USING ("tenantId" = current_setting('app.tenant_id', true)) WITH CHECK ("tenantId" = current_setting('app.tenant_id', true));
ALTER TABLE "LoyaltyEntry" ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_rows ON "LoyaltyEntry" USING ("tenantId" = current_setting('app.tenant_id', true)) WITH CHECK ("tenantId" = current_setting('app.tenant_id', true));
ALTER TABLE "Notification" ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_rows ON "Notification" USING ("tenantId" = current_setting('app.tenant_id', true)) WITH CHECK ("tenantId" = current_setting('app.tenant_id', true));
ALTER TABLE "AuditLog" ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_rows ON "AuditLog" USING ("tenantId" = current_setting('app.tenant_id', true)) WITH CHECK ("tenantId" = current_setting('app.tenant_id', true));

-- Guard rails the app should never hit.
ALTER TABLE "MenuItem" ADD CONSTRAINT price_ok CHECK ("priceCents" >= 0);
ALTER TABLE "OrderItem" ADD CONSTRAINT qty_ok CHECK ("qty" BETWEEN 1 AND 50);
ALTER TABLE "Order" ADD CONSTRAINT total_ok CHECK ("totalCents" >= 0);
