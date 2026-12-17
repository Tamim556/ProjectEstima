-- A project can now have several types. Existing single types are carried over.
ALTER TABLE "Project" ADD COLUMN "types" "ProjectType"[] DEFAULT ARRAY[]::"ProjectType"[];
UPDATE "Project" SET "types" = ARRAY["type"];
ALTER TABLE "Project" DROP COLUMN "type";
