-- CreateTable
CREATE TABLE "xero_tokens" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "access_token" TEXT NOT NULL,
    "refresh_token" TEXT NOT NULL,
    "id_token" TEXT,
    "expires_in" INTEGER NOT NULL,
    "token_type" TEXT NOT NULL DEFAULT 'Bearer',
    "scope" TEXT,
    "access_token_expires_at" TIMESTAMP(3) NOT NULL,
    "refresh_token_expires_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "xero_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "xero_tokens_userId_idx" ON "xero_tokens"("userId");

-- CreateIndex
CREATE INDEX "xero_tokens_access_token_expires_at_idx" ON "xero_tokens"("access_token_expires_at");

-- CreateIndex
CREATE UNIQUE INDEX "xero_tokens_userId_tenantId_key" ON "xero_tokens"("userId", "tenantId");

-- AddForeignKey
ALTER TABLE "xero_tokens" ADD CONSTRAINT "xero_tokens_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
