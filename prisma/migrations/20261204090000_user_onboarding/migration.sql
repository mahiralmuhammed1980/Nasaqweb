-- AlterTable
ALTER TABLE "User" ADD COLUMN "onboardedAt" TIMESTAMP(3);

-- المستخدمون الحاليون لا يُحوَّلون إلى شاشة الترحيب
UPDATE "User" SET "onboardedAt" = now();
