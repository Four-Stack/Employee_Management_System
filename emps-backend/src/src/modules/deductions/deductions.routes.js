/**
 * deductions.routes.js
 * Full CRUD routes for the Deductions table (MSSQL / mssql package)
 *
 * Mount:  app.use('/api/deductions', deductionsRouter);
 *
 * Endpoints
 * ─────────────────────────────────────────────────────────────────────────────
 * GET    /api/deductions/types            — List active DeductionTypes
 * GET    /api/deductions                  — List deductions (filterable)
 * POST   /api/deductions                  — Create a new deduction
 * PATCH  /api/deductions/:id/accept       — Accept (status → Applied)
 * PATCH  /api/deductions/:id/waive        — Waive  (status → Waived)
 * GET    /api/deductions/report           — Aggregated totals per employee+type
 * POST   /api/deductions/run-late-penalty — Auto-create late deductions from attendance
 */

const express = require("express");
const router  = express.Router();
const sql     = require("mssql");
const { getPool } = require("../db");
const { authenticate } = require("../middleware/auth");

function badRequest(res, msg) {
  return res.status(400).json({ error: msg });
}

// ── GET /api/deductions/types ─────────────────────────────────────────────────
router.get("/types", authenticate, async (req, res) => {
  const { includeInactive } = req.query;
  try {
    const pool = await getPool();
    const result = await pool.request()
      .query(`
        SELECT DeductionTypeID, TypeName, IsActive
        FROM   DeductionTypes
        ${includeInactive === "true" ? "" : "WHERE IsActive = 1"}
        ORDER  BY TypeName
      `);
    return res.json(result.recordset);
  } catch (err) {
    console.error("GET /deductions/types error:", err);
    return res.status(500).json({ error: "Failed to fetch deduction types", detail: err.message });
  }
});

// ── GET /api/deductions/report ────────────────────────────────────────────────
/**
 * Query params: month, year, employeeId?
 * Returns aggregated totals: [{ EmployeeID, FullName, TypeName, TotalAmount }]
 */
router.get("/report", authenticate, async (req, res) => {
  const { month, year, employeeId } = req.query;
  if (!month || !year) return badRequest(res, "month and year are required");

  try {
    const pool    = await getPool();
    const request = pool.request()
      .input("month", sql.Int, parseInt(month, 10))
      .input("year",  sql.Int, parseInt(year, 10));

    let empFilter = "";
    if (employeeId) {
      request.input("empId", sql.Int, parseInt(employeeId, 10));
      empFilter = "AND d.EmployeeID = @empId";
    }

    const result = await request.query(`
      SELECT
        e.EmployeeID,
        e.FullName,
        dt.TypeName,
        SUM(d.Amount) AS TotalAmount
      FROM   Deductions d
      INNER JOIN Employees     e  ON e.EmployeeID       = d.EmployeeID
      INNER JOIN DeductionTypes dt ON dt.DeductionTypeID = d.DeductionTypeID
      WHERE  MONTH(d.DeductionDate) = @month
        AND  YEAR(d.DeductionDate)  = @year
        AND  d.DeductionStatus     != 'Waived'
        ${empFilter}
      GROUP  BY e.EmployeeID, e.FullName, dt.TypeName
      ORDER  BY e.FullName, dt.TypeName
    `);
    return res.json(result.recordset);
  } catch (err) {
    console.error("GET /deductions/report error:", err);
    return res.status(500).json({ error: "Failed to fetch report", detail: err.message });
  }
});

// ── GET /api/deductions ───────────────────────────────────────────────────────
/**
 * Query params: month?, year?, employeeId?
 * Returns individual rows with status.
 */
