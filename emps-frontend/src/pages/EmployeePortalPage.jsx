import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "../context/AuthContext";

/* ── helpers ──────────────────────────────────────────────────── */
const today = () => new Date().toISOString().slice(0, 10);

const BAR_COLORS = ["#4f7fe8", "#4fe87c", "#e84f91", "#e8c84f", "#4fc4e8", "#8b4fe8"];

const MONTHS = [
  "January","February","March","April","May","June",
  "July","August","September","October","November","December",
];

/* ── styles ───────────────────────────────────────────────────── */
const S = {
  page:      { padding: "24px", maxWidth: 900, margin: "0 auto" },
  heading:   { fontSize: 20, fontWeight: 700, marginBottom: 4, color: "#1a1a2e" },
  sub:       { fontSize: 13, color: "#666", marginBottom: 28 },
  card:      { background: "#fff", borderRadius: 12, border: "1px solid #e8e8f0", padding: "20px 24px", boxShadow: "0 1px 4px rgba(0,0,0,0.05)", marginBottom: 20 },
  cardTitle: { fontSize: 15, fontWeight: 700, color: "#1a1a2e", marginBottom: 16 },
  label:     { fontSize: 12, fontWeight: 600, color: "#555", marginBottom: 4, display: "block" },
  input:     { width: "100%", boxSizing: "border-box", padding: "8px 10px", border: "1px solid #ddd", borderRadius: 6, fontSize: 13, marginBottom: 12, background: "#fafafa" },
  select:    { width: "100%", boxSizing: "border-box", padding: "8px 10px", border: "1px solid #ddd", borderRadius: 6, fontSize: 13, marginBottom: 12, background: "#fafafa" },
  textarea:  { width: "100%", boxSizing: "border-box", padding: "8px 10px", border: "1px solid #ddd", borderRadius: 6, fontSize: 13, marginBottom: 12, background: "#fafafa", resize: "vertical", minHeight: 72 },
  btn:       { padding: "9px 20px", borderRadius: 8, border: "none", fontWeight: 600, fontSize: 13, cursor: "pointer", background: "#4f7fe8", color: "#fff" },
  btnGreen:  { padding: "9px 20px", borderRadius: 8, border: "none", fontWeight: 600, fontSize: 13, cursor: "pointer", background: "#1a7a3a", color: "#fff" },
  toast: (ok) => ({
    position: "fixed", top: 20, right: 20,
    background: ok ? "#1a7a3a" : "#9b1c1c",
    color: "#fff", padding: "12px 20px", borderRadius: 10,
    fontWeight: 600, fontSize: 13, zIndex: 9999,
    boxShadow: "0 4px 16px rgba(0,0,0,0.18)",
  }),
  twoCol: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 },
};

