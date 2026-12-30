-- AlterTable
ALTER TABLE "patients" ADD COLUMN     "quickTypes" TEXT[] DEFAULT ARRAY['pressao', 'alimentacao', 'banho', 'intercorrencia']::TEXT[];

-- CreateTable
CREATE TABLE "quick_records" (
    "id" TEXT NOT NULL,
    "patientId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "value" DOUBLE PRECISION,
    "value2" DOUBLE PRECISION,
    "text" TEXT,
    "day" TEXT NOT NULL,
    "time" TEXT NOT NULL,
    "authorId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deletedAt" TIMESTAMP(3),
    "deletedById" TEXT,

    CONSTRAINT "quick_records_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "quick_records_patientId_day_idx" ON "quick_records"("patientId", "day");

-- AddForeignKey
ALTER TABLE "quick_records" ADD CONSTRAINT "quick_records_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "patients"("id") ON DELETE CASCADE ON UPDATE CASCADE;