router.get("/", authenticate, async (req, res) => {
  const { month, year, employeeId } = req.query;
  try {
    const pool    = await getPool();
    const request = pool.request();

    let where = "WHERE 1=1";
    if (month) { request.input("month", sql.Int, parseInt(month, 10)); where += " AND MONTH(d.DeductionDate) = @month"; }
    if (year)  { request.input("year",  sql.Int, parseInt(year, 10));  where += " AND YEAR(d.DeductionDate)  = @year"; }
    if (employeeId) { request.input("empId", sql.Int, parseInt(employeeId, 10)); where += " AND d.EmployeeID = @empId"; }

    const result = await request.query(`
      SELECT
        d.DeductionID,
        d.EmployeeID,
        e.FullName,
        d.DeductionTypeID,
        dt.TypeName,
        d.Amount,
        d.DeductionDate,
        d.Note,
        d.IsRecurring,
        d.DeductionStatus AS Status,
        d.IsWaived,
        d.CreatedAt,
        d.UpdatedAt
      FROM   Deductions d
      INNER JOIN Employees      e  ON e.EmployeeID       = d.EmployeeID
      INNER JOIN DeductionTypes dt ON dt.DeductionTypeID = d.DeductionTypeID
      ${where}
      ORDER  BY d.DeductionDate DESC, e.FullName
    `);
    return res.json(result.recordset);
  } catch (err) {
    console.error("GET /deductions error:", err);
    return res.status(500).json({ error: "Failed to fetch deductions", detail: err.message });
  }
});

// ── POST /api/deductions ──────────────────────────────────────────────────────
/**
 * Body: { employeeId, deductionTypeId, amount, deductionDate, note?, isRecurring? }
 */
router.post("/", authenticate, async (req, res) => {
  const {
    employeeId,
    deductionTypeId,
    amount,
    deductionDate,
    note = null,
    isRecurring = false,
  } = req.body;

  if (!employeeId || !deductionTypeId || amount == null || !deductionDate)
    return badRequest(res, "employeeId, deductionTypeId, amount, and deductionDate are required");

  if (Number(amount) < 0)
    return badRequest(res, "amount must be >= 0");

  try {
    const pool = await getPool();
    const result = await pool.request()
      .input("empId",     sql.Int,          parseInt(employeeId, 10))
      .input("typeId",    sql.Int,          parseInt(deductionTypeId, 10))
      .input("amount",    sql.Decimal(10,2), parseFloat(amount))
      .input("date",      sql.Date,          deductionDate)
      .input("note",      sql.VarChar(500),  note)
      .input("recurring", sql.Bit,           isRecurring ? 1 : 0)
      .query(`
        INSERT INTO Deductions
          (EmployeeID, DeductionTypeID, Amount, DeductionDate, Note, IsRecurring, DeductionStatus)
        OUTPUT inserted.*
        VALUES
          (@empId, @typeId, @amount, @date, @note, @recurring, 'Pending')
      `);

    return res.status(201).json(result.recordset[0]);
  } catch (err) {
    console.error("POST /deductions error:", err);
    return res.status(500).json({ error: "Failed to create deduction", detail: err.message });
  }
});

// ── PATCH /api/deductions/:id/accept ─────────────────────────────────────────
router.patch("/:id/accept", authenticate, async (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (!id) return badRequest(res, "Invalid deduction ID");

  try {
    const pool = await getPool();
    const result = await pool.request()
      .input("id",        sql.Int,       id)
      .input("updatedAt", sql.DateTime2, new Date())
      .query(`
        UPDATE Deductions
        SET    DeductionStatus = 'Applied',
               IsWaived        = 0,
               UpdatedAt       = @updatedAt
        OUTPUT inserted.DeductionID, inserted.DeductionStatus
        WHERE  DeductionID = @id
      `);

    if (result.recordset.length === 0)
      return res.status(404).json({ error: "Deduction not found" });

    return res.json({ success: true, ...result.recordset[0] });
  } catch (err) {
    console.error("PATCH /deductions/:id/accept error:", err);
    return res.status(500).json({ error: "Failed to accept deduction", detail: err.message });
  }
});

