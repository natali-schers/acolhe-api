-- CreateEnum
CREATE TYPE "PatientStatus" AS ENUM ('estavel', 'atencao', 'em_alerta');

-- CreateEnum
CREATE TYPE "CaregiverRelationType" AS ENUM ('familiar', 'vizinho', 'amigo', 'cuidador_profissional', 'outro');

-- CreateEnum
CREATE TYPE "CaregiverLevel" AS ENUM ('cuidador', 'apoio');

-- CreateEnum
CREATE TYPE "CaregiverStatus" AS ENUM ('ativo', 'convite_pendente', 'pausado');

-- CreateEnum
CREATE TYPE "AlertChannel" AS ENUM ('app', 'whatsapp', 'sms');

-- CreateTable
CREATE TABLE "Patient" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "birthYear" INTEGER NOT NULL,
    "city" TEXT NOT NULL,
    "phone" TEXT,
    "status" "PatientStatus" NOT NULL DEFAULT 'estavel',
    "attentionNote" TEXT,
    "inviteCode" TEXT NOT NULL,
    "zipCode" TEXT,
    "street" TEXT,
    "number" TEXT,
    "complement" TEXT,
    "district" TEXT,
    "userId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Patient_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Caregiver" (
    "id" TEXT NOT NULL,
    "patientId" TEXT NOT NULL,
    "userId" TEXT,
    "name" TEXT NOT NULL,
    "relation" TEXT NOT NULL,
    "relationType" "CaregiverRelationType" NOT NULL,
    "phone" TEXT NOT NULL,
    "order" INTEGER NOT NULL,
    "status" "CaregiverStatus" NOT NULL DEFAULT 'ativo',
    "level" "CaregiverLevel" NOT NULL,
    "channels" "AlertChannel"[],
    "waitMinutes" INTEGER NOT NULL DEFAULT 2,
    "receivesAlerts" BOOLEAN NOT NULL DEFAULT true,
    "canViewHealth" BOOLEAN NOT NULL DEFAULT false,
    "canViewRoutine" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "Caregiver_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Patient_inviteCode_key" ON "Patient"("inviteCode");

-- CreateIndex
CREATE UNIQUE INDEX "Patient_userId_key" ON "Patient"("userId");

-- CreateIndex
CREATE INDEX "Caregiver_patientId_idx" ON "Caregiver"("patientId");

-- AddForeignKey
ALTER TABLE "Patient" ADD CONSTRAINT "Patient_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Caregiver" ADD CONSTRAINT "Caregiver_patientId_fkey" FOREIGN KEY ("patientId") REFERENCES "Patient"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Caregiver" ADD CONSTRAINT "Caregiver_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
