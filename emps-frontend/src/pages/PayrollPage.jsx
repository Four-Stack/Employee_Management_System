import { useEffect, useState, useCallback } from "react";
import ROLES from "../constants/roles";
import { useAuth } from "../context/AuthContext";
import { getCurrentPeriod } from "../utils/date";
import { formatCurrency, formatDate, toReadableError } from "../utils/format";

/* ─── helpers ───────────────────────────────────────────────────── */
const MONTH_NAMES = [
  "January","February","March","April","May","June",
  "July","August","September","October","November","December",
];
const monthLabel = (m, y) => `${MONTH_NAMES[(m || 1) - 1]} ${y}`;

/* ─── Status Pill ────────────────────────────────────────────────── */
const StatusPill = ({ status }) => {
  const map = {
    Processed: { cls: "pill-green",  label: "Processed" },
    Archived:  { cls: "pill-blue",   label: "Archived"  },
    Draft:     { cls: "pill-yellow", label: "Draft"     },
    Pending:   { cls: "pill-orange", label: "Pending"   },
  };
  const s = map[status] || { cls: "pill-gray", label: status };
  return <span className={`status-pill ${s.cls}`}>{s.label}</span>;
};

/* ─── PIN Modal ──────────────────────────────────────────────────── */
const PinModal = ({ onConfirm, onCancel, payrollLabel, bankName, totalAmount }) => {
  const [pin, setPin] = useState(["", "", "", ""]);
  const [error, setError] = useState("");
  const [shaking, setShaking] = useState(false);
  const CORRECT_PIN = "1234";

  const handleDigit = (idx, val) => {
    if (!/^\d?$/.test(val)) return;
    const next = [...pin];
    next[idx] = val;
    setPin(next);
    if (val && idx < 3) document.getElementById(`pin-digit-${idx + 1}`)?.focus();
  };

  const handleKeyDown = (idx, e) => {
    if (e.key === "Backspace" && !pin[idx] && idx > 0)
      document.getElementById(`pin-digit-${idx - 1}`)?.focus();
  };

  const handleSubmit = () => {
    const entered = pin.join("");
    if (entered.length < 4) { setError("Please enter all 4 digits."); return; }
    if (entered !== CORRECT_PIN) {
      setError("Incorrect PIN. Please try again.");
      setShaking(true);
      setPin(["", "", "", ""]);
      setTimeout(() => { setShaking(false); document.getElementById("pin-digit-0")?.focus(); }, 500);
      return;
    }
    onConfirm();
  };

  return (
    <div className="modal-overlay">
      <div className="modal-card">
        <div className="modal-icon-wrap">
          <div className="modal-icon">🔐</div>
          <h2 className="modal-title">Confirm Payroll Run</h2>
          <p className="modal-subtitle">{payrollLabel} · {bankName || "No bank selected"}</p>
          {totalAmount && <p className="modal-amount">{formatCurrency(totalAmount)}</p>}
        </div>

        <p className="modal-desc">
          Enter your 4-digit security PIN to process payroll.<br />
          <strong className="text-danger">This action is irreversible.</strong>
        </p>

        <div className={`pin-row ${shaking ? "pin-shake" : ""}`}>
          {pin.map((d, i) => (
            <input
              key={i}
              id={`pin-digit-${i}`}
              type="password"
              inputMode="numeric"
              maxLength={1}
              value={d}
              onChange={e => handleDigit(i, e.target.value)}
              onKeyDown={e => handleKeyDown(i, e)}
              autoFocus={i === 0}
              className={`pin-box ${d ? "pin-box--filled" : ""}`}
            />
          ))}
        </div>

        {error && <p className="pin-error">{error}</p>}

        <div className="modal-actions">
          <button className="btn btn-ghost" onClick={onCancel}>Cancel</button>
          <button className="btn btn-primary" onClick={handleSubmit} style={{ flex: 2 }}>
            Confirm &amp; Process
          </button>
        </div>
      </div>
    </div>
  );
};

/* ─── Deductions Warning Modal ───────────────────────────────────── */
const DeductionsWarningModal = ({ count, onGoToDeductions, onClose }) => (
  <div className="modal-overlay">
    <div className="modal-card">
      <div className="modal-icon-wrap">
        <div className="modal-icon modal-icon--warn">⚠️</div>
        <h2 className="modal-title" style={{ color: "#991b1b" }}>Pending Deductions</h2>
        <p className="modal-subtitle">
          There {count === 1 ? "is" : "are"}{" "}
          <strong className="text-danger">{count} pending deduction{count !== 1 ? "s" : ""}</strong>{" "}
          for this period. All deductions must be <strong>applied or waived</strong> before payroll can be processed.
        </p>
      </div>
      <div className="modal-actions">
        <button className="btn btn-ghost" onClick={onClose}>Dismiss</button>
        <button className="btn btn-danger" onClick={onGoToDeductions} style={{ flex: 2 }}>
          Go to Deductions →
        </button>
      </div>
    </div>
  </div>
);

