import { useEffect, useState } from "react";
import ROLES from "../constants/roles";
import { useAuth } from "../context/AuthContext";
import { getCurrentPeriod, toIsoDate } from "../utils/date";
import { toReadableError } from "../utils/format";

// ── helpers ────────────────────────────────────────────────────────────────────
function getInitials(name = "") {
  return name.split(" ").slice(0, 2).map((w) => w[0]?.toUpperCase() || "").join("");
}
const avatarPalette = ["#3b82f6", "#8b5cf6", "#ec4899", "#14b8a6", "#f59e0b", "#ef4444"];
function avatarColor(name = "") {
  let s = 0; for (const c of name) s += c.charCodeAt(0);
  return avatarPalette[s % avatarPalette.length];
}
function formatPKR(n) {
  if (n == null || n === "") return "—";
  return "PKR " + Number(n).toLocaleString("en-PK", { minimumFractionDigits: 0 });
}
function fmtDate(iso) {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("en-US", { day: "2-digit", month: "short", year: "numeric" });
}

const DEDUCTION_TABS = ["Record Deductions", "Late Penalties", "Deduction Reports"];

// ── component ──────────────────────────────────────────────────────────────────
const DeductionsPage = () => {
  const { api, user } = useAuth();
  const period = getCurrentPeriod();
  const isAdminOrHR = user?.role === ROLES.ADMIN || user?.role === ROLES.HR;

  const [activeTab, setActiveTab] = useState(0);
  const [deductionTypes, setDeductionTypes] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [reportRows, setReportRows] = useState([]);
  const [detailedDeductions, setDetailedDeductions] = useState([]); // for individual row Accept/Waive
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(null); // deductionId being acted on

  const [deductionForm, setDeductionForm] = useState({
    employeeId: "",
    deductionTypeId: "",
    amount: "",
    deductionDate: toIsoDate(),
    isRecurring: false,
    note: "",
  });

  const [latePenaltyForm, setLatePenaltyForm] = useState({
    month: period.month,
    year: period.year,
    amountPerLate: 200,
  });

  const [reportFilter, setReportFilter] = useState({
    month: period.month,
    year: period.year,
    employeeId: "",
  });

  // Summary stats derived from detailedDeductions
  const totalDeductionsAmount = detailedDeductions.reduce((sum, d) => sum + (Number(d.Amount) || 0), 0);
  const employeesWithDeductions = new Set(detailedDeductions.map((d) => d.EmployeeID)).size;
  const totalEmployees = employees.length;

  useEffect(() => {
    let ignore = false;
    const load = async () => {
      try {
        const [typeRows, employeeRows, reportData] = await Promise.all([
          api.listDeductionTypes({ includeInactive: false }),
          api.listEmployees({ includeDeleted: false }),
          api.deductionReport({ month: period.month, year: period.year }),
        ]);
        if (!ignore) {
          setDeductionTypes(typeRows);
          setEmployees(employeeRows);
          setReportRows(reportData);
        }

        // Try to load detailed deductions (individual rows with status)
        try {
          const detailed = await api.listDeductions?.({ month: period.month, year: period.year }) || [];
          if (!ignore) setDetailedDeductions(detailed);
        } catch (_) {}
      } catch (err) {
        if (!ignore) setError(toReadableError(err));
      } finally {
        if (!ignore) setLoading(false);
      }
    };
    load();
    return () => { ignore = true; };
  }, [api, period.month, period.year]);

  const reloadDetailedDeductions = async (month = reportFilter.month, year = reportFilter.year) => {
    try {
      const detailed = await api.listDeductions?.({ month: Number(month), year: Number(year) }) || [];
      setDetailedDeductions(detailed);
    } catch (_) {}
  };

  const submitDeduction = async () => {
    setError(""); setMessage("");
    if (!deductionForm.employeeId || !deductionForm.deductionTypeId || !deductionForm.amount) {
      setError("Please fill all required fields."); return;
    }
    try {
      await api.createDeduction({
        employeeId: Number(deductionForm.employeeId),
        deductionTypeId: Number(deductionForm.deductionTypeId),
        amount: Number(deductionForm.amount),
        deductionDate: deductionForm.deductionDate,
        isRecurring: deductionForm.isRecurring,
        note: deductionForm.note || undefined,
      });
      setMessage("Deduction added.");
      setDeductionForm((prev) => ({ ...prev, amount: "", note: "" }));
      await reloadDetailedDeductions();
    } catch (err) {
      setError(toReadableError(err));
    }
  };

  const submitLatePenalty = async () => {
    setError(""); setMessage("");
    try {
      const result = await api.runLatePenalty({
        month: Number(latePenaltyForm.month),
        year: Number(latePenaltyForm.year),
        amountPerLate: Number(latePenaltyForm.amountPerLate),
      });
      setMessage(`Late penalty run completed. Created: ${result.createdCount ?? "—"}`);
      await reloadDetailedDeductions(latePenaltyForm.month, latePenaltyForm.year);
    } catch (err) {
      setError(toReadableError(err));
    }
  };

  const fetchReport = async () => {
    setError(""); setMessage("");
    try {
      const rows = await api.deductionReport({
        month: Number(reportFilter.month),
        year: Number(reportFilter.year),
        employeeId: reportFilter.employeeId || undefined,
      });
      setReportRows(rows || []);
      await reloadDetailedDeductions(reportFilter.month, reportFilter.year);
    } catch (err) {
      setError(toReadableError(err));
    }
  };

  const handleAccept = async (deductionId) => {
    setActionLoading(deductionId);
    setError(""); setMessage("");
    try {
      await api.acceptDeduction?.(deductionId);
      setMessage("Deduction accepted.");
      setDetailedDeductions((prev) =>
        prev.map((d) => d.DeductionID === deductionId ? { ...d, Status: "Applied" } : d)
      );
    } catch (err) {
      setError(toReadableError(err));
    } finally {
      setActionLoading(null);
    }
  };

  const handleWaive = async (deductionId) => {
    setActionLoading(deductionId);
    setError(""); setMessage("");
    try {
      await api.waiveDeduction(deductionId);
      setMessage("Deduction waived.");
      setDetailedDeductions((prev) =>
        prev.map((d) => d.DeductionID === deductionId ? { ...d, Status: "Waived" } : d)
      );
    } catch (err) {
      setError(toReadableError(err));
    } finally {
      setActionLoading(null);
    }
  };

  if (loading) {
    return (
      <div style={S.loadingShell}>
        <div style={S.spinner} />
        <span style={{ color: "#64748b", fontSize: 14 }}>Loading deductions…</span>
      </div>
    );
  }

  // Deductions to show in the table (current period)
  const tableDeductions = detailedDeductions.length > 0 ? detailedDeductions : [];
  const monthLabel = new Date(reportFilter.year, reportFilter.month - 1).toLocaleDateString("en-US", { month: "long", year: "numeric" });

  return (
    <div style={S.page}>
      {/* ── Tabs ── */}
      <div style={S.tabBar}>
        {DEDUCTION_TABS.map((tab, i) => (
          <button
            key={tab}
            style={{ ...S.tab, ...(activeTab === i ? S.tabActive : {}) }}
            onClick={() => setActiveTab(i)}
          >
            {tab}
            {activeTab === i && <span style={S.tabUnderline} />}
          </button>
        ))}
      </div>

      {/* Notifications */}
      {error && <div style={S.errorBanner}>{error}</div>}
      {message && <div style={S.successBanner}>{message}</div>}

      {/* ══════════════════════ TAB 0: Record Deductions ══════════════════════ */}
      {activeTab === 0 && (
        <>
          {/* Summary cards */}
          <div style={S.summaryRow}>
            <div style={{ ...S.summaryCard, borderLeft: "4px solid #ef4444" }}>
              <div style={S.summaryIcon}>💰</div>
              <div>
                <div style={S.summaryMeta}>Total Deductions This Month</div>
                <div style={S.summaryValue}>{formatPKR(totalDeductionsAmount)}</div>
              </div>
            </div>
            <div style={{ ...S.summaryCard, borderLeft: "4px solid #f59e0b" }}>
              <div style={S.summaryIcon}>👥</div>
              <div>
                <div style={S.summaryMeta}>Employees with Deductions</div>
                <div style={S.summaryValueAlt}>
                  <span style={{ color: "#f59e0b", fontWeight: 700, fontSize: 28 }}>{employeesWithDeductions}</span>
                  <span style={{ color: "#94a3b8", fontSize: 16, marginLeft: 6 }}>out of {totalEmployees}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Add New Deduction */}
          <div style={S.card}>
            <div style={S.cardTitle}>Add New Deduction</div>
            <div style={S.formRow}>
              <div style={S.formField}>
                <label style={S.fieldLabel}>Employee</label>
                <select
                  value={deductionForm.employeeId}
                  onChange={(e) => setDeductionForm((p) => ({ ...p, employeeId: e.target.value }))}
                  style={S.input}
                >
                  <option value=""></option>
                  {employees.map((emp) => (
                    <option key={emp.EmployeeID} value={emp.EmployeeID}>{emp.FullName}</option>
                  ))}
                </select>
              </div>

              <div style={S.formField}>
                <label style={S.fieldLabel}>Deduction Type</label>
                <select
                  value={deductionForm.deductionTypeId}
                  onChange={(e) => setDeductionForm((p) => ({ ...p, deductionTypeId: e.target.value }))}
                  style={S.input}
                >
                  <option value=""></option>
                  {deductionTypes.map((t) => (
                    <option key={t.DeductionTypeID} value={t.DeductionTypeID}>{t.TypeName}</option>
                  ))}
                </select>
              </div>

              <div style={S.formField}>
                <label style={S.fieldLabel}>Amount</label>
                <div style={S.inputPrefix}>
                  <span style={S.prefix}>PKR</span>
                  <input
                    type="number" min="0" step="1"
                    value={deductionForm.amount}
                    onChange={(e) => setDeductionForm((p) => ({ ...p, amount: e.target.value }))}
                    style={{ ...S.input, paddingLeft: 44, marginTop: 0 }}
                    placeholder="0"
                  />
                </div>
              </div>

              <div style={S.formField}>
                <label style={S.fieldLabel}>Effective Date</label>
                <input
                  type="date"
                  value={deductionForm.deductionDate}
                  onChange={(e) => setDeductionForm((p) => ({ ...p, deductionDate: e.target.value }))}
                  style={S.input}
                />
              </div>

              <div style={S.formField}>
                <label style={S.fieldLabel}>Recurring</label>
                <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 8 }}>
                  <div
                    style={{
                      ...S.toggle,
                      background: deductionForm.isRecurring ? "#1e293b" : "#cbd5e1",
                    }}
                    onClick={() => setDeductionForm((p) => ({ ...p, isRecurring: !p.isRecurring }))}
                  >
                    <div style={{
                      ...S.toggleThumb,
                      transform: deductionForm.isRecurring ? "translateX(20px)" : "translateX(0)",
                    }} />
                  </div>
                  <span style={{ fontSize: 13, color: "#64748b" }}>
                    {deductionForm.isRecurring ? "Yes" : "No"}
                  </span>
                </div>
              </div>

              <div style={{ ...S.formField, flex: 2, minWidth: 200 }}>
                <label style={S.fieldLabel}>Notes</label>
                <input
                  type="text"
                  placeholder="Optional note"
                  value={deductionForm.note}
                  onChange={(e) => setDeductionForm((p) => ({ ...p, note: e.target.value }))}
                  style={S.input}
                />
              </div>

              <div style={{ ...S.formField, justifyContent: "flex-end", alignItems: "flex-end", paddingBottom: 1 }}>
                <button style={S.addBtn} onClick={submitDeduction}>Add Deduction</button>
              </div>
            </div>
          </div>

          {/* Deductions Table */}
          <div style={S.card}>
            <div style={S.cardTitle}>Deductions — {monthLabel}</div>
            <div style={S.tableWrap}>
              <table style={S.table}>
                <thead>
                  <tr>
                    {["Employee", "Deduction Type", "Amount", "Date", "Recurring", "Status", "Actions"].map((h) => (
                      <th key={h} style={S.th}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {tableDeductions.map((row, i) => {
                    const isPending = !row.Status || row.Status === "Pending";
                    const isApplied = row.Status === "Applied";
                    const isWaived = row.Status === "Waived";
                    const busy = actionLoading === row.DeductionID;

                    return (
                      <tr key={row.DeductionID ?? i} style={i % 2 !== 0 ? S.rowAlt : {}}>
                        <td style={S.td}>
                          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                            <div style={{ ...S.avatar, background: avatarColor(row.FullName || "") }}>
                              {getInitials(row.FullName || "")}
                            </div>
                            <span style={S.empName}>{row.FullName || "—"}</span>
                          </div>
                        </td>
                        <td style={S.td}>
                          <span style={S.typeBadge}>{row.TypeName || row.DeductionType || "—"}</span>
                        </td>
                        <td style={{ ...S.td, color: "#ef4444", fontWeight: 700, fontFamily: "monospace", letterSpacing: "0.03em" }}>
                          {formatPKR(row.Amount)}
                        </td>
                        <td style={{ ...S.td, color: "#475569" }}>{fmtDate(row.DeductionDate)}</td>
                        <td style={S.td}>
                          {row.IsRecurring ? (
                            <span style={{ ...S.pill, background: "#dcfce7", color: "#16a34a", border: "1px solid #86efac" }}>Yes</span>
                          ) : (
                            <span style={{ ...S.pill, background: "#f1f5f9", color: "#64748b" }}>No</span>
                          )}
                        </td>
                        <td style={S.td}>
                          {isApplied && <span style={{ ...S.pill, background: "#dcfce7", color: "#16a34a", border: "1px solid #86efac" }}>Applied</span>}
                          {isWaived && <span style={{ ...S.pill, background: "#f1f5f9", color: "#64748b", border: "1px solid #e2e8f0" }}>Waived</span>}
                          {isPending && <span style={{ ...S.pill, background: "#fef3c7", color: "#d97706", border: "1px solid #fde68a" }}>Pending</span>}
                        </td>
                        <td style={S.td}>
                          {isAdminOrHR && (
                            <div style={{ display: "flex", gap: 6 }}>
                              {/* Accept button — available if pending or waived */}
                              {!isApplied && (
                                <button
                                  style={{ ...S.actionBtn, ...S.acceptBtn, opacity: busy ? 0.6 : 1 }}
                                  onClick={() => handleAccept(row.DeductionID)}
                                  disabled={busy}
                                  title="Accept deduction"
                                >
                                  ✓
                                </button>
                              )}
                              {/* Waive button — available if pending or applied */}
                              {!isWaived && (
                                <button
                                  style={{ ...S.actionBtn, ...S.waiveBtn, opacity: busy ? 0.6 : 1 }}
                                  onClick={() => handleWaive(row.DeductionID)}
                                  disabled={busy}
                                  title="Waive deduction"
                                >
                                  ✕
                                </button>
                              )}
                              {isApplied && isWaived && (
                                <span style={{ fontSize: 12, color: "#94a3b8" }}>—</span>
                              )}
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                  {tableDeductions.length === 0 && (
                    <tr>
                      <td colSpan={7} style={{ ...S.td, textAlign: "center", color: "#94a3b8", padding: "32px 16px" }}>
                        No deductions found for this period.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* ══════════════════════ TAB 1: Late Penalties ══════════════════════ */}
      {activeTab === 1 && (
        <div style={S.card}>
          <div style={S.cardTitle}>Late Penalty Runner</div>
          <div style={{ padding: "0 24px 8px", color: "#64748b", fontSize: 13 }}>
            Automatically creates a late deduction for each employee marked "Late" in attendance for the selected month.
            Running it again is idempotent — it won't double-charge.
          </div>
          <div style={{ ...S.formRow, padding: "16px 24px 24px" }}>
            <div style={S.formField}>
              <label style={S.fieldLabel}>Month</label>
              <input type="number" min="1" max="12" value={latePenaltyForm.month}
                onChange={(e) => setLatePenaltyForm((p) => ({ ...p, month: e.target.value }))}
                style={S.input} />
            </div>
            <div style={S.formField}>
              <label style={S.fieldLabel}>Year</label>
              <input type="number" min="2000" value={latePenaltyForm.year}
                onChange={(e) => setLatePenaltyForm((p) => ({ ...p, year: e.target.value }))}
                style={S.input} />
            </div>
            <div style={S.formField}>
              <label style={S.fieldLabel}>Amount Per Late (PKR)</label>
              <input type="number" min="0" step="1" value={latePenaltyForm.amountPerLate}
                onChange={(e) => setLatePenaltyForm((p) => ({ ...p, amountPerLate: e.target.value }))}
                style={S.input} />
            </div>
            <div style={{ ...S.formField, justifyContent: "flex-end", alignItems: "flex-end" }}>
              <button style={S.addBtn} onClick={submitLatePenalty}>Run Late Penalties</button>
            </div>
          </div>

          {/* Late deductions pending review */}
          {isAdminOrHR && (
            <>
              <div style={{ ...S.cardTitle, borderTop: "1px solid #f1f5f9", paddingTop: 20 }}>
                Pending Late Deductions — Review
              </div>
              <div style={S.tableWrap}>
                <table style={S.table}>
                  <thead>
                    <tr>
                      {["Employee", "Amount", "Date", "Note", "Status", "Actions"].map((h) => (
                        <th key={h} style={S.th}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {detailedDeductions
                      .filter((d) => {
                        const typeName = (d.TypeName || d.DeductionType || "").toLowerCase();
                        return typeName.includes("late") || typeName.includes("penalty");
                      })
                      .map((row, i) => {
                        const isPending = !row.Status || row.Status === "Pending";
                        const isApplied = row.Status === "Applied";
                        const isWaived = row.Status === "Waived";
                        const busy = actionLoading === row.DeductionID;

                        return (
                          <tr key={row.DeductionID ?? i} style={i % 2 !== 0 ? S.rowAlt : {}}>
                            <td style={S.td}>
                              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                                <div style={{ ...S.avatar, background: avatarColor(row.FullName || "") }}>
                                  {getInitials(row.FullName || "")}
                                </div>
                                <span style={S.empName}>{row.FullName || "—"}</span>
                              </div>
                            </td>
                            <td style={{ ...S.td, color: "#ef4444", fontWeight: 700 }}>{formatPKR(row.Amount)}</td>
                            <td style={{ ...S.td, color: "#475569" }}>{fmtDate(row.DeductionDate)}</td>
                            <td style={{ ...S.td, color: "#64748b", fontSize: 13 }}>{row.Note || row.Notes || "—"}</td>
                            <td style={S.td}>
                              {isApplied && <span style={{ ...S.pill, background: "#dcfce7", color: "#16a34a", border: "1px solid #86efac" }}>Applied</span>}
                              {isWaived && <span style={{ ...S.pill, background: "#f1f5f9", color: "#64748b" }}>Waived</span>}
                              {isPending && <span style={{ ...S.pill, background: "#fef3c7", color: "#d97706", border: "1px solid #fde68a" }}>Pending</span>}
                            </td>
                            <td style={S.td}>
                              <div style={{ display: "flex", gap: 6 }}>
                                {!isApplied && (
                                  <button
                                    style={{ ...S.actionBtn, ...S.acceptBtn, opacity: busy ? 0.6 : 1 }}
                                    onClick={() => handleAccept(row.DeductionID)}
                                    disabled={busy}
                                  >
                                    Accept
                                  </button>
                                )}
                                {!isWaived && (
                                  <button
                                    style={{ ...S.actionBtn, ...S.waiveBtnText, opacity: busy ? 0.6 : 1 }}
                                    onClick={() => handleWaive(row.DeductionID)}
                                    disabled={busy}
                                  >
                                    Waive
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    {detailedDeductions.filter((d) => {
                      const t = (d.TypeName || d.DeductionType || "").toLowerCase();
                      return t.includes("late") || t.includes("penalty");
                    }).length === 0 && (
                      <tr>
                        <td colSpan={6} style={{ ...S.td, textAlign: "center", color: "#94a3b8", padding: "32px 16px" }}>
                          No late penalty deductions found. Run the penalty above to generate them from attendance.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}

      {/* ══════════════════════ TAB 2: Deduction Reports ══════════════════════ */}
      {activeTab === 2 && (
        <div style={S.card}>
          <div style={S.cardTitle}>Deduction Report</div>
          <div style={S.formRow}>
            <div style={S.formField}>
              <label style={S.fieldLabel}>Month</label>
              <input type="number" min="1" max="12" value={reportFilter.month}
                onChange={(e) => setReportFilter((p) => ({ ...p, month: e.target.value }))}
                style={S.input} />
            </div>
            <div style={S.formField}>
              <label style={S.fieldLabel}>Year</label>
              <input type="number" min="2000" value={reportFilter.year}
                onChange={(e) => setReportFilter((p) => ({ ...p, year: e.target.value }))}
                style={S.input} />
            </div>
            <div style={S.formField}>
              <label style={S.fieldLabel}>Employee (optional)</label>
              <select value={reportFilter.employeeId}
                onChange={(e) => setReportFilter((p) => ({ ...p, employeeId: e.target.value }))}
                style={S.input}>
                <option value="">All</option>
                {employees.map((e) => (
                  <option key={e.EmployeeID} value={e.EmployeeID}>{e.FullName}</option>
                ))}
              </select>
            </div>
            <div style={{ ...S.formField, justifyContent: "flex-end", alignItems: "flex-end" }}>
              <button style={S.addBtn} onClick={fetchReport}>Load Report</button>
            </div>
          </div>

          <div style={S.tableWrap}>
            <table style={S.table}>
              <thead>
                <tr>
                  {["Employee", "Type", "Total Amount"].map((h) => (
                    <th key={h} style={S.th}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {reportRows.map((row, i) => (
                  <tr key={`${row.EmployeeID}-${row.TypeName}-${i}`} style={i % 2 !== 0 ? S.rowAlt : {}}>
                    <td style={S.td}>
                      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                        <div style={{ ...S.avatar, background: avatarColor(row.FullName || "") }}>
                          {getInitials(row.FullName || "")}
                        </div>
                        <span style={S.empName}>{row.FullName}</span>
                      </div>
                    </td>
                    <td style={S.td}>
                      <span style={S.typeBadge}>{row.TypeName}</span>
                    </td>
                    <td style={{ ...S.td, color: "#ef4444", fontWeight: 700, fontFamily: "monospace" }}>
                      {formatPKR(row.TotalAmount)}
                    </td>
                  </tr>
                ))}
                {reportRows.length === 0 && (
                  <tr>
                    <td colSpan={3} style={{ ...S.td, textAlign: "center", color: "#94a3b8", padding: "32px 16px" }}>
                      No deductions found for selected filters.
                    </td>
                  </tr>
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
  summaryRow: {
    display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: 20,
  },
  summaryCard: {
    background: "#fff", borderRadius: 12, border: "1px solid #e2e8f0",
    padding: "20px 24px", display: "flex", alignItems: "center", gap: 16,
    boxShadow: "0 1px 4px rgba(0,0,0,0.04)",
  },
  summaryIcon: { fontSize: 32 },
  summaryMeta: { fontSize: 13, color: "#64748b", marginBottom: 4 },
  summaryValue: { fontSize: 28, fontWeight: 800, color: "#ef4444", fontFamily: "monospace", letterSpacing: "0.04em" },
  summaryValueAlt: { display: "flex", alignItems: "baseline", gap: 2 },
  card: {
    background: "#fff", borderRadius: 12, border: "1px solid #e2e8f0",
    overflow: "hidden", boxShadow: "0 1px 4px rgba(0,0,0,0.05)",
    marginBottom: 20,
  },
  cardTitle: {
    fontSize: 15, fontWeight: 700, color: "#1e293b",
    padding: "18px 24px 12px",
  },
  formRow: {
    display: "flex", gap: 12, flexWrap: "wrap", alignItems: "flex-end",
    padding: "0 24px 20px",
  },
  formField: {
    display: "flex", flexDirection: "column", gap: 4, flex: 1, minWidth: 140,
  },
  fieldLabel: {
    fontSize: 12, fontWeight: 600, color: "#64748b",
    textTransform: "uppercase", letterSpacing: "0.05em",
  },
  input: {
    border: "1.5px solid #e2e8f0", borderRadius: 8,
    padding: "9px 12px", fontSize: 13, color: "#1e293b",
    outline: "none", background: "#fff", width: "100%",
    boxSizing: "border-box",
  },
  inputPrefix: { position: "relative", display: "flex", alignItems: "center" },
  prefix: {
    position: "absolute", left: 10, fontSize: 12, color: "#94a3b8",
    fontWeight: 600, pointerEvents: "none",
  },
  toggle: {
    width: 44, height: 24, borderRadius: 12, cursor: "pointer",
    position: "relative", transition: "background 0.2s",
    flexShrink: 0,
  },
  toggleThumb: {
    position: "absolute", top: 3, left: 3,
    width: 18, height: 18, borderRadius: "50%",
    background: "#fff", transition: "transform 0.2s",
    boxShadow: "0 1px 3px rgba(0,0,0,0.2)",
  },
  addBtn: {
    background: "#1e293b", color: "#fff", border: "none",
    borderRadius: 8, padding: "10px 20px", fontSize: 13,
    fontWeight: 600, cursor: "pointer", whiteSpace: "nowrap",
  },
  tableWrap: { overflowX: "auto" },
  table: { width: "100%", borderCollapse: "collapse" },
  th: {
    padding: "12px 16px", textAlign: "left", fontSize: 11,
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
    width: 34, height: 34, borderRadius: "50%",
    display: "flex", alignItems: "center", justifyContent: "center",
    color: "#fff", fontSize: 12, fontWeight: 700, flexShrink: 0,
  },
  empName: { fontSize: 14, fontWeight: 600, color: "#1e293b" },
  typeBadge: {
    background: "#f0f9ff", color: "#0369a1",
    border: "1px solid #bae6fd",
    borderRadius: 6, padding: "3px 10px", fontSize: 12, fontWeight: 500,
  },
  pill: {
    borderRadius: 6, padding: "3px 10px", fontSize: 12, fontWeight: 600,
  },
  actionBtn: {
    border: "none", borderRadius: 6, cursor: "pointer",
    fontSize: 12, fontWeight: 600, padding: "5px 12px",
    transition: "opacity 0.15s",
  },
  acceptBtn: {
    background: "#dcfce7", color: "#16a34a",
    border: "1px solid #86efac",
  },
  waiveBtn: {
    background: "#fee2e2", color: "#dc2626",
    border: "1px solid #fca5a5",
  },
  waiveBtnText: {
    background: "#fff3cd", color: "#b45309",
    border: "1px solid #fde68a",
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

export default DeductionsPage;
