CREATE SEQUENCE "technician_id_seq" START WITH 1;

ALTER TABLE "User" ADD COLUMN "technicianId" TEXT;

WITH numbered_technicians AS (
    SELECT
        "id",
        ROW_NUMBER() OVER (ORDER BY "createdAt", "id") AS sequence
    FROM "User"
    WHERE "role" = 'TECHNICIAN'
)
UPDATE "User" AS technician
SET "technicianId" = 'TECH-' || LPAD(
    numbered_technicians.sequence::TEXT,
    GREATEST(4, LENGTH(numbered_technicians.sequence::TEXT)),
    '0'
)
FROM numbered_technicians
WHERE technician."id" = numbered_technicians."id";

SELECT setval(
    '"technician_id_seq"',
    GREATEST(COUNT(*), 1),
    COUNT(*) > 0
)
FROM "User"
WHERE "technicianId" IS NOT NULL;

CREATE UNIQUE INDEX "User_technicianId_key" ON "User"("technicianId");

CREATE FUNCTION assign_technician_id() RETURNS TRIGGER AS $$
DECLARE
    technician_sequence BIGINT;
BEGIN
    IF NEW."role" = 'TECHNICIAN' AND NEW."technicianId" IS NULL THEN
        technician_sequence := nextval('"technician_id_seq"');
        NEW."technicianId" := 'TECH-' || LPAD(
            technician_sequence::TEXT,
            GREATEST(4, LENGTH(technician_sequence::TEXT)),
            '0'
        );
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "User_assign_technician_id"
BEFORE INSERT ON "User"
FOR EACH ROW
EXECUTE FUNCTION assign_technician_id();

ALTER TABLE "User"
ADD CONSTRAINT "User_technicianId_required_for_technicians"
CHECK ("role" <> 'TECHNICIAN' OR "technicianId" IS NOT NULL);
