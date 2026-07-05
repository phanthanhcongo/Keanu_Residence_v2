-- AlterTable
-- Add Facebook Click ID (fbclid) to capture Meta ad attribution per visitor.
-- Forwarded to the GHL custom field "FBCLID" on sign-up.
ALTER TABLE "user" ADD COLUMN "fbclid" VARCHAR(512);
