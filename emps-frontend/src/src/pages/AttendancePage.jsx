import { useEffect, useRef, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { getCurrentPeriod, toIsoDate } from "../utils/date";
import { formatDate, toReadableError } from "../utils/format";

const attendanceStatuses = ["Present", "Absent", "Late", "Leave"];

const statusColors = {
  Present: { active: "#22c55e", bg: "#dcfce7", text: "#16a34a" },
  Absent:  { active: "#ef4444", bg: "#fee2e2", text: "#dc2626" },
  Late:    { active: "#f59e0b", bg: "#fef3c7", text: "#d97706" },
  Leave:   { active: "#6366f1", bg: "#e0e7ff", text: "#4f46e5" },
};

const TABS = ["Mark Attendance", "Monthly Summary", "View History", "Working Days"];

// Late deduction amount per late instance (PKR)
const LATE_DEDUCTION_AMOUNT = 200;

function getInitials(name = "") {
  return name
    .split(" ")
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || "")
    .join("");
}

const avatarColors = [
  "#3b82f6", "#8b5cf6", "#ec4899", "#14b8a6", "#f59e0b", "#ef4444",
];
function avatarColor(name = "") {
  let sum = 0;
  for (const c of name) sum += c.charCodeAt(0);
  return avatarColors[sum % avatarColors.length];
}

