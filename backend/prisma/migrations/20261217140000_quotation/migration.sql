-- Quotation phase: the client may have a budget and a deadline in mind, and a quotation is sent, then approved or rejected.
ALTER TYPE "ProjectStatus" ADD VALUE 'SENT';
ALTER TYPE "ProjectStatus" ADD VALUE 'REJECTED';

ALTER TABLE "Project" ADD COLUMN "clientBudget" DECIMAL(16,2),
ADD COLUMN "requestedDeadline" DATE,
ADD COLUMN "quotationNumber" TEXT,
ADD COLUMN "quotationValidUntil" DATE;

-- Existing projects get a quotation number in the order they were created.
UPDATE "Project" p SET "quotationNumber" = 'Q-' || to_char(n."createdAt", 'YYYY') || '-' || lpad(n.seq::text, 4, '0')
FROM (SELECT "id", "createdAt", row_number() OVER (PARTITION BY to_char("createdAt", 'YYYY') ORDER BY "createdAt") AS seq FROM "Project") n
WHERE p."id" = n."id";

CREATE UNIQUE INDEX "Project_quotationNumber_key" ON "Project"("quotationNumber");

ALTER TABLE "ProjectReport" ADD COLUMN "kind" TEXT NOT NULL DEFAULT 'ESTIMATION';
