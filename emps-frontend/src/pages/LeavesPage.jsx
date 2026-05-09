import { useCallback, useEffect, useRef, useState } from "react";
import ROLES from "../constants/roles";
import { useAuth } from "../context/AuthContext";
import { toIsoDate } from "../utils/date";
import { toReadableError } from "../utils/format";

/* ── helpers ─────────────────────────────────────────────────── */
const initials = (name = "") =>
  name.split(" ").slice(0, 2).map((w) => w[0]).join("").toUpperCase();

const AVATAR_COLORS = [
  "#4f7fe8","#e8734f","#4fc4e8","#8b4fe8",
  "#e84f91","#4fe87c","#e8c84f","#4fe8c8",
];
const avatarColor = (id) => AVATAR_COLORS[(id || 0) % AVATAR_COLORS.length];

const STATUS_STYLES = {
  Pending:   { bg:"rgba(232,180,79,0.15)",  color:"#a06b00", dot:"#e8b44f" },
  Approved:  { bg:"rgba(79,232,124,0.13)",  color:"#1a7a3a", dot:"#4fe87c" },
  Rejected:  { bg:"rgba(189,47,47,0.12)",   color:"#9b1c1c", dot:"#e84f4f" },
  Cancelled: { bg:"rgba(100,100,120,0.12)", color:"#555570", dot:"#9090a0" },
};

const TYPE_PALETTE = {
  Annual:      { bg:"#dbeafe", color:"#1e40af" },
  Sick:        { bg:"#dcfce7", color:"#166534" },
  Casual:      { bg:"#fce7f3", color:"#9d174d" },
  Bereavement: { bg:"#fef3c7", color:"#92400e" },
  Maternity:   { bg:"#f3e8ff", color:"#6b21a8" },
  Paternity:   { bg:"#e0f2fe", color:"#0369a1" },
  default:     { bg:"#f3f4f6", color:"#374151" },
};
const typeColor = (name = "") => {
  const key = Object.keys(TYPE_PALETTE).find((k) =>
    name.toLowerCase().includes(k.toLowerCase())
  );
  return TYPE_PALETTE[key] || TYPE_PALETTE.default;
};

// Color per leave type for balance tracker
const BALANCE_COLORS = [
  { bar:"#4f7fe8", light:"#dbeafe", text:"#1e40af" },
  { bar:"#8b4fe8", light:"#f3e8ff", text:"#6b21a8" },
  { bar:"#e84f91", light:"#fce7f3", text:"#9d174d" },
  { bar:"#4fe87c", light:"#dcfce7", text:"#166534" },
  { bar:"#e8c84f", light:"#fef3c7", text:"#92400e" },
  { bar:"#4fc4e8", light:"#e0f2fe", text:"#0369a1" },
];

const fmtDate = (d) => {
  if (!d) return "—";
  return new Date(d).toLocaleDateString("en-GB", {
    day:"2-digit", month:"short", year:"numeric",
  });
};
const dayDiff = (s, e) => Math.floor((new Date(e) - new Date(s)) / 86400000) + 1;

