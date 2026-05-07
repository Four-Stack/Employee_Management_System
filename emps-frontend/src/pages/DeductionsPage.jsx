import { useEffect, useState } from "react";
import SectionCard from "../components/SectionCard";
import ROLES from "../constants/roles";
import { useAuth } from "../context/AuthContext";
import { getCurrentPeriod, toIsoDate } from "../utils/date";
import { formatCurrency, toReadableError } from "../utils/format";

const DeductionsPage = () => {
  const { api, user } = useAuth();
  const period = getCurrentPeriod();

  const [deductionTypes, setDeductionTypes] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [reportRows, setReportRows] = useState([]);
  const [wavingId, setWavingId] = useState(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);

  const [deductionTypeForm, setDeductionTypeForm] = useState({ typeName: "", isActive: true });
  const [deductionForm, setDeductionForm] = useState({
    employeeId: "",
    deductionTypeId: "",
    amount: "",
    deductionDate: toIsoDate(),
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
      } catch (requestError) {
        if (!ignore) {
          setError(toReadableError(requestError));
        }
      } finally {
        if (!ignore) {
          setLoading(false);
        }
      }
    };

    load();
    return () => {
      ignore = true;
    };
  }, [api, period.month, period.year]);

  const reloadTypes = async () => {
    const rows = await api.listDeductionTypes({ includeInactive: false });
    setDeductionTypes(rows);
  };

  const submitDeductionType = async (event) => {
    event.preventDefault();
    setError("");
    setMessage("");

    try {
      await api.createDeductionType({
        typeName: deductionTypeForm.typeName,
        isActive: deductionTypeForm.isActive,
      });
      setMessage("Deduction type created.");
      setDeductionTypeForm({ typeName: "", isActive: true });
      await reloadTypes();
    } catch (requestError) {
      setError(toReadableError(requestError));
    }
  };

  const submitDeduction = async (event) => {
    event.preventDefault();
    setError("");
    setMessage("");

    try {
      await api.createDeduction({
        employeeId: Number(deductionForm.employeeId),
        deductionTypeId: Number(deductionForm.deductionTypeId),
        amount: Number(deductionForm.amount),
        deductionDate: deductionForm.deductionDate,
        note: deductionForm.note || undefined,
      });

      setMessage("Deduction saved.");
      setDeductionForm((prev) => ({ ...prev, amount: "", note: "" }));
    } catch (requestError) {
      setError(toReadableError(requestError));
    }
  };

  const submitLatePenalty = async (event) => {
    event.preventDefault();
    setError("");
    setMessage("");

    try {
      const result = await api.runLatePenalty({
        month: Number(latePenaltyForm.month),
        year: Number(latePenaltyForm.year),
        amountPerLate: Number(latePenaltyForm.amountPerLate),
      });
      setMessage(`Late penalty run completed. Created: ${result.createdCount}`);
    } catch (requestError) {
      setError(toReadableError(requestError));
    }
  };

  const fetchReport = async (event) => {
    event.preventDefault();
    setError("");
    setMessage("");

    try {
      const rows = await api.deductionReport({
        month: Number(reportFilter.month),
        year: Number(reportFilter.year),
        employeeId: reportFilter.employeeId || undefined,
      });
      setReportRows(rows || []);
    } catch (requestError) {
      setError(toReadableError(requestError));
    }
  };

  const waiveDeduction = async (deductionId) => {
    try {
      await api.waiveDeduction(deductionId);
      setMessage("Deduction waived successfully.");
      setWavingId(null);
      // Refresh report
      fetchReport({ preventDefault: () => {} });
    } catch (requestError) {
      setError(toReadableError(requestError));
    }
  };

  if (loading) {
    return <div className="loading-shell">Loading deductions...</div>;
  }

  return (
    <div className="page-grid">
      {error && <p className="status error">{error}</p>}
      {message && <p className="status success">{message}</p>}

      {user?.role === ROLES.ADMIN && (
        <SectionCard title="Deduction Types" subtitle="Admin-only configuration of deduction categories">
          <form className="inline-form" onSubmit={submitDeductionType}>
            <label>
              Type Name
              <input
                type="text"
                value={deductionTypeForm.typeName}
                onChange={(event) =>
                  setDeductionTypeForm((prev) => ({ ...prev, typeName: event.target.value }))
                }
                required
              />
            </label>
            <label className="checkbox-label">
              <input
                type="checkbox"
                checked={deductionTypeForm.isActive}
                onChange={(event) =>
                  setDeductionTypeForm((prev) => ({ ...prev, isActive: event.target.checked }))
                }
              />
              Active
            </label>
            <button type="submit" className="button primary">Create Type</button>
          </form>

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Type</th>
                  <th>Active</th>
                </tr>
              </thead>
              <tbody>
                {deductionTypes.map((row) => (
                  <tr key={row.DeductionTypeID}>
                    <td>{row.DeductionTypeID}</td>
                    <td>{row.TypeName}</td>
                    <td>{row.IsActive ? "Yes" : "No"}</td>
                  </tr>
                ))}
                {deductionTypes.length === 0 && (
                  <tr>
                    <td colSpan={3}>No deduction types configured.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </SectionCard>
      )}

      <SectionCard title="Manual Deduction" subtitle="Apply one-off deductions for specific employees">
        <form className="grid-form" onSubmit={submitDeduction}>
          <label>
            Employee
            <select
              value={deductionForm.employeeId}
              onChange={(event) =>
                setDeductionForm((prev) => ({ ...prev, employeeId: event.target.value }))
              }
              required
            >
              <option value="">Select employee</option>
              {employees.map((employee) => (
                <option key={employee.EmployeeID} value={employee.EmployeeID}>
                  {employee.FullName}
                </option>
              ))}
            </select>
          </label>
          <label>
            Deduction Type
            <select
              value={deductionForm.deductionTypeId}
              onChange={(event) =>
                setDeductionForm((prev) => ({ ...prev, deductionTypeId: event.target.value }))
              }
              required
            >
              <option value="">Select type</option>
              {deductionTypes.map((row) => (
                <option key={row.DeductionTypeID} value={row.DeductionTypeID}>
                  {row.TypeName}
                </option>
              ))}
            </select>
          </label>
          <label>
            Amount
            <input
              type="number"
              min="0"
              step="0.01"
              value={deductionForm.amount}
              onChange={(event) =>
                setDeductionForm((prev) => ({ ...prev, amount: event.target.value }))
              }
              required
            />
          </label>
          <label>
            Deduction Date
            <input
              type="date"
              value={deductionForm.deductionDate}
              onChange={(event) =>
                setDeductionForm((prev) => ({ ...prev, deductionDate: event.target.value }))
              }
              required
            />
          </label>
          <label className="full-row">
            Note
            <input
              type="text"
              value={deductionForm.note}
              onChange={(event) =>
                setDeductionForm((prev) => ({ ...prev, note: event.target.value }))
              }
              placeholder="Optional"
            />
          </label>
          <button type="submit" className="button secondary">Save Deduction</button>
        </form>
      </SectionCard>

      <SectionCard title="Late Penalty Runner" subtitle="Idempotent monthly run based on late attendance entries">
        <form className="inline-form" onSubmit={submitLatePenalty}>
          <label>
            Month
            <input
              type="number"
              min="1"
              max="12"
              value={latePenaltyForm.month}
              onChange={(event) =>
                setLatePenaltyForm((prev) => ({ ...prev, month: event.target.value }))
              }
            />
          </label>
          <label>
            Year
            <input
              type="number"
              min="2000"
              value={latePenaltyForm.year}
              onChange={(event) =>
                setLatePenaltyForm((prev) => ({ ...prev, year: event.target.value }))
              }
            />
          </label>
          <label>
            Amount Per Late
            <input
              type="number"
              min="0"
              step="0.01"
              value={latePenaltyForm.amountPerLate}
              onChange={(event) =>
                setLatePenaltyForm((prev) => ({ ...prev, amountPerLate: event.target.value }))
              }
            />
          </label>
          <button type="submit" className="button secondary">Run</button>
        </form>
      </SectionCard>

      <SectionCard title="Deduction Report" subtitle="Filter deductions by period and employee">
        <form className="inline-form" onSubmit={fetchReport}>
          <label>
            Month
            <input
              type="number"
              min="1"
              max="12"
              value={reportFilter.month}
              onChange={(event) =>
                setReportFilter((prev) => ({ ...prev, month: event.target.value }))
              }
            />
          </label>
          <label>
            Year
            <input
              type="number"
              min="2000"
              value={reportFilter.year}
              onChange={(event) =>
                setReportFilter((prev) => ({ ...prev, year: event.target.value }))
              }
            />
          </label>
          <label>
            Employee (optional)
            <select
              value={reportFilter.employeeId}
              onChange={(event) =>
                setReportFilter((prev) => ({ ...prev, employeeId: event.target.value }))
              }
            >
              <option value="">All</option>
              {employees.map((employee) => (
                <option key={employee.EmployeeID} value={employee.EmployeeID}>
                  {employee.FullName}
                </option>
              ))}
            </select>
          </label>
          <button type="submit" className="button secondary">Load Report</button>
        </form>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Employee</th>
                <th>Type</th>
                <th>Total Amount</th>
              </tr>
            </thead>
            <tbody>
              {reportRows.map((row, index) => (
                <tr key={`${row.EmployeeID}-${row.TypeName}-${index}`}>
                  <td>{row.FullName}</td>
                  <td>{row.TypeName}</td>
                  <td>{formatCurrency(row.TotalAmount)}</td>
                </tr>
              ))}
              {reportRows.length === 0 && (
                <tr>
                  <td colSpan={6}>No deductions found for selected filters.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </SectionCard>
    </div>
  );
};

export default DeductionsPage;
