import { useEffect, useState } from "react";
import SectionCard from "../components/SectionCard";
import ROLES from "../constants/roles";
import { useAuth } from "../context/AuthContext";
import { toIsoDate } from "../utils/date";
import { toReadableError } from "../utils/format";

const decisionStatuses = ["Approved", "Rejected", "Cancelled"];

const LeavesPage = () => {
  const { api, user } = useAuth();

  const [leaveTypes, setLeaveTypes] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [balances, setBalances] = useState([]);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);

  const [requestForm, setRequestForm] = useState({
    employeeId: "",
    leaveTypeId: "",
    startDate: toIsoDate(),
    endDate: toIsoDate(),
    reason: "",
  });

  const [decisionForm, setDecisionForm] = useState({
    leaveId: "",
    leaveStatus: "Approved",
    comment: "",
  });

  const [balanceFilter, setBalanceFilter] = useState({ employeeId: "" });

  useEffect(() => {
    let ignore = false;

    const load = async () => {
      try {
        const leaveTypeData = await api.listLeaveTypes();

        if (user?.role !== ROLES.EMPLOYEE) {
          const employeeData = await api.listEmployees({ includeDeleted: false });
          const defaultEmployeeId = employeeData[0]?.EmployeeID;
          const balanceData = defaultEmployeeId
            ? await api.leaveBalance({ employeeId: defaultEmployeeId })
            : [];

          if (!ignore) {
            setLeaveTypes(leaveTypeData);
            setEmployees(employeeData);
            setBalances(balanceData);
            if (defaultEmployeeId) {
              setBalanceFilter({ employeeId: String(defaultEmployeeId) });
              setRequestForm((prev) => ({ ...prev, employeeId: String(defaultEmployeeId) }));
            }
          }
        } else {
          const balanceData = await api.leaveBalance({});
          if (!ignore) {
            setLeaveTypes(leaveTypeData);
            setBalances(balanceData);
            setEmployees([]);
          }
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
  }, [api, user?.role]);

  const submitRequest = async (event) => {
    event.preventDefault();
    setError("");
    setMessage("");

    try {
      await api.requestLeave({
        leaveTypeId: Number(requestForm.leaveTypeId),
        startDate: requestForm.startDate,
        endDate: requestForm.endDate,
        reason: requestForm.reason || undefined,
        employeeId:
          user?.role === ROLES.EMPLOYEE || !requestForm.employeeId
            ? undefined
            : Number(requestForm.employeeId),
      });

      setMessage("Leave request submitted.");
      setRequestForm((prev) => ({
        ...prev,
        leaveTypeId: "",
        reason: "",
        startDate: toIsoDate(),
        endDate: toIsoDate(),
      }));
      const balanceData = await api.leaveBalance({
        employeeId: balanceFilter.employeeId || undefined,
      });
      setBalances(balanceData);
    } catch (requestError) {
      setError(toReadableError(requestError));
    }
  };

  const submitDecision = async (event) => {
    event.preventDefault();
    setError("");
    setMessage("");

    try {
      await api.leaveDecision(Number(decisionForm.leaveId), {
        leaveStatus: decisionForm.leaveStatus,
        comment: decisionForm.comment || undefined,
      });
      setMessage("Leave decision recorded.");
      setDecisionForm({ leaveId: "", leaveStatus: "Approved", comment: "" });
    } catch (requestError) {
      setError(toReadableError(requestError));
    }
  };

  const fetchBalances = async (event) => {
    event.preventDefault();
    setError("");
    setMessage("");

    if (user?.role !== ROLES.EMPLOYEE && !balanceFilter.employeeId) {
      setError("Please select an employee to view leave balance.");
      return;
    }

    try {
      const data = await api.leaveBalance({
        employeeId: balanceFilter.employeeId || undefined,
      });
      setBalances(data);
    } catch (requestError) {
      setError(toReadableError(requestError));
    }
  };

  const isFinance = user?.role === ROLES.FINANCE;

  if (loading) {
    return <div className="loading-shell">Loading leaves...</div>;
  }

  return (
    <div className="page-grid">
      {error && <p className="status error">{error}</p>}
      {message && <p className="status success">{message}</p>}

      <SectionCard title="Request Leave" subtitle="Create leave requests against configured leave types">
        <form className="grid-form" onSubmit={submitRequest}>
          {user?.role !== ROLES.EMPLOYEE && (
            <label>
              Employee
              <select
                value={requestForm.employeeId}
                onChange={(event) =>
                  setRequestForm((prev) => ({ ...prev, employeeId: event.target.value }))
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
          )}

          <label>
            Leave Type
            <select
              value={requestForm.leaveTypeId}
              onChange={(event) =>
                setRequestForm((prev) => ({ ...prev, leaveTypeId: event.target.value }))
              }
              required
            >
              <option value="">Select leave type</option>
              {leaveTypes.map((leaveType) => (
                <option key={leaveType.LeaveTypeID} value={leaveType.LeaveTypeID}>
                  {leaveType.LeaveName} ({leaveType.MaxDays} days)
                </option>
              ))}
            </select>
          </label>

          <label>
            Start Date
            <input
              type="date"
              value={requestForm.startDate}
              onChange={(event) =>
                setRequestForm((prev) => ({ ...prev, startDate: event.target.value }))
              }
              required
            />
          </label>

          <label>
            End Date
            <input
              type="date"
              value={requestForm.endDate}
              onChange={(event) =>
                setRequestForm((prev) => ({ ...prev, endDate: event.target.value }))
              }
              required
            />
          </label>

          <label className="full-row">
            Reason
            <textarea
              rows={3}
              value={requestForm.reason}
              onChange={(event) =>
                setRequestForm((prev) => ({ ...prev, reason: event.target.value }))
              }
              placeholder="Optional"
            />
          </label>

          <button type="submit" className="button primary">Submit Request</button>
        </form>
      </SectionCard>

      {!isFinance && user?.role !== ROLES.EMPLOYEE && (
        <SectionCard
          title="Leave Decision"
          subtitle="Backend currently exposes decision by leave ID; use this for approval, rejection, or cancellation"
        >
          <form className="inline-form" onSubmit={submitDecision}>
            <label>
              Leave ID
              <input
                type="number"
                min="1"
                value={decisionForm.leaveId}
                onChange={(event) =>
                  setDecisionForm((prev) => ({ ...prev, leaveId: event.target.value }))
                }
                required
              />
            </label>
            <label>
              Decision
              <select
                value={decisionForm.leaveStatus}
                onChange={(event) =>
                  setDecisionForm((prev) => ({ ...prev, leaveStatus: event.target.value }))
                }
              >
                {decisionStatuses.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Comment
              <input
                type="text"
                value={decisionForm.comment}
                onChange={(event) =>
                  setDecisionForm((prev) => ({ ...prev, comment: event.target.value }))
                }
                placeholder="Optional"
              />
            </label>
            <button type="submit" className="button secondary">Save Decision</button>
          </form>
        </SectionCard>
      )}

      <SectionCard title="Leave Balance" subtitle="Approved, pending, and remaining days">
        <form className="inline-form" onSubmit={fetchBalances}>
          {user?.role !== ROLES.EMPLOYEE && (
            <label>
              Employee
              <select
                value={balanceFilter.employeeId}
                onChange={(event) =>
                  setBalanceFilter((prev) => ({ ...prev, employeeId: event.target.value }))
                }
              >
                <option value="">Select employee</option>
                {employees.map((employee) => (
                  <option key={employee.EmployeeID} value={employee.EmployeeID}>
                    {employee.FullName}
                  </option>
                ))}
              </select>
            </label>
          )}
          <button type="submit" className="button secondary">Refresh Balance</button>
        </form>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Leave Type</th>
                <th>Max Days</th>
                <th>Approved</th>
                <th>Pending</th>
                <th>Remaining</th>
              </tr>
            </thead>
            <tbody>
              {balances.map((row) => (
                <tr key={row.leaveTypeId}>
                  <td>{row.leaveName}</td>
                  <td>{row.maxDays}</td>
                  <td>{row.approvedDays}</td>
                  <td>{row.pendingDays}</td>
                  <td>{row.remainingDays}</td>
                </tr>
              ))}
              {balances.length === 0 && (
                <tr>
                  <td colSpan={5}>No leave balances found.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </SectionCard>
    </div>
  );
};

export default LeavesPage;
