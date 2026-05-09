/**
 * attendance.routes.js
 * Full CRUD routes for Attendance table (MSSQL / mssql package)
 *
 * Mount:  app.use('/api/attendance', attendanceRouter);
 *
 * Endpoints
 * ─────────────────────────────────────────────────────────────────────────────
 * POST   /api/attendance/mark          — Bulk upsert attendance for a date
 * GET    /api/attendance/history       — Filter by employeeId, from, to
 * GET    /api/attendance/summary       — Monthly status counts per employee
 * GET    /api/attendance/working-days  — Present day count per employee
 */

const express = require("express");
const router  = express.Router();
const sql     = require("mssql"); // npm install mssql
const { getPool } = require("../db");          // your pool helper
const { authenticate } = require("../middleware/auth");

// ── helpers ───────────────────────────────────────────────────────────────────
const VALID_STATUSES = ["Present", "Absent", "Late", "Leave"];

function badRequest(res, msg) {
  return res.status(400).json({ error: msg });
}

// ── POST /api/attendance/mark ─────────────────────────────────────────────────
/**
 * Body:
 *   {
 *     date      : "YYYY-MM-DD",   // required
 *     overwrite : true,            // if true, UPDATE existing rows
 *     entries   : [
 *       { employeeId, status, notes?, lateMarkTime? }
 *     ]
 *   }
 *
 * Uses MERGE so the same endpoint both inserts and updates.
 */
router.post("/mark", authenticate, async (req, res) => {
  const { date, overwrite = false, entries } = req.body;

  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date))
    return badRequest(res, "date must be YYYY-MM-DD");

  if (!Array.isArray(entries) || entries.length === 0)
    return badRequest(res, "entries array is required and must not be empty");

  for (const e of entries) {
    if (!e.employeeId || !e.status)
      return badRequest(res, "Each entry must have employeeId and status");
    if (!VALID_STATUSES.includes(e.status))
      return badRequest(res, `Invalid status "${e.status}". Allowed: ${VALID_STATUSES.join(", ")}`);
  }

  try {
    const pool = await getPool();
    const transaction = new sql.Transaction(pool);
    await transaction.begin();

    try {
      let inserted = 0, updated = 0, skipped = 0;

      for (const entry of entries) {
        const { employeeId, status, notes = "", lateMarkTime = null } = entry;

        // Check if a record already exists for this employee+date
        const check = await transaction.request()
          .input("empId", sql.Int,  employeeId)
          .input("aDate", sql.Date, date)
          .query(`
            SELECT AttendanceID
            FROM   Attendance
            WHERE  EmployeeID     = @empId
              AND  AttendanceDate = @aDate
          `);

        if (check.recordset.length > 0) {
          if (overwrite) {
            await transaction.request()
              .input("status",       sql.VarChar(20),  status)
              .input("notes",        sql.VarChar(500), notes)
              .input("lateMarkTime", sql.VarChar(10),  lateMarkTime)
              .input("updatedAt",    sql.DateTime2,    new Date())
              .input("empId",        sql.Int,          employeeId)
              .input("aDate",        sql.Date,         date)
              .query(`
                UPDATE Attendance
                SET    AttendanceStatus = @status,
                       Notes            = @notes,
                       LateMarkTime     = @lateMarkTime,
                       UpdatedAt        = @updatedAt
                WHERE  EmployeeID     = @empId
                  AND  AttendanceDate = @aDate
              `);
            updated++;
          } else {
            skipped++;
          }
        } else {
          await transaction.request()
            .input("empId",        sql.Int,          employeeId)
            .input("aDate",        sql.Date,         date)
            .input("status",       sql.VarChar(20),  status)
            .input("notes",        sql.VarChar(500), notes)
            .input("lateMarkTime", sql.VarChar(10),  lateMarkTime)
            .query(`
              INSERT INTO Attendance
                (EmployeeID, AttendanceDate, AttendanceStatus, Notes, LateMarkTime)
              VALUES
                (@empId, @aDate, @status, @notes, @lateMarkTime)
            `);
          inserted++;
        }
      }

      await transaction.commit();
      return res.json({ success: true, inserted, updated, skipped });

    } catch (err) {
      await transaction.rollback();
      throw err;
    }

  } catch (err) {
    console.error("POST /attendance/mark error:", err);
    return res.status(500).json({ error: "Failed to mark attendance", detail: err.message });
  }
});

// ── GET /api/attendance/history ───────────────────────────────────────────────
/**
 * Query params: employeeId?, from? (YYYY-MM-DD), to? (YYYY-MM-DD)
 * Returns rows from Attendance joined with Employees.
 */
