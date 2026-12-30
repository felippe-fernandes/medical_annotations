-- CreateTable
CREATE TABLE "medication_stocks" (
    "id" TEXT NOT NULL,
    "medicationId" TEXT NOT NULL,
    "quantity" DOUBLE PRECISION,
    "perDose" DOUBLE PRECISION NOT NULL,
    "alertDays" INTEGER NOT NULL,
    "tzOffset" INTEGER NOT NULL,
    "informed" BOOLEAN NOT NULL DEFAULT true,
    "authorId" TEXT NOT NULL,
    "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "medication_stocks_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "medication_stocks_medicationId_at_idx" ON "medication_stocks"("medicationId", "at");

-- AddForeignKey
ALTER TABLE "medication_stocks" ADD CONSTRAINT "medication_stocks_medicationId_fkey" FOREIGN KEY ("medicationId") REFERENCES "medications"("id") ON DELETE CASCADE ON UPDATE CASCADE;