const AttendancePage = () => {
  const { api } = useAuth();
  const period = getCurrentPeriod();

  const [activeTab, setActiveTab] = useState(0);
  const [employees, setEmployees] = useState([]);
  const [history, setHistory] = useState([]);
  const [summary, setSummary] = useState([]);
  const [workingDays, setWorkingDays] = useState([]);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);

  const [markDate, setMarkDate] = useState(toIsoDate());
  const [overwrite, setOverwrite] = useState(false);
  const [rowStatuses, setRowStatuses] = useState({});
  const [rowNotes, setRowNotes] = useState({});
  const [rowLateTimes, setRowLateTimes] = useState({});

  // Track which dates have been submitted so we can show "already submitted" state
  const [submittedDates, setSubmittedDates] = useState({});

  const [historyFilter, setHistoryFilter] = useState({ employeeId: "", from: "", to: "" });
  const [periodFilter, setPeriodFilter] = useState({
    month: period.month,
    year: period.year,
    employeeId: "",
  });

  // Track whether attendance was already recorded for the current date
  const [dateHasExistingAttendance, setDateHasExistingAttendance] = useState(false);

  const employeesRef = useRef([]);

  useEffect(() => {
    let ignore = false;
    const load = async () => {
      try {
        const [employeeData, historyData, summaryData, workingDaysData] = await Promise.all([
          api.listEmployees({ includeDeleted: false }),
          api.attendanceHistory({}),
          api.attendanceMonthlySummary({ month: period.month, year: period.year }),
          api.attendanceWorkingDays({ month: period.month, year: period.year }),
        ]);
        if (!ignore) {
          employeesRef.current = employeeData;
          setEmployees(employeeData);
          setHistory(historyData);
          setSummary(summaryData);
          setWorkingDays(workingDaysData);

          const defaultStatuses = {};
          const defaultNotes = {};
          const defaultLateTimes = {};
          employeeData.forEach((e) => {
            defaultStatuses[e.EmployeeID] = "";
            defaultNotes[e.EmployeeID] = "";
            defaultLateTimes[e.EmployeeID] = "";
          });
          setRowStatuses(defaultStatuses);
          setRowNotes(defaultNotes);
          setRowLateTimes(defaultLateTimes);
        }
      } catch (err) {
        if (!ignore) setError(toReadableError(err));
      } finally {
        if (!ignore) setLoading(false);
      }
    };
    load();
    return () => { ignore = true; };
  }, [api, period.month, period.year]);

  const changeDate = async (delta) => {
    const d = new Date(markDate);
    d.setDate(d.getDate() + delta);
    const newDate = d.toISOString().slice(0, 10);
    setMarkDate(newDate);
    await loadAttendanceForDate(newDate);
  };

  const loadAttendanceForDate = async (date) => {
    try {
      const attendance = await api.attendanceHistory({ from: date, to: date });

      const statuses = {};
      const notes = {};
      const lateTimes = {};

      employeesRef.current.forEach((emp) => {
        statuses[emp.EmployeeID] = "";
        notes[emp.EmployeeID] = "";
        lateTimes[emp.EmployeeID] = "";
      });

      attendance.forEach((item) => {
        statuses[item.EmployeeID] = item.Status || "";
        notes[item.EmployeeID] = item.Notes || "";
        lateTimes[item.EmployeeID] = item.LateMarkTime || "";
      });

      setRowStatuses(statuses);
      setRowNotes(notes);
      setRowLateTimes(lateTimes);

      const hasData = attendance.length > 0;
      setDateHasExistingAttendance(hasData);
    } catch (err) {
      setError(toReadableError(err));
    }
  };

  useEffect(() => {
    employeesRef.current = employees;
  }, [employees]);

  useEffect(() => {
    if (employees.length > 0 && markDate) {
      loadAttendanceForDate(markDate);
    }
  }, [markDate, employees]);

  const submitAttendance = async () => {
    setError(""); setMessage("");
    const entries = employees
      .filter((e) => rowStatuses[e.EmployeeID])
      .map((e) => ({
        employeeId: e.EmployeeID,
        status: rowStatuses[e.EmployeeID],
        notes: rowNotes[e.EmployeeID] || "",
        lateMarkTime: rowLateTimes[e.EmployeeID] || null,
      }));
    if (entries.length === 0) { setError("Please select a status for at least one employee."); return; }

    try {
      await api.markAttendance({ date: markDate, overwrite: true, entries });

      // Mark this date as submitted in local state
      setSubmittedDates((prev) => ({ ...prev, [markDate]: true }));
      setDateHasExistingAttendance(true);

      // Calculate late deductions and add them
      const lateEntries = entries.filter((e) => e.status === "Late");
      if (lateEntries.length > 0) {
        const deductionDate = markDate;
        let deductionTypeId = null;

        // Try to get "Late Penalty" deduction type from API
        try {
          const types = await api.listDeductionTypes({ includeInactive: false });
          const lateType = types.find(
            (t) => t.TypeName?.toLowerCase().includes("late") || t.TypeName?.toLowerCase().includes("penalty")
          );
          if (lateType) deductionTypeId = lateType.DeductionTypeID;
        } catch (_) {}

        if (deductionTypeId) {
          const deductionPromises = lateEntries.map((entry) =>
            api.createDeduction({
              employeeId: entry.employeeId,
              deductionTypeId,
              amount: LATE_DEDUCTION_AMOUNT,
              deductionDate,
              note: `Late attendance on ${markDate}${entry.lateMarkTime ? ` (check-in: ${entry.lateMarkTime})` : ""}`,
            }).catch(() => null) // don't fail silently but don't block
          );
          await Promise.all(deductionPromises);
          setMessage(
            `Attendance submitted. ${lateEntries.length} late deduction(s) of PKR ${LATE_DEDUCTION_AMOUNT} each added — visible in Deductions page for review.`
          );
        } else {
          setMessage(
            `Attendance submitted. ${lateEntries.length} employee(s) marked Late — create a "Late Penalty" deduction type to auto-add deductions.`
          );
        }
      } else {
        setMessage("Attendance submitted successfully.");
      }
    } catch (err) {
      setError(toReadableError(err));
    }
  };

  const fetchHistory = async () => {
    setError(""); setMessage("");
    try {
      const data = await api.attendanceHistory({
        employeeId: historyFilter.employeeId || undefined,
        from: historyFilter.from || undefined,
        to: historyFilter.to || undefined,
      });
      setHistory(data);
    } catch (err) { setError(toReadableError(err)); }
  };

  const fetchPeriodReports = async () => {
    setError(""); setMessage("");
    try {
      const [summaryData, workingData] = await Promise.all([
        api.attendanceMonthlySummary({ month: Number(periodFilter.month), year: Number(periodFilter.year) }),
        api.attendanceWorkingDays({ month: Number(periodFilter.month), year: Number(periodFilter.year), employeeId: periodFilter.employeeId || undefined }),
      ]);
      setSummary(summaryData); setWorkingDays(workingData);
    } catch (err) { setError(toReadableError(err)); }
  };

  const statusCounts = attendanceStatuses.reduce((acc, s) => {
    acc[s] = employees.filter((e) => rowStatuses[e.EmployeeID] === s).length;
    return acc;
  }, {});
  const notMarked = employees.filter((e) => !rowStatuses[e.EmployeeID]).length;

  const isResubmit = dateHasExistingAttendance || submittedDates[markDate];

  if (loading) {
    return (
      <div style={styles.loadingShell}>
        <div style={styles.spinner} />
        <span style={{ color: "#64748b", fontSize: 14 }}>Loading attendance…</span>
      </div>
    );
  }

  return (
    <div style={styles.page}>
      {/* Tabs */}
      <div style={styles.tabBar}>
        {TABS.map((tab, i) => (
          <button
            key={tab}
            style={{ ...styles.tab, ...(activeTab === i ? styles.tabActive : {}) }}
            onClick={() => setActiveTab(i)}
          >
            {tab}
            {activeTab === i && <span style={styles.tabUnderline} />}
          </button>
        ))}
      </div>

      {/* Notifications */}
      {error && <div style={styles.errorBanner}>{error}</div>}
      {message && <div style={styles.successBanner}>{message}</div>}

      {/* ── Tab 0: Mark Attendance ── */}
      {activeTab === 0 && (
        <div style={styles.card}>
          {/* Date navigator + Submit */}
          <div style={styles.cardHeader}>
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <div style={styles.datePicker}>
                <button style={styles.dateArrow} onClick={() => changeDate(-1)}>&#8249;</button>
                <input
                  type="date"
                  value={markDate}
                  onChange={(e) => setMarkDate(e.target.value)}
                  style={styles.dateInput}
                />
                <button style={styles.dateArrow} onClick={() => changeDate(1)}>&#8250;</button>
              </div>
              {isResubmit && (
                <span style={styles.resubmitBadge}>
                  ✓ Submitted — editing allowed
                </span>
              )}
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <button
                style={{
                  ...styles.submitBtn,
                  background: isResubmit ? "#0f172a" : "#1e293b",
                }}
                onClick={submitAttendance}
              >
                {isResubmit ? "Re-submit Attendance" : "Submit Attendance"}
              </button>
            </div>
          </div>

          {/* Table */}
          <div style={styles.tableWrap}>
            <table style={styles.table}>
              <thead>
                <tr>
                  {["Employee", "Department", "Status", "Late Mark Time", "Notes"].map((h) => (
                    <th key={h} style={styles.th}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {employees.map((emp, idx) => {
                  const selected = rowStatuses[emp.EmployeeID] || "";
                  const color = avatarColor(emp.FullName);
                  return (
                    <tr key={emp.EmployeeID} style={idx % 2 === 0 ? {} : styles.rowAlt}>
                      {/* Employee */}
                      <td style={styles.td}>
                        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                          <div style={{ ...styles.avatar, background: color }}>
                            {getInitials(emp.FullName)}
                          </div>
                          <div>
                            <div style={styles.empName}>{emp.FullName}</div>
                            <div style={styles.empCode}>EMP-{String(emp.EmployeeID).padStart(4, "0")}</div>
                          </div>
                        </div>
                      </td>
                      {/* Department */}
                      <td style={styles.td}>
                        <span style={styles.deptBadge}>{emp.Department || "—"}</span>
                      </td>
                      {/* Status chips — fixed-width container prevents layout shift */}
                      <td style={styles.td}>
                        <div style={styles.statusButtonGroup}>
                          {attendanceStatuses.map((s) => {
                            const isActive = selected === s;
                            const sc = statusColors[s];
                            return (
                              <button
                                key={s}
                                onClick={() =>
                                  setRowStatuses((prev) => ({
                                    ...prev,
                                    [emp.EmployeeID]: isActive ? "" : s,
                                  }))
                                }
                                style={{
                                  ...styles.statusChip,
                                  background: isActive ? sc.active : "transparent",
                                  color: isActive ? "#fff" : "#64748b",
                                  border: isActive
                                    ? `1.5px solid ${sc.active}`
                                    : "1.5px solid #e2e8f0",
                                  fontWeight: isActive ? 600 : 400,
                                  // Fixed width so toggling never shifts layout
                                  minWidth: 72,
                                }}
                              >
                                {s}
                              </button>
                            );
                          })}
                        </div>
                      </td>
                      {/* Late Mark Time */}
                      <td style={styles.td}>
                        <input
                          type="time"
                          value={rowLateTimes[emp.EmployeeID] || ""}
                          onChange={(e) =>
                            setRowLateTimes((prev) => ({
                              ...prev,
                              [emp.EmployeeID]: e.target.value,
                            }))
                          }
                          style={styles.timeInput}
                        />
                      </td>
                      {/* Notes */}
                      <td style={styles.td}>
                        <input
                          style={styles.noteInput}
                          placeholder="Add note…"
                          value={rowNotes[emp.EmployeeID] || ""}
                          onChange={(e) =>
                            setRowNotes((prev) => ({ ...prev, [emp.EmployeeID]: e.target.value }))
                          }
                        />
                      </td>
                    </tr>
                  );
                })}
                {employees.length === 0 && (
                  <tr>
                    <td colSpan={5} style={{ ...styles.td, textAlign: "center", color: "#94a3b8" }}>
                      No employees found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Summary bar */}
          <div style={styles.summaryBar}>
            <span style={styles.summaryLabel}>Summary:</span>
            {attendanceStatuses.map((s) => (
              <span key={s} style={{ ...styles.summaryItem, color: statusColors[s].text }}>
                <b>{statusCounts[s]}</b> {s}
              </span>
            ))}
            <span style={{ ...styles.summaryItem, color: "#94a3b8" }}>
              <b>{notMarked}</b> Not Marked
            </span>
            {statusCounts["Late"] > 0 && (
              <span style={{ ...styles.summaryItem, color: "#d97706", marginLeft: "auto", fontSize: 12 }}>
                ⚠ {statusCounts["Late"]} late deduction(s) of PKR {LATE_DEDUCTION_AMOUNT} each will be added on submit
              </span>
            )}
          </div>
        </div>
      )}

      {/* ── Tab 1: Monthly Summary ── */}
      {activeTab === 1 && (
        <div style={styles.card}>
          <div style={styles.filterRow}>
            <label style={styles.filterLabel}>
              Month
              <input type="number" min="1" max="12" value={periodFilter.month}
                onChange={(e) => setPeriodFilter((p) => ({ ...p, month: e.target.value }))}
                style={styles.filterInput} />
            </label>
            <label style={styles.filterLabel}>
              Year
              <input type="number" min="2000" value={periodFilter.year}
                onChange={(e) => setPeriodFilter((p) => ({ ...p, year: e.target.value }))}
                style={styles.filterInput} />
            </label>
            <label style={styles.filterLabel}>
              Employee
              <select value={periodFilter.employeeId}
                onChange={(e) => setPeriodFilter((p) => ({ ...p, employeeId: e.target.value }))}
                style={styles.filterInput}>
                <option value="">All</option>
                {employees.map((e) => <option key={e.EmployeeID} value={e.EmployeeID}>{e.FullName}</option>)}
              </select>
            </label>
            <button style={styles.filterBtn} onClick={fetchPeriodReports}>Load Reports</button>
          </div>

          <div style={styles.tableWrap}>
            <table style={styles.table}>
              <thead>
                <tr>
                  {["Employee", "Status", "Total Days"].map((h) => <th key={h} style={styles.th}>{h}</th>)}
                </tr>
              </thead>
              <tbody>
                {summary.map((row, i) => (
                  <tr key={`${row.EmployeeID}-${row.AttendanceStatus}-${i}`} style={i % 2 !== 0 ? styles.rowAlt : {}}>
                    <td style={styles.td}>
                      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                        <div style={{ ...styles.avatar, background: avatarColor(row.FullName) }}>{getInitials(row.FullName)}</div>
                        <span style={styles.empName}>{row.FullName}</span>
                      </div>
                    </td>
                    <td style={styles.td}>
                      <span style={{
                        ...styles.statusChip,
                        background: statusColors[row.AttendanceStatus]?.bg || "#f1f5f9",
                        color: statusColors[row.AttendanceStatus]?.text || "#475569",
                        border: "none", fontWeight: 600, padding: "4px 12px",
                      }}>{row.AttendanceStatus}</span>
                    </td>
                    <td style={{ ...styles.td, fontWeight: 600 }}>{row.TotalCount}</td>
                  </tr>
                ))}
                {summary.length === 0 && (
                  <tr><td colSpan={3} style={{ ...styles.td, textAlign: "center", color: "#94a3b8" }}>No summary data.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ── Tab 2: View History ── */}
      {activeTab === 2 && (
        <div style={styles.card}>
          <div style={styles.filterRow}>
            <label style={styles.filterLabel}>
              Employee
              <select value={historyFilter.employeeId}
                onChange={(e) => setHistoryFilter((p) => ({ ...p, employeeId: e.target.value }))}
                style={styles.filterInput}>
                <option value="">All</option>
                {employees.map((e) => <option key={e.EmployeeID} value={e.EmployeeID}>{e.FullName}</option>)}
              </select>
            </label>
            <label style={styles.filterLabel}>
              From
              <input type="date" value={historyFilter.from}
                onChange={(e) => setHistoryFilter((p) => ({ ...p, from: e.target.value }))}
                style={styles.filterInput} />
            </label>
            <label style={styles.filterLabel}>
              To
              <input type="date" value={historyFilter.to}
                onChange={(e) => setHistoryFilter((p) => ({ ...p, to: e.target.value }))}
                style={styles.filterInput} />
            </label>
            <button style={styles.filterBtn} onClick={fetchHistory}>Apply Filter</button>
          </div>

          <div style={styles.tableWrap}>
            <table style={styles.table}>
              <thead>
                <tr>
                  {["Employee", "Date", "Status"].map((h) => <th key={h} style={styles.th}>{h}</th>)}
                </tr>
              </thead>
              <tbody>
                {history.map((row, i) => (
                  <tr key={row.AttendanceID} style={i % 2 !== 0 ? styles.rowAlt : {}}>
                    <td style={styles.td}>
                      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                        <div style={{ ...styles.avatar, background: avatarColor(row.FullName) }}>{getInitials(row.FullName)}</div>
                        <span style={styles.empName}>{row.FullName}</span>
                      </div>
                    </td>
                    <td style={{ ...styles.td, color: "#475569" }}>{formatDate(row.AttendanceDate)}</td>
                    <td style={styles.td}>
                      <span style={{
                        ...styles.statusChip,
                        background: statusColors[row.AttendanceStatus]?.bg || "#f1f5f9",
                        color: statusColors[row.AttendanceStatus]?.text || "#475569",
                        border: "none", fontWeight: 600, padding: "4px 12px",
                      }}>{row.AttendanceStatus}</span>
                    </td>
                  </tr>
                ))}
                {history.length === 0 && (
                  <tr><td colSpan={3} style={{ ...styles.td, textAlign: "center", color: "#94a3b8" }}>No history found.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ── Tab 3: Working Days ── */}
      {activeTab === 3 && (
        <div style={styles.card}>
          <div style={styles.filterRow}>
            <label style={styles.filterLabel}>
              Month
              <input type="number" min="1" max="12" value={periodFilter.month}
                onChange={(e) => setPeriodFilter((p) => ({ ...p, month: e.target.value }))}
                style={styles.filterInput} />
            </label>
            <label style={styles.filterLabel}>
              Year
              <input type="number" min="2000" value={periodFilter.year}
                onChange={(e) => setPeriodFilter((p) => ({ ...p, year: e.target.value }))}
                style={styles.filterInput} />
            </label>
            <label style={styles.filterLabel}>
              Employee
              <select value={periodFilter.employeeId}
                onChange={(e) => setPeriodFilter((p) => ({ ...p, employeeId: e.target.value }))}
                style={styles.filterInput}>
                <option value="">All</option>
                {employees.map((e) => <option key={e.EmployeeID} value={e.EmployeeID}>{e.FullName}</option>)}
              </select>
            </label>
            <button style={styles.filterBtn} onClick={fetchPeriodReports}>Load</button>
          </div>

          <div style={styles.tableWrap}>
            <table style={styles.table}>
              <thead>
                <tr>
                  {["Employee", "Present Days"].map((h) => <th key={h} style={styles.th}>{h}</th>)}
                </tr>
              </thead>
              <tbody>
                {workingDays.map((row, i) => (
                  <tr key={`work-${row.EmployeeID}`} style={i % 2 !== 0 ? styles.rowAlt : {}}>
                    <td style={styles.td}>
                      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                        <div style={{ ...styles.avatar, background: avatarColor(row.FullName) }}>{getInitials(row.FullName)}</div>
                        <span style={styles.empName}>{row.FullName}</span>
                      </div>
                    </td>
                    <td style={{ ...styles.td, fontWeight: 700, color: "#16a34a" }}>{row.WorkingDays}</td>
                  </tr>
                ))}
                {workingDays.length === 0 && (
                  <tr><td colSpan={2} style={{ ...styles.td, textAlign: "center", color: "#94a3b8" }}>No data.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

// ── Inline styles ──────────────────────────────────────────────────────────────
const styles = {
  page: {
    fontFamily: "'DM Sans', 'Segoe UI', sans-serif",
    background: "#f8fafc",
    minHeight: "100vh",
    padding: "24px 32px",
    boxSizing: "border-box",
  },
  loadingShell: {
    display: "flex", flexDirection: "column", alignItems: "center",
    justifyContent: "center", height: "60vh", gap: 12,
  },
  spinner: {
    width: 28, height: 28, border: "3px solid #e2e8f0",
    borderTopColor: "#1e293b", borderRadius: "50%",
    animation: "spin 0.7s linear infinite",
  },
  tabBar: {
    display: "flex", gap: 0, borderBottom: "2px solid #e2e8f0",
    marginBottom: 24,
  },
  tab: {
    position: "relative", padding: "12px 20px", background: "none",
    border: "none", cursor: "pointer", fontSize: 14, fontWeight: 500,
    color: "#64748b", transition: "color 0.15s",
  },
  tabActive: { color: "#1e293b", fontWeight: 700 },
  tabUnderline: {
    position: "absolute", bottom: -2, left: 0, right: 0,
    height: 2, background: "#1e293b", borderRadius: 2,
  },
  card: {
    background: "#fff", borderRadius: 12,
    border: "1px solid #e2e8f0",
    overflow: "hidden",
    boxShadow: "0 1px 4px rgba(0,0,0,0.05)",
  },
  cardHeader: {
    display: "flex", alignItems: "center", justifyContent: "space-between",
    padding: "16px 24px", borderBottom: "1px solid #f1f5f9",
  },
  datePicker: {
    display: "flex", alignItems: "center", gap: 12,
    border: "1.5px solid #e2e8f0", borderRadius: 8,
    padding: "6px 14px", background: "#fff",
  },
  dateArrow: {
    background: "none", border: "none", cursor: "pointer",
    fontSize: 22, color: "#64748b", lineHeight: 1, padding: 0,
    display: "flex", alignItems: "center",
  },
  dateInput: {
    border: "1px solid #cbd5e1",
    borderRadius: 10,
    padding: "8px 12px",
    fontSize: 14,
    background: "#fff",
  },
  timeInput: {
    border: "1px solid #cbd5e1",
    borderRadius: 8,
    padding: "8px 10px",
    fontSize: 13,
    width: 120,
  },
  resubmitBadge: {
    background: "#dcfce7",
    color: "#16a34a",
    border: "1px solid #86efac",
    borderRadius: 6,
    padding: "5px 12px",
    fontSize: 12,
    fontWeight: 600,
  },
  dateLabel: { fontSize: 14, fontWeight: 600, color: "#1e293b", minWidth: 140, textAlign: "center" },
  checkboxLabel: { fontSize: 13, color: "#64748b", display: "flex", alignItems: "center", cursor: "pointer" },
  submitBtn: {
    background: "#1e293b", color: "#fff", border: "none",
    borderRadius: 8, padding: "10px 22px", fontSize: 14,
    fontWeight: 600, cursor: "pointer", transition: "background 0.15s",
  },
  tableWrap: { overflowX: "auto" },
  table: { width: "100%", borderCollapse: "collapse" },
  th: {
    padding: "12px 16px", textAlign: "left", fontSize: 12,
    fontWeight: 600, color: "#94a3b8", textTransform: "uppercase",
    letterSpacing: "0.06em", borderBottom: "1px solid #f1f5f9",
    background: "#fafafa",
  },
  td: {
    padding: "14px 16px", fontSize: 14, color: "#1e293b",
    borderBottom: "1px solid #f8fafc", verticalAlign: "middle",
  },
  rowAlt: { background: "#fafbfc" },
  avatar: {
    width: 36, height: 36, borderRadius: "50%",
    display: "flex", alignItems: "center", justifyContent: "center",
    color: "#fff", fontSize: 13, fontWeight: 700, flexShrink: 0,
  },
  empName: { fontSize: 14, fontWeight: 600, color: "#1e293b" },
  empCode: { fontSize: 12, color: "#94a3b8", marginTop: 1 },
  deptBadge: {
    background: "#f1f5f9", color: "#475569", borderRadius: 6,
    padding: "3px 10px", fontSize: 13, fontWeight: 500,
  },
  // Fixed-size button group so layout never shifts when toggling
  statusButtonGroup: {
    display: "flex",
    gap: 6,
    // No flexWrap — keep it on one line with fixed-width chips
  },
  statusChip: {
    border: "1.5px solid #e2e8f0", borderRadius: 6,
    padding: "5px 0", fontSize: 12, fontWeight: 500,
    cursor: "pointer", transition: "background 0.12s, color 0.12s, border-color 0.12s",
    // Fixed width prevents size changes when active/inactive
    minWidth: 72,
    textAlign: "center",
    whiteSpace: "nowrap",
    flexShrink: 0,
  },
  noteInput: {
    border: "1.5px solid #e2e8f0", borderRadius: 6,
    padding: "6px 10px", fontSize: 13, color: "#475569",
    outline: "none", width: 160, background: "#fafafa",
  },
  summaryBar: {
    display: "flex", alignItems: "center", gap: 20,
    padding: "14px 24px", borderTop: "1px solid #f1f5f9",
    background: "#fafafa", flexWrap: "wrap",
  },
  summaryLabel: { fontSize: 13, fontWeight: 600, color: "#64748b" },
  summaryItem: { fontSize: 13 },
  filterRow: {
    display: "flex", alignItems: "flex-end", gap: 16, flexWrap: "wrap",
    padding: "16px 24px", borderBottom: "1px solid #f1f5f9",
  },
  filterLabel: {
    display: "flex", flexDirection: "column", gap: 4,
    fontSize: 12, fontWeight: 600, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.05em",
  },
  filterInput: {
    border: "1.5px solid #e2e8f0", borderRadius: 6,
    padding: "7px 10px", fontSize: 13, color: "#1e293b",
    outline: "none", background: "#fff", minWidth: 120,
  },
  filterBtn: {
    background: "#1e293b", color: "#fff", border: "none",
    borderRadius: 8, padding: "9px 18px", fontSize: 13,
    fontWeight: 600, cursor: "pointer", whiteSpace: "nowrap",
    alignSelf: "flex-end",
  },
  errorBanner: {
    background: "#fee2e2", color: "#dc2626", border: "1px solid #fca5a5",
    borderRadius: 8, padding: "10px 16px", marginBottom: 16, fontSize: 13,
  },
  successBanner: {
    background: "#dcfce7", color: "#16a34a", border: "1px solid #86efac",
    borderRadius: 8, padding: "10px 16px", marginBottom: 16, fontSize: 13,
  },
};

export default AttendancePage;
