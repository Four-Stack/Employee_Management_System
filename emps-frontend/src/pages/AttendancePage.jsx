/**
 * AttendancePage.jsx
 * Fully dynamic — reads from and writes to the DB via api.*
 *
 * Tabs:
 *  0  Mark Attendance   — date picker, per-employee status chips, submit → POST /attendance/mark
 *  1  Monthly Summary   — status counts per employee for a month
 *  2  View History      — filterable attendance log
 *  3  Working Days      — Present+Late count per employee for a month
 */

import { useEffect, useRef, useState } from 'react';
import { useAuth }                     from '../context/AuthContext';
import { getCurrentPeriod, toIsoDate } from '../utils/date';
import { formatDate, toReadableError } from '../utils/format';

// ── constants ──────────────────────────────────────────────────────────────────
const ATTENDANCE_STATUSES = ['Present', 'Absent', 'Late', 'Leave'];

const STATUS_COLORS = {
  Present: { active: '#22c55e', bg: '#dcfce7', text: '#16a34a' },
  Absent:  { active: '#ef4444', bg: '#fee2e2', text: '#dc2626' },
  Late:    { active: '#f59e0b', bg: '#fef3c7', text: '#d97706' },
  Leave:   { active: '#6366f1', bg: '#e0e7ff', text: '#4f46e5' },
};

const TABS = ['Mark Attendance', 'View History', 'Working Days'];

// PKR deducted per late mark (informational; actual deduction handled server-side via /run-late-penalty)
const LATE_DEDUCTION_AMOUNT = 200;
// Default absent deduction — user can override in the UI (0 = disabled)
const DEFAULT_ABSENT_DEDUCTION = 500;
const DEFAULT_LEAVE_DEDUCTION = 500;

// ── helpers ────────────────────────────────────────────────────────────────────
function getInitials(name = '') {
  return name.split(' ').slice(0, 2).map(w => w[0]?.toUpperCase() || '').join('');
}

const AVATAR_COLORS = ['#3b82f6', '#8b5cf6', '#ec4899', '#14b8a6', '#f59e0b', '#ef4444'];
function avatarColor(name = '') {
  let s = 0; for (const c of name) s += c.charCodeAt(0);
  return AVATAR_COLORS[s % AVATAR_COLORS.length];
}

function buildDefaultRowState(employees) {
  const statuses = {}, notes = {}, lateTimes = {};
  employees.forEach(e => {
    statuses[e.EmployeeID]  = '';
    notes[e.EmployeeID]     = '';
    lateTimes[e.EmployeeID] = '';
  });
  return { statuses, notes, lateTimes };
}

function sameIsoDate(a, b) {
  return String(a || '').slice(0, 10) === String(b || '').slice(0, 10);
}

async function findOrCreateDeductionType(api, preferredName, keywords) {
  const matchType = (types) => types.find(t => {
    const name = (t.TypeName || '').toLowerCase();
    return keywords.some(keyword => name.includes(keyword));
  });

  let types = await api.listDeductionTypes({ includeInactive: false });
  let type = matchType(types);
  if (type) return type;

  try {
    await api.createDeductionType({ typeName: preferredName, isActive: true });
    types = await api.listDeductionTypes({ includeInactive: false });
    type = matchType(types);
    if (type) return type;
  } catch {
    // HR users may not be allowed to create master-data types; surface a clear submit message below.
  }

  return null;
}

async function createAndApplyAttendanceDeductions(api, {
  entries,
  type,
  amount,
  deductionDate,
  noteForEntry,
}) {
  if (!type || entries.length === 0 || amount <= 0) return 0;

  const date = new Date(deductionDate);
  const month = date.getMonth() + 1;
  const year = date.getFullYear();
  const existing = await api.listDeductions({ month, year });

  const results = await Promise.allSettled(entries.map(async (entry) => {
    const current = existing.find(d =>
      Number(d.EmployeeID) === Number(entry.employeeId) &&
      Number(d.DeductionTypeID) === Number(type.DeductionTypeID) &&
      sameIsoDate(d.DeductionDate, deductionDate)
    );

    const deduction = current || await api.createDeduction({
      employeeId:      entry.employeeId,
      deductionTypeId: type.DeductionTypeID,
      amount,
      deductionDate,
      note:            noteForEntry(entry),
    });

    const status = deduction.Status || deduction.DeductionStatus;
    if (deduction.DeductionID && status !== 'Applied') {
      await api.acceptDeduction(deduction.DeductionID);
    }
    return deduction;
  }));

  return results.filter(r => r.status === 'fulfilled').length;
}