// ── PATCH /api/deductions/:id/waive ──────────────────────────────────────────
router.patch("/:id/waive", authenticate, async (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (!id) return badRequest(res, "Invalid deduction ID");

  try {
    const pool = await getPool();
    const result = await pool.request()
      .input("id",        sql.Int,       id)
      .input("updatedAt", sql.DateTime2, new Date())
      .query(`
        UPDATE Deductions
        SET    DeductionStatus = 'Waived',
               IsWaived        = 1,
               UpdatedAt       = @updatedAt
        OUTPUT inserted.DeductionID, inserted.DeductionStatus
        WHERE  DeductionID = @id
      `);

    if (result.recordset.length === 0)
      return res.status(404).json({ error: "Deduction not found" });

    return res.json({ success: true, ...result.recordset[0] });
  } catch (err) {
    console.error("PATCH /deductions/:id/waive error:", err);
    return res.status(500).json({ error: "Failed to waive deduction", detail: err.message });
  }
});

// ── POST /api/deductions/run-late-penalty ─────────────────────────────────────
/**
 * Body: { month, year, amountPerLate }
 *
 * Finds all attendance rows with status "Late" in that month+year,
 * finds (or creates) the "Late Penalty" DeductionType,
 * then inserts a Deduction for each employee+date combo that doesn't already exist.
 * Idempotent — won't double-charge.
 */
router.post("/run-late-penalty", authenticate, async (req, res) => {
  const { month, year, amountPerLate = 200 } = req.body;
  if (!month || !year) return badRequest(res, "month and year are required");

  try {
    const pool = await getPool();
    const transaction = new sql.Transaction(pool);
    await transaction.begin();

    try {
      // 1. Ensure "Late Penalty" deduction type exists
      let typeResult = await transaction.request()
        .query(`SELECT DeductionTypeID FROM DeductionTypes WHERE TypeName = 'Late Penalty'`);

      let lateTypeId;
      if (typeResult.recordset.length > 0) {
        lateTypeId = typeResult.recordset[0].DeductionTypeID;
      } else {
        const ins = await transaction.request()
          .query(`INSERT INTO DeductionTypes (TypeName, IsActive) OUTPUT inserted.DeductionTypeID VALUES ('Late Penalty', 1)`);
        lateTypeId = ins.recordset[0].DeductionTypeID;
      }

      // 2. Fetch all Late attendance records for the period
      const lateRows = await transaction.request()
        .input("month", sql.Int, parseInt(month, 10))
        .input("year",  sql.Int, parseInt(year, 10))
        .query(`
          SELECT EmployeeID, AttendanceDate
          FROM   Attendance
          WHERE  AttendanceStatus = 'Late'
            AND  MONTH(AttendanceDate) = @month
            AND  YEAR(AttendanceDate)  = @year
        `);

      let createdCount = 0;

      for (const row of lateRows.recordset) {
        // Check if penalty already exists for this employee+date
        const existing = await transaction.request()
          .input("empId",  sql.Int,  row.EmployeeID)
          .input("typeId", sql.Int,  lateTypeId)
          .input("date",   sql.Date, row.AttendanceDate)
          .query(`
            SELECT 1 FROM Deductions
            WHERE  EmployeeID      = @empId
              AND  DeductionTypeID = @typeId
              AND  DeductionDate   = @date
          `);

        if (existing.recordset.length === 0) {
          await transaction.request()
            .input("empId",  sql.Int,          row.EmployeeID)
            .input("typeId", sql.Int,          lateTypeId)
            .input("amount", sql.Decimal(10,2), parseFloat(amountPerLate))
            .input("date",   sql.Date,          row.AttendanceDate)
            .input("note",   sql.VarChar(500),  `Auto: Late attendance on ${row.AttendanceDate.toISOString?.().slice(0,10) ?? row.AttendanceDate}`)
            .query(`
              INSERT INTO Deductions
                (EmployeeID, DeductionTypeID, Amount, DeductionDate, Note, IsRecurring, DeductionStatus)
              VALUES
                (@empId, @typeId, @amount, @date, @note, 0, 'Pending')
            `);
          createdCount++;
        }
      }

      await transaction.commit();
      return res.json({ success: true, createdCount, lateCount: lateRows.recordset.length });

    } catch (err) {
      await transaction.rollback();
      throw err;
    }
  } catch (err) {
    console.error("POST /deductions/run-late-penalty error:", err);
    return res.status(500).json({ error: "Failed to run late penalty", detail: err.message });
  }
});

module.exports = router;
