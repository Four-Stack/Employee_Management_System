-- 003_leaves_reason_migration.sql
-- Adds Reason column to Leaves table (safe to run multiple times)

IF COL_LENGTH('Leaves', 'Reason') IS NULL
BEGIN
  ALTER TABLE Leaves ADD Reason VARCHAR(500) NULL;
  PRINT 'Added Leaves.Reason column';
END;
ELSE
  PRINT 'Leaves.Reason already exists, skipping.';
