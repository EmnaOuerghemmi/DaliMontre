/*
  Warnings:

  - You are about to drop the column `isActive` on the `NewsletterSubscriber` table. All the data in the column will be lost.
  - You are about to drop the column `unsubscribeToken` on the `NewsletterSubscriber` table. All the data in the column will be lost.

*/
-- DropIndex
DROP INDEX "NewsletterSubscriber_unsubscribeToken_key";

-- AlterTable
ALTER TABLE "NewsletterSubscriber" DROP COLUMN "isActive",
DROP COLUMN "unsubscribeToken";