router.get("/history", authenticate, async (req, res) => {
  const { employeeId, from, to } = req.query;

  try {
    const pool = await getPool();
    const request = pool.request();

    let where = "WHERE 1=1";

    if (employeeId) {
      request.input("empId", sql.Int, parseInt(employeeId, 10));
      where += " AND a.EmployeeID = @empId";
    }
    if (from) {
      request.input("from", sql.Date, from);
      where += " AND a.AttendanceDate >= @from";
    }
    if (to) {
      request.input("to", sql.Date, to);
      where += " AND a.AttendanceDate <= @to";
    }

    const result = await request.query(`
      SELECT
        a.AttendanceID,
        a.EmployeeID,
        e.FullName,
        a.AttendanceDate,
        a.AttendanceStatus,
        a.Notes,
        a.LateMarkTime,
        a.CreatedAt,
        a.UpdatedAt
      FROM   Attendance a
      INNER JOIN Employees e ON e.EmployeeID = a.EmployeeID
      ${where}
      ORDER  BY a.AttendanceDate DESC, e.FullName ASC
    `);

    return res.json(result.recordset);

  } catch (err) {
    console.error("GET /attendance/history error:", err);
    return res.status(500).json({ error: "Failed to fetch attendance history", detail: err.message });
  }
});

// ── GET /api/attendance/summary ───────────────────────────────────────────────
/**
 * Query params: month (1-12), year (YYYY), employeeId?
 * Returns: [{ EmployeeID, FullName, AttendanceStatus, TotalCount }]
 */
router.get("/summary", authenticate, async (req, res) => {
  const { month, year, employeeId } = req.query;

  if (!month || !year)
    return badRequest(res, "month and year are required");

  try {
    const pool = await getPool();
    const request = pool.request()
      .input("month", sql.Int, parseInt(month, 10))
      .input("year",  sql.Int, parseInt(year, 10));

    let empFilter = "";
    if (employeeId) {
      request.input("empId", sql.Int, parseInt(employeeId, 10));
      empFilter = "AND a.EmployeeID = @empId";
    }

    const result = await request.query(`
      SELECT
        e.EmployeeID,
        e.FullName,
        a.AttendanceStatus,
        COUNT(*) AS TotalCount
      FROM   Attendance a
      INNER JOIN Employees e ON e.EmployeeID = a.EmployeeID
      WHERE  MONTH(a.AttendanceDate) = @month
        AND  YEAR(a.AttendanceDate)  = @year
        ${empFilter}
      GROUP  BY e.EmployeeID, e.FullName, a.AttendanceStatus
      ORDER  BY e.FullName, a.AttendanceStatus
    `);

    return res.json(result.recordset);

  } catch (err) {
    console.error("GET /attendance/summary error:", err);
    return res.status(500).json({ error: "Failed to fetch summary", detail: err.message });
  }
});

// ── GET /api/attendance/working-days ─────────────────────────────────────────
/**
 * Query params: month, year, employeeId?
 * Returns: [{ EmployeeID, FullName, WorkingDays }]
 * "Working days" = days marked Present or Late (not Absent/Leave)
 */
router.get("/working-days", authenticate, async (req, res) => {
  const { month, year, employeeId } = req.query;

  if (!month || !year)
    return badRequest(res, "month and year are required");

  try {
    const pool = await getPool();
    const request = pool.request()
      .input("month", sql.Int, parseInt(month, 10))
      .input("year",  sql.Int, parseInt(year, 10));

    let empFilter = "";
    if (employeeId) {
      request.input("empId", sql.Int, parseInt(employeeId, 10));
      empFilter = "AND a.EmployeeID = @empId";
    }

    const result = await request.query(`
      SELECT
        e.EmployeeID,
        e.FullName,
        COUNT(*) AS WorkingDays
      FROM   Attendance a
      INNER JOIN Employees e ON e.EmployeeID = a.EmployeeID
      WHERE  MONTH(a.AttendanceDate) = @month
        AND  YEAR(a.AttendanceDate)  = @year
        AND  a.AttendanceStatus      IN ('Present', 'Late')
        ${empFilter}
      GROUP  BY e.EmployeeID, e.FullName
      ORDER  BY e.FullName
    `);

    return res.json(result.recordset);

  } catch (err) {
    console.error("GET /attendance/working-days error:", err);
    return res.status(500).json({ error: "Failed to fetch working days", detail: err.message });
  }
});

module.exports = router;
