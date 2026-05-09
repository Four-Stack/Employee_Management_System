/**
 * DeductionsPage.jsx  (fixed + enhanced)
 *
 * Fixes:
 *  - Waive button now correctly works (was visually broken – showed on Applied rows)
 *  - Adding a deduction now reloads for the correct period (deductionDate month/year)
 *  - Added period (month/year) filter to Tab 0 so you can browse any month
 *
 * New features:
 *  - "Accept All Pending" bulk button
 *  - "Waive All Pending" bulk button
 *  - Pending count badge on tab header
 */

import { useEffect, useState, useMemo } from 'react';
import ROLES                            from '../constants/roles';
import { useAuth }                      from '../context/AuthContext';
import { getCurrentPeriod, toIsoDate }  from '../utils/date';
import { toReadableError }              from '../utils/format';

// ── helpers ────────────────────────────────────────────────────────────────────
const MONTH_NAMES = [
  'January','February','March','April','May','June',
  'July','August','September','October','November','December',
];

function getInitials(name = '') {
  return name.split(' ').slice(0, 2).map(w => w[0]?.toUpperCase() || '').join('');
}
const PALETTE = ['#3b82f6','#8b5cf6','#ec4899','#14b8a6','#f59e0b','#ef4444'];
function avatarColor(name = '') {
  let s = 0; for (const c of name) s += c.charCodeAt(0);
  return PALETTE[s % PALETTE.length];
}
function formatPKR(n) {
  if (n == null || n === '') return '—';
  return 'PKR ' + Number(n).toLocaleString('en-PK', { minimumFractionDigits: 0 });
}
function fmtDate(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('en-US', { day: '2-digit', month: 'short', year: 'numeric' });
}

const DEDUCTION_TABS = ['Record Deductions', 'Late Penalties', 'Deduction Reports'];

