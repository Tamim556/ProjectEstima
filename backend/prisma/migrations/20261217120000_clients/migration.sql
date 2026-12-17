-- CreateTable
CREATE TABLE "Client" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "contactPerson" TEXT,
    "email" TEXT,
    "phone" TEXT,
    "notes" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Client_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Client_name_key" ON "Client"("name");

-- Existing projects keep working: every client name already used becomes a client.
INSERT INTO "Client" ("id", "name", "updatedAt")
SELECT gen_random_uuid(), "clientName", CURRENT_TIMESTAMP FROM (SELECT DISTINCT "clientName" FROM "Project" WHERE "clientName" <> '') AS names;
