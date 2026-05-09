import { useCallback, useEffect, useState } from "react";
import SectionCard from "../components/SectionCard";
import ROLES from "../constants/roles";
import { useAuth } from "../context/AuthContext";
import { toIsoDate } from "../utils/date";
import { formatDate, toReadableError } from "../utils/format";

const STATUS_OPTIONS = ["Active", "On Leave", "Resigned"];

const initialEmployeeForm = {
  fullName: "",
  cnic: "",
  departmentId: "",
  designation: "",
  contactNumber: "",
  employmentStatus: "Active",
  joinDate: toIsoDate(),
};

const EmployeesPage = () => {
  const { api, user } = useAuth();
  const isFinance = user?.role === ROLES.FINANCE;
  const isAdminOrHR = user?.role === ROLES.ADMIN || user?.role === ROLES.HR;

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [employees, setEmployees] = useState([]);
  const [departments, setDepartments] = useState([]);

  const [historyRows, setHistoryRows] = useState([]);
  const [selectedHistoryEmployee, setSelectedHistoryEmployee] = useState(null);

  const [filters, setFilters] = useState({ search: "", status: "", includeDeleted: false });
  const [employeeForm, setEmployeeForm] = useState(initialEmployeeForm);

  const loadEmployees = useCallback(async () => {
    const data = await api.listEmployees(filters);
    setEmployees(data);
  }, [api, filters]);

  const loadInitial = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [employeeData, departmentData] = await Promise.all([
        api.listEmployees(filters),
        api.listDepartments(),
      ]);
      setEmployees(employeeData);
      setDepartments(departmentData);
    } catch (requestError) {
      setError(toReadableError(requestError));
    } finally {
      setLoading(false);
    }
  }, [api, filters]);

  useEffect(() => {
    loadInitial();
  }, [loadInitial]);

  const handleCreateEmployee = async (event) => {
    event.preventDefault();
    setError("");
    setMessage("");

    try {
      await api.createEmployee({
        ...employeeForm,
        departmentId: Number(employeeForm.departmentId),
      });
      setMessage("Employee created successfully.");
      setEmployeeForm(initialEmployeeForm);
      await loadEmployees();
    } catch (requestError) {
      setError(toReadableError(requestError));
    }
  };

  const handleStatusUpdate = async (employeeId, employmentStatus) => {
    setError("");
    setMessage("");

    try {
      await api.updateEmployeeStatus(employeeId, { employmentStatus });
      setMessage(`Status updated to ${employmentStatus}.`);
      await loadEmployees();
    } catch (requestError) {
      setError(toReadableError(requestError));
    }
  };

  const handleDelete = async (employeeId) => {
    const confirmed = window.confirm("Soft-delete this employee? This action deactivates related login.");
    if (!confirmed) {
      return;
    }

    setError("");
    setMessage("");

    try {
      await api.deleteEmployee(employeeId);
      setMessage("Employee deleted (soft-delete). ");
      await loadEmployees();
    } catch (requestError) {
      setError(toReadableError(requestError));
    }
  };

  const handleLoadHistory = async (employeeId) => {
    setError("");
    setMessage("");

    try {
      const history = await api.getEmployeeHistory(employeeId);
      setSelectedHistoryEmployee(employeeId);
      setHistoryRows(history);
    } catch (requestError) {
      setError(toReadableError(requestError));
    }
  };

  const applyFilters = async (event) => {
    event.preventDefault();
    setError("");
    try {
      await loadEmployees();
    } catch (requestError) {
      setError(toReadableError(requestError));
    }
  };

  if (loading) {
    return <div className="loading-shell">Loading employees...</div>;
  }

  return (
    <div className="page-grid">
      {error && <p className="status error">{error}</p>}
      {message && <p className="status success">{message}</p>}

      <SectionCard title="Employee Filters" subtitle="Search and status filters for active roster">
        <form className="inline-form" onSubmit={applyFilters}>
          <label>
            Search
            <input
              type="text"
              placeholder="Name, CNIC, designation"
              value={filters.search}
              onChange={(event) =>
                setFilters((prev) => ({ ...prev, search: event.target.value }))
              }
            />
          </label>

          <label>
            Status
            <select
              value={filters.status}
              onChange={(event) =>
                setFilters((prev) => ({ ...prev, status: event.target.value }))
              }
            >
              <option value="">All</option>
              {STATUS_OPTIONS.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
          </label>

          <label className="checkbox-label">
            <input
              type="checkbox"
              checked={filters.includeDeleted}
              onChange={(event) =>
                setFilters((prev) => ({ ...prev, includeDeleted: event.target.checked }))
              }
            />
            Include deleted
          </label>

          <button type="submit" className="button secondary">Apply</button>
        </form>
      </SectionCard>

      {isAdminOrHR && (
        <SectionCard title="Add Employee" subtitle="Creates a new employee profile with CNIC uniqueness checks">
          <form className="grid-form" onSubmit={handleCreateEmployee}>
            <label>
              Full Name
              <input
                type="text"
                value={employeeForm.fullName}
                onChange={(event) =>
                  setEmployeeForm((prev) => ({ ...prev, fullName: event.target.value }))
                }
                required
              />
            </label>
            <label>
              CNIC
              <input
                type="text"
                value={employeeForm.cnic}
                onChange={(event) =>
                  setEmployeeForm((prev) => ({ ...prev, cnic: event.target.value }))
                }
                required
              />
            </label>
            <label>
              Department
              <select
                value={employeeForm.departmentId}
                onChange={(event) =>
                  setEmployeeForm((prev) => ({ ...prev, departmentId: event.target.value }))
                }
                required
              >
                <option value="">Select department</option>
                {departments.map((department) => (
                  <option key={department.DepartmentID} value={department.DepartmentID}>
                    {department.DepartmentName}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Designation
              <input
                type="text"
                value={employeeForm.designation}
                onChange={(event) =>
                  setEmployeeForm((prev) => ({ ...prev, designation: event.target.value }))
                }
                required
              />
            </label>
            <label>
              Contact Number
              <input
                type="text"
                value={employeeForm.contactNumber}
                onChange={(event) =>
                  setEmployeeForm((prev) => ({ ...prev, contactNumber: event.target.value }))
                }
                required
              />
            </label>
            <label>
              Employment Status
              <select
                value={employeeForm.employmentStatus}
                onChange={(event) =>
                  setEmployeeForm((prev) => ({ ...prev, employmentStatus: event.target.value }))
                }
                required
              >
                {STATUS_OPTIONS.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Join Date
              <input
                type="date"
                value={employeeForm.joinDate}
                onChange={(event) =>
                  setEmployeeForm((prev) => ({ ...prev, joinDate: event.target.value }))
                }
                required
              />
            </label>
            <button type="submit" className="button primary">Create Employee</button>
          </form>
        </SectionCard>
      )}

      <SectionCard title="Employees" subtitle="Status updates, history, and delete controls">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>ID</th>
                <th>Name</th>
                <th>CNIC</th>
                <th>Department</th>
                <th>Designation</th>
                <th>Status</th>
                <th>Join Date</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {employees.map((employee) => (
                <tr key={employee.EmployeeID}>
                  <td>{employee.EmployeeID}</td>
                  <td>{employee.FullName}</td>
                  <td>{employee.CNIC}</td>
                  <td>{employee.DepartmentName}</td>
                  <td>{employee.Designation}</td>
                  <td>{employee.EmploymentStatus}</td>
                  <td>{formatDate(employee.JoinDate)}</td>
                  <td>
                    <div className="row-actions">
                      {isAdminOrHR && (
                        <select
                          value={employee.EmploymentStatus}
                          onChange={(event) =>
                            handleStatusUpdate(employee.EmployeeID, event.target.value)
                          }
                        >
                          {STATUS_OPTIONS.map((status) => (
                            <option key={status} value={status}>
                              {status}
                            </option>
                          ))}
                        </select>
                      )}
                      <button
                        type="button"
                        className="button ghost"
                        onClick={() => handleLoadHistory(employee.EmployeeID)}
                      >
                        History
                      </button>
                      {isAdminOrHR && (
                        <button
                          type="button"
                          className="button danger"
                          onClick={() => handleDelete(employee.EmployeeID)}
                          disabled={Boolean(employee.IsDeleted)}
                        >
                          Delete
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {employees.length === 0 && (
                <tr>
                  <td colSpan={8}>No employees found.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </SectionCard>

      <SectionCard
        title="Employment History"
        subtitle={
          selectedHistoryEmployee
            ? `Designation changes for employee #${selectedHistoryEmployee}`
            : "Select an employee history from the table"
        }
      >
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Old Designation</th>
                <th>New Designation</th>
                <th>Changed By</th>
              </tr>
            </thead>
            <tbody>
              {historyRows.map((row) => (
                <tr key={row.HistoryID}>
                  <td>{formatDate(row.ChangeDate)}</td>
                  <td>{row.OldDesignation}</td>
                  <td>{row.NewDesignation}</td>
                  <td>{row.ChangedBy}</td>
                </tr>
              ))}
              {historyRows.length === 0 && (
                <tr>
                  <td colSpan={4}>No history loaded.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </SectionCard>
    </div>
  );
};

export default EmployeesPage;
