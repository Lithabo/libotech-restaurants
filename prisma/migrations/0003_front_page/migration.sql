-- A logo and one special for the front page.
ALTER TABLE "Tenant"
  ADD COLUMN "logoImageId" TEXT,
  ADD COLUMN "promoTitle" TEXT NOT NULL DEFAULT '',
  ADD COLUMN "promoText" TEXT NOT NULL DEFAULT '',
  ADD COLUMN "promoImageId" TEXT,
  ADD COLUMN "promoItemId" TEXT;
