-- Customers can pay when they collect, or pay the driver at the door. Both start switched off.
-- Such an order goes to the kitchen at once with a payment by "onsite", and "paidAt" stays empty until staff take the money.
ALTER TABLE "Tenant" ADD COLUMN "payAtCounter" BOOLEAN NOT NULL DEFAULT false, ADD COLUMN "payAtDoor" BOOLEAN NOT NULL DEFAULT false;
GRANT UPDATE ("payAtCounter", "payAtDoor") ON "Tenant" TO platform_app;
