-- CreateTable
CREATE TABLE "supplier_prefixes" (
    "id" SERIAL NOT NULL,
    "supplier_name" VARCHAR(100) NOT NULL,
    "prefix" VARCHAR(50) NOT NULL,
    "supplier" VARCHAR(100) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "supplier_prefixes_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "supplier_prefixes_supplier_name_prefix_supplier_key" ON "supplier_prefixes"("supplier_name", "prefix", "supplier");