/* ══════════════════════════════════════════════════════════════ */
const EmployeePortalPage = () => {
  const { api, user } = useAuth();
  const empId = user?.employeeId;

  /* ── toast ──────────────────────────────────────────────────── */
  const [toast, setToast] = useState(null);
  const toastTimer = useRef(null);
  const showToast = (msg, ok = true) => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast({ msg, ok });
    toastTimer.current = setTimeout(() => setToast(null), 4000);
  };

  /* ── Leave balance & types ──────────────────────────────────── */
  const [leaveTypes, setLeaveTypes] = useState([]);
  const [balances, setBalances] = useState([]);
  const [leavesLoading, setLeavesLoading] = useState(true);

  const loadLeaveData = useCallback(async () => {
    try {
      const [types, bal] = await Promise.all([
        api.listLeaveTypes(),
        api.leaveBalance({}),
      ]);
      setLeaveTypes(Array.isArray(types) ? types : []);
      setBalances(Array.isArray(bal) ? bal : []);
    } catch { /* ignore */ } finally {
      setLeavesLoading(false);
    }
  }, [api]);

  useEffect(() => { loadLeaveData(); }, [loadLeaveData]);

  /* ── Leave request form ─────────────────────────────────────── */
  const [leaveForm, setLeaveForm] = useState({
    leaveTypeId: "", startDate: today(), endDate: today(), reason: "",
  });

  const handleLeaveSubmit = async (e) => {
    e.preventDefault();
    try {
      await api.requestLeave({
        leaveTypeId: Number(leaveForm.leaveTypeId),
        startDate: leaveForm.startDate,
        endDate: leaveForm.endDate,
        reason: leaveForm.reason || undefined,
      });
      showToast("Leave request submitted successfully.");
      setLeaveForm({ leaveTypeId: "", startDate: today(), endDate: today(), reason: "" });
      loadLeaveData();           // refresh balances after request
    } catch (err) {
      showToast(err?.message || "Failed to submit leave request.", false);
    }
  };

  /* ── Payslip ────────────────────────────────────────────────── */
  const [payslipYear,    setPayslipYear]    = useState(new Date().getFullYear());
  const [payslipMonth,   setPayslipMonth]   = useState(new Date().getMonth() + 1);
  const [payslipData,    setPayslipData]    = useState(null);
  const [payslipLoading, setPayslipLoading] = useState(false);

  const fetchPayslip = async () => {
    if (!empId) return showToast("Employee profile not linked to your account.", false);
    setPayslipLoading(true);
    setPayslipData(null);
    try {
      const data = await api.payrollPayslip({ employeeId: empId, year: payslipYear, month: payslipMonth });
      setPayslipData(data);
    } catch (err) {
      showToast(err?.message || "No payslip found for this period.", false);
    } finally {
      setPayslipLoading(false);
    }
  };

  const downloadPayslip = () => {
    if (!payslipData) return;
    const d = payslipData.payslipData || payslipData;
    const lines = [
      "===== PAYMENT RECEIPT =====",
      `Employee: ${d.fullName || "—"}`,
      `Period:   ${d.month || payslipMonth}/${d.year || payslipYear}`,
      `Basic Salary:     PKR ${Number(d.basicSalary    || 0).toLocaleString()}`,
      `Overtime Pay:     PKR ${Number(d.overtimePay    || 0).toLocaleString()}`,
      `Total Deductions: PKR ${Number(d.totalDeductions|| 0).toLocaleString()}`,
      `Net Salary:       PKR ${Number(d.netSalary      || 0).toLocaleString()}`,
      "",
      `Reference: ${d.payrollId  || "—"}`,
      `Signature:  ${d.signature  || "—"}`,
      "===========================",
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/plain" });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement("a");
    a.href     = url;
    a.download = `payslip-${payslipYear}-${String(payslipMonth).padStart(2, "0")}.txt`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("Payslip downloaded.");
  };

  /* ── render ─────────────────────────────────────────────────── */
  return (
    <div style={S.page}>
      {toast && <div style={S.toast(toast.ok)}>{toast.msg}</div>}

      <h1 style={S.heading}>My Portal</h1>
      <p style={S.sub}>Welcome, {user?.username}.</p>

      {/* ── 1. Leave Balance ─────────────────────────────────── */}
      <div style={S.card}>
        <p style={S.cardTitle}>My Leave Balance</p>
        {leavesLoading ? (
          <p style={{ color: "#aaa", fontSize: 13 }}>Loading…</p>
        ) : balances.length === 0 ? (
          <p style={{ color: "#aaa", fontSize: 13 }}>No leave balance data available.</p>
        ) : (
          <div style={{ display: "flex", gap: 16, flexWrap: "wrap" }}>
            {balances.map((b, i) => {
              // API returns camelCase — guard both casings for safety
              const used  = Number(b.approvedDays ?? b.ApprovedDays ?? 0);
              const max   = Number(b.maxDays      ?? b.MaxDays      ?? 0);
              const name  = b.leaveName  ?? b.LeaveName  ?? "—";
              const key   = b.leaveTypeId ?? b.LeaveTypeID ?? i;
              const rem   = Math.max(0, max - used);
              const pct   = max > 0 ? Math.min((used / max) * 100, 100) : 0;
              const color = BAR_COLORS[i % BAR_COLORS.length];
              const low   = rem < 2;
              return (
                <div key={key} style={{
                  background: "#f8f9ff", border: "1px solid #e8e8f0",
                  borderRadius: 10, padding: "14px 18px",
                  minWidth: 160, flex: "1 1 160px",
                }}>
                  <p style={{ fontSize: 13, fontWeight: 700, color: "#1a1a2e", marginBottom: 6 }}>{name}</p>
                  <div style={{ background: "#e8e8f0", borderRadius: 999, height: 7, marginBottom: 8 }}>
                    <div style={{ background: color, width: `${pct}%`, height: 7, borderRadius: 999, transition: "width .4s" }} />
                  </div>
                  <p style={{ fontSize: 12, color: "#555", margin: 0 }}>
                    <strong style={{ color: low ? "#9b1c1c" : color }}>{rem}</strong> remaining / {max} days
                  </p>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ── 2 & 3: Request Leave + Download Receipt side-by-side ─ */}
      <div style={S.twoCol}>

        {/* ── 2. Request Leave ──────────────────────────────── */}
        <div style={S.card}>
          <p style={S.cardTitle}>Request Leave</p>
          <form onSubmit={handleLeaveSubmit}>
            <label style={S.label}>Leave Type</label>
            <select
              style={S.select}
              value={leaveForm.leaveTypeId}
              onChange={(e) => setLeaveForm((p) => ({ ...p, leaveTypeId: e.target.value }))}
              required
            >
              <option value="">Select type…</option>
              {leaveTypes.map((lt) => (
                <option key={lt.LeaveTypeID} value={lt.LeaveTypeID}>{lt.LeaveName}</option>
              ))}
            </select>

            <label style={S.label}>From</label>
            <input
              type="date" style={S.input}
              value={leaveForm.startDate}
              onChange={(e) => setLeaveForm((p) => ({ ...p, startDate: e.target.value }))}
              required
            />

            <label style={S.label}>To</label>
            <input
              type="date" style={S.input}
              value={leaveForm.endDate}
              min={leaveForm.startDate}
              onChange={(e) => setLeaveForm((p) => ({ ...p, endDate: e.target.value }))}
              required
            />

            <label style={S.label}>Reason (optional)</label>
            <textarea
              style={S.textarea}
              value={leaveForm.reason}
              onChange={(e) => setLeaveForm((p) => ({ ...p, reason: e.target.value }))}
              placeholder="Brief reason for leave…"
            />

            <button type="submit" style={S.btn}>Submit Request</button>
          </form>
        </div>

        {/* ── 3. Download Payment Receipt ───────────────────── */}
        <div style={S.card}>
          <p style={S.cardTitle}>Download Payment Receipt</p>

          <label style={S.label}>Year</label>
          <input
            type="number" style={S.input}
            value={payslipYear}
            min={2020} max={new Date().getFullYear()}
            onChange={(e) => setPayslipYear(Number(e.target.value))}
          />

          <label style={S.label}>Month</label>
          <select
            style={S.select}
            value={payslipMonth}
            onChange={(e) => setPayslipMonth(Number(e.target.value))}
          >
            {MONTHS.map((m, i) => (
              <option key={i + 1} value={i + 1}>{m}</option>
            ))}
          </select>

          <div style={{ display: "flex", gap: 8, marginTop: 4 }}>
            <button type="button" style={S.btn} onClick={fetchPayslip} disabled={payslipLoading}>
              {payslipLoading ? "Loading…" : "Fetch Payslip"}
            </button>
            {payslipData && (
              <button type="button" style={S.btnGreen} onClick={downloadPayslip}>
                ⬇ Download
              </button>
            )}
          </div>

          {payslipData && (() => {
            const d = payslipData.payslipData || payslipData;
            return (
              <div style={{
                marginTop: 16, background: "#f8f9ff",
                border: "1px solid #e8e8f0", borderRadius: 8,
                padding: "12px 16px", fontSize: 13,
              }}>
                <p style={{ fontWeight: 700, marginBottom: 8, color: "#1a1a2e" }}>
                  {MONTHS[(d.month || payslipMonth) - 1]} {d.year || payslipYear}
                </p>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "4px 12px" }}>
                  <span style={{ color: "#666" }}>Basic Salary</span>
                  <span style={{ fontWeight: 600 }}>PKR {Number(d.basicSalary || 0).toLocaleString()}</span>
                  <span style={{ color: "#666" }}>Overtime</span>
                  <span style={{ fontWeight: 600, color: "#1a7a3a" }}>+ PKR {Number(d.overtimePay || 0).toLocaleString()}</span>
                  <span style={{ color: "#666" }}>Deductions</span>
                  <span style={{ fontWeight: 600, color: "#9b1c1c" }}>- PKR {Number(d.totalDeductions || 0).toLocaleString()}</span>
                  <span style={{ color: "#1a1a2e", fontWeight: 700, borderTop: "1px solid #ddd", paddingTop: 6 }}>Net Salary</span>
                  <span style={{ fontWeight: 800, color: "#4f7fe8", borderTop: "1px solid #ddd", paddingTop: 6 }}>
                    PKR {Number(d.netSalary || 0).toLocaleString()}
                  </span>
                </div>
              </div>
            );
          })()}
        </div>

      </div>
    </div>
  );
};

export default EmployeePortalPage;
