import { useEffect, useState } from "react";
import SectionCard from "../components/SectionCard";
import ROLES from "../constants/roles";
import { useAuth } from "../context/AuthContext";
import { getCurrentPeriod, toIsoDate } from "../utils/date";
import { formatCurrency, toReadableError } from "../utils/format";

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

        if (!ignore) {
          setRates(rateData);
          setEmployees(employeeData);
          setSummary(summaryData);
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

  const reloadRates = async () => {
    const data = await api.listOvertimeRates();
    setRates(data);
  };

  const submitRate = async (event) => {
    event.preventDefault();
    setError("");
    setMessage("");

    try {
      await api.upsertOvertimeRate({
        designationTitle: rateForm.designationTitle,
        hourlyRate: Number(rateForm.hourlyRate),
        overtimeMultiplier: rateForm.overtimeMultiplier
          ? Number(rateForm.overtimeMultiplier)
          : undefined,
      });
      setMessage("Overtime rate saved.");
      setRateForm({ designationTitle: "", hourlyRate: "", overtimeMultiplier: "" });
      await reloadRates();
    } catch (requestError) {
      setError(toReadableError(requestError));
    }
  };

  const submitRecord = async (event) => {
    event.preventDefault();
    setError("");
    setMessage("");

    try {
      await api.createOvertimeRecord({
        employeeId: Number(recordForm.employeeId),
        overtimeDate: recordForm.overtimeDate,
        hoursWorked: Number(recordForm.hoursWorked),
        hourlyRate: recordForm.hourlyRate ? Number(recordForm.hourlyRate) : undefined,
      });
      setMessage("Overtime record created.");
      setRecordForm((prev) => ({ ...prev, hoursWorked: "", hourlyRate: "" }));
    } catch (requestError) {
      setError(toReadableError(requestError));
    }
  };

  const fetchSummary = async (event) => {
    event.preventDefault();
    setError("");

    try {
      const data = await api.overtimeSummary({
        month: Number(summaryFilter.month),
        year: Number(summaryFilter.year),
        employeeId: summaryFilter.employeeId || undefined,
      });
      setSummary(data);
    } catch (requestError) {
      setError(toReadableError(requestError));
    }
  };

  if (loading) {
    return <div className="loading-shell">Loading overtime...</div>;
  }

  return (
    <div className="page-grid">
      {error && <p className="status error">{error}</p>}
      {message && <p className="status success">{message}</p>}

      {user?.role === ROLES.ADMIN && (
        <SectionCard title="Overtime Rates" subtitle="Admin can create or update rates per designation">
          <form className="inline-form" onSubmit={submitRate}>
            <label>
              Designation
              <input
                type="text"
                value={rateForm.designationTitle}
                onChange={(event) =>
                  setRateForm((prev) => ({ ...prev, designationTitle: event.target.value }))
                }
                required
              />
            </label>
            <label>
              Hourly Rate
              <input
                type="number"
                min="0"
                step="0.01"
                value={rateForm.hourlyRate}
                onChange={(event) =>
                  setRateForm((prev) => ({ ...prev, hourlyRate: event.target.value }))
                }
                required
              />
            </label>
            <label>
              Multiplier
              <input
                type="number"
                min="1"
                step="0.01"
                value={rateForm.overtimeMultiplier}
                onChange={(event) =>
                  setRateForm((prev) => ({ ...prev, overtimeMultiplier: event.target.value }))
                }
                placeholder="Optional"
              />
            </label>
            <button type="submit" className="button primary">Save Rate</button>
          </form>

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Designation</th>
                  <th>Hourly Rate</th>
                  <th>Multiplier</th>
                </tr>
              </thead>
              <tbody>
                {rates.map((row) => (
                  <tr key={row.RateID}>
                    <td>{row.DesignationTitle}</td>
                    <td>{formatCurrency(row.HourlyRate)}</td>
                    <td>{row.OvertimeMultiplier}</td>
                  </tr>
                ))}
                {rates.length === 0 && (
                  <tr>
                    <td colSpan={3}>No overtime rates configured.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </SectionCard>
      )}

      <SectionCard title="Record Overtime" subtitle="Create overtime entry for employee/date">
        <form className="inline-form" onSubmit={submitRecord}>
          <label>
            Employee
            <select
              value={recordForm.employeeId}
              onChange={(event) =>
                setRecordForm((prev) => ({ ...prev, employeeId: event.target.value }))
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
            Date
            <input
              type="date"
              value={recordForm.overtimeDate}
              onChange={(event) =>
                setRecordForm((prev) => ({ ...prev, overtimeDate: event.target.value }))
              }
              required
            />
          </label>
          <label>
            Hours Worked
            <input
              type="number"
              min="0"
              step="0.25"
              value={recordForm.hoursWorked}
              onChange={(event) =>
                setRecordForm((prev) => ({ ...prev, hoursWorked: event.target.value }))
              }
              required
            />
          </label>
          <label>
            Hourly Rate Override
            <input
              type="number"
              min="0"
              step="0.01"
              value={recordForm.hourlyRate}
              onChange={(event) =>
                setRecordForm((prev) => ({ ...prev, hourlyRate: event.target.value }))
              }
              placeholder="Optional"
            />
          </label>
          <button type="submit" className="button secondary">Save Record</button>
        </form>
      </SectionCard>

      <SectionCard title="Overtime Summary" subtitle="Monthly overtime pay aggregation">
        <form className="inline-form" onSubmit={fetchSummary}>
          <label>
            Month
            <input
              type="number"
              min="1"
              max="12"
              value={summaryFilter.month}
              onChange={(event) =>
                setSummaryFilter((prev) => ({ ...prev, month: event.target.value }))
              }
            />
          </label>
          <label>
            Year
            <input
              type="number"
              min="2000"
              value={summaryFilter.year}
              onChange={(event) =>
                setSummaryFilter((prev) => ({ ...prev, year: event.target.value }))
              }
            />
          </label>
          <label>
            Employee (optional)
            <select
              value={summaryFilter.employeeId}
              onChange={(event) =>
                setSummaryFilter((prev) => ({ ...prev, employeeId: event.target.value }))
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
          <button type="submit" className="button secondary">Load</button>
        </form>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Employee</th>
                <th>Total Hours</th>
                <th>Total Overtime Pay</th>
              </tr>
            </thead>
            <tbody>
              {summary.map((row) => (
                <tr key={`summary-${row.EmployeeID}`}>
                  <td>{row.FullName}</td>
                  <td>{row.TotalHours}</td>
                  <td>{formatCurrency(row.TotalOvertimePay)}</td>
                </tr>
              ))}
              {summary.length === 0 && (
                <tr>
                  <td colSpan={3}>No overtime records for selected filters.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </SectionCard>
    </div>
  );
};

export default OvertimePage;
