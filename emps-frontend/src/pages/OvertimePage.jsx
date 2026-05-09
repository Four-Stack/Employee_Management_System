import { useEffect, useState } from "react";
import SectionCard from "../components/SectionCard";
import ROLES from "../constants/roles";
import { useAuth } from "../context/AuthContext";
import { getCurrentPeriod, toIsoDate } from "../utils/date";
import { formatCurrency, toReadableError } from "../utils/format";

/* ─── tiny local styles ────────────────────────────────────────────────────── */
const css = `
  /* Page layout */
  .ot-page { display: flex; flex-direction: column; gap: 2rem; }

  /* Status banners */
  .ot-banner {
    display: flex; align-items: center; gap: .6rem;
    padding: .75rem 1.1rem; border-radius: 8px;
    font-size: .875rem; font-weight: 500; margin-bottom: .25rem;
  }
  .ot-banner.error   { background: #fff1f0; border: 1px solid #fca5a5; color: #b91c1c; }
  .ot-banner.success { background: #f0fdf4; border: 1px solid #86efac; color: #15803d; }
  .ot-banner svg { flex-shrink: 0; }

  /* Form grid */
  .ot-form { display: grid; grid-template-columns: repeat(auto-fill, minmax(180px, 1fr)); gap: 1rem 1.25rem; align-items: end; }
  .ot-form label { display: flex; flex-direction: column; gap: .35rem; font-size: .8125rem; font-weight: 600; color: #4b5563; letter-spacing: .02em; text-transform: uppercase; }
  .ot-form input,
  .ot-form select {
    padding: .5rem .75rem; border-radius: 7px;
    border: 1.5px solid #e5e7eb; background: #fafafa;
    font-size: .9375rem; color: #111827;
    transition: border-color .15s, box-shadow .15s;
    outline: none;
  }
  .ot-form input:focus,
  .ot-form select:focus { border-color: #6366f1; box-shadow: 0 0 0 3px #6366f11a; background: #fff; }
  .ot-form input::placeholder { color: #9ca3af; font-size: .875rem; }

  /* Form action row */
  .ot-form-footer { display: flex; justify-content: flex-end; padding-top: .5rem; }

  /* Divider between form and table */
  .ot-divider { border: none; border-top: 1px solid #f0f0f0; margin: 1.5rem 0 1.25rem; }

  /* Table */
  .ot-table-wrap { overflow-x: auto; border-radius: 10px; border: 1px solid #e5e7eb; }
  .ot-table { width: 100%; border-collapse: collapse; font-size: .9rem; table-layout: fixed; }
  .ot-table col.col-name  { width: 50%; }
  .ot-table col.col-rate  { width: 30%; }
  .ot-table col.col-multi { width: 20%; }
  .ot-table col.col-emp   { width: 40%; }
  .ot-table col.col-hours { width: 30%; }
  .ot-table col.col-pay   { width: 30%; }
  .ot-table thead { background: #f9fafb; }
  .ot-table th {
    padding: .65rem 1rem; text-align: left;
    font-size: .75rem; font-weight: 700; letter-spacing: .06em;
    text-transform: uppercase; color: #6b7280;
    border-bottom: 1px solid #e5e7eb;
  }
  .ot-table th.ot-num { text-align: right; }
  .ot-table td { padding: .75rem 1rem; color: #374151; border-bottom: 1px solid #f3f4f6; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .ot-table tbody tr:last-child td { border-bottom: none; }
  .ot-table tbody tr:hover td { background: #f9fafb; }
  .ot-table .ot-empty td { color: #9ca3af; font-size: .875rem; text-align: center; padding: 2rem; white-space: normal; }

  /* Number / currency cells */
  .ot-num { text-align: right; font-variant-numeric: tabular-nums; font-family: ui-monospace, monospace; }

  /* Buttons */
  .ot-btn {
    display: inline-flex; align-items: center; gap: .4rem;
    padding: .55rem 1.25rem; border-radius: 8px;
    font-size: .875rem; font-weight: 600; cursor: pointer;
    border: none; transition: opacity .15s, transform .1s;
  }
  .ot-btn:active { transform: scale(.97); }
  .ot-btn.primary   { background: #6366f1; color: #fff; }
  .ot-btn.primary:hover   { opacity: .88; }
  .ot-btn.secondary { background: #f3f4f6; color: #374151; border: 1.5px solid #e5e7eb; }
  .ot-btn.secondary:hover { background: #e5e7eb; }

  /* Section label chip */
  .ot-chip {
    display: inline-block; padding: .2rem .6rem;
    border-radius: 999px; font-size: .7rem; font-weight: 700;
    letter-spacing: .07em; text-transform: uppercase;
    background: #ede9fe; color: #6d28d9; margin-bottom: .75rem;
  }
`;