// ── component ──────────────────────────────────────────────────────────────────
const AttendancePage = () => {
  const { api }  = useAuth();
  const period   = getCurrentPeriod();

  // ── state ──────────────────────────────────────────────────────────────────
  const [activeTab,   setActiveTab]   = useState(0);
  const [employees,   setEmployees]   = useState([]);
  const [history,     setHistory]     = useState([]);
  const [summary,     setSummary]     = useState([]);
  const [workingDays, setWorkingDays] = useState([]);
  const [loading,     setLoading]     = useState(true);
  const [submitting,  setSubmitting]  = useState(false);
  const [error,       setError]       = useState('');
  const [message,     setMessage]     = useState('');

  // Configurable absent deduction per employee
  const [absentDeductionAmount, setAbsentDeductionAmount] = useState(DEFAULT_ABSENT_DEDUCTION);

  // Mark-attendance tab state
  const [markDate,  setMarkDate]  = useState(toIsoDate());
  const [rowStatuses,  setRowStatuses]  = useState({});
  const [rowNotes,     setRowNotes]     = useState({});
  const [rowLateTimes, setRowLateTimes] = useState({});
  const [dateHasData,  setDateHasData]  = useState(false);

  // Filter state
  const [historyFilter, setHistoryFilter] = useState({ employeeId: '', from: '', to: '' });
  const [periodFilter,  setPeriodFilter]  = useState({ month: period.month, year: period.year, employeeId: '' });

  // Keep a stable ref to employees for use inside async callbacks
  const employeesRef = useRef([]);

  // ── initial load ─────────────────────────────────────────────────────────
  useEffect(() => {
    let ignore = false;
    (async () => {
      try {
        const [empData, histData, sumData, wdData] = await Promise.all([
          api.listEmployees({ includeDeleted: false }),
          api.attendanceHistory({}),
          api.attendanceMonthlySummary({ month: period.month, year: period.year }),
          api.attendanceWorkingDays({ month: period.month, year: period.year }),
        ]);
        if (ignore) return;

        const activeEmployees = empData.filter(
          e => (e.EmploymentStatus || '').toLowerCase() !== 'resigned'
        );
        employeesRef.current = activeEmployees;
        setEmployees(activeEmployees);
        setHistory(histData);
        setSummary(sumData);
        setWorkingDays(wdData);

        const { statuses, notes, lateTimes } = buildDefaultRowState(activeEmployees);
        setRowStatuses(statuses);
        setRowNotes(notes);
        setRowLateTimes(lateTimes);
      } catch (err) {
        if (!ignore) setError(toReadableError(err));
      } finally {
        if (!ignore) setLoading(false);
      }
    })();
    return () => { ignore = true; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep ref in sync
  useEffect(() => { employeesRef.current = employees; }, [employees]);

  // ── load attendance for a specific date ───────────────────────────────────
  const loadAttendanceForDate = async (date) => {
    try {
      const records = await api.attendanceHistory({ from: date, to: date });

      const statuses = {}, notes = {}, lateTimes = {};
      employeesRef.current.forEach(emp => {
        statuses[emp.EmployeeID]  = '';
        notes[emp.EmployeeID]     = '';
        lateTimes[emp.EmployeeID] = '';
      });

      records.forEach(r => {
        statuses[r.EmployeeID]  = r.AttendanceStatus || '';
        notes[r.EmployeeID]     = r.Notes            || '';
        lateTimes[r.EmployeeID] = r.LateMarkTime     || '';
      });

      setRowStatuses(statuses);
      setRowNotes(notes);
      setRowLateTimes(lateTimes);
      setDateHasData(records.length > 0);
    } catch (err) {
      setError(toReadableError(err));
    }
  };

  // Reload when date changes (after employees are loaded)
  useEffect(() => {
    if (employees.length > 0 && markDate) {
      loadAttendanceForDate(markDate);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [markDate, employees.length]);

  // ── date navigation ───────────────────────────────────────────────────────
  const navigateDate = (delta) => {
    const d = new Date(markDate);
    d.setDate(d.getDate() + delta);
    setMarkDate(d.toISOString().slice(0, 10));
  };

  // ── submit attendance ──────────────────────────────────────────────────────
  const submitAttendance = async () => {
    setError(''); setMessage('');

    const entries = employees
      .filter(e => rowStatuses[e.EmployeeID])
      .map(e => ({
        employeeId:   e.EmployeeID,
        status:       rowStatuses[e.EmployeeID],
        notes:        rowNotes[e.EmployeeID]     || '',
        lateMarkTime: rowLateTimes[e.EmployeeID] || null,
      }));

    if (entries.length === 0) {
      setError('Please select a status for at least one employee.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await api.markAttendance({ date: markDate, overwrite: true, entries });
      setDateHasData(true);

      const baseMessage = `Attendance saved (${result.inserted} new, ${result.updated} updated).`;
      const deductionMessages = [];

      // Auto-create and apply late deductions for "Late" employees
      const lateEntries = entries.filter(e => e.status === 'Late');
      if (lateEntries.length > 0) {
        try {
          const lateType = await findOrCreateDeductionType(api, 'Late Penalty', ['late', 'penalty']);
          if (lateType) {
            const succeeded = await createAndApplyAttendanceDeductions(api, {
              entries: lateEntries,
              type: lateType,
              amount: LATE_DEDUCTION_AMOUNT,
              deductionDate: markDate,
              noteForEntry: entry => `Late attendance on ${markDate}${entry.lateMarkTime ? ` (check-in: ${entry.lateMarkTime})` : ''}`,
            });
            deductionMessages.push(`${succeeded} late deduction(s) of PKR ${LATE_DEDUCTION_AMOUNT} applied.`);
          } else {
            deductionMessages.push(`${lateEntries.length} employee(s) marked Late — add a "Late Penalty" deduction type to auto-deduct.`);
          }
        } catch {
          deductionMessages.push('Could not auto-create late deductions.');
        }
      }

      // Auto-create and apply absent deductions if amount is configured (> 0)
      const absentEntries = entries.filter(e => e.status === 'Absent');
      if (absentEntries.length > 0 && absentDeductionAmount > 0) {
        try {
          const absentType = await findOrCreateDeductionType(api, 'Absent Deduction', ['absent', 'absence']);
          if (absentType) {
            const succeeded = await createAndApplyAttendanceDeductions(api, {
              entries: absentEntries,
              type: absentType,
              amount: absentDeductionAmount,
              deductionDate: markDate,
              noteForEntry: () => `Absent on ${markDate}`,
            });
            deductionMessages.push(`${succeeded} absent deduction(s) of PKR ${absentDeductionAmount} applied.`);
          } else {
            deductionMessages.push(`${absentEntries.length} employee(s) marked Absent — add an "Absent Deduction" deduction type to auto-deduct.`);
          }
        } catch {
          deductionMessages.push('Could not auto-create absent deductions.');
        }
      }

      // Auto-create and apply leave deductions when attendance is marked as Leave.
      const leaveEntries = entries.filter(e => e.status === 'Leave');
      if (leaveEntries.length > 0 && DEFAULT_LEAVE_DEDUCTION > 0) {
        try {
          const leaveType = await findOrCreateDeductionType(api, 'Leave Deduction', ['leave']);
          if (leaveType) {
            const succeeded = await createAndApplyAttendanceDeductions(api, {
              entries: leaveEntries,
              type: leaveType,
              amount: DEFAULT_LEAVE_DEDUCTION,
              deductionDate: markDate,
              noteForEntry: () => `Leave on ${markDate}`,
            });
            deductionMessages.push(`${succeeded} leave deduction(s) of PKR ${DEFAULT_LEAVE_DEDUCTION} applied.`);
          } else {
            deductionMessages.push(`${leaveEntries.length} employee(s) marked Leave — add a "Leave Deduction" deduction type to auto-deduct.`);
          }
        } catch {
          deductionMessages.push('Could not auto-create leave deductions.');
        }
      }

      setMessage([baseMessage, ...deductionMessages].join(' '));
    } catch (err) {
      setError(toReadableError(err));
    } finally {
      setSubmitting(false);
    }
  };

  // ── fetch history with filters ─────────────────────────────────────────────
  const fetchHistory = async () => {
    setError(''); setMessage('');
    try {
      const data = await api.attendanceHistory({
        employeeId: historyFilter.employeeId || undefined,
        from:       historyFilter.from       || undefined,
        to:         historyFilter.to         || undefined,
      });
      setHistory(data);
    } catch (err) { setError(toReadableError(err)); }
  };

  // ── fetch period reports ───────────────────────────────────────────────────
  const fetchPeriodReports = async () => {
    setError(''); setMessage('');
    try {
      const [sumData, wdData] = await Promise.all([
        api.attendanceMonthlySummary({
          month:      Number(periodFilter.month),
          year:       Number(periodFilter.year),
          employeeId: periodFilter.employeeId || undefined,
        }),
        api.attendanceWorkingDays({
          month:      Number(periodFilter.month),
          year:       Number(periodFilter.year),
          employeeId: periodFilter.employeeId || undefined,
        }),
      ]);
      setSummary(sumData);
      setWorkingDays(wdData);
    } catch (err) { setError(toReadableError(err)); }
  };

  // ── derived values ─────────────────────────────────────────────────────────
  const statusCounts = ATTENDANCE_STATUSES.reduce((acc, s) => {
    acc[s] = employees.filter(e => rowStatuses[e.EmployeeID] === s).length;
    return acc;
  }, {});
  const notMarked = employees.filter(e => !rowStatuses[e.EmployeeID]).length;

  // ── loading skeleton ───────────────────────────────────────────────────────
  if (loading) {
    return (
      <div style={S.loadingShell}>
        <div style={S.spinner} />
        <span style={{ color: '#64748b', fontSize: 14 }}>Loading attendance…</span>
      </div>
    );
  }

  // ── render ─────────────────────────────────────────────────────────────────
  return (
    <div style={S.page}>
      {/* Tabs */}
      <div style={S.tabBar}>
        {TABS.map((tab, i) => (
          <button key={tab} style={{ ...S.tab, ...(activeTab === i ? S.tabActive : {}) }}
            onClick={() => setActiveTab(i)}>
            {tab}
            {activeTab === i && <span style={S.tabUnderline} />}
          </button>
        ))}
      </div>

      {/* Notifications */}
      {error   && <div style={S.errorBanner}>{error}</div>}
      {message && <div style={S.successBanner}>{message}</div>}

      {/* ══════════════════════ TAB 0: Mark Attendance ══════════════════════ */}
      {activeTab === 0 && (
        <div style={S.card}>
          {/* Header — date navigator + submit */}
          <div style={S.cardHeader}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div style={S.datePicker}>
                <button style={S.dateArrow} onClick={() => navigateDate(-1)}>&#8249;</button>
                <input
                  type="date"
                  value={markDate}
                  onChange={e => setMarkDate(e.target.value)}
                  style={S.dateInput}
                />
                <button style={S.dateArrow} onClick={() => navigateDate(1)}>&#8250;</button>
              </div>
              {dateHasData && (
                <span style={S.resubmitBadge}>✓ Attendance recorded — editing allowed</span>
              )}
            </div>
            <button
              style={{ ...S.submitBtn, opacity: submitting ? 0.6 : 1 }}
              onClick={submitAttendance}
              disabled={submitting}
            >
              {submitting ? 'Saving…' : dateHasData ? 'Re-submit Attendance' : 'Submit Attendance'}
            </button>
          </div>

          {/* Table */}
          <div style={S.tableWrap}>
            <table style={S.table}>
              <thead>
                <tr>
                  {['Employee', 'Department', 'Status', 'Late Mark Time', 'Notes'].map(h => (
                    <th key={h} style={S.th}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {employees.map((emp, idx) => {
                  const selected = rowStatuses[emp.EmployeeID] || '';
                  return (
                    <tr key={emp.EmployeeID} style={idx % 2 !== 0 ? S.rowAlt : {}}>
                      {/* Employee */}
                      <td style={S.td}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <div style={{ ...S.avatar, background: avatarColor(emp.FullName) }}>
                            {getInitials(emp.FullName)}
                          </div>
                          <div>
                            <div style={S.empName}>{emp.FullName}</div>
                            <div style={S.empCode}>EMP-{String(emp.EmployeeID).padStart(4, '0')}</div>
                          </div>
                        </div>
                      </td>
                      {/* Department */}
                      <td style={S.td}>
                        <span style={S.deptBadge}>{emp.DepartmentName || '—'}</span>
                      </td>
                      {/* Status chips */}
                      <td style={S.td}>
                        <div style={S.chipGroup}>
                          {ATTENDANCE_STATUSES.map(s => {
                            const isActive = selected === s;
                            const sc = STATUS_COLORS[s];
                            return (
                              <button key={s}
                                onClick={() => setRowStatuses(prev => ({
                                  ...prev, [emp.EmployeeID]: isActive ? '' : s,
                                }))}
                                style={{
                                  ...S.chip,
                                  background:  isActive ? sc.active : 'transparent',
                                  color:       isActive ? '#fff'    : '#64748b',
                                  borderColor: isActive ? sc.active : '#e2e8f0',
                                  fontWeight:  isActive ? 600 : 400,
                                }}
                              >{s}</button>
                            );
                          })}
                        </div>
                      </td>
                      {/* Late Mark Time */}
                      <td style={S.td}>
                        <input
                          type="time"
                          value={rowLateTimes[emp.EmployeeID] || ''}
                          onChange={e => setRowLateTimes(prev => ({ ...prev, [emp.EmployeeID]: e.target.value }))}
                          style={S.timeInput}
                          disabled={selected !== 'Late'}
                          title={selected !== 'Late' ? 'Only for Late status' : ''}
                        />
                      </td>
                      {/* Notes */}
                      <td style={S.td}>
                        <input
                          style={S.noteInput}
                          placeholder="Add note…"
                          value={rowNotes[emp.EmployeeID] || ''}
                          onChange={e => setRowNotes(prev => ({ ...prev, [emp.EmployeeID]: e.target.value }))}
                        />
                      </td>
                    </tr>
                  );
                })}
                {employees.length === 0 && (
                  <tr><td colSpan={5} style={{ ...S.td, textAlign: 'center', color: '#94a3b8' }}>No employees found.</td></tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Summary bar */}
          <div style={S.summaryBar}>
            <span style={S.summaryLabel}>Summary:</span>
            {ATTENDANCE_STATUSES.map(s => (
              <span key={s} style={{ fontSize: 13, color: STATUS_COLORS[s].text }}>
                <b>{statusCounts[s]}</b> {s}
              </span>
            ))}
            <span style={{ fontSize: 13, color: '#94a3b8' }}><b>{notMarked}</b> Not Marked</span>
            {statusCounts['Late'] > 0 && (
              <span style={{ fontSize: 12, color: '#d97706' }}>
                ⚠ {statusCounts['Late']} late deduction(s) of PKR {LATE_DEDUCTION_AMOUNT} each will be added
              </span>
            )}
            {statusCounts['Absent'] > 0 && absentDeductionAmount > 0 && (
              <span style={{ fontSize: 12, color: '#dc2626' }}>
                🚫 {statusCounts['Absent']} absent deduction(s) of PKR {absentDeductionAmount} each will be added
              </span>
            )}
            {statusCounts['Leave'] > 0 && DEFAULT_LEAVE_DEDUCTION > 0 && (
              <span style={{ fontSize: 12, color: '#4f46e5' }}>
                {statusCounts['Leave']} leave deduction(s) of PKR {DEFAULT_LEAVE_DEDUCTION} each will be added
              </span>
            )}
            {/* Configurable absent deduction amount */}
            <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 8, background: '#fff', border: '1.5px solid #e2e8f0', borderRadius: 8, padding: '5px 12px' }}>
              <span style={{ fontSize: 12, fontWeight: 600, color: '#64748b', whiteSpace: 'nowrap' }}>Absent Cut (PKR)</span>
              <input
                type="number"
                min="0"
                step="50"
                value={absentDeductionAmount}
                onChange={e => setAbsentDeductionAmount(Number(e.target.value))}
                style={{ width: 80, border: '1.5px solid #e2e8f0', borderRadius: 6, padding: '4px 8px', fontSize: 13, fontWeight: 600, color: absentDeductionAmount > 0 ? '#dc2626' : '#94a3b8', outline: 'none', textAlign: 'right' }}
                title="Set to 0 to disable absent deductions"
              />
              {absentDeductionAmount === 0 && (
                <span style={{ fontSize: 11, color: '#94a3b8' }}>disabled</span>
              )}
            </div>
          </div>
          
        </div>
      )}

    

      {/* ══════════════════════ TAB 2: View History ══════════════════════ */}
      {activeTab === 1 && (
        <div style={S.card}>
          <div style={S.filterRow}>
            <label style={S.filterLabel}>Employee
              <select value={historyFilter.employeeId}
                onChange={e => setHistoryFilter(p => ({ ...p, employeeId: e.target.value }))}
                style={S.filterInput}>
                <option value="">All</option>
                {employees.map(e => <option key={e.EmployeeID} value={e.EmployeeID}>{e.FullName}</option>)}
              </select>
            </label>
            <label style={S.filterLabel}>From
              <input type="date" value={historyFilter.from}
                onChange={e => setHistoryFilter(p => ({ ...p, from: e.target.value }))}
                style={S.filterInput} />
            </label>
            <label style={S.filterLabel}>To
              <input type="date" value={historyFilter.to}
                onChange={e => setHistoryFilter(p => ({ ...p, to: e.target.value }))}
                style={S.filterInput} />
            </label>
            <button style={S.filterBtn} onClick={fetchHistory}>Apply Filter</button>
          </div>

          <div style={S.tableWrap}>
            {/* Status count pills */}
            {history.length > 0 && (() => {
              const counts = {};
              ATTENDANCE_STATUSES.forEach(s => { counts[s] = 0; });
              history.forEach(r => { if (counts[r.AttendanceStatus] !== undefined) counts[r.AttendanceStatus]++; });
              return (
                <div style={{ display: 'flex', gap: 10, padding: '14px 20px', borderBottom: '1px solid #f1f5f9', flexWrap: 'wrap', alignItems: 'center' }}>
                  <span style={{ fontSize: 12, fontWeight: 600, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.05em', marginRight: 4 }}>
                    {history.length} records
                  </span>
                  {ATTENDANCE_STATUSES.map(s => (
                    <span key={s} style={{
                      display: 'inline-flex', alignItems: 'center', gap: 6,
                      background: STATUS_COLORS[s].bg, color: STATUS_COLORS[s].text,
                      borderRadius: 20, padding: '5px 14px', fontSize: 13, fontWeight: 700,
                    }}>
                      <span style={{ fontSize: 16, fontWeight: 800 }}>{counts[s]}</span>
                      {s}
                    </span>
                  ))}
                </div>
              );
            })()}
            <table style={S.table}>
              <thead>
                <tr>{['Employee', 'Date', 'Status', 'Late Time', 'Notes'].map(h => <th key={h} style={S.th}>{h}</th>)}</tr>
              </thead>
              <tbody>
                {history.map((row, i) => (
                  <tr key={row.AttendanceID} style={i % 2 !== 0 ? S.rowAlt : {}}>
                    <td style={S.td}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <div style={{ ...S.avatar, background: avatarColor(row.FullName) }}>{getInitials(row.FullName)}</div>
                        <span style={S.empName}>{row.FullName}</span>
                      </div>
                    </td>
                    <td style={{ ...S.td, color: '#475569' }}>{formatDate(row.AttendanceDate)}</td>
                    <td style={S.td}>
                      <span style={{
                        ...S.chip,
                        background: STATUS_COLORS[row.AttendanceStatus]?.bg  || '#f1f5f9',
                        color:      STATUS_COLORS[row.AttendanceStatus]?.text || '#475569',
                        border: 'none', fontWeight: 600, padding: '4px 12px',
                      }}>{row.AttendanceStatus}</span>
                    </td>
                    <td style={{ ...S.td, color: '#64748b', fontSize: 13 }}>{row.LateMarkTime || '—'}</td>
                    <td style={{ ...S.td, color: '#64748b', fontSize: 13 }}>{row.Notes || '—'}</td>
                  </tr>
                ))}
                {history.length === 0 && (
                  <tr><td colSpan={5} style={{ ...S.td, textAlign: 'center', color: '#94a3b8' }}>No history found.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ══════════════════════ TAB 3: Working Days ══════════════════════ */}
      {activeTab === 2 && (
        <div style={S.card}>
          <div style={S.filterRow}>
            <label style={S.filterLabel}>Month
              <input type="number" min="1" max="12" value={periodFilter.month}
                onChange={e => setPeriodFilter(p => ({ ...p, month: e.target.value }))}
                style={S.filterInput} />
            </label>
            <label style={S.filterLabel}>Year
              <input type="number" min="2000" value={periodFilter.year}
                onChange={e => setPeriodFilter(p => ({ ...p, year: e.target.value }))}
                style={S.filterInput} />
            </label>
            <label style={S.filterLabel}>Employee
              <select value={periodFilter.employeeId}
                onChange={e => setPeriodFilter(p => ({ ...p, employeeId: e.target.value }))}
                style={S.filterInput}>
                <option value="">All</option>
                {employees.map(e => <option key={e.EmployeeID} value={e.EmployeeID}>{e.FullName}</option>)}
              </select>
            </label>
            <button style={S.filterBtn} onClick={fetchPeriodReports}>Load</button>
          </div>

          <div style={S.tableWrap}>
            <table style={S.table}>
              <thead>
                <tr>{['Employee', 'Present Days'].map(h => <th key={h} style={S.th}>{h}</th>)}</tr>
              </thead>
              <tbody>
                {workingDays.map((row, i) => (
                  <tr key={row.EmployeeID} style={i % 2 !== 0 ? S.rowAlt : {}}>
                    <td style={S.td}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <div style={{ ...S.avatar, background: avatarColor(row.FullName) }}>{getInitials(row.FullName)}</div>
                        <span style={S.empName}>{row.FullName}</span>
                      </div>
                    </td>
                    <td style={{ ...S.td, fontWeight: 700, color: '#16a34a', fontSize: 16 }}>{row.WorkingDays}</td>
                  </tr>
                ))}
                {workingDays.length === 0 && (
                  <tr><td colSpan={2} style={{ ...S.td, textAlign: 'center', color: '#94a3b8' }}>No data. Click "Load".</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

// ── Styles ─────────────────────────────────────────────────────────────────────
const S = {
  page:        { fontFamily: "'DM Sans', 'Segoe UI', sans-serif", background: '#f8fafc', minHeight: '100vh', padding: '24px 32px', boxSizing: 'border-box' },
  loadingShell:{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '60vh', gap: 12 },
  spinner:     { width: 28, height: 28, border: '3px solid #e2e8f0', borderTopColor: '#1e293b', borderRadius: '50%', animation: 'spin 0.7s linear infinite' },
  tabBar:      { display: 'flex', gap: 0, borderBottom: '2px solid #e2e8f0', marginBottom: 24 },
  tab:         { position: 'relative', padding: '12px 20px', background: 'none', border: 'none', cursor: 'pointer', fontSize: 14, fontWeight: 500, color: '#64748b', transition: 'color 0.15s' },
  tabActive:   { color: '#1e293b', fontWeight: 700 },
  tabUnderline:{ position: 'absolute', bottom: -2, left: 0, right: 0, height: 2, background: '#1e293b', borderRadius: 2 },
  card:        { background: '#fff', borderRadius: 12, border: '1px solid #e2e8f0', overflow: 'hidden', boxShadow: '0 1px 4px rgba(0,0,0,0.05)' },
  cardHeader:  { display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '16px 24px', borderBottom: '1px solid #f1f5f9' },
  datePicker:  { display: 'flex', alignItems: 'center', gap: 12, border: '1.5px solid #e2e8f0', borderRadius: 8, padding: '6px 14px', background: '#fff' },
  dateArrow:   { background: 'none', border: 'none', cursor: 'pointer', fontSize: 22, color: '#64748b', lineHeight: 1, padding: 0 },
  dateInput:   { border: '1px solid #cbd5e1', borderRadius: 10, padding: '8px 12px', fontSize: 14, background: '#fff' },
  timeInput:   { border: '1px solid #cbd5e1', borderRadius: 8, padding: '8px 10px', fontSize: 13, width: 120 },
  resubmitBadge: { background: '#dcfce7', color: '#16a34a', border: '1px solid #86efac', borderRadius: 6, padding: '5px 12px', fontSize: 12, fontWeight: 600 },
  submitBtn:   { background: '#1e293b', color: '#fff', border: 'none', borderRadius: 8, padding: '10px 22px', fontSize: 14, fontWeight: 600, cursor: 'pointer' },
  tableWrap:   { overflowX: 'auto' },
  table:       { width: '100%', borderCollapse: 'collapse' },
  th:          { padding: '12px 16px', textAlign: 'left', fontSize: 12, fontWeight: 600, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.06em', borderBottom: '1px solid #f1f5f9', background: '#fafafa' },
  td:          { padding: '14px 16px', fontSize: 14, color: '#1e293b', borderBottom: '1px solid #f8fafc', verticalAlign: 'middle' },
  rowAlt:      { background: '#f1f1f1' },
  avatar:      { width: 36, height: 36, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontSize: 13, fontWeight: 700, flexShrink: 0 },
  empName:     { fontSize: 14, fontWeight: 600, color: '#1e293b' },
  empCode:     { fontSize: 12, color: '#94a3b8', marginTop: 1 },
  deptBadge:   { background: '#f1f5f9', color: '#475569', borderRadius: 6, padding: '3px 10px', fontSize: 13, fontWeight: 500 },
  chipGroup:   { display: 'flex', gap: 6 },
  chip:        { border: '1.5px solid #e2e8f0', borderRadius: 6, padding: '5px 0', fontSize: 12, fontWeight: 500, cursor: 'pointer', minWidth: 72, textAlign: 'center', whiteSpace: 'nowrap', flexShrink: 0, transition: 'background 0.12s, color 0.12s' },
  noteInput:   { border: '1.5px solid #e2e8f0', borderRadius: 6, padding: '6px 10px', fontSize: 13, color: '#475569', outline: 'none', width: 160, background: '#fafafa' },
  summaryBar:  { display: 'flex', alignItems: 'center', gap: 20, padding: '14px 24px', borderTop: '1px solid #f1f5f9', background: '#fafafa', flexWrap: 'wrap' },
  summaryLabel:{ fontSize: 13, fontWeight: 600, color: '#64748b' },
  filterRow:   { display: 'flex', alignItems: 'flex-end', gap: 16, flexWrap: 'wrap', padding: '16px 24px', borderBottom: '1px solid #f1f5f9' },
  filterLabel: { display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12, fontWeight: 600, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em' },
  filterInput: { border: '1.5px solid #e2e8f0', borderRadius: 6, padding: '7px 10px', fontSize: 13, color: '#1e293b', outline: 'none', background: '#fff', minWidth: 120 },
  filterBtn:   { background: '#1e293b', color: '#fff', border: 'none', borderRadius: 8, padding: '9px 18px', fontSize: 13, fontWeight: 600, cursor: 'pointer', whiteSpace: 'nowrap', alignSelf: 'flex-end' },
  errorBanner: { background: '#fee2e2', color: '#dc2626', border: '1px solid #fca5a5', borderRadius: 8, padding: '10px 16px', marginBottom: 16, fontSize: 13 },
  successBanner:{ background: '#dcfce7', color: '#16a34a', border: '1px solid #86efac', borderRadius: 8, padding: '10px 16px', marginBottom: 16, fontSize: 13 },
};

export default AttendancePage;