/* ─── Main Component ─────────────────────────────────────────────── */
const PayrollPage = () => {
  const { api, user } = useAuth();
  const period = getCurrentPeriod();

  const [employees, setEmployees]           = useState([]);
  const [historyRows, setHistoryRows]       = useState([]);
  const [bankAccounts, setBankAccounts]     = useState([]);
  const [selectedBank, setSelectedBank]     = useState(null);
  const [previewRows, setPreviewRows]       = useState([]);
  const [pendingCount, setPendingCount]     = useState(0);

  // ── date / lock logic ─────────────────────────────────────────────────
  const today       = new Date();
  const todayDay    = today.getDate();        // 1–31
  const canRunToday = todayDay >= 2;          // allowed on the 2nd or later

  const [isPayrollProcessed, setIsPayrollProcessed] = useState(false);

  // Advance one month forward
  const nextPeriod = (m, y) =>
    m === 12 ? { month: 1, year: y + 1 } : { month: m + 1, year: y };

  const [processForm, setProcessForm] = useState({ month: period.month, year: period.year, bankAccountId: "" });
  const [historyFilter, setHistoryFilter] = useState({ month: period.month, year: period.year, employeeId: "" });

  const [loading, setLoading]               = useState(true);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [processing, setProcessing]         = useState(false);

  const [error, setError]     = useState("");
  const [message, setMessage] = useState("");
  const [showPin, setShowPin]               = useState(false);
  const [showDeductionWarn, setShowDeductionWarn] = useState(false);

  const isHR       = user?.role === ROLES.HR;
  const isAdmin    = user?.role === ROLES.ADMIN;
  const isEmployee = user?.role === ROLES.EMPLOYEE;
  const canProcess = isAdmin || isHR;

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const reqs = [api.payrollHistory({ month: period.month, year: period.year })];
        if (!isEmployee) {
          reqs.push(api.listEmployees({ includeDeleted: false }));
          reqs.push(api.listBankAccounts());
          reqs.push(api.listDeductions({ month: period.month, year: period.year }));
        } else {
          reqs.push(Promise.resolve([]), Promise.resolve([]), Promise.resolve([]));
        }
        const [history, emps, banks, deductions] = await Promise.all(reqs);
        if (!cancelled) {
          setHistoryRows(history || []);
          setEmployees(emps || []);
          const bankList = banks || [];
          setBankAccounts(bankList);

          // If history rows exist for the current period, payroll is already processed.
          // Advance processForm to next month ONCE here so loadPreview never sees the
          // processed month and never flips isPayrollProcessed back to false.
          const alreadyProcessed = Array.isArray(history) && history.length > 0;
          setIsPayrollProcessed(alreadyProcessed);

          if (bankList.length > 0) {
            setSelectedBank(bankList[0]);
            if (alreadyProcessed) {
              const np = nextPeriod(period.month, period.year);
              setProcessForm(_ => ({ month: np.month, year: np.year, bankAccountId: String(bankList[0].BankAccountID) }));
            } else {
              setProcessForm(p => ({ ...p, bankAccountId: String(bankList[0].BankAccountID) }));
            }
          } else if (alreadyProcessed) {
            const np = nextPeriod(period.month, period.year);
            setProcessForm(_ => ({ month: np.month, year: np.year, bankAccountId: "" }));
          }

          const pending = (Array.isArray(deductions) ? deductions : []).filter(d => d.DeductionStatus === "Pending");
          setPendingCount(pending.length);
        }
      } catch (e) {
        if (!cancelled) setError(toReadableError(e));
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => { cancelled = true; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleBankChange = (id) => {
    setProcessForm(p => ({ ...p, bankAccountId: id }));
    setSelectedBank(bankAccounts.find(a => String(a.BankAccountID) === id) || null);
  };

  const loadPreview = useCallback(async () => {
    if (!canProcess) return;
    setPreviewLoading(true);
    try {
      const [rows, deductions] = await Promise.all([
        api.payrollCalculate({ month: Number(processForm.month), year: Number(processForm.year) }),
        api.listDeductions({ month: Number(processForm.month), year: Number(processForm.year) }),
      ]);
      setPreviewRows(rows || []);
      const pending = (Array.isArray(deductions) ? deductions : []).filter(d => d.DeductionStatus === "Pending");
      setPendingCount(pending.length);
    } catch { /* silent */ } finally {
      setPreviewLoading(false);
    }
  }, [api, canProcess, processForm.month, processForm.year]);

  useEffect(() => { loadPreview(); }, [loadPreview]);

  const handleProcessClick = async () => {
    setError(""); setMessage("");
    if (!processForm.bankAccountId) { setError("Please select a bank account."); return; }
    if (isPayrollProcessed) { setError(`Payroll for ${monthLabel(processForm.month, processForm.year)} is already processed.`); return; }
    if (!canRunToday) { setError("Payroll can only be processed from the 2nd of each month onwards."); return; }
    try {
      const deductions = await api.listDeductions({ month: Number(processForm.month), year: Number(processForm.year) });
      const pending = (Array.isArray(deductions) ? deductions : []).filter(d => d.DeductionStatus === "Pending");
      if (pending.length > 0) { setPendingCount(pending.length); setShowDeductionWarn(true); return; }
    } catch { /* backend will also block it */ }
    setShowPin(true);
  };

  const doProcess = async () => {
    setShowPin(false); setProcessing(true); setError(""); setMessage("");
    try {
      const result = await api.payrollProcess({
        month: Number(processForm.month),
        year: Number(processForm.year),
        bankAccountId: processForm.bankAccountId ? Number(processForm.bankAccountId) : undefined,
      });
      setMessage(`Payroll processed for ${result.recordsProcessed} employees.`);
      // Mark as processed and advance to next month so the banner flips to green
      setIsPayrollProcessed(true);
      const np = nextPeriod(Number(processForm.month), Number(processForm.year));
      setProcessForm(p => ({ ...p, month: np.month, year: np.year }));
      const history = await api.payrollHistory({ month: Number(historyFilter.month), year: Number(historyFilter.year) });
      setHistoryRows(history || []);
      if (bankAccounts.length > 0) {
        const banks = await api.listBankAccounts();
        setBankAccounts(banks || []);
        const refreshed = (banks || []).find(b => String(b.BankAccountID) === processForm.bankAccountId);
        setSelectedBank(refreshed || null);
      }
    } catch (e) {
      const msg = toReadableError(e);
      if (msg.includes("INSUFFICIENT_FUNDS")) setError("Insufficient funds. A fund request has been sent to Finance.");
      else if (msg.includes("PENDING_DEDUCTIONS")) setError("There are still pending deductions. Please resolve them first.");
      else setError(msg);
    } finally { setProcessing(false); }
  };

  const fetchHistory = async () => {
    setError("");
    try {
      const rows = await api.payrollHistory({
        month: historyFilter.month ? Number(historyFilter.month) : undefined,
        year: historyFilter.year ? Number(historyFilter.year) : undefined,
        employeeId: historyFilter.employeeId ? Number(historyFilter.employeeId) : undefined,
      });
      setHistoryRows(rows || []);
    } catch (e) { setError(toReadableError(e)); }
  };

  const grossPayroll     = previewRows.reduce((s, r) => s + (r.basicSalary || 0) + (r.overtimePay || 0), 0);
  const totalDeductions  = previewRows.reduce((s, r) => s + (r.totalDeductions || 0), 0);
  const netPayroll       = previewRows.reduce((s, r) => s + (r.netSalary || 0), 0);
  const totalOvertimePay = previewRows.reduce((s, r) => s + (r.overtimePay || 0), 0);
  const currentPeriodLabel = monthLabel(processForm.month, processForm.year);
  const runId = `PR-${processForm.year}-${String(processForm.month).padStart(2, "0")}`;

  if (loading) return <div className="pr-loading">Loading payroll…</div>;

  return (
    <div className="pr-page">
      <style>{`
        /* ── Reset & Base ── */
        .pr-page { display:flex; flex-direction:column; gap:1.5rem; padding:2rem; font-family:'Inter',system-ui,sans-serif; background:#f6f8fb; min-height:100vh; box-sizing:border-box; }

        /* ── Cards ── */
        .pr-card { background:#fff; border-radius:16px; border:1px solid #e8edf3; box-shadow:0 1px 3px rgba(0,0,0,0.05),0 4px 12px rgba(0,0,0,0.04); padding:1.75rem; animation:fadeUp .3s ease both; }
        @keyframes fadeUp { from{opacity:0;transform:translateY(10px)} to{opacity:1;transform:translateY(0)} }

        /* ── Page Header ── */
        .pr-header { display:flex; align-items:flex-start; justify-content:space-between; gap:1rem; flex-wrap:wrap; margin-bottom:1.25rem; }
        .pr-title { margin:0; font-size:1.5rem; font-weight:800; color:#0f172a; letter-spacing:-0.02em; }
        .pr-subtitle { margin:.25rem 0 0; font-size:.875rem; color:#64748b; font-weight:500; }
        .run-id-badge { display:inline-flex; align-items:center; padding:.3rem .9rem; background:#f0f5ff; border:1px solid #c7d7f9; border-radius:999px; font-size:.75rem; font-weight:700; color:#2563eb; font-family:'Fira Code','Courier New',monospace; letter-spacing:.04em; white-space:nowrap; }

        /* ── Banners ── */
        .banner { display:flex; align-items:flex-start; gap:.75rem; padding:.9rem 1.1rem; border-radius:12px; font-size:.85rem; }
        .banner-icon { font-size:1rem; flex-shrink:0; margin-top:.05rem; }
        .banner p { margin:0; line-height:1.5; }
        .banner-warn  { background:#fffbeb; border:1px solid #fcd34d; color:#78350f; }
        .banner-success { background:#f0fdf4; border:1px solid #86efac; color:#166534; }
        .banner-error { background:#fff1f2; border:1px solid #fca5a5; color:#991b1b; }

        /* ── Stats Grid ── */
        .stats-grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(200px,1fr)); gap:1rem; }
        .stat-card { background:#fff; border-radius:14px; border:1px solid #e8edf3; box-shadow:0 1px 3px rgba(0,0,0,0.05); padding:1.25rem 1.4rem; display:flex; align-items:center; justify-content:space-between; gap:1rem; transition:box-shadow .2s; }
        .stat-card:hover { box-shadow:0 4px 16px rgba(0,0,0,0.08); }
        .stat-label { font-size:.7rem; font-weight:700; text-transform:uppercase; letter-spacing:.06em; color:#94a3b8; }
        .stat-value { font-size:1.3rem; font-weight:800; margin:.25rem 0 0; letter-spacing:-.02em; }
        .stat-icon { width:46px; height:46px; border-radius:12px; display:flex; align-items:center; justify-content:center; font-size:1.2rem; flex-shrink:0; }
        .stat-purple .stat-value  { color:#7c3aed; }
        .stat-purple .stat-icon   { background:#f3f0ff; }
        .stat-green  .stat-value  { color:#16a34a; }
        .stat-green  .stat-icon   { background:#f0fdf4; }
        .stat-red    .stat-value  { color:#dc2626; }
        .stat-red    .stat-icon   { background:#fff1f2; }
        .stat-blue   .stat-value  { color:#2563eb; }
        .stat-blue   .stat-icon   { background:#eff6ff; }

        /* ── Progress Steps ── */
        .steps-row { display:flex; align-items:center; justify-content:center; gap:0; margin-bottom:2rem; }
        .step-wrap  { display:flex; align-items:center; }
        .step       { display:flex; flex-direction:column; align-items:center; gap:.4rem; }
        .step-circle { width:44px; height:44px; border-radius:50%; display:flex; align-items:center; justify-content:center; font-size:1rem; font-weight:700; border:2.5px solid; transition:all .2s; }
        .step-circle--done   { background:#dcfce7; border-color:#22c55e; color:#15803d; }
        .step-circle--active { background:#eff6ff; border-color:#3b82f6; color:#2563eb; }
        .step-circle--idle   { background:#f8fafc; border-color:#e2e8f0; color:#94a3b8; }
        .step-label { font-size:.72rem; font-weight:600; text-align:center; max-width:90px; line-height:1.3; }
        .step-label--done   { color:#15803d; }
        .step-label--active { color:#2563eb; }
        .step-label--idle   { color:#94a3b8; }
        .step-connector { height:2.5px; width:56px; margin:0 .25rem .9rem; transition:background .2s; }
        .step-connector--done { background:linear-gradient(90deg,#22c55e,#22c55e); }
        .step-connector--idle { background:#e8edf3; }
        .pending-tag { display:block; font-size:.65rem; background:#fef2f2; color:#dc2626; border-radius:4px; padding:1px 5px; margin-top:3px; font-weight:700; }

        /* ── Controls Row ── */
        .controls-row { display:flex; flex-wrap:wrap; gap:1rem; align-items:flex-end; }
        .form-field { display:flex; flex-direction:column; gap:.35rem; }
        .form-label { font-size:.72rem; font-weight:700; color:#64748b; text-transform:uppercase; letter-spacing:.05em; }
        .form-field-grow { flex:1; min-width:220px; }

        /* ── Inputs ── */
        .pr-input, .pr-select {
          border:1.5px solid #e2e8f0; border-radius:9px; padding:.55rem .85rem;
          font-size:.875rem; outline:none; background:#f8fafc; color:#1e293b;
          transition:border-color .15s, background .15s, box-shadow .15s;
          font-family:inherit;
        }
        .pr-input:focus, .pr-select:focus { border-color:#3b82f6; background:#fff; box-shadow:0 0 0 3px rgba(59,130,246,.12); }
        .pr-select { cursor:pointer; }
        .pr-input[type="number"] { width:80px; }

        /* ── Bank Info Strip ── */
        .bank-strip { margin-top:1.25rem; background:#f8fafc; border:1.5px solid #e8edf3; border-radius:12px; padding:1rem 1.25rem; display:flex; gap:2rem; flex-wrap:wrap; }
        .bank-field-label { font-size:.7rem; color:#94a3b8; font-weight:700; text-transform:uppercase; letter-spacing:.05em; margin:0 0 .2rem; }
        .bank-field-value { font-size:.9rem; font-weight:700; color:#1e293b; margin:0; }
        .bank-field-value--mono { font-family:'Fira Code','Courier New',monospace; }
        .bank-field-value--green { color:#16a34a; }
        .bank-field-value--red   { color:#dc2626; }
        .insufficient-tag { margin-left:6px; font-size:.72rem; color:#dc2626; font-weight:600; }

        /* ── Warning note ── */
        .irreversible-note { margin:1.25rem 0 0; display:flex; align-items:center; gap:.45rem; justify-content:center; font-size:.78rem; color:#ea580c; font-weight:600; }

        /* ── Buttons ── */
        .btn { border-radius:10px; font-weight:700; cursor:pointer; font-size:.875rem; padding:.65rem 1.5rem; transition:all .15s; border:none; font-family:inherit; display:inline-flex; align-items:center; gap:.45rem; white-space:nowrap; }
        .btn-primary { background:linear-gradient(135deg,#1d4ed8,#3b82f6); color:#fff; box-shadow:0 4px 12px rgba(59,130,246,.35); }
        .btn-primary:hover:not(:disabled) { box-shadow:0 6px 18px rgba(59,130,246,.45); transform:translateY(-1px); }
        .btn-primary:disabled { opacity:.5; cursor:not-allowed; transform:none; box-shadow:none; }
        .btn-ghost { background:#f1f5f9; color:#475569; border:1.5px solid #e2e8f0; }
        .btn-ghost:hover { background:#e8edf3; }
        .btn-danger { background:linear-gradient(135deg,#dc2626,#ef4444); color:#fff; box-shadow:0 4px 12px rgba(220,38,38,.3); }
        .btn-danger:hover { box-shadow:0 6px 18px rgba(220,38,38,.4); transform:translateY(-1px); }

        /* ── History Section ── */
        .section-head { display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:.75rem; margin-bottom:1.25rem; }
        .section-title { margin:0; font-size:1.05rem; font-weight:800; color:#0f172a; }
        .section-desc  { margin:.15rem 0 0; font-size:.8rem; color:#64748b; }
        .filter-row    { display:flex; gap:.5rem; flex-wrap:wrap; align-items:flex-end; }

        /* ── Table ── */
        .pr-table { width:100%; border-collapse:collapse; font-size:.85rem; }
        .pr-table thead tr { border-bottom:2px solid #f1f5f9; }
        .pr-table th { padding:.65rem 1rem; text-align:left; font-size:.7rem; font-weight:700; text-transform:uppercase; letter-spacing:.07em; color:#94a3b8; white-space:nowrap; }
        .pr-table td { padding:.8rem 1rem; border-bottom:1px solid #f6f8fb; color:#334155; vertical-align:middle; }
        .pr-table tr:last-child td { border-bottom:none; }
        .pr-table tbody tr:hover td { background:#f9fafb; }
        .td-name   { font-weight:600; color:#1e293b; }
        .td-period { font-family:'Fira Code','Courier New',monospace; color:#64748b; white-space:nowrap; }
        .td-deduct { color:#dc2626; }
        .td-net    { font-weight:700; color:#2563eb; }
        .td-empty  { text-align:center; color:#94a3b8; padding:2.5rem 1rem !important; }

        /* ── Status Pills ── */
        .status-pill { display:inline-block; padding:.2rem .7rem; border-radius:999px; font-size:.7rem; font-weight:700; letter-spacing:.04em; }
        .pill-green  { background:#dcfce7; color:#15803d; }
        .pill-blue   { background:#e0f2fe; color:#0369a1; }
        .pill-yellow { background:#fef9c3; color:#854d0e; }
        .pill-orange { background:#fef3c7; color:#92400e; }
        .pill-gray   { background:#f1f5f9; color:#475569; }

        /* ── Modal ── */
        .modal-overlay { position:fixed; inset:0; background:rgba(15,23,42,.6); display:flex; align-items:center; justify-content:center; z-index:1000; backdrop-filter:blur(5px); padding:1rem; }
        .modal-card { background:#fff; border-radius:20px; padding:2.25rem; width:min(420px,100%); box-shadow:0 24px 64px rgba(0,0,0,.2); animation:modalIn .28s cubic-bezier(.34,1.56,.64,1); }
        @keyframes modalIn { from{transform:scale(.88) translateY(20px);opacity:0} to{transform:scale(1) translateY(0);opacity:1} }
        .modal-icon-wrap { text-align:center; margin-bottom:1.25rem; }
        .modal-icon { width:60px; height:60px; border-radius:50%; background:linear-gradient(135deg,#1e40af,#3b82f6); display:inline-flex; align-items:center; justify-content:center; font-size:1.5rem; box-shadow:0 8px 20px rgba(59,130,246,.35); }
        .modal-icon--warn { background:linear-gradient(135deg,#b91c1c,#ef4444); box-shadow:0 8px 20px rgba(239,68,68,.35); }
        .modal-title { margin:.75rem 0 .25rem; font-size:1.2rem; font-weight:800; color:#0f172a; }
        .modal-subtitle { margin:0; font-size:.85rem; color:#64748b; line-height:1.5; }
        .modal-amount { margin:.3rem 0 0; font-size:1.05rem; font-weight:800; color:#2563eb; }
        .modal-desc { text-align:center; font-size:.875rem; color:#475569; margin:0 0 1.25rem; line-height:1.6; }
        .modal-actions { display:flex; gap:.75rem; margin-top:1.5rem; }

        /* ── PIN ── */
        .pin-row { display:flex; gap:.75rem; justify-content:center; margin-bottom:1rem; }
        @keyframes pinShake { 0%,100%{transform:translateX(0)} 20%{transform:translateX(-8px)} 40%{transform:translateX(8px)} 60%{transform:translateX(-6px)} 80%{transform:translateX(6px)} }
        .pin-shake { animation:pinShake .4s ease; }
        .pin-box { width:56px; height:64px; text-align:center; font-size:1.8rem; font-weight:700; border:2px solid #e2e8f0; border-radius:12px; outline:none; background:#f8fafc; color:#1e40af; transition:border-color .15s, background .15s; }
        .pin-box--filled { border-color:#3b82f6; background:#eff6ff; }
        .pin-box:focus { border-color:#3b82f6; box-shadow:0 0 0 3px rgba(59,130,246,.15); }
        .pin-error { text-align:center; color:#dc2626; font-size:.82rem; margin:0 0 .75rem; }

        /* ── Misc ── */
        .text-danger { color:#dc2626; }
        .pr-loading { display:flex; align-items:center; justify-content:center; min-height:50vh; font-size:.9rem; color:#64748b; font-family:system-ui,sans-serif; }
        .divider { height:1px; background:#f1f5f9; margin:1.25rem 0; }
      `}</style>

      {/* ── Modals ── */}
      {showPin && (
        <PinModal
          onConfirm={doProcess}
          onCancel={() => setShowPin(false)}
          payrollLabel={currentPeriodLabel}
          bankName={selectedBank?.BankName}
          totalAmount={netPayroll || null}
        />
      )}
      {showDeductionWarn && (
        <DeductionsWarningModal
          count={pendingCount}
          onGoToDeductions={() => { setShowDeductionWarn(false); window.location.href = "/deductions"; }}
          onClose={() => setShowDeductionWarn(false)}
        />
      )}

      {/* ── Page Header Card ── */}
      <div className="pr-card">
        <div className="pr-header">
          <div>
            <h1 className="pr-title">Payroll Processing</h1>
            <p className="pr-subtitle">{currentPeriodLabel} — Salary Run</p>
          </div>
          <span className="run-id-badge">Run ID: {runId}</span>
        </div>

        {canProcess && isPayrollProcessed && (
          <div className="banner banner-success">
            <span className="banner-icon">✅</span>
            <p>
              <strong>Payroll for {monthLabel(period.month, period.year)} has already been processed.</strong>{" "}
              The form has been moved to the next month.
            </p>
          </div>
        )}
        {canProcess && !isPayrollProcessed && !canRunToday && (
          <div className="banner banner-warn">
            <span className="banner-icon">🔒</span>
            <p>
              <strong>Payroll processing is locked until the 2nd of each month.</strong>{" "}
              Today is the 1st — you may process payroll starting tomorrow.
            </p>
          </div>
        )}
        {canProcess && !isPayrollProcessed && canRunToday && (
          <div className="banner banner-warn">
            <span className="banner-icon">⚠️</span>
            <p>
              <strong>Payroll for {currentPeriodLabel} has not been processed yet.</strong>{" "}
              Review all employee data, deductions, and overtime before proceeding.
            </p>
          </div>
        )}
        {error && (
          <div className="banner banner-error" style={{ marginTop: "1rem" }}>
            <span className="banner-icon">❌</span>
            <p>{error}</p>
          </div>
        )}
        {message && (
          <div className="banner banner-success" style={{ marginTop: "1rem" }}>
            <span className="banner-icon">✅</span>
            <p>{message}</p>
          </div>
        )}
      </div>

      {/* ── Stats Grid ── */}
      {canProcess && (
        <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 8 }}>
          <button
            onClick={loadPreview}
            disabled={previewLoading}
            style={{
              display: "flex", alignItems: "center", gap: 6,
              padding: "6px 14px", borderRadius: 8, border: "1px solid #e2e8f0",
              background: "#f8fafc", color: "#475569", fontSize: 13,
              fontWeight: 600, cursor: previewLoading ? "not-allowed" : "pointer",
              opacity: previewLoading ? 0.6 : 1,
            }}
          >
            🔄 {previewLoading ? "Refreshing…" : "Refresh Preview"}
          </button>
        </div>
      )}
      {canProcess && (
        <div className="stats-grid" style={{ animationDelay: "60ms" }}>
          <div className="stat-card stat-purple">
            <div>
              <p className="stat-label">Total Overtime</p>
              <p className="stat-value">{previewLoading ? "—" : formatCurrency(totalOvertimePay)}</p>
            </div>
            <div className="stat-icon">⏱️</div>
          </div>
          <div className="stat-card stat-green">
            <div>
              <p className="stat-label">Gross Payroll</p>
              <p className="stat-value">{previewLoading ? "—" : formatCurrency(grossPayroll)}</p>
            </div>
            <div className="stat-icon">💵</div>
          </div>
          <div className="stat-card stat-red">
            <div>
              <p className="stat-label">Total Deductions</p>
              <p className="stat-value">{previewLoading ? "—" : formatCurrency(totalDeductions)}</p>
            </div>
            <div className="stat-icon">📉</div>
          </div>
          <div className="stat-card stat-blue">
            <div>
              <p className="stat-label">Net Payroll</p>
              <p className="stat-value">{previewLoading ? "—" : formatCurrency(netPayroll)}</p>
            </div>
            <div className="stat-icon">✅</div>
          </div>
        </div>
      )}

      {/* ── Process Payroll Card ── */}
      {canProcess && (
        <div className="pr-card" style={{ animationDelay: "120ms" }}>

          {/* Progress Steps */}
          <div className="steps-row">
            {[
              { label: "Attendance\nVerified",   done: true,               active: false },
              { label: "Deductions\nApplied",    done: pendingCount === 0, active: false },
              { label: "Overtime\nCalculated",   done: true,               active: false },
              { label: "Process\nPayroll",       done: false,              active: true  },
            ].map((step, i, arr) => (
              <div key={i} className="step-wrap">
                <div className="step">
                  <div className={`step-circle ${step.done ? "step-circle--done" : step.active ? "step-circle--active" : "step-circle--idle"}`}>
                    {step.done ? "✓" : step.active ? "○" : "–"}
                  </div>
                  <span className={`step-label ${step.done ? "step-label--done" : step.active ? "step-label--active" : "step-label--idle"}`}>
                    {step.label.replace("\\n", "\n").split("\n").map((line, j) => <span key={j} style={{ display: "block" }}>{line}</span>)}
                    {step.label.includes("Deductions") && pendingCount > 0 && (
                      <span className="pending-tag">{pendingCount} pending</span>
                    )}
                  </span>
                </div>
                {i < arr.length - 1 && (
                  <div className={`step-connector ${step.done ? "step-connector--done" : "step-connector--idle"}`} />
                )}
              </div>
            ))}
          </div>

          <div className="divider" />

          {/* Controls */}
          <div className="controls-row">
            <div className="form-field">
              <label className="form-label">Month</label>
              <select className="pr-select" value={processForm.month} onChange={e => { setProcessForm(p => ({ ...p, month: e.target.value })); setIsPayrollProcessed(false); }}>
                {MONTH_NAMES.map((n, i) => <option key={i} value={i + 1}>{n}</option>)}
              </select>
            </div>

            <div className="form-field">
              <label className="form-label">Year</label>
              <input className="pr-input" type="number" min="2000" value={processForm.year} onChange={e => { setProcessForm(p => ({ ...p, year: e.target.value })); setIsPayrollProcessed(false); }} />
            </div>

            <div className={`form-field form-field-grow`}>
              <label className="form-label">Bank Account</label>
              {bankAccounts.length === 0 ? (
                <p style={{ margin: 0, fontSize: ".83rem", color: "#ef4444" }}>No bank accounts found.</p>
              ) : (
                <select className="pr-select" style={{ width: "100%" }} value={processForm.bankAccountId} onChange={e => handleBankChange(e.target.value)}>
                  <option value="">— Select Bank Account —</option>
                  {bankAccounts.map(acc => (
                    <option key={acc.BankAccountID} value={acc.BankAccountID}>
                      {acc.BankName} · {acc.AccountNumber} · {formatCurrency(acc.Balance)}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <button
              className="btn btn-primary"
              disabled={processing || !processForm.bankAccountId || isPayrollProcessed || !canRunToday}
              onClick={handleProcessClick}
              title={
                isPayrollProcessed ? "Already processed for this period" :
                !canRunToday       ? "Available from the 2nd of each month" :
                undefined
              }
            >
              {isPayrollProcessed ? "🔒 Already Processed" : !canRunToday ? "🔒 Locked Until 2nd" : `🔐 ${processing ? "Processing…" : "Process Payroll"}`}
            </button>
          </div>

          {/* Bank Info Strip */}
          {selectedBank && (
            <div className="bank-strip">
              <div>
                <p className="bank-field-label">Bank</p>
                <p className="bank-field-value">{selectedBank.BankName}</p>
              </div>
              <div>
                <p className="bank-field-label">Account No.</p>
                <p className="bank-field-value bank-field-value--mono">{selectedBank.AccountNumber}</p>
              </div>
              <div>
                <p className="bank-field-label">Available Balance</p>
                <p className={`bank-field-value ${Number(selectedBank.Balance) >= netPayroll ? "bank-field-value--green" : "bank-field-value--red"}`}>
                  {formatCurrency(selectedBank.Balance)}
                  {netPayroll > 0 && Number(selectedBank.Balance) < netPayroll && (
                    <span className="insufficient-tag">⚠ Insufficient</span>
                  )}
                </p>
              </div>
            </div>
          )}

          <p className="irreversible-note">
            <span>⚠</span> This action is irreversible. All payslips will be generated.
          </p>
        </div>
      )}

      {/* ── Payroll History Card ── */}
      <div className="pr-card" style={{ animationDelay: "180ms" }}>
        <div className="section-head">
          <div>
            <h2 className="section-title">Payroll History</h2>
            <p className="section-desc">Search and review historical payroll entries</p>
          </div>

          <div className="filter-row">
            <div className="form-field">
              <label className="form-label">Month</label>
              <select className="pr-select" value={historyFilter.month} onChange={e => setHistoryFilter(p => ({ ...p, month: e.target.value }))}>
                {MONTH_NAMES.map((n, i) => <option key={i} value={i + 1}>{n}</option>)}
              </select>
            </div>
            <div className="form-field">
              <label className="form-label">Year</label>
              <input className="pr-input" type="number" min="2000" value={historyFilter.year} onChange={e => setHistoryFilter(p => ({ ...p, year: e.target.value }))} />
            </div>
            {!isEmployee && (
              <div className="form-field">
                <label className="form-label">Employee</label>
                <select className="pr-select" value={historyFilter.employeeId} onChange={e => setHistoryFilter(p => ({ ...p, employeeId: e.target.value }))}>
                  <option value="">All Employees</option>
                  {employees.map(emp => (
                    <option key={emp.EmployeeID} value={emp.EmployeeID}>{emp.FullName}</option>
                  ))}
                </select>
              </div>
            )}
            <button className="btn btn-ghost" onClick={fetchHistory} style={{ marginTop: "auto" }}>
              Filter
            </button>
          </div>
        </div>

        <div style={{ overflowX: "auto" }}>
          <table className="pr-table">
            <thead>
              <tr>
                <th>Employee</th>
                <th>Period</th>
                <th>Basic</th>
                <th>Overtime</th>
                <th>Deductions</th>
                <th>Net Salary</th>
              </tr>
            </thead>
            <tbody>
              {historyRows.length === 0 ? (
                <tr><td colSpan={6} className="td-empty">No payroll history found.</td></tr>
              ) : historyRows.map(row => (
                <tr key={row.PayrollID}>
                  <td className="td-name">{row.FullName}</td>
                  <td className="td-period">
                    {MONTH_NAMES[(row.SalaryMonth || 1) - 1]?.slice(0, 3)} {row.SalaryYear}
                  </td>
                  <td>{formatCurrency(row.BasicSalary)}</td>
                  <td>{formatCurrency(row.OvertimePay)}</td>
                  <td className="td-deduct">{formatCurrency(row.TotalDeductions)}</td>
                  <td className="td-net">{formatCurrency(row.NetSalary)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default PayrollPage;