/* ─── tiny icon helpers ─────────────────────────────────────────────────────── */
const IconCheck = () => (
  <svg width="15" height="15" viewBox="0 0 15 15" fill="none">
    <circle cx="7.5" cy="7.5" r="7.5" fill="#15803d" opacity=".15"/>
    <path d="M4.5 7.5l2 2 4-4" stroke="#15803d" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/>
  </svg>
);
const IconX = () => (
  <svg width="15" height="15" viewBox="0 0 15 15" fill="none">
    <circle cx="7.5" cy="7.5" r="7.5" fill="#b91c1c" opacity=".15"/>
    <path d="M5 5l5 5M10 5l-5 5" stroke="#b91c1c" strokeWidth="1.6" strokeLinecap="round"/>
  </svg>
);

/* ══════════════════════════════════════════════════════════════════════════════
   OvertimePage
══════════════════════════════════════════════════════════════════════════════ */
const OvertimePage = () => {
  const { api, user } = useAuth();
  const period = getCurrentPeriod();

  const [rates, setRates] = useState([]);
  const [summary, setSummary] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);

  const [rateForm, setRateForm] = useState({ designationTitle: "", hourlyRate: "", overtimeMultiplier: "" });
  const [recordForm, setRecordForm] = useState({ employeeId: "", overtimeDate: toIsoDate(), hoursWorked: "", hourlyRate: "" });
  const [summaryFilter, setSummaryFilter] = useState({ month: period.month, year: period.year, employeeId: "" });

  useEffect(() => {
    let ignore = false;
    const load = async () => {
      try {
        const [rateData, employeeData, summaryData] = await Promise.all([
          api.listOvertimeRates(),
          api.listEmployees({ includeDeleted: false }),
          api.overtimeSummary({ month: period.month, year: period.year }),
        ]);
        if (!ignore) { setRates(rateData); setEmployees(employeeData); setSummary(summaryData); }
      } catch (requestError) {
        if (!ignore) setError(toReadableError(requestError));
      } finally {
        if (!ignore) setLoading(false);
      }
    };
    load();
    return () => { ignore = true; };
  }, [api, period.month, period.year]);

  const reloadRates = async () => { const data = await api.listOvertimeRates(); setRates(data); };

  const submitRate = async (event) => {
    event.preventDefault(); setError(""); setMessage("");
    try {
      await api.upsertOvertimeRate({
        designationTitle: rateForm.designationTitle,
        hourlyRate: Number(rateForm.hourlyRate),
        overtimeMultiplier: rateForm.overtimeMultiplier ? Number(rateForm.overtimeMultiplier) : undefined,
      });
      setMessage("Overtime rate saved.");
      setRateForm({ designationTitle: "", hourlyRate: "", overtimeMultiplier: "" });
      await reloadRates();
    } catch (requestError) { setError(toReadableError(requestError)); }
  };

  const submitRecord = async (event) => {
    event.preventDefault(); setError(""); setMessage("");
    try {
      await api.createOvertimeRecord({
        employeeId: Number(recordForm.employeeId),
        overtimeDate: recordForm.overtimeDate,
        hoursWorked: Number(recordForm.hoursWorked),
        hourlyRate: recordForm.hourlyRate ? Number(recordForm.hourlyRate) : undefined,
      });
      setMessage("Overtime record created.");
      setRecordForm((prev) => ({ ...prev, hoursWorked: "", hourlyRate: "" }));
    } catch (requestError) { setError(toReadableError(requestError)); }
  };

  const fetchSummary = async (event) => {
    event.preventDefault(); setError("");
    try {
      const data = await api.overtimeSummary({
        month: Number(summaryFilter.month),
        year: Number(summaryFilter.year),
        employeeId: summaryFilter.employeeId || undefined,
      });
      setSummary(data);
    } catch (requestError) { setError(toReadableError(requestError)); }
  };

  if (loading) return <div className="loading-shell">Loading overtime…</div>;

  return (
    <>
      <style>{css}</style>

      <div className="ot-page">
        {/* ── Status banners ── */}
        {error   && <div className="ot-banner error">  <IconX />  {error}   </div>}
        {message && <div className="ot-banner success"><IconCheck />{message}</div>}

        {/* ══ ADMIN: Overtime Rates ══════════════════════════════════════════ */}
        {user?.role === ROLES.ADMIN && (
          <SectionCard
            title="Overtime Rates"
            subtitle="Create or update overtime rates per designation"
          >
            <span className="ot-chip">Admin only</span>

            <form className="ot-form" onSubmit={submitRate}>
              <label>
                Designation
                <input
                  type="text"
                  value={rateForm.designationTitle}
                  placeholder="e.g. Senior Engineer"
                  onChange={(e) => setRateForm((p) => ({ ...p, designationTitle: e.target.value }))}
                  required
                />
              </label>
              <label>
                Hourly Rate
                <input
                  type="number" min="0" step="0.01"
                  value={rateForm.hourlyRate}
                  placeholder="0.00"
                  onChange={(e) => setRateForm((p) => ({ ...p, hourlyRate: e.target.value }))}
                  required
                />
              </label>
              <label>
                Multiplier
                <input
                  type="number" min="1" step="0.01"
                  value={rateForm.overtimeMultiplier}
                  placeholder="Optional (e.g. 1.5)"
                  onChange={(e) => setRateForm((p) => ({ ...p, overtimeMultiplier: e.target.value }))}
                />
              </label>
              {/* push button to its own row */}
              <div style={{ gridColumn: "1 / -1" }} className="ot-form-footer">
                <button type="submit" className="ot-btn primary">Save Rate</button>
              </div>
            </form>

            <hr className="ot-divider" />

            <div className="ot-table-wrap">
              <table className="ot-table">
                <colgroup>
                  <col className="col-name" />
                  <col className="col-rate" />
                  <col className="col-multi" />
                </colgroup>
                <thead>
                  <tr>
                    <th>Designation</th>
                    <th className="ot-num">Hourly Rate</th>
                    <th className="ot-num">Multiplier</th>
                  </tr>
                </thead>
                <tbody>
                  {rates.length === 0
                    ? <tr className="ot-empty"><td colSpan={3}>No overtime rates configured yet.</td></tr>
                    : rates.map((row) => (
                        <tr key={row.RateID}>
                          <td>{row.DesignationTitle}</td>
                          <td className="ot-num">{formatCurrency(row.HourlyRate)}</td>
                          <td className="ot-num">{row.OvertimeMultiplier ?? "—"}</td>
                        </tr>
                      ))
                  }
                </tbody>
              </table>
            </div>
          </SectionCard>
        )}

        {/* ══ Record Overtime ════════════════════════════════════════════════ */}
        <SectionCard
          title="Record Overtime"
          subtitle="Log overtime hours for an employee on a specific date"
        >
          <form className="ot-form" onSubmit={submitRecord}>
            <label>
              Employee
              <select
                value={recordForm.employeeId}
                onChange={(e) => setRecordForm((p) => ({ ...p, employeeId: e.target.value }))}
                required
              >
                <option value="">Select employee…</option>
                {employees.map((emp) => (
                  <option key={emp.EmployeeID} value={emp.EmployeeID}>{emp.FullName}</option>
                ))}
              </select>
            </label>
            <label>
              Date
              <input
                type="date"
                value={recordForm.overtimeDate}
                onChange={(e) => setRecordForm((p) => ({ ...p, overtimeDate: e.target.value }))}
                required
              />
            </label>
            <label>
              Hours Worked
              <input
                type="number" min="0" step="0.25"
                value={recordForm.hoursWorked}
                placeholder="e.g. 2.5"
                onChange={(e) => setRecordForm((p) => ({ ...p, hoursWorked: e.target.value }))}
                required
              />
            </label>
            <label>
              Rate Override
              <input
                type="number" min="0" step="0.01"
                value={recordForm.hourlyRate}
                placeholder="Optional"
                onChange={(e) => setRecordForm((p) => ({ ...p, hourlyRate: e.target.value }))}
              />
            </label>
            <div style={{ gridColumn: "1 / -1" }} className="ot-form-footer">
              <button type="submit" className="ot-btn secondary">Save Record</button>
            </div>
          </form>
        </SectionCard>

        {/* ══ Overtime Summary ═══════════════════════════════════════════════ */}
        <SectionCard
          title="Overtime Summary"
          subtitle="Monthly aggregation of overtime hours and pay"
        >
          <form className="ot-form" onSubmit={fetchSummary}>
            <label>
              Month
              <input
                type="number" min="1" max="12"
                value={summaryFilter.month}
                onChange={(e) => setSummaryFilter((p) => ({ ...p, month: e.target.value }))}
              />
            </label>
            <label>
              Year
              <input
                type="number" min="2000"
                value={summaryFilter.year}
                onChange={(e) => setSummaryFilter((p) => ({ ...p, year: e.target.value }))}
              />
            </label>
            <label>
              Employee
              <select
                value={summaryFilter.employeeId}
                onChange={(e) => setSummaryFilter((p) => ({ ...p, employeeId: e.target.value }))}
              >
                <option value="">All employees</option>
                {employees.map((emp) => (
                  <option key={emp.EmployeeID} value={emp.EmployeeID}>{emp.FullName}</option>
                ))}
              </select>
            </label>
            <div style={{ gridColumn: "1 / -1" }} className="ot-form-footer">
              <button type="submit" className="ot-btn secondary">Load Summary</button>
            </div>
          </form>

          <hr className="ot-divider" />

          <div className="ot-table-wrap">
            <table className="ot-table">
              <colgroup>
                <col className="col-emp" />
                <col className="col-hours" />
                <col className="col-pay" />
              </colgroup>
              <thead>
                <tr>
                  <th>Employee</th>
                  <th className="ot-num">Total Hours</th>
                  <th className="ot-num">Total Pay</th>
                </tr>
              </thead>
              <tbody>
                {summary.length === 0
                  ? <tr className="ot-empty"><td colSpan={3}>No overtime records for the selected period.</td></tr>
                  : summary.map((row) => (
                      <tr key={`summary-${row.EmployeeID}`}>
                        <td>{row.FullName}</td>
                        <td className="ot-num">{row.TotalHours}</td>
                        <td className="ot-num">{formatCurrency(row.TotalOvertimePay)}</td>
                      </tr>
                    ))
                }
              </tbody>
            </table>
          </div>
        </SectionCard>
      </div>
    </>
  );
};

export default OvertimePage;
