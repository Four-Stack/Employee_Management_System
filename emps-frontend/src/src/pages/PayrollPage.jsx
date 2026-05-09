import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import SectionCard from "../components/SectionCard";
import PayslipReceipt from "../components/PayslipReceipt";
import ROLES from "../constants/roles";
import { useAuth } from "../context/AuthContext";
import { getCurrentPeriod } from "../utils/date";
import { formatCurrency, formatDate, toReadableError } from "../utils/format";

const PayrollPage = () => {
  const { api, user } = useAuth();
  const navigate = useNavigate();
  const period = getCurrentPeriod();

  const [employees, setEmployees] = useState([]);
  const [previewRows, setPreviewRows] = useState([]);
  const [historyRows, setHistoryRows] = useState([]);
  const [payslip, setPayslip] = useState(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [bankAccounts, setBankAccounts] = useState([]);
  const [selectedBankAccount, setSelectedBankAccount] = useState(null);
  const [showPayslip, setShowPayslip] = useState(false);
  const [payslipData, setPayslipData] = useState(null);

  const [previewForm, setPreviewForm] = useState({
    month: period.month,
    year: period.year,
    employeeId: "",
  });

  const [processForm, setProcessForm] = useState({
    month: period.month,
    year: period.year,
    bankAccountId: "",
  });

  const [historyFilter, setHistoryFilter] = useState({
    month: period.month,
    year: period.year,
    employeeId: "",
  });

  const [payslipForm, setPayslipForm] = useState({
    employeeId: "",
    month: period.month,
    year: period.year,
  });

  useEffect(() => {
    let ignore = false;

    const load = async () => {
      try {
        const requests = [api.payrollHistory({ month: period.month, year: period.year })];

        if (user?.role !== ROLES.EMPLOYEE) {
          requests.push(api.listEmployees({ includeDeleted: false }));
          requests.push(api.listBankAccounts());
        } else {
          requests.push(Promise.resolve([]));
          requests.push(Promise.resolve([]));
        }

        const [historyData, employeeData, bankAccountsData] = await Promise.all(requests);

        if (!ignore) {
          setHistoryRows(historyData);
          setEmployees(employeeData);
          setBankAccounts(bankAccountsData || []);
          if (bankAccountsData?.length > 0) {
            setProcessForm(prev => ({ ...prev, bankAccountId: String(bankAccountsData[0].BankAccountID) }));
            setSelectedBankAccount(bankAccountsData[0]);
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
  }, [api, period.month, period.year, user?.role]);

  const handleBankAccountChange = (bankAccountId) => {
    setProcessForm(prev => ({ ...prev, bankAccountId }));
    const account = bankAccounts.find(acc => String(acc.BankAccountID) === bankAccountId);
    setSelectedBankAccount(account || null);
  };

  const submitPreview = async (event) => {
    event.preventDefault();
    setError("");
    setMessage("");

    try {
      const rows = await api.payrollCalculate({
        month: Number(previewForm.month),
        year: Number(previewForm.year),
        employeeId: previewForm.employeeId ? Number(previewForm.employeeId) : undefined,
      });
      setPreviewRows(rows);
      setMessage("Payroll preview generated.");
    } catch (requestError) {
      setError(toReadableError(requestError));
    }
  };

  const submitProcess = async (event) => {
    event.preventDefault();
    setError("");
    setMessage("");
    setShowPayslip(false); setPayslipData(null);

    try {
      const result = await api.payrollProcess({
        month: Number(processForm.month),
        year: Number(processForm.year),
        bankAccountId: processForm.bankAccountId ? Number(processForm.bankAccountId) : undefined,
      });
      setMessage(`Payroll processed for ${result.recordsProcessed} records.`);
      if (result.payslipData) {
        setPayslipData(result.payslipData);
        setShowPayslip(true);
      }
    } catch (requestError) {
      const errorMsg = toReadableError(requestError);
      setError(errorMsg);
      if (errorMsg.includes("INSUFFICIENT_FUNDS")) {
        setError("Insufficient funds in bank account. A fund request has been sent to the Finance department.");
      }
    }
  };

  const fetchHistory = async (event) => {
    event.preventDefault();
    setError("");

    try {
      const rows = await api.payrollHistory({
        month: historyFilter.month ? Number(historyFilter.month) : undefined,
        year: historyFilter.year ? Number(historyFilter.year) : undefined,
        employeeId: historyFilter.employeeId ? Number(historyFilter.employeeId) : undefined,
      });
      setHistoryRows(rows);
    } catch (requestError) {
      setError(toReadableError(requestError));
    }
  };

  const fetchPayslip = async (event) => {
    event.preventDefault();
    setError("");
    setMessage("");

    try {
      const data = await api.payrollPayslip({
        employeeId: Number(payslipForm.employeeId),
        month: Number(payslipForm.month),
        year: Number(payslipForm.year),
      });
      setPayslip(data);
      setMessage("Payslip fetched.");
    } catch (requestError) {
      setError(toReadableError(requestError));
      setPayslip(null);
    }
  };

  const isFinance = user?.role === ROLES.FINANCE;

  if (loading) {
    return <div className="loading-shell">Loading payroll...</div>;
  }

  return (
    <div className="page-grid">
      {error && <p className="status error">{error}</p>}
      {message && <p className="status success">{message}</p>}

      {!isFinance && user?.role !== ROLES.EMPLOYEE && (
        <SectionCard title="Payroll Calculation" subtitle="Preview net salary using Basic + Overtime - Deductions">
          <form className="inline-form" onSubmit={submitPreview}>
            <label>
              Month
              <input
                type="number"
                min="1"
                max="12"
                value={previewForm.month}
                onChange={(event) =>
                  setPreviewForm((prev) => ({ ...prev, month: event.target.value }))
                }
              />
            </label>
            <label>
              Year
              <input
                type="number"
                min="2000"
                value={previewForm.year}
                onChange={(event) =>
                  setPreviewForm((prev) => ({ ...prev, year: event.target.value }))
                }
              />
            </label>
            <label>
              Employee (optional)
              <select
                value={previewForm.employeeId}
                onChange={(event) =>
                  setPreviewForm((prev) => ({ ...prev, employeeId: event.target.value }))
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
            <button type="submit" className="button secondary">Generate Preview</button>
          </form>

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>Basic</th>
                  <th>Overtime</th>
                  <th>Deductions</th>
                  <th>Net Salary</th>
                </tr>
              </thead>
              <tbody>
                {previewRows.map((row) => (
                  <tr key={`preview-${row.employeeId}`}>
                    <td>{row.fullName}</td>
                    <td>{formatCurrency(row.basicSalary)}</td>
                    <td>{formatCurrency(row.overtimePay)}</td>
                    <td>{formatCurrency(row.totalDeductions)}</td>
                    <td>{formatCurrency(row.netSalary)}</td>
                  </tr>
                ))}
                {previewRows.length === 0 && (
                  <tr>
                    <td colSpan={5}>No preview rows yet.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </SectionCard>
      )}

      {!isFinance && user?.role !== ROLES.EMPLOYEE && (
        <SectionCard title="Process Payroll" subtitle="Process and lock payroll run for selected month/year">
          <form className="inline-form" onSubmit={submitProcess}>
            <label>
              Month
              <input
                type="number"
                min="1"
                max="12"
                value={processForm.month}
                onChange={(event) =>
                  setProcessForm((prev) => ({ ...prev, month: event.target.value }))
                }
              />
            </label>
            <label>
              Year
              <input
                type="number"
                min="2000"
                value={processForm.year}
                onChange={(event) =>
                  setProcessForm((prev) => ({ ...prev, year: event.target.value }))
                }
              />
            </label>
            <label>
              Bank Account
              <select
                value={processForm.bankAccountId}
                onChange={(event) => handleBankAccountChange(event.target.value)}
              >
                <option value="">Select Bank Account</option>
                {bankAccounts.map((account) => (
                  <option key={account.BankAccountID} value={account.BankAccountID}>
                    {account.BankName} - Balance: {formatCurrency(account.Balance)}
                  </option>
                ))}
              </select>
            </label>
            {selectedBankAccount && (
              <div className="bank-info">
                <p><strong>Selected Account:</strong> {selectedBankAccount.BankName}</p>
                <p><strong>Available Balance:</strong> {formatCurrency(selectedBankAccount.Balance)}</p>
              </div>
            )}
            <button type="submit" className="button primary">Process Payroll</button>
          </form>

          </SectionCard>
      )}

      {showPayslip && payslipData && (
        <PayslipReceipt
          payslipData={payslipData}
          onClose={() => {
            setShowPayslip(false);
            setPayslipData(null);
          }}
        />
      )}

      <SectionCard title="Payroll History" subtitle="Search historical payroll entries">
        <form className="inline-form" onSubmit={fetchHistory}>
          <label>
            Month
            <input
              type="number"
              min="1"
              max="12"
              value={historyFilter.month}
              onChange={(event) =>
                setHistoryFilter((prev) => ({ ...prev, month: event.target.value }))
              }
            />
          </label>
          <label>
            Year
            <input
              type="number"
              min="2000"
              value={historyFilter.year}
              onChange={(event) =>
                setHistoryFilter((prev) => ({ ...prev, year: event.target.value }))
              }
            />
          </label>
          {user?.role !== ROLES.EMPLOYEE && (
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
          )}
          <button type="submit" className="button secondary">Load History</button>
        </form>

        <div className="table-wrap">
          <table>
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
              {historyRows.map((row) => (
                <tr key={row.PayrollID}>
                  <td>{row.FullName}</td>
                  <td>{`${row.SalaryYear}-${String(row.SalaryMonth).padStart(2, "0")}`}</td>
                  <td>{formatCurrency(row.BasicSalary)}</td>
                  <td>{formatCurrency(row.OvertimePay)}</td>
                  <td>{formatCurrency(row.TotalDeductions)}</td>
                  <td>{formatCurrency(row.NetSalary)}</td>
                </tr>
              ))}
              {historyRows.length === 0 && (
                <tr>
                  <td colSpan={6}>No payroll history found.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </SectionCard>

      <SectionCard title="Payslip Lookup" subtitle="Fetch generated payslip metadata and salary snapshot">
        <form className="inline-form" onSubmit={fetchPayslip}>
          <label>
            Employee ID
            <input
              type="number"
              min="1"
              value={payslipForm.employeeId}
              onChange={(event) =>
                setPayslipForm((prev) => ({ ...prev, employeeId: event.target.value }))
              }
              required
              disabled={user?.role === ROLES.EMPLOYEE}
            />
          </label>
          <label>
            Month
            <input
              type="number"
              min="1"
              max="12"
              value={payslipForm.month}
              onChange={(event) =>
                setPayslipForm((prev) => ({ ...prev, month: event.target.value }))
              }
              required
            />
          </label>
          <label>
            Year
            <input
              type="number"
              min="2000"
              value={payslipForm.year}
              onChange={(event) =>
                setPayslipForm((prev) => ({ ...prev, year: event.target.value }))
              }
              required
            />
          </label>
          <button type="submit" className="button secondary">Fetch Payslip</button>
        </form>

        {payslip && (
          <div className="payslip-card">
            <p><strong>Employee:</strong> {payslip.FullName}</p>
            <p><strong>Period:</strong> {`${payslip.SalaryYear}-${String(payslip.SalaryMonth).padStart(2, "0")}`}</p>
            <p><strong>Generated:</strong> {formatDate(payslip.GeneratedAt)}</p>
            <p><strong>File Path:</strong> {payslip.FilePath}</p>
            <p><strong>Basic:</strong> {formatCurrency(payslip.BasicSalary)}</p>
            <p><strong>Overtime:</strong> {formatCurrency(payslip.OvertimePay)}</p>
            <p><strong>Deductions:</strong> {formatCurrency(payslip.TotalDeductions)}</p>
            <p><strong>Net:</strong> {formatCurrency(payslip.NetSalary)}</p>
          </div>
        )}
      </SectionCard>
    </div>
  );
};

export default PayrollPage;
