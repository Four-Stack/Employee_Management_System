import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import SectionCard from "../components/SectionCard";
import ROLES from "../constants/roles";
import { useAuth } from "../context/AuthContext";
import { getCurrentPeriod } from "../utils/date";
import { formatCurrency, toReadableError } from "../utils/format";

const DashboardPage = () => {
  const { api, user } = useAuth();
  const navigate = useNavigate();
  const period = getCurrentPeriod();

  const [state, setState] = useState({
    loading: true,
    error: "",
    employeeCount: 0,
    periodPayroll: [],
    leaveBalance: [],
  });

  useEffect(() => {
    let ignore = false;

    const load = async () => {
      try {
        const requests = [];

        if (user?.role !== ROLES.EMPLOYEE) {
          requests.push(api.listEmployees({ includeDeleted: false }));
        } else {
          requests.push(Promise.resolve([]));
        }

        requests.push(api.payrollHistory({ month: period.month, year: period.year }));
        if (user?.role === ROLES.EMPLOYEE) {
          requests.push(api.leaveBalance({}));
        } else {
          requests.push(Promise.resolve([]));
        }

        const [employees, payroll, leaveBalance] = await Promise.all(requests);
        if (!ignore) {
          setState({
            loading: false,
            error: "",
            employeeCount: employees.length,
            periodPayroll: payroll,
            leaveBalance,
          });
        }
      } catch (error) {
        if (!ignore) {
          setState((prev) => ({
            ...prev,
            loading: false,
            error: toReadableError(error),
          }));
        }
      }
    };

    load();
    return () => {
      ignore = true;
    };
  }, [api, period.month, period.year, user?.role]);

  const totalNet = state.periodPayroll.reduce(
    (sum, row) => sum + Number(row.NetSalary || 0),
    0
  );

  if (state.loading) {
    return <div className="loading-shell">Loading dashboard...</div>;
  }

  return (
    <div className="page-grid">
      {state.error && <p className="status error">{state.error}</p>}

      <section className="metric-grid">
        {user?.role !== ROLES.EMPLOYEE && (
          <article
            className="metric-card clickable"
            onClick={() => navigate("/employees")}
            style={{ cursor: "pointer" }}
          >
            <p>Total active employees</p>
            <h3>{state.employeeCount}</h3>
          </article>
        )}
        <article className="metric-card">
          <p>Payroll rows ({period.month}/{period.year})</p>
          <h3>{state.periodPayroll.length}</h3>
        </article>
        <article className="metric-card">
          <p>Net salary this period</p>
          <h3>{formatCurrency(totalNet)}</h3>
        </article>
      </section>

      <SectionCard
        title="Current Period Payroll"
        subtitle="Most recent generated records for the selected month"
      >
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Employee</th>
                <th>Basic</th>
                <th>Overtime</th>
                <th>Deductions</th>
                <th>Net</th>
              </tr>
            </thead>
            <tbody>
              {state.periodPayroll.slice(0, 6).map((row) => (
                <tr key={row.PayrollID}>
                  <td>{row.FullName}</td>
                  <td>{formatCurrency(row.BasicSalary)}</td>
                  <td>{formatCurrency(row.OvertimePay)}</td>
                  <td>{formatCurrency(row.TotalDeductions)}</td>
                  <td>{formatCurrency(row.NetSalary)}</td>
                </tr>
              ))}
              {state.periodPayroll.length === 0 && (
                <tr>
                  <td colSpan={5}>No payroll history found for this period.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </SectionCard>

      <SectionCard title="Leave Balances" subtitle="Approved and pending days by leave type">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Leave Type</th>
                <th>Approved</th>
                <th>Pending</th>
                <th>Remaining</th>
              </tr>
            </thead>
            <tbody>
              {state.leaveBalance.map((row) => (
                <tr key={row.leaveTypeId}>
                  <td>{row.leaveName}</td>
                  <td>{row.approvedDays}</td>
                  <td>{row.pendingDays}</td>
                  <td>{row.remainingDays}</td>
                </tr>
              ))}
              {state.leaveBalance.length === 0 && (
                <tr>
                  <td colSpan={4}>No leave balance data available.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </SectionCard>
    </div>
  );
};

export default DashboardPage;
