import { useEffect, useState } from "react";
import SectionCard from "../components/SectionCard";
import ROLES from "../constants/roles";
import { useAuth } from "../context/AuthContext";
import { toIsoDate } from "../utils/date";
import { formatDate, toReadableError } from "../utils/format";

/* ── Auto-format CNIC: 35201-5960053-3 ─────────────────────── */
const formatCnic = (raw) => {
  const digits = raw.replace(/\D/g, "").slice(0, 13);
  if (digits.length <= 5)  return digits;
  if (digits.length <= 12) return `${digits.slice(0, 5)}-${digits.slice(5)}`;
  return `${digits.slice(0, 5)}-${digits.slice(5, 12)}-${digits.slice(12)}`;
};

/* ── Auto-format phone: 0316-1769648 ───────────────────────── */
const formatPhone = (raw) => {
  const digits = raw.replace(/\D/g, "").slice(0, 11);
  if (digits.length <= 4) return digits;
  return `${digits.slice(0, 4)}-${digits.slice(4)}`;
};

const initialEmployeeForm = {
  fullName: "", cnic: "", departmentId: "", designation: "",
  contactNumber: "", employmentStatus: "Active", joinDate: toIsoDate(),
};

/* ── Search helper ──────────────────────────────────────────── */
const matchesSearch = (emp, query) => {
  if (!query.trim()) return true;
  const q = query.trim().toLowerCase();
  return (
    String(emp.EmployeeID).toLowerCase().includes(q) ||
    (emp.FullName  || "").toLowerCase().includes(q)  ||
    (emp.CNIC      || "").toLowerCase().replace(/-/g, "").includes(q.replace(/-/g, ""))
  );
};

/* ── inline styles ──────────────────────────────────────────── */
const css = `
  .emp-badge {
    display: inline-block; padding: 2px 10px; border-radius: 999px;
    font-size: 11px; font-weight: 700; letter-spacing: .04em;
  }
  .emp-badge.active   { background: #dcfce7; color: #15803d; }
  .emp-badge.on-leave { background: #fef9c3; color: #854d0e; }
  .emp-badge.resigned { background: #fee2e2; color: #b91c1c; }

  .emp-resign-cell { display: flex; align-items: center; gap: 8px; }
  .emp-resign-select {
    padding: 5px 8px; border-radius: 7px; border: 1.5px solid #e5e7eb;
    font-size: 12px; font-weight: 600; background: #fafafa; cursor: pointer;
    outline: none;
  }
  .emp-resign-select:focus { border-color: #6366f1; }
  .emp-apply-btn {
    padding: 5px 14px; border-radius: 7px; border: none;
    background: #1a2744; color: #fff; font-size: 12px; font-weight: 600;
    cursor: pointer; transition: opacity .15s;
  }
  .emp-apply-btn:hover { opacity: .85; }
  .emp-apply-btn:disabled { opacity: .4; cursor: not-allowed; }

  .emp-del-btn {
    padding: 5px 12px; border-radius: 7px; border: 1.5px solid #fca5a5;
    background: #fff0f0; color: #b91c1c; font-size: 12px; font-weight: 600;
    cursor: pointer; transition: background .15s;
  }
  .emp-del-btn:hover { background: #fee2e2; }
  .emp-del-btn:disabled { opacity: .4; cursor: not-allowed; }

  .emp-former-row td { opacity: .6; }

  /* ── Search bar ── */
  .emp-search-wrap {
    display: flex; align-items: center; gap: 10px;
    margin-bottom: 14px;
  }
  .emp-search-input-wrap {
    position: relative; flex: 1; max-width: 420px;
  }
  .emp-search-icon {
    position: absolute; left: 11px; top: 50%; transform: translateY(-50%);
    color: #9ca3af; pointer-events: none; display: flex; align-items: center;
  }
  .emp-search-input {
    width: 100%; padding: 8px 12px 8px 36px;
    border: 1.5px solid #e5e7eb; border-radius: 9px;
    font-size: 13px; background: #fafafa; outline: none;
    transition: border-color .15s, box-shadow .15s;
    box-sizing: border-box;
  }
  .emp-search-input:focus {
    border-color: #6366f1;
    box-shadow: 0 0 0 3px rgba(99,102,241,.1);
  }
  .emp-search-clear {
    position: absolute; right: 9px; top: 50%; transform: translateY(-50%);
    background: none; border: none; cursor: pointer; color: #9ca3af;
    font-size: 15px; line-height: 1; padding: 2px 4px; border-radius: 4px;
    display: flex; align-items: center;
  }
  .emp-search-clear:hover { color: #6b7280; background: #f3f4f6; }
  .emp-search-count {
    font-size: 12px; color: #6b7280; white-space: nowrap;
  }
`;

const badgeClass = (status) => {
  if (status === "Active")   return "emp-badge active";
  if (status === "On Leave") return "emp-badge on-leave";
  return "emp-badge resigned";
};

