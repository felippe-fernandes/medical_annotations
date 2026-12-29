-- CreateEnum
CREATE TYPE "AccessLevel" AS ENUM ('parente', 'cuidadora', 'admin');

-- AlterTable
ALTER TABLE "daily_notes" ADD COLUMN     "createdById" TEXT,
ADD COLUMN     "updatedById" TEXT;

-- AlterTable
ALTER TABLE "hourly_notes" ADD COLUMN     "createdById" TEXT;

-- AlterTable
ALTER TABLE "medication_changes" ADD COLUMN     "changedById" TEXT;

-- CreateTable
CREATE TABLE "daily_note_versions" (
    "id" TEXT NOT NULL,
    "dailyNoteId" TEXT NOT NULL,
    "data" TIMESTAMP(3) NOT NULL,
    "horaDormiu" TEXT,
    "horaAcordou" TEXT,
    "humor" INTEGER,
    "detalhesExtras" TEXT,
    "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "authorId" TEXT,
    "writtenAt" TIMESTAMP(3) NOT NULL,
    "replacedById" TEXT NOT NULL,
    "replacedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "daily_note_versions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "patient_members" (
    "id" TEXT NOT NULL,
    "patientId" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "userId" TEXT,
    "nivel" "AccessLevel" NOT NULL,
    "invitedById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "acceptedAt" TIMESTAMP(3),
    "removedAt" TIMESTAMP(3),

    CONSTRAINT "patient_members_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "daily_note_versions_dailyNoteId_replacedAt_idx" ON "daily_note_versions"("dailyNoteId", "replacedAt");

-- CreateIndex
CREATE INDEX "patient_members_userId_idx" ON "patient_members"("userId");

-- CreateIndex
CREATE INDEX "patient_members_email_idx" ON "patient_members"("email");

-- CreateIndex
CREATE UNIQUE INDEX "patient_members_patientId_email_key" ON "patient_members"("patientId", "email");

-- AddForeignKey
ALTER TABLE "daily_note_versions" ADD CONSTRAINT "daily_note_versions_dailyNoteId_fkey" FOREIGN KEY ("dailyNoteId") REFERENCES "daily_notes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "patient_members" ADD CONSTRAINT "patient_members_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "patients"("id") ON DELETE CASCADE ON UPDATE CASCADE;

