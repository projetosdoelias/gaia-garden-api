-- CreateEnum
CREATE TYPE "Metric" AS ENUM ('VPD', 'TEMPERATURE', 'HUMIDITY');

-- AlterTable
ALTER TABLE "habitats" ADD COLUMN     "activeProfileId" INTEGER;

-- CreateTable
CREATE TABLE "environment_profiles" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "userId" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "environment_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "metric_ranges" (
    "id" SERIAL NOT NULL,
    "profileId" INTEGER NOT NULL,
    "metric" "Metric" NOT NULL,
    "lowMin" DOUBLE PRECISION NOT NULL,
    "idealMin" DOUBLE PRECISION NOT NULL,
    "idealMax" DOUBLE PRECISION NOT NULL,
    "highMax" DOUBLE PRECISION NOT NULL,

    CONSTRAINT "metric_ranges_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "environment_profiles_userId_idx" ON "environment_profiles"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "metric_ranges_profileId_metric_key" ON "metric_ranges"("profileId", "metric");

-- CreateIndex
CREATE INDEX "habitats_activeProfileId_idx" ON "habitats"("activeProfileId");

-- AddForeignKey
ALTER TABLE "habitats" ADD CONSTRAINT "habitats_activeProfileId_fkey" FOREIGN KEY ("activeProfileId") REFERENCES "environment_profiles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "environment_profiles" ADD CONSTRAINT "environment_profiles_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "metric_ranges" ADD CONSTRAINT "metric_ranges_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "environment_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;



-- AddCheckConstraint (not modeled by Prisma)
ALTER TABLE "metric_ranges" ADD CONSTRAINT "metric_ranges_ascending_check" CHECK ("lowMin" < "idealMin" AND "idealMin" < "idealMax" AND "idealMax" < "highMax");
