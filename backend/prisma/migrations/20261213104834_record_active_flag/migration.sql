-- AlterTable
ALTER TABLE "Developer" ADD COLUMN     "isActive" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE "Project" ADD COLUMN     "isActive" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE "ThirdPartyAPI" ADD COLUMN     "isActive" BOOLEAN NOT NULL DEFAULT true;