const EmployeesPage = () => {
  const { api, user } = useAuth();
  const isAdminOrHR = user?.role === ROLES.ADMIN || user?.role === ROLES.HR;

  const [loading,      setLoading]      = useState(true);
  const [error,        setError]        = useState("");
  const [message,      setMessage]      = useState("");
  const [active,       setActive]       = useState([]);   // Active + On Leave
  const [former,       setFormer]       = useState([]);   // Resigned
  const [departments,  setDepartments]  = useState([]);
  const [designations, setDesignations] = useState([]);
  const [employeeForm, setEmployeeForm] = useState(initialEmployeeForm);
  const [searchQuery,  setSearchQuery]  = useState("");

  // pending status change per row: { [employeeId]: "Active" | "Resigned" }
  const [pendingStatus, setPendingStatus] = useState({});

  const loadEmployees = async () => {
    const all = await api.listEmployees({ includeDeleted: false });
    setActive(all.filter((e) => e.EmploymentStatus !== "Resigned"));
    setFormer(all.filter((e) => e.EmploymentStatus === "Resigned"));
  };

  useEffect(() => {
    let ignore = false;
    const boot = async () => {
      setLoading(true);
      try {
        const [deptData, desigData] = await Promise.all([
          api.listDepartments(),
          api.listDesignations(),
        ]);
        if (!ignore) {
          setDepartments(deptData);
          setDesignations(desigData);
          await loadEmployees();
        }
      } catch (err) {
        if (!ignore) setError(toReadableError(err));
      } finally {
        if (!ignore) setLoading(false);
      }
    };
    boot();
    return () => { ignore = true; };
  }, [api]);

  const handleCreateEmployee = async (event) => {
    event.preventDefault();
    setError(""); setMessage("");
    const payload = {
      fullName:         employeeForm.fullName,
      cnic:             employeeForm.cnic,
      departmentId:     employeeForm.departmentId ? Number(employeeForm.departmentId) : undefined,
      designation:      employeeForm.designation,
      contactNumber:    employeeForm.contactNumber,
      employmentStatus: "Active",
      joinDate:         employeeForm.joinDate,
    };
    if (typeof api.createEmployee !== "function") {
      setError("api.createEmployee is not defined — replace api.js with the latest output file.");
      return;
    }
    try {
      const result = await api.createEmployee(payload);
      const username = result?.data?.generatedUsername || result?.generatedUsername || "";
      setMessage(`Employee created.${username ? ` Login: ${username} / password: their CNIC` : ""}`);
      setEmployeeForm(initialEmployeeForm);
      await loadEmployees();
    } catch (err) {
      setError(`Create failed: ${err?.message || String(err)}`);
      console.error("[createEmployee] payload:", payload, "error:", err);
    }
  };

  const applyStatusChange = async (employeeId) => {
    const newStatus = pendingStatus[employeeId];
    if (!newStatus) return;
    setError(""); setMessage("");
    try {
      await api.updateEmployeeStatus(employeeId, { employmentStatus: newStatus });
      setMessage(`Status updated to ${newStatus}.`);
      setPendingStatus((p) => { const n = { ...p }; delete n[employeeId]; return n; });
      await loadEmployees();
    } catch (err) {
      setError(toReadableError(err));
    }
  };

  const handleDelete = async (employeeId) => {
    if (!window.confirm("Remove this employee? Their login will be deactivated.")) return;
    setError(""); setMessage("");
    try {
      await api.deleteEmployee(employeeId);
      setMessage("Employee removed.");
      await loadEmployees();
    } catch (err) {
      setError(toReadableError(err));
    }
  };

  /* ── Filtered lists ─────────────────────────────────────── */
  const filteredActive = active.filter((e) => matchesSearch(e, searchQuery));
  const filteredFormer = former.filter((e) => matchesSearch(e, searchQuery));
  const totalFiltered  = filteredActive.length + filteredFormer.length;
  const isFiltering    = searchQuery.trim().length > 0;

  if (loading) return <div className="loading-shell">Loading employees…</div>;

  return (
    <>
      <style>{css}</style>
      <div className="page-grid">
        {error   && <p className="status error">{error}</p>}
        {message && <p className="status success">{message}</p>}

        {/* ── Add Employee ───────────────────────────────────── */}
        {isAdminOrHR && (
          <SectionCard title="Add Employee" subtitle="New employee profile — login is auto-created with CNIC as password">
            <form className="grid-form" onSubmit={handleCreateEmployee}>
              <label>
                Full Name
                <input type="text" value={employeeForm.fullName} required
                  onChange={(e) => setEmployeeForm((p) => ({ ...p, fullName: e.target.value }))} />
              </label>
              <label>
                CNIC
                <input type="text" value={employeeForm.cnic}
                  placeholder="35201-5960053-3" maxLength={15}
                  pattern="\d{5}-\d{7}-\d{1}" title="Format: 35201-5960053-3" required
                  onChange={(e) => setEmployeeForm((p) => ({ ...p, cnic: formatCnic(e.target.value) }))} />
              </label>
              <label>
                Department
                <select value={employeeForm.departmentId} required
                  onChange={(e) => setEmployeeForm((p) => ({ ...p, departmentId: e.target.value, designation: "" }))}>
                  <option value="">Select department</option>
                  {departments.map((d) => (
                    <option key={d.DepartmentID} value={d.DepartmentID}>{d.DepartmentName}</option>
                  ))}
                </select>
              </label>
              <label>
                Designation
                <select value={employeeForm.designation} required disabled={!employeeForm.departmentId}
                  onChange={(e) => setEmployeeForm((p) => ({ ...p, designation: e.target.value }))}>
                  <option value="">
                    {employeeForm.departmentId ? "Select designation" : "Select a department first"}
                  </option>
                  {designations
                    .filter((d) => String(d.DepartmentID) === String(employeeForm.departmentId))
                    .map((d) => (
                      <option key={d.DesignationID} value={d.DesignationTitle}>{d.DesignationTitle}</option>
                    ))}
                </select>
              </label>
              <label>
                Contact Number
                <input type="text" value={employeeForm.contactNumber}
                  placeholder="0316-1769648" maxLength={12}
                  pattern="\d{4}-\d{7}" title="Format: 0316-1769648" required
                  onChange={(e) => setEmployeeForm((p) => ({ ...p, contactNumber: formatPhone(e.target.value) }))} />
              </label>
              <label>
                Join Date
                <input type="date" value={employeeForm.joinDate} required
                  onChange={(e) => setEmployeeForm((p) => ({ ...p, joinDate: e.target.value }))} />
              </label>
              <button type="submit" className="button primary">Create Employee</button>
            </form>
          </SectionCard>
        )}

        {/* ── Active Employees ───────────────────────────────── */}
        <SectionCard
          title="Employees"
          subtitle={`${active.length} active employee${active.length !== 1 ? "s" : ""}`}
        >
          {/* Search bar */}
          <div className="emp-search-wrap">
            <div className="emp-search-input-wrap">
              <span className="emp-search-icon">
                <svg width="15" height="15" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="9" cy="9" r="7"/><line x1="15" y1="15" x2="19" y2="19"/>
                </svg>
              </span>
              <input
                type="text"
                className="emp-search-input"
                placeholder="Search by name, CNIC, or employee ID…"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              {searchQuery && (
                <button
                  className="emp-search-clear"
                  onClick={() => setSearchQuery("")}
                  title="Clear search"
                >
                  ×
                </button>
              )}
            </div>
            {isFiltering && (
              <span className="emp-search-count">
                {totalFiltered} result{totalFiltered !== 1 ? "s" : ""}
              </span>
            )}
          </div>

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>ID</th><th>Name</th><th>CNIC</th>
                  <th>Department</th><th>Designation</th>
                  <th>Status</th><th>Join Date</th>
                  {isAdminOrHR && <th>Actions</th>}
                </tr>
              </thead>
              <tbody>
                {filteredActive.map((emp) => {
                  const pending = pendingStatus[emp.EmployeeID] ?? emp.EmploymentStatus;
                  const changed = pending !== emp.EmploymentStatus;
                  return (
                    <tr key={emp.EmployeeID}>
                      <td>{emp.EmployeeID}</td>
                      <td><strong>{emp.FullName}</strong></td>
                      <td style={{ fontFamily: "monospace", fontSize: 12 }}>{emp.CNIC}</td>
                      <td>{emp.DepartmentName}</td>
                      <td>{emp.Designation}</td>
                      <td><span className={badgeClass(emp.EmploymentStatus)}>{emp.EmploymentStatus}</span></td>
                      <td>{formatDate(emp.JoinDate)}</td>
                      {isAdminOrHR && (
                        <td>
                          <div className="emp-resign-cell">
                            <select
                              className="emp-resign-select"
                              value={pending}
                              onChange={(e) =>
                                setPendingStatus((p) => ({ ...p, [emp.EmployeeID]: e.target.value }))
                              }
                            >
                              <option value="Active">Active</option>
                              <option value="Resigned">Resigned</option>
                            </select>
                            <button
                              type="button"
                              className="emp-apply-btn"
                              disabled={!changed}
                              onClick={() => applyStatusChange(emp.EmployeeID)}
                            >
                              Apply
                            </button>
                            <button
                              type="button"
                              className="emp-del-btn"
                              onClick={() => handleDelete(emp.EmployeeID)}
                            >
                              Delete
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
                {filteredActive.length === 0 && (
                  <tr><td colSpan={isAdminOrHR ? 8 : 7} style={{ textAlign: "center", color: "#aaa" }}>
                    {isFiltering ? `No active employees match "${searchQuery}".` : "No active employees."}
                  </td></tr>
                )}
              </tbody>
            </table>
          </div>
        </SectionCard>

      </div>
    </>
  );
};

export default EmployeesPage;