/* ══════════════════════════════════════════════════════════════ */
const LeavesPage = () => {
  const { api, user } = useAuth();
  const isAdmin    = user?.role === ROLES.ADMIN || user?.role === ROLES.HR;
  const isEmployee = user?.role === ROLES.EMPLOYEE;

  const [leaveTypes, setLeaveTypes] = useState([]);
  const [employees,  setEmployees]  = useState([]);
  const [leaves,     setLeaves]     = useState([]);
  const [balances,   setBalances]   = useState([]);
  const [balanceEmp, setBalanceEmp] = useState(null);
  const [loading,    setLoading]    = useState(true);
  const [toast,      setToast]      = useState(null);
  const [reasonModal, setReasonModal] = useState(null); // { name, reason }
  const toastTimer = useRef(null);

  const showToast = (msg, ok = true) => {
    clearTimeout(toastTimer.current);
    setToast({ msg, ok });
    toastTimer.current = setTimeout(() => setToast(null), 3500);
  };

  const [form, setForm] = useState({
    employeeId:"", leaveTypeId:"",
    startDate: toIsoDate(), endDate: toIsoDate(), reason:"",
  });
  const [submitting, setSubmitting] = useState(false);
  const [filter, setFilter] = useState({ employeeId:"", status:"" });

  /* ── fetch balances ── */
  const fetchBalances = useCallback(async (empId) => {
    try {
      const data = await api.leaveBalance({ employeeId: empId || undefined });
      setBalances(Array.isArray(data) ? data : []);
      if (empId) {
        const emp = employees.find((e) => e.EmployeeID === Number(empId));
        if (emp) setBalanceEmp({ id: emp.EmployeeID, name: emp.FullName });
      }
    } catch (err) {
      showToast(toReadableError(err), false);
    }
  }, [api, employees]);

  /* ── initial load ── */
  const reload = useCallback(async () => {
    try {
      const [types, emps] = await Promise.all([
        api.listLeaveTypes(),
        isAdmin ? api.listEmployees({ includeDeleted: false }) : Promise.resolve([]),
      ]);

      const firstId = emps[0]?.EmployeeID || null;

      const [leavesData, balData] = await Promise.all([
        api.listLeaves ? api.listLeaves({}) : Promise.resolve([]),
        isEmployee
          ? api.leaveBalance({})
          : firstId
            ? api.leaveBalance({ employeeId: firstId })
            : Promise.resolve([]),
      ]);

      setLeaveTypes(types);
      setEmployees(emps);
      setLeaves(Array.isArray(leavesData) ? leavesData : []);
      setBalances(Array.isArray(balData)   ? balData   : []);

      if (isAdmin && firstId && emps[0]) {
        setBalanceEmp({ id: firstId, name: emps[0].FullName });
        setForm((p) => ({ ...p, employeeId: String(firstId) }));
      }
    } catch (err) {
      showToast(toReadableError(err), false);
    } finally {
      setLoading(false);
    }
  }, [api, isAdmin, isEmployee]);

  useEffect(() => { reload(); }, [reload]);

  /* ── submit ── */
  const submitRequest = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.requestLeave({
        leaveTypeId: Number(form.leaveTypeId),
        startDate:   form.startDate,
        endDate:     form.endDate,
        reason:      form.reason || undefined,
        employeeId:  isEmployee || !form.employeeId ? undefined : Number(form.employeeId),
      });
      showToast("Leave request submitted successfully.");
      setForm((p) => ({ ...p, leaveTypeId:"", reason:"", startDate: toIsoDate(), endDate: toIsoDate() }));
      await reload();
    } catch (err) {
      showToast(toReadableError(err), false);
    } finally {
      setSubmitting(false);
    }
  };

  /* ── inline approve/reject ── */
  const decide = async (leaveId, status) => {
    try {
      await api.leaveDecision(leaveId, { leaveStatus: status });
      showToast(`Leave ${status.toLowerCase()}.`);
      setLeaves((prev) => prev.map((l) => l.LeaveID === leaveId ? { ...l, LeaveStatus: status } : l));
      if (balanceEmp?.id) fetchBalances(balanceEmp.id);
    } catch (err) {
      showToast(toReadableError(err), false);
    }
  };

  const visible = leaves.filter((l) => {
    if (filter.status     && l.LeaveStatus !== filter.status)         return false;
    if (filter.employeeId && String(l.EmployeeID) !== filter.employeeId) return false;
    return true;
  });

  /* Employees on approved leave today — derived, no extra API call */
  const todayStr = new Date().toISOString().slice(0, 10);
  const onLeaveToday = leaves.filter((l) => {
    if (l.LeaveStatus !== "Approved") return false;
    const start = l.StartDate?.slice(0, 10);
    const end   = l.EndDate?.slice(0, 10);
    return start && end && todayStr >= start && todayStr <= end;
  });

  if (loading) return (
    <div style={S.spinWrap}>
      <div style={S.spinner} />
      <p style={{ color:"#888", marginTop:16, fontSize:14 }}>Loading leaves…</p>
    </div>
  );

  /* ── render ── */
  return (
    <div style={S.page}>

      {/* Toast */}
      {toast && (
        <div style={{ ...S.toast, ...(toast.ok ? S.toastOk : S.toastErr) }}>
          {toast.ok ? "✓" : "✕"} {toast.msg}
        </div>
      )}

      {/* Reason Modal */}
      {reasonModal && (
        <div style={S.modalOverlay} onClick={() => setReasonModal(null)}>
          <div style={S.modalBox} onClick={(e) => e.stopPropagation()}>
            <div style={S.modalHeader}>
              <div style={S.modalAvatar}>{initials(reasonModal.name)}</div>
              <div>
                <div style={S.modalName}>{reasonModal.name}</div>
                <div style={S.modalSubtitle}>Leave Reason</div>
              </div>
              <button style={S.modalClose} onClick={() => setReasonModal(null)}>✕</button>
            </div>
            <div style={S.modalBody}>
              {reasonModal.reason
                ? <p style={S.modalReason}>{reasonModal.reason}</p>
                : <p style={S.modalEmpty}>No reason was provided for this leave request.</p>
              }
            </div>
            <div style={S.modalFooter}>
              <button style={S.modalDismiss} onClick={() => setReasonModal(null)}>Close</button>
            </div>
          </div>
        </div>
      )}

      {/* ── On Leave Today (admin only) ───────────────────────── */}
      {isAdmin && (
        <div style={S.todayCard}>
          <div style={S.todayHeader}>
            <div style={{ display:"flex", alignItems:"center", gap:10 }}>
              <span style={S.todayIcon}>📅</span>
              <div>
                <div style={S.todayTitle}>On Leave Today</div>
                <div style={S.todayDate}>{new Date().toLocaleDateString("en-GB", { weekday:"long", day:"numeric", month:"long", year:"numeric" })}</div>
              </div>
            </div>
            <div style={S.todayCount}>
              {onLeaveToday.length}
              <span style={S.todayCountLabel}>employee{onLeaveToday.length !== 1 ? "s" : ""}</span>
            </div>
          </div>

          {onLeaveToday.length === 0 ? (
            <div style={S.todayEmpty}>
              <span style={{ fontSize:28, display:"block", marginBottom:6 }}>✅</span>
              All employees are in today
            </div>
          ) : (
            <div style={S.todayList}>
              {onLeaveToday.map((lv) => {
                const tc = typeColor(lv.LeaveName || "");
                const daysLeft = Math.floor((new Date(lv.EndDate) - new Date()) / 86400000) + 1;
                return (
                  <div key={lv.LeaveID} style={S.todayRow}>
                    <div style={{ ...S.avatar, background: avatarColor(lv.EmployeeID), width:34, height:34, fontSize:12, flexShrink:0 }}>
                      {initials(lv.FullName)}
                    </div>
                    <div style={{ flex:1, minWidth:0 }}>
                      <div style={{ fontWeight:600, fontSize:13, color:"#1a1a2e", whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis" }}>
                        {lv.FullName}
                      </div>
                      <div style={{ fontSize:11, color:"#888", marginTop:1 }}>
                        back {fmtDate(lv.EndDate)}
                      </div>
                    </div>
                    <div style={{ display:"flex", alignItems:"center", gap:8, flexShrink:0 }}>
                      <span style={{ ...S.badge, background: tc.bg, color: tc.color, fontSize:11 }}>
                        {lv.LeaveName || "Leave"}
                      </span>
                      <span style={{ fontSize:11, fontWeight:700, color: daysLeft <= 1 ? "#d97706" : "#6b7280",
                        background: daysLeft <= 1 ? "#fffbeb" : "#f3f4f6",
                        padding:"2px 8px", borderRadius:6 }}>
                        {daysLeft}d left
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      <div style={S.twoCol}>

        {/* ── LEFT: table ── */}
        <div style={S.card}>
          <div style={S.cardHeader}>
            <h2 style={S.cardTitle}>Leave Requests</h2>
            <div style={S.filterRow}>
              {isAdmin && (
                <select style={S.filterSelect} value={filter.employeeId}
                  onChange={(e) => setFilter((p) => ({ ...p, employeeId: e.target.value }))}>
                  <option value="">All Employees</option>
                  {employees.map((emp) => (
                    <option key={emp.EmployeeID} value={emp.EmployeeID}>{emp.FullName}</option>
                  ))}
                </select>
              )}
              <select style={S.filterSelect} value={filter.status}
                onChange={(e) => setFilter((p) => ({ ...p, status: e.target.value }))}>
                <option value="">All Status</option>
                {["Pending","Approved","Rejected","Cancelled"].map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
          </div>

          <div style={S.tableWrap}>
            <table style={S.table}>
              <thead>
                <tr>
                  {isAdmin && <th style={S.th}>Employee</th>}
                  <th style={S.th}>Type</th>
                  <th style={S.th}>From</th>
                  <th style={S.th}>To</th>
                  <th style={S.th}>Days</th>
                  <th style={S.th}>Reason</th>
                  <th style={S.th}>Status</th>
                </tr>
              </thead>
              <tbody>
                {visible.length === 0 ? (
                  <tr><td colSpan={isAdmin ? 7 : 6} style={S.emptyCell}>No leave requests found.</td></tr>
                ) : visible.map((lv) => {
                  const tc = typeColor(lv.LeaveName || "");
                  const sc = STATUS_STYLES[lv.LeaveStatus] || STATUS_STYLES.Pending;
                  return (
                    <tr key={lv.LeaveID} style={S.tr}>
                      {isAdmin && (
                        <td style={S.td}>
                          <div style={S.empCell}>
                            <div style={{ ...S.avatar, background: avatarColor(lv.EmployeeID) }}>
                              {initials(lv.FullName)}
                            </div>
                            <span style={S.empName}>{lv.FullName}</span>
                          </div>
                        </td>
                      )}
                      <td style={S.td}>
                        <span style={{ ...S.badge, background: tc.bg, color: tc.color }}>
                          {lv.LeaveName || `Type ${lv.LeaveTypeID}`}
                        </span>
                      </td>
                      <td style={S.td}>{fmtDate(lv.StartDate)}</td>
                      <td style={S.td}>{fmtDate(lv.EndDate)}</td>
                      <td style={S.td}><strong>{dayDiff(lv.StartDate, lv.EndDate)}d</strong></td>
                      <td style={S.td}>
                        <button
                          style={{
                            ...S.reasonBtn,
                            ...(lv.Reason ? S.reasonBtnActive : S.reasonBtnEmpty),
                          }}
                          onClick={() => setReasonModal({ name: lv.FullName || "Employee", reason: lv.Reason })}
                          title={lv.Reason || "No reason provided"}
                        >
                          {lv.Reason ? "📋 View" : "— None"}
                        </button>
                      </td>
                      <td style={S.td}>
                        {isAdmin && lv.LeaveStatus === "Pending" ? (
                          <div style={S.decisionBtns}>
                            <button style={S.approveBtn} onClick={() => decide(lv.LeaveID, "Approved")}>✓ Approve</button>
                            <button style={S.rejectBtn}  onClick={() => decide(lv.LeaveID, "Rejected")}>✕ Reject</button>
                          </div>
                        ) : (
                          <span style={{ ...S.statusBadge, background: sc.bg, color: sc.color }}>
                            <span style={{ ...S.dot, background: sc.dot }} />
                            {lv.LeaveStatus}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* ── RIGHT ── */}
        <div style={S.rightCol}>

          {/* Balance Tracker */}
          <div style={S.card}>

            {/* Header + selector */}
            <div style={{ padding:"16px 16px 12px", borderBottom:"1px solid #f0f0f0" }}>
              <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom: isAdmin ? 10 : 0 }}>
                <div>
                  <h2 style={{ margin:0, fontSize:15, fontWeight:700, color:"#111" }}>Leave Balance</h2>
                  <p style={{ margin:"1px 0 0", fontSize:11, color:"#aaa" }}>This year's allocation</p>
                </div>
                {balanceEmp && (
                  <div style={{ display:"flex", alignItems:"center", gap:8 }}>
                    <div style={{ ...S.avatar, background: avatarColor(balanceEmp.id), width:32, height:32, fontSize:12, flexShrink:0 }}>
                      {initials(balanceEmp.name)}
                    </div>
                    <div style={{ fontSize:13, fontWeight:700, color:"#222", maxWidth:100, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>
                      {balanceEmp.name.split(" ")[0]}
                    </div>
                  </div>
                )}
              </div>
              {isAdmin && (
                <select style={{ ...S.empSelect, marginTop:4 }} value={balanceEmp?.id || ""}
                  onChange={(e) => fetchBalances(e.target.value)}>
                  <option value="">Select employee…</option>
                  {employees.map((emp) => (
                    <option key={emp.EmployeeID} value={emp.EmployeeID}>{emp.FullName}</option>
                  ))}
                </select>
              )}
            </div>

            {/* Summary strip — 3 numbers in a row */}
            {balances.length > 0 && (
              <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr 1fr", borderBottom:"1px solid #f0f0f0" }}>
                <div style={{ padding:"12px 0", textAlign:"center", borderRight:"1px solid #f0f0f0" }}>
                  <div style={{ fontSize:22, fontWeight:800, color:"#1a2744", lineHeight:1 }}>{balances.reduce((a,b)=>a+b.maxDays,0)}</div>
                  <div style={{ fontSize:10, color:"#aaa", fontWeight:600, textTransform:"uppercase", letterSpacing:"0.05em", marginTop:3 }}>Total</div>
                </div>
                <div style={{ padding:"12px 0", textAlign:"center", borderRight:"1px solid #f0f0f0" }}>
                  <div style={{ fontSize:22, fontWeight:800, color:"#e8734f", lineHeight:1 }}>{balances.reduce((a,b)=>a+b.approvedDays,0)}</div>
                  <div style={{ fontSize:10, color:"#aaa", fontWeight:600, textTransform:"uppercase", letterSpacing:"0.05em", marginTop:3 }}>Used</div>
                </div>
                <div style={{ padding:"12px 0", textAlign:"center" }}>
                  <div style={{ fontSize:22, fontWeight:800, color:"#16a34a", lineHeight:1 }}>{balances.reduce((a,b)=>a+(b.maxDays-b.approvedDays),0)}</div>
                  <div style={{ fontSize:10, color:"#aaa", fontWeight:600, textTransform:"uppercase", letterSpacing:"0.05em", marginTop:3 }}>Free</div>
                </div>
              </div>
            )}

            {/* Per-type rows */}
            <div style={{ padding:"4px 14px 12px" }}>
              {balances.length === 0 ? (
                <p style={{ color:"#ccc", fontSize:13, textAlign:"center", padding:"24px 0" }}>No balance data.</p>
              ) : balances.map((b, i) => {
                const pct  = b.maxDays > 0 ? Math.min(100, (b.approvedDays / b.maxDays) * 100) : 0;
                const left = b.maxDays - b.approvedDays;
                const clr  = BALANCE_COLORS[i % BALANCE_COLORS.length];
                const leftColor = left <= 0 ? "#dc2626" : left <= 3 ? "#d97706" : "#16a34a";
                return (
                  <div key={b.leaveTypeId} style={{ padding:"10px 0", borderBottom:"1px solid #f7f7f7" }}>
                    {/* Name row + right-side numbers */}
                    <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:6 }}>
                      <div style={{ display:"flex", alignItems:"center", gap:7 }}>
                        <div style={{ width:8, height:8, borderRadius:"50%", background: clr.bar, flexShrink:0 }} />
                        <span style={{ fontSize:13, fontWeight:600, color:"#222" }}>{b.leaveName}</span>
                      </div>
                      {/* right: max / used / left inline */}
                      <div style={{ display:"flex", alignItems:"baseline", gap:4, fontSize:12, flexShrink:0 }}>
                        <span style={{ color:"#ddd" }}>·</span>
                        <span style={{ color: leftColor, fontWeight:800, fontSize:13,
                          background: left <= 0 ? "#fff0f0" : left <= 3 ? "#fffbeb" : "#f0fdf4",
                          padding:"1px 7px", borderRadius:6 }}>{left}</span>
                      </div>
                    </div>
                    {/* Progress bar */}
                    <div style={{ height:5, background:"#f0f0f0", borderRadius:99, overflow:"hidden" }}>
                      <div style={{ height:"100%", borderRadius:99, width:`${pct}%`,
                        background: pct >= 100 ? "#dc2626" : clr.bar, transition:"width 0.6s ease" }} />
                    </div>
                    {/* Labels under bar */}
  
                  </div>
                );
              })}
            </div>
          </div>


        </div>
      </div>

      {/* ── Quick Apply: horizontal bar below the two columns ── */}
      {isAdmin && (
        <div style={{ ...S.card, marginTop:24 }}>
          <div style={{ padding:"16px 24px 20px" }}>
            <div style={{ marginBottom:16 }}>
              <h2 style={{ ...S.cardTitle, margin:0 }}>Quick Apply Leave</h2>
              <p style={{ ...S.cardSub, margin:"2px 0 0" }}>Submit on behalf of an employee</p>
            </div>
            <form onSubmit={submitRequest}>
              <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr 1fr 1fr 1.2fr auto", gap:12, alignItems:"flex-end" }}>
                <div>
                  <label style={S.label}>Employee</label>
                  <select style={S.input} value={form.employeeId} required
                    onChange={(e) => {
                      setForm((p) => ({ ...p, employeeId: e.target.value }));
                      fetchBalances(e.target.value);
                    }}>
                    <option value="">Select employee</option>
                    {employees.map((emp) => (
                      <option key={emp.EmployeeID} value={emp.EmployeeID}>{emp.FullName}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label style={S.label}>Leave Type</label>
                  <select style={S.input} value={form.leaveTypeId} required
                    onChange={(e) => setForm((p) => ({ ...p, leaveTypeId: e.target.value }))}>
                    <option value="">Select leave type</option>
                    {leaveTypes.map((lt) => (
                      <option key={lt.LeaveTypeID} value={lt.LeaveTypeID}>
                        {lt.LeaveName} ({lt.MaxDays} days)
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label style={S.label}>From Date</label>
                  <input style={S.input} type="date" value={form.startDate} required
                    onChange={(e) => setForm((p) => ({ ...p, startDate: e.target.value }))} />
                </div>
                <div>
                  <label style={S.label}>To Date</label>
                  <input style={S.input} type="date" value={form.endDate} required
                    onChange={(e) => setForm((p) => ({ ...p, endDate: e.target.value }))} />
                </div>
                <div>
                  <label style={S.label}>Reason <span style={{ color:"#bbb", fontWeight:400 }}>(optional)</span></label>
                  <input style={S.input} type="text" placeholder="e.g. Medical appointment"
                    value={form.reason}
                    onChange={(e) => setForm((p) => ({ ...p, reason: e.target.value }))} />
                </div>
                <div>
                  <button type="submit" style={{ ...S.submitBtn, width:"auto", padding:"9px 24px", marginTop:0, whiteSpace:"nowrap" }} disabled={submitting}>
                    {submitting ? "Submitting…" : "Submit →"}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
};

const S = {
  page: { padding:24, minHeight:"100%", fontFamily:"inherit" },
  twoCol: { display:"grid", gridTemplateColumns:"1fr 380px", gap:24, alignItems:"stretch" },
  rightCol: { display:"flex", flexDirection:"column", gap:20 },

  card: { background:"#fff", borderRadius:16,
    boxShadow:"0 1px 4px rgba(0,0,0,0.07), 0 4px 24px rgba(0,0,0,0.05)", overflow:"hidden" },
  cardHeader: {
    display:"flex", alignItems:"center", justifyContent:"space-between",
    flexWrap:"wrap", gap:12, padding:"18px 20px 14px", borderBottom:"1px solid #f0f0f0",
  },
  cardTitle: { margin:0, fontSize:17, fontWeight:700, color:"#1a1a2e" },
  cardSub:   { margin:"2px 0 0", fontSize:12, color:"#888" },

  /* Balance tracker */
  empStrip: {
    display:"flex", alignItems:"center", gap:12,
    margin:"14px 20px 0", padding:"12px 16px",
    background:"#f8f9ff", borderRadius:12, border:"1px solid #eef0ff",
  },
  chipRow: {
    display:"flex", gap:10, padding:"14px 20px",
    borderBottom:"1px solid #f5f5f5",
  },
  chip: {
    flex:1, display:"flex", flexDirection:"column", alignItems:"center",
    padding:"10px 8px", borderRadius:12, gap:2,
  },
  balRow: {
    display:"flex", alignItems:"center", padding:"12px 0",
    borderBottom:"1px solid #f7f7f7",
  },
  numBox: {
    display:"flex", flexDirection:"column", alignItems:"center",
    minWidth:36,
  },
  numLabel: { fontSize:10, color:"#bbb", fontWeight:600, textTransform:"uppercase", letterSpacing:"0.04em" },

  filterRow: { display:"flex", gap:8, flexWrap:"wrap" },
  filterSelect: {
    padding:"6px 10px", borderRadius:8, border:"1px solid #e0e0e0",
    fontSize:13, color:"#333", background:"#fafafa", cursor:"pointer", outline:"none",
  },

  tableWrap: { overflowX:"auto" },
  table: { width:"100%", borderCollapse:"collapse" },
  th: {
    textAlign:"left", padding:"10px 14px", fontSize:12, fontWeight:600,
    color:"#888", background:"#fafafa", borderBottom:"1px solid #f0f0f0", whiteSpace:"nowrap",
  },
  td: { padding:"12px 14px", fontSize:13, color:"#333", borderBottom:"1px solid #f7f7f7", verticalAlign:"middle" },
  tr: {},
  emptyCell: { padding:"32px 14px", textAlign:"center", color:"#bbb", fontSize:13 },

  empCell: { display:"flex", alignItems:"center", gap:9 },
  avatar: {
    width:32, height:32, borderRadius:"50%",
    display:"flex", alignItems:"center", justifyContent:"center",
    fontSize:11, fontWeight:700, color:"#fff", flexShrink:0,
  },
  empName: { fontWeight:600, fontSize:13 },

  badge: { display:"inline-block", padding:"3px 10px", borderRadius:20, fontSize:11, fontWeight:600 },
  statusBadge: { display:"inline-flex", alignItems:"center", gap:6, padding:"4px 10px", borderRadius:20, fontSize:12, fontWeight:600 },
  dot: { width:7, height:7, borderRadius:"50%", display:"inline-block" },

  /* Reason button */
  reasonBtn: {
    padding:"4px 10px", borderRadius:8, fontSize:12, fontWeight:600,
    cursor:"pointer", border:"none", transition:"opacity 0.15s",
  },
  reasonBtnActive: { background:"#eff6ff", color:"#2563eb" },
  reasonBtnEmpty:  { background:"transparent", color:"#ccc", cursor:"default" },

  decisionBtns: { display:"flex", gap:6 },
  approveBtn: {
    padding:"4px 10px", borderRadius:8, border:"1px solid #16a34a",
    background:"rgba(22,163,74,0.08)", color:"#16a34a", fontSize:11, fontWeight:700, cursor:"pointer",
  },
  rejectBtn: {
    padding:"4px 10px", borderRadius:8, border:"1px solid #dc2626",
    background:"rgba(220,38,38,0.07)", color:"#dc2626", fontSize:11, fontWeight:700, cursor:"pointer",
  },

  empSelect: {
    width:"100%", padding:"8px 12px", borderRadius:10, border:"1px solid #e0e0e0",
    fontSize:13, background:"#fafafa", outline:"none", cursor:"pointer", color:"#333",
  },

  field: { marginBottom:14 },
  label: { display:"block", fontSize:12, fontWeight:600, color:"#555", marginBottom:5 },
  input: {
    width:"100%", padding:"9px 12px", borderRadius:10, border:"1px solid #e0e0e0",
    fontSize:13, color:"#222", background:"#fafafa", outline:"none", fontFamily:"inherit", boxSizing:"border-box",
  },
  dateRow: { display:"flex", gap:10, marginBottom:14 },
  submitBtn: {
    width:"100%", padding:12, borderRadius:12, border:"none",
    background:"#1a2744", color:"#fff", fontSize:14, fontWeight:700, cursor:"pointer", marginTop:4,
  },

  spinWrap: { display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", minHeight:300 },
  spinner: {
    width:36, height:36, borderRadius:"50%", border:"3px solid #e0e0e0",
    borderTopColor:"#1a2744", animation:"spin 0.8s linear infinite",
  },

  toast: { position:"fixed", top:20, right:20, zIndex:9999, padding:"12px 20px", borderRadius:12, fontSize:13, fontWeight:600, boxShadow:"0 4px 20px rgba(0,0,0,0.15)" },
  toastOk:  { background:"#ecfdf5", color:"#15803d", border:"1px solid #bbf7d0" },
  toastErr: { background:"#fef2f2", color:"#b91c1c", border:"1px solid #fecaca" },

  /* Reason Modal */
  modalOverlay: {
    position:"fixed", inset:0, background:"rgba(0,0,0,0.45)", zIndex:10000,
    display:"flex", alignItems:"center", justifyContent:"center",
    backdropFilter:"blur(2px)",
  },
  modalBox: {
    background:"#fff", borderRadius:20, width:"100%", maxWidth:420,
    margin:24, boxShadow:"0 20px 60px rgba(0,0,0,0.2)", overflow:"hidden",
  },
  modalHeader: {
    display:"flex", alignItems:"center", gap:12,
    padding:"20px 20px 16px", borderBottom:"1px solid #f0f0f0",
  },
  modalAvatar: {
    width:40, height:40, borderRadius:"50%",
    background:"#1a2744", color:"#fff",
    display:"flex", alignItems:"center", justifyContent:"center",
    fontSize:14, fontWeight:700, flexShrink:0,
  },
  modalName:     { fontSize:15, fontWeight:700, color:"#1a1a2e" },
  modalSubtitle: { fontSize:12, color:"#888", marginTop:1 },
  modalClose: {
    marginLeft:"auto", background:"none", border:"none",
    fontSize:16, color:"#aaa", cursor:"pointer", padding:"4px 8px", borderRadius:8,
  },
  modalBody: { padding:"20px" },
  modalReason: {
    margin:0, fontSize:14, color:"#333", lineHeight:1.7,
    background:"#f8faff", padding:"14px 16px", borderRadius:12,
    border:"1px solid #e8ecff", whiteSpace:"pre-wrap",
  },
  modalEmpty: { margin:0, fontSize:13, color:"#bbb", fontStyle:"italic", textAlign:"center", padding:"8px 0" },
  modalFooter: { padding:"0 20px 20px", display:"flex", justifyContent:"flex-end" },
  modalDismiss: {
    padding:"8px 20px", borderRadius:10, border:"1px solid #e0e0e0",
    background:"#f9f9f9", color:"#555", fontSize:13, fontWeight:600, cursor:"pointer",
  },

  /* On Leave Today panel */
  todayCard: {
    background:"#fff", borderRadius:16, marginBottom:24,
    boxShadow:"0 1px 4px rgba(0,0,0,0.07), 0 4px 24px rgba(0,0,0,0.05)",
    overflow:"hidden",
  },
  todayHeader: {
    display:"flex", alignItems:"center", justifyContent:"space-between",
    padding:"16px 20px", borderBottom:"1px solid #f0f0f0",
    background:"linear-gradient(135deg, #f0f7ff 0%, #fafafa 100%)",
  },
  todayIcon: { fontSize:22 },
  todayTitle: { fontSize:15, fontWeight:700, color:"#1a1a2e" },
  todayDate:  { fontSize:11, color:"#888", marginTop:1 },
  todayCount: {
    fontSize:28, fontWeight:800, color:"#1a2744", lineHeight:1,
    display:"flex", flexDirection:"column", alignItems:"center",
  },
  todayCountLabel: { fontSize:10, fontWeight:600, color:"#aaa", textTransform:"uppercase", letterSpacing:"0.06em", marginTop:2 },
  todayEmpty: {
    padding:"24px", textAlign:"center", fontSize:13, color:"#aaa", fontWeight:500,
  },
  todayList: { display:"flex", flexDirection:"column" },
  todayRow: {
    display:"flex", alignItems:"center", gap:12,
    padding:"12px 20px", borderBottom:"1px solid #f7f7f7",
    transition:"background 0.1s",
  },
};

export default LeavesPage;
