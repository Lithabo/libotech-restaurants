-- What a kitchen pays Takeaway Pro. A kitchen that is not paid for pauses by itself, and carries on by itself once it is paid.
-- Whether it is paused is worked out from the two dates each time (src/lib/billing.ts), so no job has to run for it to happen.
-- No grant on purpose: a kitchen can read "paidUntil" but never change it.
ALTER TABLE "Tenant" ADD COLUMN "paidUntil" TIMESTAMP(3);

CREATE TABLE "PlanPayment" (
  "id" TEXT PRIMARY KEY, "tenantId" TEXT NOT NULL REFERENCES "Tenant"("id") ON DELETE CASCADE, "reference" TEXT NOT NULL UNIQUE,
  "how" TEXT NOT NULL DEFAULT 'card' CHECK ("how" IN ('card', 'bank')), "plan" TEXT NOT NULL, "amountCents" INTEGER,
  "status" TEXT NOT NULL DEFAULT 'PENDING' CHECK ("status" IN ('PENDING', 'PAID', 'MISMATCH')),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "paidAt" TIMESTAMP(3), "until" TIMESTAMP(3)
);
CREATE INDEX "PlanPayment_tenantId_createdAt_idx" ON "PlanPayment"("tenantId", "createdAt");
-- One row for each reminder that was sent, so none is sent twice.
CREATE TABLE "PlanNotice" ("id" TEXT PRIMARY KEY, "tenantId" TEXT NOT NULL REFERENCES "Tenant"("id") ON DELETE CASCADE, "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE INDEX "PlanNotice_tenantId_idx" ON "PlanNotice"("tenantId");
-- The app may start a payment, but only the functions below can mark one as paid.
GRANT SELECT ON "PlanPayment" TO platform_app;
GRANT INSERT ("id", "tenantId", "reference", "plan", "amountCents") ON "PlanPayment" TO platform_app;
GRANT SELECT, INSERT ON "PlanNotice" TO platform_app;
DO $$ DECLARE t TEXT; BEGIN
  FOREACH t IN ARRAY ARRAY['PlanPayment', 'PlanNotice'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY own_rows ON %I USING ("tenantId" = current_setting(''app.tenant_id'', true)) WITH CHECK ("tenantId" = current_setting(''app.tenant_id'', true))', t);
  END LOOP;
END $$;

-- Adds one month. Paid in time or in the extra days, the month follows on from the last one. Paid after the pause, it starts now.
-- The pause is at 04:00 South African time after three full extra days, the same moment as in src/lib/billing.ts.
CREATE FUNCTION plan_extend(p_kitchen TEXT) RETURNS TIMESTAMP LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE t "Tenant"; due TIMESTAMP; at TIMESTAMP := now() AT TIME ZONE 'UTC';
BEGIN
  SELECT * INTO t FROM "Tenant" WHERE "id" = p_kitchen FOR UPDATE;
  IF t."id" IS NULL THEN RAISE EXCEPTION 'no such kitchen'; END IF;
  due := greatest(t."trialEndsAt", t."paidUntil");
  IF due IS NULL OR date_trunc('day', due + interval '2 hours') + interval '4 days 2 hours' <= at THEN due := at; END IF;
  due := due + interval '1 month';
  UPDATE "Tenant" SET "paidUntil" = due WHERE "id" = p_kitchen;
  RETURN due;
END $$;

-- A card payment that Paystack confirmed. Safe to call more than once for the same payment.
CREATE FUNCTION plan_paid(p_reference TEXT, p_amount INTEGER, p_currency TEXT) RETURNS TABLE ("result" TEXT, "kitchen" TEXT) LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE p "PlanPayment"; til TIMESTAMP;
BEGIN
  SELECT * INTO p FROM "PlanPayment" x WHERE x."reference" = p_reference FOR UPDATE;
  IF p."id" IS NULL THEN RETURN QUERY SELECT 'unknown'::text, NULL::text; RETURN; END IF;
  IF p."status" = 'PAID' THEN RETURN QUERY SELECT 'already'::text, p."tenantId"; RETURN; END IF;
  IF p."amountCents" IS DISTINCT FROM p_amount OR p_currency <> 'ZAR' THEN
    UPDATE "PlanPayment" x SET "status" = 'MISMATCH' WHERE x."id" = p."id";
    RETURN QUERY SELECT 'mismatch'::text, p."tenantId"; RETURN;
  END IF;
  til := plan_extend(p."tenantId");
  UPDATE "PlanPayment" x SET "status" = 'PAID', "paidAt" = now() AT TIME ZONE 'UTC', "until" = til WHERE x."id" = p."id";
  INSERT INTO "AuditLog" ("id", "tenantId", "actor", "action") VALUES (gen_random_uuid()::text, p."tenantId", 'Paystack', 'Paid for a month by card');
  RETURN QUERY SELECT 'paid'::text, p."tenantId";
END $$;

-- A bank transfer that the team saw arrive. The key makes a double tap count once.
CREATE FUNCTION platform_record_payment(p_session TEXT, p_kitchen TEXT, p_key TEXT, p_amount INTEGER) RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE who TEXT := platform_who(p_session); pay TEXT := gen_random_uuid()::text;
BEGIN
  INSERT INTO "PlanPayment" ("id", "tenantId", "reference", "how", "plan", "amountCents", "status", "paidAt")
    SELECT pay, t."id", 'bank-' || p_key, 'bank', t."plan", p_amount, 'PAID', now() AT TIME ZONE 'UTC' FROM "Tenant" t WHERE t."id" = p_kitchen
    ON CONFLICT ("reference") DO NOTHING;
  IF NOT FOUND THEN
    IF NOT EXISTS (SELECT 1 FROM "Tenant" WHERE "id" = p_kitchen) THEN RAISE EXCEPTION 'no such kitchen'; END IF;
    RETURN;
  END IF;
  UPDATE "PlanPayment" SET "until" = plan_extend(p_kitchen) WHERE "id" = pay;
  INSERT INTO "AuditLog" ("id", "tenantId", "actor", "action") VALUES (gen_random_uuid()::text, p_kitchen, who || ', LiboTech', 'Recorded a bank payment for a month');
END $$;

REVOKE EXECUTE ON FUNCTION plan_extend, plan_paid, platform_record_payment FROM PUBLIC;
GRANT EXECUTE ON FUNCTION plan_paid, platform_record_payment TO platform_app;
