/*
  Warnings:

  - You are about to drop the column `userId` on the `QboToken` table. All the data in the column will be lost.
  - A unique constraint covering the columns `[realmId]` on the table `QboToken` will be added. If there are existing duplicate values, this will fail.

*/
-- DropForeignKey
ALTER TABLE "QboToken" DROP CONSTRAINT "QboToken_userId_fkey";

-- DropIndex
DROP INDEX "QboToken_userId_idx";

-- DropIndex
DROP INDEX "QboToken_userId_realmId_key";

-- AlterTable
ALTER TABLE "QboToken" DROP COLUMN "userId";

-- CreateIndex
CREATE UNIQUE INDEX "QboToken_realmId_key" ON "QboToken"("realmId");
