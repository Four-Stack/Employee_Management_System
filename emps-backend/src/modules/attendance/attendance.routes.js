const express    = require("express");
const router     = express.Router();
const { sql, getPool, withTransaction } = require("../../config/db");
const catchAsync = require("../../utils/catchAsync");
const { sendSuccess } = require("../../utils/response");
const service    = require("./attendance.service");
const repository = require("./attendance.repository");
const auth       = require("../../middlewares/auth");

const VALID_STATUSES = ["Present", "Absent", "Late", "Leave"];

// ── POST /api/attendance/mark ──────────────────────────────────────────────────
// Enhanced from files3: supports Notes + LateMarkTime per entry, returns inserted/updated/skipped counts
router.post("/mark", auth, catchAsync(async (req, res) => {
  const { date, overwrite = false, entries } = req.body;

  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date))
    return res.status(400).json({ success: false, message: "date must be YYYY-MM-DD" });

  if (!Array.isArray(entries) || entries.length === 0)
    return res.status(400).json({ success: false, message: "entries array is required and must not be empty" });

  for (const e of entries) {
    if (!e.employeeId || !e.status)
      return res.status(400).json({ success: false, message: "Each entry must have employeeId and status" });
    if (!VALID_STATUSES.includes(e.status))
      return res.status(400).json({ success: false, message: `Invalid status "${e.status}". Allowed: ${VALID_STATUSES.join(", ")}` });
  }

  const result = await withTransaction(async (transaction) => {
    let inserted = 0, updated = 0, skipped = 0;

    for (const entry of entries) {
      const { employeeId, status, notes = null, lateMarkTime = null } = entry;

      const check = await transaction.request()
        .input("empId", sql.Int,  employeeId)
        .input("aDate", sql.Date, date)
        .query(`SELECT AttendanceID FROM Attendance WHERE EmployeeID = @empId AND AttendanceDate = @aDate`);

      if (check.recordset.length > 0) {
        if (overwrite) {
          await transaction.request()
            .input("status",       sql.VarChar(20),  status)
            .input("notes",        sql.VarChar(500), notes)
            .input("lateMarkTime", sql.VarChar(10),  lateMarkTime)
            .input("updatedAt",    sql.DateTime2,    new Date())
            .input("empId",        sql.Int,          employeeId)
            .input("aDate",        sql.Date,         date)
            .query(`UPDATE Attendance
                    SET AttendanceStatus = @status,
                        Notes            = @notes,
                        LateMarkTime     = @lateMarkTime,
                        UpdatedAt        = @updatedAt
                    WHERE EmployeeID = @empId AND AttendanceDate = @aDate`);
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
          .query(`INSERT INTO Attendance (EmployeeID, AttendanceDate, AttendanceStatus, Notes, LateMarkTime)
                  VALUES (@empId, @aDate, @status, @notes, @lateMarkTime)`);
        inserted++;
      }
    }

    return { date, inserted, updated, skipped, totalEntries: entries.length };
  });

  sendSuccess(res, result, "Attendance marked", 201);
}));

// ── GET /api/attendance/history ────────────────────────────────────────────────
// Enhanced from files3: returns Notes + LateMarkTime columns
router.get("/history", auth, catchAsync(async (req, res) => {
  const { employeeId, from, to } = req.query;

  const pool    = await getPool();
  const request = pool.request();
  let where = "WHERE 1=1";

  if (employeeId) { request.input("empId", sql.Int,  parseInt(employeeId, 10)); where += " AND a.EmployeeID = @empId"; }
  if (from)       { request.input("from",  sql.Date, from); where += " AND a.AttendanceDate >= @from"; }
  if (to)         { request.input("to",    sql.Date, to);   where += " AND a.AttendanceDate <= @to"; }

  const result = await request.query(`
    SELECT a.AttendanceID, a.EmployeeID, e.FullName,
           a.AttendanceDate, a.AttendanceStatus,
           a.Notes, a.LateMarkTime,
           a.CreatedAt, a.UpdatedAt
    FROM   Attendance a
    INNER JOIN Employees e ON e.EmployeeID = a.EmployeeID
    ${where}
    ORDER  BY a.AttendanceDate DESC, e.FullName ASC
  `);

  sendSuccess(res, result.recordset, "Attendance history fetched");
}));

// ── GET /api/attendance/summary ────────────────────────────────────────────────
// Monthly status counts per employee; optional employeeId filter added from files3
router.get("/summary", auth, catchAsync(async (req, res) => {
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
    empFilter = "AND a.EmployeeID = @empId";
  }

  const result = await request.query(`
    SELECT e.EmployeeID, e.FullName, a.AttendanceStatus,
           COUNT(*) AS TotalCount
    FROM   Attendance a
    INNER JOIN Employees e ON e.EmployeeID = a.EmployeeID
    WHERE  MONTH(a.AttendanceDate) = @month
      AND  YEAR(a.AttendanceDate)  = @year
      ${empFilter}
    GROUP  BY e.EmployeeID, e.FullName, a.AttendanceStatus
    ORDER  BY e.FullName, a.AttendanceStatus
  `);

  sendSuccess(res, result.recordset, "Attendance monthly summary fetched");
}));

