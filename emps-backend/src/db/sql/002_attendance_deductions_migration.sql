/*
  002_attendance_deductions_migration.sql
  Adds columns required by AttendancePage and DeductionsPage that are
  missing from the original schema.

  Safe to run multiple times (all changes are guarded with IF COL_LENGTH checks).
*/

SET XACT_ABORT ON;

BEGIN TRY
  BEGIN TRANSACTION;

  -- ── Attendance: add Notes column ──────────────────────────────────────────
  IF COL_LENGTH('Attendance', 'Notes') IS NULL
  BEGIN
    ALTER TABLE Attendance ADD Notes VARCHAR(500) NULL;
    PRINT 'Added Attendance.Notes';
  END;

  -- ── Attendance: add LateMarkTime column (HH:MM string) ───────────────────
  IF COL_LENGTH('Attendance', 'LateMarkTime') IS NULL
  BEGIN
    ALTER TABLE Attendance ADD LateMarkTime VARCHAR(10) NULL;
    PRINT 'Added Attendance.LateMarkTime';
  END;

  -- ── Deductions: add IsRecurring column ────────────────────────────────────
  IF COL_LENGTH('Deductions', 'IsRecurring') IS NULL
  BEGIN
    ALTER TABLE Deductions ADD IsRecurring BIT NOT NULL DEFAULT 0;
    PRINT 'Added Deductions.IsRecurring';
  END;

  -- ── Deductions: add DeductionStatus column (if not already there) ─────────
  -- (The original 001 script adds this conditionally too, so this is safe)
  IF COL_LENGTH('Deductions', 'DeductionStatus') IS NULL
  BEGIN
    ALTER TABLE Deductions
      ADD DeductionStatus VARCHAR(20) NOT NULL DEFAULT 'Pending'
        CONSTRAINT CHK_Deductions_Status
          CHECK (DeductionStatus IN ('Pending', 'Applied', 'Waived'));
    PRINT 'Added Deductions.DeductionStatus';
  END;

  -- ── Deductions: add IsWaived column (if not already there) ────────────────
  IF COL_LENGTH('Deductions', 'IsWaived') IS NULL
  BEGIN
    ALTER TABLE Deductions ADD IsWaived BIT NOT NULL DEFAULT 0;
    PRINT 'Added Deductions.IsWaived';
  END;

  COMMIT TRANSACTION;
  PRINT 'Migration 002 completed successfully.';
END TRY
BEGIN CATCH
  IF @@TRANCOUNT > 0
    ROLLBACK TRANSACTION;
  THROW;
END CATCH;
GO
