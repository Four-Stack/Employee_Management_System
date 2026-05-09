const express    = require("express");
const router     = express.Router();
const { sql, getPool, withTransaction } = require("../../config/db");
const catchAsync = require("../../utils/catchAsync");
const { sendSuccess } = require("../../utils/response");
const service    = require("./deductions.service");
const repository = require("./deductions.repository");
const auth       = require("../../middlewares/auth");

// ── GET /api/deductions/types ──────────────────────────────────────────────────
router.get("/types", auth, catchAsync(async (req, res) => {
  const { includeInactive } = req.query;
  const pool   = await getPool();
  const result = await pool.request().query(`
    SELECT DeductionTypeID, TypeName, IsActive
    FROM   DeductionTypes
    ${includeInactive === "true" ? "" : "WHERE IsActive = 1"}
    ORDER  BY TypeName
  `);
  sendSuccess(res, result.recordset, "Deduction types fetched");
}));

// ── GET /api/deductions/report ─────────────────────────────────────────────────
router.get("/report", auth, catchAsync(async (req, res) => {
  const { month, year, employeeId } = req.query;
  if (!month || !year)
    return res.status(400).json({ success: false, message: "month and year are required" });

  const pool    = await getPool();
  const request = pool.request()
    .input("month", sql.Int, parseInt(month, 10))
    .input("year",  sql.Int, parseInt(year,  10));

  let empFilter = "";
  if (employeeId) {
    request.input("empId", sql.Int, parseInt(employeeId, 10));
    empFilter = "AND d.EmployeeID = @empId";
  }

  const result = await request.query(`
    SELECT e.EmployeeID, e.FullName, dt.TypeName,
           SUM(d.Amount) AS TotalAmount
    FROM   Deductions d
    INNER JOIN Employees      e  ON e.EmployeeID       = d.EmployeeID
    INNER JOIN DeductionTypes dt ON dt.DeductionTypeID = d.DeductionTypeID
    WHERE  MONTH(d.DeductionDate) = @month
      AND  YEAR(d.DeductionDate)  = @year
      AND  ISNULL(d.DeductionStatus, 'Applied') != 'Waived'
      ${empFilter}
    GROUP  BY e.EmployeeID, e.FullName, dt.TypeName
    ORDER  BY e.FullName, dt.TypeName
  `);
  sendSuccess(res, result.recordset, "Deduction report fetched");
}));

// ── POST /api/deductions/run-late-penalty ──────────────────────────────────────
router.post("/run-late-penalty", auth, catchAsync(async (req, res) => {
  const { month, year, amountPerLate = 200 } = req.body;
  if (!month || !year)
    return res.status(400).json({ success: false, message: "month and year are required" });

  const result = await withTransaction(async (transaction) => {
    // 1. Ensure "Late Penalty" type exists (auto-create if missing)
    let typeRes = await transaction.request()
      .query(`SELECT DeductionTypeID FROM DeductionTypes WHERE TypeName = 'Late Penalty'`);

    let lateTypeId;
    if (typeRes.recordset.length > 0) {
      lateTypeId = typeRes.recordset[0].DeductionTypeID;
    } else {
      // FIX: OUTPUT inside mssql transactions throws "Incorrect syntax near OUTPUT".
      // Use INSERT + SCOPE_IDENTITY() follow-up SELECT instead.
      await transaction.request()
        .query(`INSERT INTO DeductionTypes (TypeName, IsActive) VALUES ('Late Penalty', 1)`);
      const idRes = await transaction.request()
        .query(`SELECT SCOPE_IDENTITY() AS DeductionTypeID`);
      lateTypeId = idRes.recordset[0].DeductionTypeID;
    }

    // 2. Fetch all Late attendance records for the period
    const lateRows = await transaction.request()
      .input("month", sql.Int, parseInt(month, 10))
      .input("year",  sql.Int, parseInt(year, 10))
      .query(`SELECT EmployeeID, AttendanceDate FROM Attendance
              WHERE  AttendanceStatus = 'Late'
                AND  MONTH(AttendanceDate) = @month
                AND  YEAR(AttendanceDate)  = @year`);

    let createdCount = 0;

    // 3. Idempotent per-day insert (no OUTPUT needed — just INSERT)
    for (const row of lateRows.recordset) {
      const existing = await transaction.request()
        .input("empId",  sql.Int,  row.EmployeeID)
        .input("typeId", sql.Int,  lateTypeId)
        .input("date",   sql.Date, row.AttendanceDate)
        .query(`SELECT 1 FROM Deductions
                WHERE EmployeeID = @empId AND DeductionTypeID = @typeId AND DeductionDate = @date`);

      if (existing.recordset.length === 0) {
        const dateStr = row.AttendanceDate instanceof Date
          ? row.AttendanceDate.toISOString().slice(0, 10)
          : String(row.AttendanceDate).slice(0, 10);

        await transaction.request()
          .input("empId",  sql.Int,          row.EmployeeID)
          .input("typeId", sql.Int,          lateTypeId)
          .input("amount", sql.Decimal(10,2), parseFloat(amountPerLate))
          .input("date",   sql.Date,          row.AttendanceDate)
          .input("note",   sql.VarChar(500),  `Auto: Late attendance on ${dateStr}`)
          .query(`INSERT INTO Deductions (EmployeeID, DeductionTypeID, Amount, DeductionDate, Note, IsRecurring, DeductionStatus)
                  VALUES (@empId, @typeId, @amount, @date, @note, 0, 'Pending')`);
        createdCount++;
      }
    }

    return { month, year, createdCount, lateCount: lateRows.recordset.length };
  });

  sendSuccess(res, result, "Late penalty run completed");
}));