// ── GET /api/attendance/working-days ──────────────────────────────────────────
// Present+Late count (files3 adds Late to working days; original only counted Present)
router.get("/working-days", auth, catchAsync(async (req, res) => {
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
    empFilter = "AND a.EmployeeID = @empId";
  }

  const result = await request.query(`
    SELECT e.EmployeeID, e.FullName, COUNT(*) AS WorkingDays
    FROM   Attendance a
    INNER JOIN Employees e ON e.EmployeeID = a.EmployeeID
    WHERE  MONTH(a.AttendanceDate) = @month
      AND  YEAR(a.AttendanceDate)  = @year
      AND  a.AttendanceStatus IN ('Present', 'Late')
      ${empFilter}
    GROUP  BY e.EmployeeID, e.FullName
    ORDER  BY e.FullName
  `);

  sendSuccess(res, result.recordset, "Working days fetched");
}));

// ── POST /api/attendance/review-request ────────────────────────────────────────
// Employee files an attendance correction request
router.post("/review-request", auth, catchAsync(async (req, res) => {
  const { attendanceDate, requestedStatus, reason } = req.body;
  const employeeId = req.user.employeeId;

  if (!employeeId) {
    return res.status(403).json({ success: false, message: "Employee profile not linked to account" });
  }
  if (!attendanceDate || !/^\d{4}-\d{2}-\d{2}$/.test(attendanceDate)) {
    return res.status(400).json({ success: false, message: "attendanceDate must be YYYY-MM-DD" });
  }
  const VALID = ["Present", "Absent", "Late", "Leave"];
  if (!requestedStatus || !VALID.includes(requestedStatus)) {
    return res.status(400).json({ success: false, message: `requestedStatus must be one of: ${VALID.join(", ")}` });
  }
  if (!reason || reason.trim().length < 5) {
    return res.status(400).json({ success: false, message: "reason is required (min 5 chars)" });
  }

  const pool = await getPool();

  // Get current attendance record
  const existing = await pool.request()
    .input("empId", sql.Int, employeeId)
    .input("aDate", sql.Date, attendanceDate)
    .query(`SELECT AttendanceStatus FROM Attendance WHERE EmployeeID = @empId AND AttendanceDate = @aDate`);

  const currentStatus = existing.recordset[0]?.AttendanceStatus || "Not Marked";

  // Check for duplicate pending review
  const dupCheck = await pool.request()
    .input("empId", sql.Int, employeeId)
    .input("aDate", sql.Date, attendanceDate)
    .query(`SELECT ReviewID FROM AttendanceReviews WHERE EmployeeID = @empId AND AttendanceDate = @aDate AND ReviewStatus = 'Pending'`);

  if (dupCheck.recordset.length > 0) {
    return res.status(409).json({ success: false, message: "A pending review request already exists for this date" });
  }

  const result = await pool.request()
    .input("empId",          sql.Int,          employeeId)
    .input("aDate",          sql.Date,         attendanceDate)
    .input("currentStatus",  sql.VarChar(20),  currentStatus)
    .input("reqStatus",      sql.VarChar(20),  requestedStatus)
    .input("reason",         sql.VarChar(500), reason.trim())
    .query(`
      INSERT INTO AttendanceReviews (EmployeeID, AttendanceDate, CurrentStatus, RequestedStatus, Reason)
      OUTPUT INSERTED.ReviewID, INSERTED.EmployeeID, INSERTED.AttendanceDate,
             INSERTED.CurrentStatus, INSERTED.RequestedStatus, INSERTED.Reason,
             INSERTED.ReviewStatus, INSERTED.CreatedAt
      VALUES (@empId, @aDate, @currentStatus, @reqStatus, @reason)
    `);

  sendSuccess(res, result.recordset[0], "Attendance review request submitted", 201);
}));

// ── GET /api/attendance/review-requests ────────────────────────────────────────
// Employee: their own; HR/Admin: all
router.get("/review-requests", auth, catchAsync(async (req, res) => {
  const pool = await getPool();
  const request = pool.request();
  let where = "WHERE 1=1";

  if (req.user.role === "Employee") {
    if (!req.user.employeeId) {
      return res.status(403).json({ success: false, message: "Employee profile not linked" });
    }
    request.input("empId", sql.Int, req.user.employeeId);
    where += " AND ar.EmployeeID = @empId";
  } else if (req.query.employeeId) {
    request.input("empId", sql.Int, parseInt(req.query.employeeId, 10));
    where += " AND ar.EmployeeID = @empId";
  }

  if (req.query.status) {
    request.input("status", sql.VarChar(20), req.query.status);
    where += " AND ar.ReviewStatus = @status";
  }

  const result = await request.query(`
    SELECT ar.ReviewID, ar.EmployeeID, e.FullName,
           ar.AttendanceDate, ar.CurrentStatus, ar.RequestedStatus,
           ar.Reason, ar.ReviewStatus, ar.ReviewedBy, ar.ReviewedAt, ar.CreatedAt
    FROM AttendanceReviews ar
    INNER JOIN Employees e ON e.EmployeeID = ar.EmployeeID
    ${where}
    ORDER BY ar.CreatedAt DESC
  `);

  sendSuccess(res, result.recordset, "Attendance review requests fetched");
}));

module.exports = router;
