-- The day's sales, sent to the owner once a day. "summaryAt" is minutes after midnight, and before noon it means the next morning. NULL means off.
-- "summarySent" is the last day that was sent, so a day is never sent twice.
ALTER TABLE "Tenant" ADD COLUMN "summaryAt" INTEGER, ADD COLUMN "summaryEmail" TEXT NOT NULL DEFAULT '', ADD COLUMN "summarySent" TEXT NOT NULL DEFAULT '';
GRANT UPDATE ("summaryAt", "summaryEmail", "summarySent") ON "Tenant" TO platform_app;