// ── GET /api/deductions ────────────────────────────────────────────────────────
router.get("/", auth, catchAsync(async (req, res) => {
  const { month, year, employeeId } = req.query;
  const pool    = await getPool();
  const request = pool.request();

  let where = "WHERE 1=1";
  if (month)      { request.input("month", sql.Int, parseInt(month, 10));      where += " AND MONTH(d.DeductionDate) = @month"; }
  if (year)       { request.input("year",  sql.Int, parseInt(year, 10));       where += " AND YEAR(d.DeductionDate)  = @year"; }
  if (employeeId) { request.input("empId", sql.Int, parseInt(employeeId, 10)); where += " AND d.EmployeeID = @empId"; }

  const result = await request.query(`
    SELECT d.DeductionID, d.EmployeeID, e.FullName,
           d.DeductionTypeID, dt.TypeName,
           d.Amount, d.DeductionDate, d.Note,
           ISNULL(d.IsRecurring, 0)            AS IsRecurring,
           ISNULL(d.DeductionStatus, 'Pending') AS Status,
           ISNULL(d.IsWaived, 0)               AS IsWaived,
           d.CreatedAt, d.UpdatedAt
    FROM   Deductions d
    INNER JOIN Employees      e  ON e.EmployeeID       = d.EmployeeID
    INNER JOIN DeductionTypes dt ON dt.DeductionTypeID = d.DeductionTypeID
    ${where}
    ORDER  BY d.DeductionDate DESC, e.FullName
  `);
  sendSuccess(res, result.recordset, "Deductions fetched");
}));

// ── POST /api/deductions ───────────────────────────────────────────────────────
router.post("/", auth, catchAsync(async (req, res) => {
  const data = await service.create(req.body);
  sendSuccess(res, data, "Deduction recorded", 201);
}));

// ── PATCH /api/deductions/:id/accept ──────────────────────────────────────────
router.patch("/:id/accept", auth, catchAsync(async (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (!id) return res.status(400).json({ success: false, message: "Invalid deduction ID" });

  // FIX: OUTPUT inside UPDATE can throw in certain mssql driver/pool states.
  // Use a plain UPDATE + follow-up SELECT instead (same pattern as repository).
  const pool = await getPool();
  await pool.request()
    .input("id", sql.Int, id)
    .query(`UPDATE Deductions
            SET   DeductionStatus = 'Applied',
                  IsWaived        = 0,
                  UpdatedAt       = SYSUTCDATETIME()
            WHERE DeductionID = @id`);

  const check = await pool.request()
    .input("id", sql.Int, id)
    .query(`SELECT DeductionID, DeductionStatus FROM Deductions WHERE DeductionID = @id`);

  if (check.recordset.length === 0)
    return res.status(404).json({ success: false, message: "Deduction not found" });

  sendSuccess(res, check.recordset[0], "Deduction accepted");
}));

// ── PATCH /api/deductions/:id/waive ───────────────────────────────────────────
router.patch("/:id/waive", auth, catchAsync(async (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (!id) return res.status(400).json({ success: false, message: "Invalid deduction ID" });

  const data = await service.waiveDeduction(id);
  sendSuccess(res, data, "Deduction waived");
}));

module.exports = router;