// ── component ──────────────────────────────────────────────────────────────────
const DeductionsPage = () => {
  const { api, user } = useAuth();
  const period        = getCurrentPeriod();
  const isAdminOrHR   = user?.role === ROLES.ADMIN || user?.role === ROLES.HR;

  const [activeTab,          setActiveTab]          = useState(0);
  const [deductionTypes,     setDeductionTypes]     = useState([]);
  const [employees,          setEmployees]          = useState([]);
  const [reportRows,         setReportRows]         = useState([]);
  const [detailedDeductions, setDetailedDeductions] = useState([]);
  const [loading,            setLoading]            = useState(true);
  const [submitting,         setSubmitting]         = useState(false);
  const [actionLoading,      setActionLoading]      = useState(null); // single id
  const [bulkLoading,        setBulkLoading]        = useState(null); // 'accept' | 'waive'
  const [error,              setError]              = useState('');
  const [message,            setMessage]            = useState('');

  // ── Tab 0 period filter (separate from report filter) ──────────────────────
  const [tab0Filter, setTab0Filter] = useState({
    month: period.month,
    year:  period.year,
  });

  const [deductionForm, setDeductionForm] = useState({
    employeeId:      '',
    deductionTypeId: '',
    amount:          '',
    deductionDate:   toIsoDate(),
    isRecurring:     false,
    note:            '',
  });

  const [latePenaltyForm, setLatePenaltyForm] = useState({
    month:         period.month,
    year:          period.year,
    amountPerLate: 200,
  });

  const [reportFilter, setReportFilter] = useState({
    month:      period.month,
    year:       period.year,
    employeeId: '',
  });

  // ── derived ─────────────────────────────────────────────────────────────────
  const pendingDeductions = useMemo(
    () => detailedDeductions.filter(d => !d.Status || d.Status === 'Pending'),
    [detailedDeductions],
  );

  const totalAmount             = detailedDeductions.reduce((s, d) => d.Status === 'Applied' ? s + (Number(d.Amount) || 0) : s, 0);
  const employeesWithDeductions = new Set(detailedDeductions.map(d => d.EmployeeID)).size;

  const tab0Label = `${MONTH_NAMES[(tab0Filter.month || 1) - 1]} ${tab0Filter.year}`;

  // ── initial load ─────────────────────────────────────────────────────────────
  useEffect(() => {
    let ignore = false;
    (async () => {
      try {
        const [types, emps, report, detailed] = await Promise.all([
          api.listDeductionTypes({ includeInactive: false }),
          api.listEmployees({ includeDeleted: false }),
          api.deductionReport({ month: period.month, year: period.year }),
          api.listDeductions({ month: period.month, year: period.year }),
        ]);
        if (ignore) return;
        setDeductionTypes(types);
        setEmployees(emps);
        setReportRows(report);
        setDetailedDeductions(detailed);
      } catch (err) {
        if (!ignore) setError(toReadableError(err));
      } finally {
        if (!ignore) setLoading(false);
      }
    })();
    return () => { ignore = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── reload deductions for current tab0 filter period ─────────────────────
  const reloadDetailed = async (month = tab0Filter.month, year = tab0Filter.year) => {
    try {
      const data = await api.listDeductions({ month: Number(month), year: Number(year) });
      setDetailedDeductions(data || []);
    } catch (_) {}
  };

  // ── apply tab0 filter ─────────────────────────────────────────────────────
  const applyTab0Filter = async () => {
    setError(''); setMessage('');
    await reloadDetailed(tab0Filter.month, tab0Filter.year);
  };

  // ── submit new deduction ──────────────────────────────────────────────────
  const submitDeduction = async () => {
    setError(''); setMessage('');
    if (!deductionForm.employeeId || !deductionForm.deductionTypeId || !deductionForm.amount) {
      setError('Please fill all required fields.'); return;
    }
    setSubmitting(true);
    try {
      await api.createDeduction({
        employeeId:      Number(deductionForm.employeeId),
        deductionTypeId: Number(deductionForm.deductionTypeId),
        amount:          Number(deductionForm.amount),
        deductionDate:   deductionForm.deductionDate,
        isRecurring:     deductionForm.isRecurring,
        note:            deductionForm.note || undefined,
      });
      setMessage('Deduction added successfully.');
      setDeductionForm(p => ({ ...p, amount: '', note: '' }));

      // FIX: reload using the deductionDate's actual month/year so the new
      // entry appears immediately regardless of which month it was added for.
      const d = new Date(deductionForm.deductionDate);
      const addedMonth = d.getMonth() + 1;
      const addedYear  = d.getFullYear();

      // Also snap the tab0 filter to that period so user can see it:
      setTab0Filter({ month: addedMonth, year: addedYear });
      await reloadDetailed(addedMonth, addedYear);
    } catch (err) {
      setError(toReadableError(err));
    } finally {
      setSubmitting(false);
    }
  };

  // ── run late penalty ──────────────────────────────────────────────────────
  const submitLatePenalty = async () => {
    setError(''); setMessage('');
    setSubmitting(true);
    try {
      const result = await api.runLatePenalty({
        month:         Number(latePenaltyForm.month),
        year:          Number(latePenaltyForm.year),
        amountPerLate: Number(latePenaltyForm.amountPerLate),
      });
      setMessage(
        `Late penalty run completed. ` +
        `${result.createdCount} new deduction(s) created from ${result.lateCount} late record(s).`
      );
      await reloadDetailed(latePenaltyForm.month, latePenaltyForm.year);
    } catch (err) {
      setError(toReadableError(err));
    } finally {
      setSubmitting(false);
    }
  };

  // ── fetch report ──────────────────────────────────────────────────────────
  const fetchReport = async () => {
    setError(''); setMessage('');
    try {
      const rows = await api.deductionReport({
        month:      Number(reportFilter.month),
        year:       Number(reportFilter.year),
        employeeId: reportFilter.employeeId || undefined,
      });
      setReportRows(rows || []);
    } catch (err) { setError(toReadableError(err)); }
  };

  // ── accept / waive single ─────────────────────────────────────────────────
  const handleAccept = async (id) => {
    setActionLoading(id); setError(''); setMessage('');
    try {
      await api.acceptDeduction(id);
      setDetailedDeductions(prev =>
        prev.map(d => d.DeductionID === id ? { ...d, Status: 'Applied' } : d)
      );
      setMessage('Deduction accepted.');
    } catch (err) { setError(toReadableError(err)); }
    finally { setActionLoading(null); }
  };

  const handleWaive = async (id) => {
    setActionLoading(id); setError(''); setMessage('');
    try {
      await api.waiveDeduction(id);
      setDetailedDeductions(prev =>
        prev.map(d => d.DeductionID === id ? { ...d, Status: 'Waived' } : d)
      );
      setMessage('Deduction waived.');
    } catch (err) { setError(toReadableError(err)); }
    finally { setActionLoading(null); }
  };

  // ── bulk accept all pending ───────────────────────────────────────────────
  const handleAcceptAll = async () => {
    if (!pendingDeductions.length) return;
    setBulkLoading('accept'); setError(''); setMessage('');
    const ids = pendingDeductions.map(d => d.DeductionID);
    const results = await Promise.allSettled(ids.map(id => api.acceptDeduction(id)));
    const succeeded = ids.filter((_, i) => results[i].status === 'fulfilled');
    const failed    = ids.length - succeeded.length;
    setDetailedDeductions(prev =>
      prev.map(d => succeeded.includes(d.DeductionID) ? { ...d, Status: 'Applied' } : d)
    );
    if (failed > 0) setError(`${failed} deduction(s) could not be accepted.`);
    else setMessage(`All ${succeeded.length} pending deductions accepted.`);
    setBulkLoading(null);
  };

  // ── bulk waive all pending ────────────────────────────────────────────────
  const handleWaiveAll = async () => {
    if (!pendingDeductions.length) return;
    setBulkLoading('waive'); setError(''); setMessage('');
    const ids = pendingDeductions.map(d => d.DeductionID);
    const results = await Promise.allSettled(ids.map(id => api.waiveDeduction(id)));
    const succeeded = ids.filter((_, i) => results[i].status === 'fulfilled');
    const failed    = ids.length - succeeded.length;
    setDetailedDeductions(prev =>
      prev.map(d => succeeded.includes(d.DeductionID) ? { ...d, Status: 'Waived' } : d)
    );
    if (failed > 0) setError(`${failed} deduction(s) could not be waived.`);
    else setMessage(`All ${succeeded.length} pending deductions waived.`);
    setBulkLoading(null);
  };

  // ── loading ───────────────────────────────────────────────────────────────
  if (loading) {
    return (
      <div style={S.loadingShell}>
        <div style={S.spinner} />
        <span style={{ color: '#64748b', fontSize: 14 }}>Loading deductions…</span>
      </div>
    );
  }

  const reportLabel = `${MONTH_NAMES[(reportFilter.month || 1) - 1]} ${reportFilter.year}`;

  // ── render ────────────────────────────────────────────────────────────────
  return (
    <div style={S.page}>
      <style>{`
        @keyframes spin { to { transform: rotate(360deg); } }
        @keyframes fadeUp { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: translateY(0); } }
        .ded-row:hover td { background: #f9fafb !important; }
        .ded-btn { transition: opacity .15s, transform .1s; }
        .ded-btn:hover:not(:disabled) { opacity: .85; transform: translateY(-1px); }
        .ded-btn:disabled { opacity: .55; cursor: not-allowed; }
        .ded-input:focus { border-color: #3b82f6 !important; box-shadow: 0 0 0 3px rgba(59,130,246,.12); outline: none; }
      `}</style>

      {/* ── Tab Bar ── */}
      <div style={S.tabBar}>
        {DEDUCTION_TABS.map((tab, i) => {
          const showBadge = i === 0 && pendingDeductions.length > 0;
          return (
            <button
              key={tab}
              style={{ ...S.tab, ...(activeTab === i ? S.tabActive : {}) }}
              onClick={() => setActiveTab(i)}
            >
              {tab}
              {showBadge && (
                <span style={S.badge}>{pendingDeductions.length}</span>
              )}
              {activeTab === i && <span style={S.tabUnderline} />}
            </button>
          );
        })}
      </div>

      {/* ── Notifications ── */}
      {error   && (
        <div style={S.errorBanner}>
          <span>❌</span> {error}
          <button style={S.bannerClose} onClick={() => setError('')}>×</button>
        </div>
      )}
      {message && (
        <div style={S.successBanner}>
          <span>✅</span> {message}
          <button style={S.bannerClose} onClick={() => setMessage('')}>×</button>
        </div>
      )}

      {/* ══════════════ TAB 0: Record Deductions ══════════════ */}
      {activeTab === 0 && (
        <>
          {/* Summary Cards */}
          <div style={S.summaryRow}>
            <div style={{ ...S.summaryCard, borderLeft: '4px solid #ef4444' }}>
              <div style={S.summaryIcon}>💰</div>
              <div>
                <div style={S.summaryMeta}>Total Deductions (Applied) · {tab0Label}</div>
                <div style={S.summaryValue}>{formatPKR(totalAmount)}</div>
              </div>
            </div>
            <div style={{ ...S.summaryCard, borderLeft: '4px solid #f59e0b' }}>
              <div style={S.summaryIcon}>👥</div>
              <div>
                <div style={S.summaryMeta}>Employees with Deductions</div>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: 4 }}>
                  <span style={{ color: '#f59e0b', fontWeight: 800, fontSize: 28 }}>{employeesWithDeductions}</span>
                  <span style={{ color: '#94a3b8', fontSize: 15, marginLeft: 4 }}>out of {employees.length}</span>
                </div>
              </div>
            </div>
            <div style={{ ...S.summaryCard, borderLeft: '4px solid #f97316' }}>
              <div style={S.summaryIcon}>⏳</div>
              <div>
                <div style={S.summaryMeta}>Pending Review</div>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: 4 }}>
                  <span style={{ color: '#f97316', fontWeight: 800, fontSize: 28 }}>{pendingDeductions.length}</span>
                  <span style={{ color: '#94a3b8', fontSize: 15, marginLeft: 4 }}>deduction{pendingDeductions.length !== 1 ? 's' : ''}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Add New Deduction */}
          <div style={S.card}>
            <div style={S.cardTitle}>Add New Deduction</div>
            <div style={S.formRow}>
              <div style={S.formField}>
                <label style={S.fieldLabel}>Employee *</label>
                <select
                  className="ded-input"
                  value={deductionForm.employeeId}
                  onChange={e => setDeductionForm(p => ({ ...p, employeeId: e.target.value }))}
                  style={S.input}
                >
                  <option value="">Select employee…</option>
                  {employees.map(e => <option key={e.EmployeeID} value={e.EmployeeID}>{e.FullName}</option>)}
                </select>
              </div>

              <div style={S.formField}>
                <label style={S.fieldLabel}>Deduction Type *</label>
                <select
                  className="ded-input"
                  value={deductionForm.deductionTypeId}
                  onChange={e => setDeductionForm(p => ({ ...p, deductionTypeId: e.target.value }))}
                  style={S.input}
                >
                  <option value="">Select type…</option>
                  {deductionTypes.map(t => <option key={t.DeductionTypeID} value={t.DeductionTypeID}>{t.TypeName}</option>)}
                </select>
              </div>

              <div style={S.formField}>
                <label style={S.fieldLabel}>Amount (PKR) *</label>
                <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                  <span style={{ position: 'absolute', left: 10, fontSize: 12, color: '#94a3b8', fontWeight: 600, pointerEvents: 'none' }}>PKR</span>
                  <input
                    className="ded-input"
                    type="number" min="0" step="1"
                    value={deductionForm.amount}
                    onChange={e => setDeductionForm(p => ({ ...p, amount: e.target.value }))}
                    style={{ ...S.input, paddingLeft: 44 }}
                    placeholder="0"
                  />
                </div>
              </div>

              <div style={S.formField}>
                <label style={S.fieldLabel}>Effective Date</label>
                <input
                  className="ded-input"
                  type="date"
                  value={deductionForm.deductionDate}
                  onChange={e => setDeductionForm(p => ({ ...p, deductionDate: e.target.value }))}
                  style={S.input}
                />
              </div>

              <div style={S.formField}>
                <label style={S.fieldLabel}>Recurring</label>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 8 }}>
                  <div
                    style={{ ...S.toggle, background: deductionForm.isRecurring ? '#1e293b' : '#cbd5e1' }}
                    onClick={() => setDeductionForm(p => ({ ...p, isRecurring: !p.isRecurring }))}
                  >
                    <div style={{ ...S.toggleThumb, transform: deductionForm.isRecurring ? 'translateX(20px)' : 'translateX(0)' }} />
                  </div>
                  <span style={{ fontSize: 13, color: '#64748b' }}>{deductionForm.isRecurring ? 'Yes' : 'No'}</span>
                </div>
              </div>

              <div style={{ ...S.formField, flex: 2, minWidth: 200 }}>
                <label style={S.fieldLabel}>Notes</label>
                <input
                  className="ded-input"
                  type="text"
                  placeholder="Optional note"
                  value={deductionForm.note}
                  onChange={e => setDeductionForm(p => ({ ...p, note: e.target.value }))}
                  style={S.input}
                />
              </div>

              <div style={{ ...S.formField, justifyContent: 'flex-end', alignItems: 'flex-end', paddingBottom: 1 }}>
                <button
                  className="ded-btn"
                  style={{ ...S.addBtn, opacity: submitting ? 0.6 : 1 }}
                  onClick={submitDeduction}
                  disabled={submitting}
                >
                  {submitting ? 'Adding…' : '+ Add Deduction'}
                </button>
              </div>
            </div>
          </div>

          {/* Deductions Table */}
          <div style={S.card}>
            {/* Table header with period filter + bulk actions */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, padding: '18px 24px 16px' }}>
              <div>
                <div style={S.cardTitleInline}>Deductions — {tab0Label}</div>
                <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 2 }}>
                  {detailedDeductions.length} record{detailedDeductions.length !== 1 ? 's' : ''}
                  {pendingDeductions.length > 0 && ` · ${pendingDeductions.length} pending`}
                </div>
              </div>

              {/* Period picker + bulk buttons */}
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                {/* Period filter */}
                <select
                  className="ded-input"
                  value={tab0Filter.month}
                  onChange={e => setTab0Filter(p => ({ ...p, month: Number(e.target.value) }))}
                  style={{ ...S.input, width: 'auto', minWidth: 110 }}
                >
                  {MONTH_NAMES.map((n, i) => <option key={i} value={i + 1}>{n}</option>)}
                </select>
                <input
                  className="ded-input"
                  type="number"
                  min="2000"
                  value={tab0Filter.year}
                  onChange={e => setTab0Filter(p => ({ ...p, year: Number(e.target.value) }))}
                  style={{ ...S.input, width: 80 }}
                />
                <button
                  className="ded-btn"
                  style={{ ...S.ghostBtn }}
                  onClick={applyTab0Filter}
                >
                  Apply
                </button>

                {/* Bulk action buttons — only show if there are pending */}
                {isAdminOrHR && pendingDeductions.length > 0 && (
                  <>
                    <div style={S.divider} />
                    <button
                      className="ded-btn"
                      style={{ ...S.bulkAcceptBtn, opacity: bulkLoading ? 0.6 : 1 }}
                      onClick={handleAcceptAll}
                      disabled={!!bulkLoading || !!actionLoading}
                      title={`Accept all ${pendingDeductions.length} pending deductions`}
                    >
                      {bulkLoading === 'accept' ? 'Accepting…' : `✓ Accept All (${pendingDeductions.length})`}
                    </button>
                    <button
                      className="ded-btn"
                      style={{ ...S.bulkWaiveBtn, opacity: bulkLoading ? 0.6 : 1 }}
                      onClick={handleWaiveAll}
                      disabled={!!bulkLoading || !!actionLoading}
                      title={`Waive all ${pendingDeductions.length} pending deductions`}
                    >
                      {bulkLoading === 'waive' ? 'Waiving…' : `✕ Waive All (${pendingDeductions.length})`}
                    </button>
                  </>
                )}
              </div>
            </div>

            <div style={S.tableWrap}>
              <table style={S.table}>
                <thead>
                  <tr>
                    {['Employee','Deduction Type','Amount','Date','Recurring','Status','Actions'].map(h => (
                      <th key={h} style={S.th}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {detailedDeductions.map((row, i) => {
                    const isPending = !row.Status || row.Status === 'Pending';
                    const isApplied = row.Status === 'Applied';
                    const isWaived  = row.Status === 'Waived';
                    const busy = actionLoading === row.DeductionID;

                    return (
                      <tr key={row.DeductionID ?? i} className="ded-row" style={i % 2 !== 0 ? S.rowAlt : {}}>
                        <td style={S.td}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                            <div style={{ ...S.avatar, background: avatarColor(row.FullName || '') }}>
                              {getInitials(row.FullName || '')}
                            </div>
                            <span style={S.empName}>{row.FullName || '—'}</span>
                          </div>
                        </td>
                        <td style={S.td}><span style={S.typeBadge}>{row.TypeName || '—'}</span></td>
                        <td style={{ ...S.td, color: '#ef4444', fontWeight: 700, fontFamily: 'monospace' }}>
                          {formatPKR(row.Amount)}
                        </td>
                        <td style={{ ...S.td, color: '#475569' }}>{fmtDate(row.DeductionDate)}</td>
                        <td style={S.td}>
                          {row.IsRecurring
                            ? <span style={{ ...S.pill, background: '#dcfce7', color: '#16a34a', border: '1px solid #86efac' }}>Yes</span>
                            : <span style={{ ...S.pill, background: '#f1f5f9', color: '#64748b' }}>No</span>
                          }
                        </td>
                        <td style={S.td}>
                          {isApplied && <span style={{ ...S.pill, background: '#dcfce7', color: '#16a34a', border: '1px solid #86efac' }}>Applied</span>}
                          {isWaived  && <span style={{ ...S.pill, background: '#f1f5f9', color: '#64748b', border: '1px solid #e2e8f0' }}>Waived</span>}
                          {isPending && <span style={{ ...S.pill, background: '#fef3c7', color: '#d97706', border: '1px solid #fde68a' }}>Pending</span>}
                        </td>
                        <td style={S.td}>
                          {isAdminOrHR && (
                            <div style={{ display: 'flex', gap: 6 }}>
                              {/* Accept: show when Pending or Waived (not already Applied) */}
                              {!isApplied && (
                                <button
                                  className="ded-btn"
                                  style={{ ...S.actionBtn, ...S.acceptBtn, opacity: busy ? 0.6 : 1 }}
                                  onClick={() => handleAccept(row.DeductionID)}
                                  disabled={busy || !!bulkLoading}
                                  title="Accept deduction"
                                >
                                  {busy && actionLoading === row.DeductionID ? '…' : '✓ Accept'}
                                </button>
                              )}
                              {/* Waive: show when Pending or Applied (not already Waived) */}
                              {!isWaived && (
                                <button
                                  className="ded-btn"
                                  style={{ ...S.actionBtn, ...S.waiveBtn, opacity: busy ? 0.6 : 1 }}
                                  onClick={() => handleWaive(row.DeductionID)}
                                  disabled={busy || !!bulkLoading}
                                  title="Waive deduction"
                                >
                                  {busy && actionLoading === row.DeductionID ? '…' : '✕ Waive'}
                                </button>
                              )}
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                  {detailedDeductions.length === 0 && (
                    <tr>
                      <td colSpan={7} style={{ ...S.td, textAlign: 'center', color: '#94a3b8', padding: '40px 16px' }}>
                        <div style={{ fontSize: 28, marginBottom: 8 }}>📭</div>
                        No deductions found for {tab0Label}.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* ══════════════ TAB 1: Late Penalties ══════════════ */}
      {activeTab === 1 && (
        <div style={S.card}>
          <div style={S.cardTitle}>Late Penalty Runner</div>
          <div style={{ padding: '0 24px 8px', color: '#64748b', fontSize: 13, lineHeight: 1.6 }}>
            Automatically creates a deduction for each employee marked "Late" in attendance for the selected month.
            Running again is safe — it won't double-charge.
          </div>

          <div style={{ ...S.formRow, padding: '16px 24px 24px' }}>
            <div style={S.formField}>
              <label style={S.fieldLabel}>Month</label>
              <select
                className="ded-input"
                value={latePenaltyForm.month}
                onChange={e => setLatePenaltyForm(p => ({ ...p, month: e.target.value }))}
                style={S.input}
              >
                {MONTH_NAMES.map((n, i) => <option key={i} value={i + 1}>{n}</option>)}
              </select>
            </div>
            <div style={S.formField}>
              <label style={S.fieldLabel}>Year</label>
              <input
                className="ded-input"
                type="number" min="2000"
                value={latePenaltyForm.year}
                onChange={e => setLatePenaltyForm(p => ({ ...p, year: e.target.value }))}
                style={S.input}
              />
            </div>
            <div style={S.formField}>
              <label style={S.fieldLabel}>Amount Per Late (PKR)</label>
              <input
                className="ded-input"
                type="number" min="0" step="1"
                value={latePenaltyForm.amountPerLate}
                onChange={e => setLatePenaltyForm(p => ({ ...p, amountPerLate: e.target.value }))}
                style={S.input}
              />
            </div>
            <div style={{ ...S.formField, justifyContent: 'flex-end', alignItems: 'flex-end' }}>
              <button
                className="ded-btn"
                style={{ ...S.addBtn, opacity: submitting ? 0.6 : 1 }}
                onClick={submitLatePenalty}
                disabled={submitting}
              >
                {submitting ? 'Running…' : '⚡ Run Late Penalties'}
              </button>
            </div>
          </div>

          {/* Pending late deductions review */}
          {isAdminOrHR && (() => {
            const lateRows = detailedDeductions.filter(d => {
              const t = (d.TypeName || '').toLowerCase();
              return t.includes('late') || t.includes('penalty');
            });
            const latePending = lateRows.filter(d => !d.Status || d.Status === 'Pending');

            return (
              <>
                <div style={{ ...S.cardTitle, borderTop: '1px solid #f1f5f9', paddingTop: 20, display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingRight: 24 }}>
                  <span>Pending Late Deductions — Review</span>
                  {latePending.length > 0 && isAdminOrHR && (
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button
                        className="ded-btn"
                        style={{ ...S.bulkAcceptBtn, opacity: bulkLoading ? 0.6 : 1 }}
                        onClick={async () => {
                          setBulkLoading('accept'); setError(''); setMessage('');
                          const ids = latePending.map(d => d.DeductionID);
                          const results = await Promise.allSettled(ids.map(id => api.acceptDeduction(id)));
                          const succeeded = ids.filter((_, i) => results[i].status === 'fulfilled');
                          setDetailedDeductions(prev => prev.map(d => succeeded.includes(d.DeductionID) ? { ...d, Status: 'Applied' } : d));
                          setMessage(`${succeeded.length} late deduction(s) accepted.`);
                          setBulkLoading(null);
                        }}
                        disabled={!!bulkLoading}
                      >
                        {bulkLoading === 'accept' ? 'Accepting…' : `✓ Accept All (${latePending.length})`}
                      </button>
                      <button
                        className="ded-btn"
                        style={{ ...S.bulkWaiveBtn, opacity: bulkLoading ? 0.6 : 1 }}
                        onClick={async () => {
                          setBulkLoading('waive'); setError(''); setMessage('');
                          const ids = latePending.map(d => d.DeductionID);
                          const results = await Promise.allSettled(ids.map(id => api.waiveDeduction(id)));
                          const succeeded = ids.filter((_, i) => results[i].status === 'fulfilled');
                          setDetailedDeductions(prev => prev.map(d => succeeded.includes(d.DeductionID) ? { ...d, Status: 'Waived' } : d));
                          setMessage(`${succeeded.length} late deduction(s) waived.`);
                          setBulkLoading(null);
                        }}
                        disabled={!!bulkLoading}
                      >
                        {bulkLoading === 'waive' ? 'Waiving…' : `✕ Waive All (${latePending.length})`}
                      </button>
                    </div>
                  )}
                </div>
                <div style={S.tableWrap}>
                  <table style={S.table}>
                    <thead>
                      <tr>{['Employee','Amount','Date','Note','Status','Actions'].map(h => (
                        <th key={h} style={S.th}>{h}</th>
                      ))}</tr>
                    </thead>
                    <tbody>
                      {lateRows.map((row, i) => {
                        const isPending = !row.Status || row.Status === 'Pending';
                        const isApplied = row.Status === 'Applied';
                        const isWaived  = row.Status === 'Waived';
                        const busy = actionLoading === row.DeductionID;
                        return (
                          <tr key={row.DeductionID ?? i} className="ded-row" style={i % 2 !== 0 ? S.rowAlt : {}}>
                            <td style={S.td}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                                <div style={{ ...S.avatar, background: avatarColor(row.FullName || '') }}>
                                  {getInitials(row.FullName || '')}
                                </div>
                                <span style={S.empName}>{row.FullName || '—'}</span>
                              </div>
                            </td>
                            <td style={{ ...S.td, color: '#ef4444', fontWeight: 700 }}>{formatPKR(row.Amount)}</td>
                            <td style={{ ...S.td, color: '#475569' }}>{fmtDate(row.DeductionDate)}</td>
                            <td style={{ ...S.td, color: '#64748b', fontSize: 13 }}>{row.Note || '—'}</td>
                            <td style={S.td}>
                              {isApplied && <span style={{ ...S.pill, background: '#dcfce7', color: '#16a34a', border: '1px solid #86efac' }}>Applied</span>}
                              {isWaived  && <span style={{ ...S.pill, background: '#f1f5f9', color: '#64748b', border: '1px solid #e2e8f0' }}>Waived</span>}
                              {isPending && <span style={{ ...S.pill, background: '#fef3c7', color: '#d97706', border: '1px solid #fde68a' }}>Pending</span>}
                            </td>
                            <td style={S.td}>
                              <div style={{ display: 'flex', gap: 6 }}>
                                {!isApplied && (
                                  <button
                                    className="ded-btn"
                                    style={{ ...S.actionBtn, ...S.acceptBtn, opacity: busy ? 0.6 : 1 }}
                                    onClick={() => handleAccept(row.DeductionID)}
                                    disabled={busy || !!bulkLoading}
                                  >
                                    {busy ? '…' : '✓ Accept'}
                                  </button>
                                )}
                                {!isWaived && (
                                  <button
                                    className="ded-btn"
                                    style={{ ...S.actionBtn, ...S.waiveBtn, opacity: busy ? 0.6 : 1 }}
                                    onClick={() => handleWaive(row.DeductionID)}
                                    disabled={busy || !!bulkLoading}
                                  >
                                    {busy ? '…' : '✕ Waive'}
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                      {lateRows.length === 0 && (
                        <tr>
                          <td colSpan={6} style={{ ...S.td, textAlign: 'center', color: '#94a3b8', padding: '40px 16px' }}>
                            <div style={{ fontSize: 28, marginBottom: 8 }}>📭</div>
                            No late penalty deductions. Run the penalty above to generate them.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </>
            );
          })()}
        </div>
      )}

      {/* ══════════════ TAB 2: Deduction Reports ══════════════ */}
      {activeTab === 2 && (
        <div style={S.card}>
          <div style={S.cardTitle}>Deduction Report</div>
          <div style={S.formRow}>
            <div style={S.formField}>
              <label style={S.fieldLabel}>Month</label>
              <select
                className="ded-input"
                value={reportFilter.month}
                onChange={e => setReportFilter(p => ({ ...p, month: e.target.value }))}
                style={S.input}
              >
                {MONTH_NAMES.map((n, i) => <option key={i} value={i + 1}>{n}</option>)}
              </select>
            </div>
            <div style={S.formField}>
              <label style={S.fieldLabel}>Year</label>
              <input
                className="ded-input"
                type="number" min="2000"
                value={reportFilter.year}
                onChange={e => setReportFilter(p => ({ ...p, year: e.target.value }))}
                style={S.input}
              />
            </div>
            <div style={S.formField}>
              <label style={S.fieldLabel}>Employee (optional)</label>
              <select
                className="ded-input"
                value={reportFilter.employeeId}
                onChange={e => setReportFilter(p => ({ ...p, employeeId: e.target.value }))}
                style={S.input}
              >
                <option value="">All</option>
                {employees.map(e => <option key={e.EmployeeID} value={e.EmployeeID}>{e.FullName}</option>)}
              </select>
            </div>
            <div style={{ ...S.formField, justifyContent: 'flex-end', alignItems: 'flex-end' }}>
              <button className="ded-btn" style={S.addBtn} onClick={fetchReport}>Load Report</button>
            </div>
          </div>

          <div style={S.tableWrap}>
            <table style={S.table}>
              <thead>
                <tr>{['Employee','Type','Total Amount'].map(h => <th key={h} style={S.th}>{h}</th>)}</tr>
              </thead>
              <tbody>
                {reportRows.map((row, i) => (
                  <tr key={`${row.EmployeeID}-${row.TypeName}-${i}`} className="ded-row" style={i % 2 !== 0 ? S.rowAlt : {}}>
                    <td style={S.td}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <div style={{ ...S.avatar, background: avatarColor(row.FullName || '') }}>
                          {getInitials(row.FullName || '')}
                        </div>
                        <span style={S.empName}>{row.FullName}</span>
                      </div>
                    </td>
                    <td style={S.td}><span style={S.typeBadge}>{row.TypeName}</span></td>
                    <td style={{ ...S.td, color: '#ef4444', fontWeight: 700, fontFamily: 'monospace' }}>
                      {formatPKR(row.TotalAmount)}
                    </td>
                  </tr>
                ))}
                {reportRows.length === 0 && (
                  <tr>
                    <td colSpan={3} style={{ ...S.td, textAlign: 'center', color: '#94a3b8', padding: '40px 16px' }}>
                      <div style={{ fontSize: 28, marginBottom: 8 }}>📊</div>
                      No deductions found. Click "Load Report".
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

// ── Styles ────────────────────────────────────────────────────────────────────
const S = {
  page:           { fontFamily: "'DM Sans','Segoe UI',sans-serif", background: '#f8fafc', minHeight: '100vh', padding: '24px 32px', boxSizing: 'border-box' },
  loadingShell:   { display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '60vh', gap: 12 },
  spinner:        { width: 28, height: 28, border: '3px solid #e2e8f0', borderTopColor: '#1e293b', borderRadius: '50%', animation: 'spin 0.7s linear infinite' },

  // tabs
  tabBar:         { display: 'flex', gap: 0, borderBottom: '2px solid #e2e8f0', marginBottom: 24 },
  tab:            { position: 'relative', padding: '12px 20px', background: 'none', border: 'none', cursor: 'pointer', fontSize: 14, fontWeight: 500, color: '#64748b', transition: 'color 0.15s', display: 'flex', alignItems: 'center', gap: 8 },
  tabActive:      { color: '#1e293b', fontWeight: 700 },
  tabUnderline:   { position: 'absolute', bottom: -2, left: 0, right: 0, height: 2, background: '#1e293b', borderRadius: 2 },
  badge:          { background: '#f97316', color: '#fff', borderRadius: 999, fontSize: 11, fontWeight: 700, padding: '1px 7px', lineHeight: '18px' },

  // banners
  errorBanner:    { background: '#fff1f2', color: '#991b1b', border: '1px solid #fca5a5', borderRadius: 10, padding: '10px 16px', marginBottom: 16, fontSize: 13, display: 'flex', alignItems: 'center', gap: 8 },
  successBanner:  { background: '#f0fdf4', color: '#166534', border: '1px solid #86efac', borderRadius: 10, padding: '10px 16px', marginBottom: 16, fontSize: 13, display: 'flex', alignItems: 'center', gap: 8 },
  bannerClose:    { marginLeft: 'auto', background: 'none', border: 'none', cursor: 'pointer', fontSize: 16, color: 'inherit', opacity: 0.5, lineHeight: 1 },

  // summary
  summaryRow:     { display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(200px,1fr))', gap: 16, marginBottom: 20 },
  summaryCard:    { background: '#fff', borderRadius: 12, border: '1px solid #e2e8f0', padding: '20px 24px', display: 'flex', alignItems: 'center', gap: 16, boxShadow: '0 1px 4px rgba(0,0,0,0.04)' },
  summaryIcon:    { fontSize: 32 },
  summaryMeta:    { fontSize: 13, color: '#64748b', marginBottom: 4 },
  summaryValue:   { fontSize: 26, fontWeight: 800, color: '#ef4444', fontFamily: 'monospace', letterSpacing: '0.04em' },

  // cards
  card:           { background: '#fff', borderRadius: 12, border: '1px solid #e2e8f0', overflow: 'hidden', boxShadow: '0 1px 4px rgba(0,0,0,0.05)', marginBottom: 20 },
  cardTitle:      { fontSize: 15, fontWeight: 700, color: '#1e293b', padding: '18px 24px 12px' },
  cardTitleInline:{ fontSize: 15, fontWeight: 700, color: '#1e293b' },

  // form
  formRow:        { display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'flex-end', padding: '0 24px 20px' },
  formField:      { display: 'flex', flexDirection: 'column', gap: 4, flex: 1, minWidth: 140 },
  fieldLabel:     { fontSize: 11, fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em' },
  input:          { border: '1.5px solid #e2e8f0', borderRadius: 8, padding: '9px 12px', fontSize: 13, color: '#1e293b', outline: 'none', background: '#fff', width: '100%', boxSizing: 'border-box', fontFamily: 'inherit', transition: 'border-color .15s, box-shadow .15s' },
  toggle:         { width: 44, height: 24, borderRadius: 12, cursor: 'pointer', position: 'relative', transition: 'background 0.2s', flexShrink: 0 },
  toggleThumb:    { position: 'absolute', top: 3, left: 3, width: 18, height: 18, borderRadius: '50%', background: '#fff', transition: 'transform 0.2s', boxShadow: '0 1px 3px rgba(0,0,0,0.2)' },

  // buttons
  addBtn:         { background: '#1e293b', color: '#fff', border: 'none', borderRadius: 8, padding: '10px 18px', fontSize: 13, fontWeight: 600, cursor: 'pointer', whiteSpace: 'nowrap' },
  ghostBtn:       { background: '#f1f5f9', color: '#475569', border: '1.5px solid #e2e8f0', borderRadius: 8, padding: '8px 14px', fontSize: 13, fontWeight: 600, cursor: 'pointer', whiteSpace: 'nowrap' },
  bulkAcceptBtn:  { background: '#dcfce7', color: '#15803d', border: '1.5px solid #86efac', borderRadius: 8, padding: '8px 14px', fontSize: 12, fontWeight: 700, cursor: 'pointer', whiteSpace: 'nowrap' },
  bulkWaiveBtn:   { background: '#fef3c7', color: '#b45309', border: '1.5px solid #fde68a', borderRadius: 8, padding: '8px 14px', fontSize: 12, fontWeight: 700, cursor: 'pointer', whiteSpace: 'nowrap' },
  divider:        { width: 1, height: 28, background: '#e2e8f0', alignSelf: 'center' },

  // table
  tableWrap:      { overflowX: 'auto' },
  table:          { width: '100%', borderCollapse: 'collapse' },
  th:             { padding: '12px 16px', textAlign: 'left', fontSize: 11, fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.06em', borderBottom: '1px solid #f1f5f9', background: '#fafafa', whiteSpace: 'nowrap' },
  td:             { padding: '13px 16px', fontSize: 14, color: '#1e293b', borderBottom: '1px solid #f8fafc', verticalAlign: 'middle' },
  rowAlt:         { background: '#fafbfc' },

  // row content
  avatar:         { width: 34, height: 34, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontSize: 12, fontWeight: 700, flexShrink: 0 },
  empName:        { fontSize: 14, fontWeight: 600, color: '#1e293b' },
  typeBadge:      { background: '#f0f9ff', color: '#0369a1', border: '1px solid #bae6fd', borderRadius: 6, padding: '3px 10px', fontSize: 12, fontWeight: 500 },
  pill:           { borderRadius: 6, padding: '3px 10px', fontSize: 12, fontWeight: 600 },
  actionBtn:      { border: 'none', borderRadius: 6, cursor: 'pointer', fontSize: 12, fontWeight: 600, padding: '5px 10px', transition: 'opacity .15s' },
  acceptBtn:      { background: '#dcfce7', color: '#16a34a', border: '1px solid #86efac' },
  waiveBtn:       { background: '#fef3c7', color: '#b45309', border: '1px solid #fde68a' },
};

export default DeductionsPage;
