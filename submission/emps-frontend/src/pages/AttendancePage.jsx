import { useEffect, useState } from "react";
import SectionCard from "../components/SectionCard";
import { useAuth } from "../context/AuthContext";
import { getCurrentPeriod, toIsoDate } from "../utils/date";
import { formatDate, toReadableError } from "../utils/format";

const attendanceStatuses = ["Present", "Absent", "Late", "Leave"];

const AttendancePage = () => {
  const { api } = useAuth();
  const period = getCurrentPeriod();

  const [employees, setEmployees] = useState([]);
  const [history, setHistory] = useState([]);
  const [summary, setSummary] = useState([]);
  const [workingDays, setWorkingDays] = useState([]);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);

  const [markForm, setMarkForm] = useState({
    date: toIsoDate(),
    overwrite: false,
    entries: [{ employeeId: "", status: "Present" }],
  });

  const [historyFilter, setHistoryFilter] = useState({ employeeId: "", from: "", to: "" });
  const [periodFilter, setPeriodFilter] = useState({
    month: period.month,
    year: period.year,
    employeeId: "",
  });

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
          setEmployees(employeeData);
          setHistory(historyData);
          setSummary(summaryData);
          setWorkingDays(workingDaysData);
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

  const updateEntry = (index, key, value) => {
    setMarkForm((prev) => {
      const entries = [...prev.entries];
      entries[index] = { ...entries[index], [key]: value };
      return { ...prev, entries };
    });
  };

  const addEntry = () => {
    setMarkForm((prev) => ({
      ...prev,
      entries: [...prev.entries, { employeeId: "", status: "Present" }],
    }));
  };

  const removeEntry = (index) => {
    setMarkForm((prev) => {
      if (prev.entries.length <= 1) {
        return prev;
      }
      const entries = prev.entries.filter((_, idx) => idx !== index);
      return { ...prev, entries };
    });
  };

  const submitAttendance = async (event) => {
    event.preventDefault();
    setError("");
    setMessage("");

    try {
      const payload = {
        date: markForm.date,
        overwrite: markForm.overwrite,
        entries: markForm.entries
          .filter((entry) => entry.employeeId)
          .map((entry) => ({
            employeeId: Number(entry.employeeId),
            status: entry.status,
          })),
      };

      if (payload.entries.length === 0) {
        setError("Please add at least one attendance entry.");
        return;
      }

      await api.markAttendance(payload);
      setMessage("Attendance marked successfully.");
      const updatedHistory = await api.attendanceHistory({
        from: markForm.date,
        to: markForm.date,
      });
      setHistory(updatedHistory);
    } catch (requestError) {
      setError(toReadableError(requestError));
    }
  };

  const fetchHistory = async (event) => {
    event.preventDefault();
    setError("");
    setMessage("");

    try {
      const data = await api.attendanceHistory({
        employeeId: historyFilter.employeeId || undefined,
        from: historyFilter.from || undefined,
        to: historyFilter.to || undefined,
      });
      setHistory(data);
    } catch (requestError) {
      setError(toReadableError(requestError));
    }
  };

  const fetchPeriodReports = async (event) => {
    event.preventDefault();
    setError("");
    setMessage("");

    try {
      const [summaryData, workingData] = await Promise.all([
        api.attendanceMonthlySummary({
          month: Number(periodFilter.month),
          year: Number(periodFilter.year),
        }),
        api.attendanceWorkingDays({
          month: Number(periodFilter.month),
          year: Number(periodFilter.year),
          employeeId: periodFilter.employeeId || undefined,
        }),
      ]);

      setSummary(summaryData);
      setWorkingDays(workingData);
    } catch (requestError) {
      setError(toReadableError(requestError));
    }
  };

  if (loading) {
    return <div className="loading-shell">Loading attendance...</div>;
  }

  return (
    <div className="page-grid">
      {error && <p className="status error">{error}</p>}
      {message && <p className="status success">{message}</p>}

      <SectionCard title="Mark Attendance" subtitle="Submit attendance in bulk for a specific date">
        <form className="stacked-form" onSubmit={submitAttendance}>
          <div className="inline-form">
            <label>
              Date
              <input
                type="date"
                value={markForm.date}
                onChange={(event) =>
                  setMarkForm((prev) => ({ ...prev, date: event.target.value }))
                }
                required
              />
            </label>
            <label className="checkbox-label">
              <input
                type="checkbox"
                checked={markForm.overwrite}
                onChange={(event) =>
                  setMarkForm((prev) => ({ ...prev, overwrite: event.target.checked }))
                }
              />
              Overwrite existing records
            </label>
          </div>

          {markForm.entries.map((entry, index) => (
            <div className="inline-form" key={`entry-${index}`}>
              <label>
                Employee
                <select
                  value={entry.employeeId}
                  onChange={(event) => updateEntry(index, "employeeId", event.target.value)}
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
                Status
                <select
                  value={entry.status}
                  onChange={(event) => updateEntry(index, "status", event.target.value)}
                >
                  {attendanceStatuses.map((status) => (
                    <option key={status} value={status}>
                      {status}
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                className="button ghost"
                onClick={() => removeEntry(index)}
              >
                Remove
              </button>
            </div>
          ))}

          <div className="inline-form">
            <button type="button" className="button secondary" onClick={addEntry}>
              Add Entry
            </button>
            <button type="submit" className="button primary">
              Submit Attendance
            </button>
          </div>
        </form>
      </SectionCard>

      <SectionCard title="Attendance History" subtitle="Filter by employee and date range">
        <form className="inline-form" onSubmit={fetchHistory}>
          <label>
            Employee
            <select
              value={historyFilter.employeeId}
              onChange={(event) =>
                setHistoryFilter((prev) => ({ ...prev, employeeId: event.target.value }))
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

          <label>
            From
            <input
              type="date"
              value={historyFilter.from}
              onChange={(event) =>
                setHistoryFilter((prev) => ({ ...prev, from: event.target.value }))
              }
            />
          </label>

          <label>
            To
            <input
              type="date"
              value={historyFilter.to}
              onChange={(event) =>
                setHistoryFilter((prev) => ({ ...prev, to: event.target.value }))
              }
            />
          </label>

          <button type="submit" className="button secondary">Apply</button>
        </form>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Employee</th>
                <th>Date</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {history.map((row) => (
                <tr key={row.AttendanceID}>
                  <td>{row.FullName}</td>
                  <td>{formatDate(row.AttendanceDate)}</td>
                  <td>{row.AttendanceStatus}</td>
                </tr>
              ))}
              {history.length === 0 && (
                <tr>
                  <td colSpan={3}>No attendance history found.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </SectionCard>

      <SectionCard title="Monthly Reports" subtitle="Attendance summary and working days">
        <form className="inline-form" onSubmit={fetchPeriodReports}>
          <label>
            Month
            <input
              type="number"
              min="1"
              max="12"
              value={periodFilter.month}
              onChange={(event) =>
                setPeriodFilter((prev) => ({ ...prev, month: event.target.value }))
              }
            />
          </label>
          <label>
            Year
            <input
              type="number"
              min="2000"
              value={periodFilter.year}
              onChange={(event) =>
                setPeriodFilter((prev) => ({ ...prev, year: event.target.value }))
              }
            />
          </label>
          <label>
            Employee (optional)
            <select
              value={periodFilter.employeeId}
              onChange={(event) =>
                setPeriodFilter((prev) => ({ ...prev, employeeId: event.target.value }))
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
          <button type="submit" className="button secondary">Load Reports</button>
        </form>

        <div className="split-grid">
          <div className="table-wrap">
            <h3>Monthly Summary</h3>
            <table>
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>Status</th>
                  <th>Total</th>
                </tr>
              </thead>
              <tbody>
                {summary.map((row, index) => (
                  <tr key={`${row.EmployeeID}-${row.AttendanceStatus}-${index}`}>
                    <td>{row.FullName}</td>
                    <td>{row.AttendanceStatus}</td>
                    <td>{row.TotalCount}</td>
                  </tr>
                ))}
                {summary.length === 0 && (
                  <tr>
                    <td colSpan={3}>No summary rows.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="table-wrap">
            <h3>Working Days</h3>
            <table>
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>Present Days</th>
                </tr>
              </thead>
              <tbody>
                {workingDays.map((row) => (
                  <tr key={`work-${row.EmployeeID}`}>
                    <td>{row.FullName}</td>
                    <td>{row.WorkingDays}</td>
                  </tr>
                ))}
                {workingDays.length === 0 && (
                  <tr>
                    <td colSpan={2}>No working days rows.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </SectionCard>
    </div>
  );
};

export default AttendancePage;
