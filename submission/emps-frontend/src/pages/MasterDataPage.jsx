import { useEffect, useState } from "react";
import SectionCard from "../components/SectionCard";
import { useAuth } from "../context/AuthContext";
import { toReadableError } from "../utils/format";

const MasterDataPage = () => {
  const { api } = useAuth();

  const [departments, setDepartments] = useState([]);
  const [designations, setDesignations] = useState([]);
  const [leaveTypes, setLeaveTypes] = useState([]);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);

  const [departmentForm, setDepartmentForm] = useState({ departmentName: "" });
  const [departmentUpdateForm, setDepartmentUpdateForm] = useState({ id: "", departmentName: "" });

  const [designationForm, setDesignationForm] = useState({
    designationTitle: "",
    basicSalary: "",
    departmentId: "",
  });

  const [designationUpdateForm, setDesignationUpdateForm] = useState({
    id: "",
    designationTitle: "",
    basicSalary: "",
    departmentId: "",
  });

  const [leaveTypeForm, setLeaveTypeForm] = useState({ leaveName: "", maxDays: "" });
  const [leaveTypeUpdateForm, setLeaveTypeUpdateForm] = useState({ id: "", leaveName: "", maxDays: "" });

  const loadData = async () => {
    const [departmentRows, designationRows, leaveTypeRows] = await Promise.all([
      api.listDepartments(),
      api.listDesignations(),
      api.listLeaveTypes(),
    ]);

    setDepartments(departmentRows);
    setDesignations(designationRows);
    setLeaveTypes(leaveTypeRows);
  };

  useEffect(() => {
    let ignore = false;

    const load = async () => {
      try {
        await loadData();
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
  }, [api]);

  const runAction = async (fn, successMessage) => {
    setError("");
    setMessage("");

    try {
      await fn();
      setMessage(successMessage);
      await loadData();
    } catch (requestError) {
      setError(toReadableError(requestError));
    }
  };

  if (loading) {
    return <div className="loading-shell">Loading master data...</div>;
  }

  return (
    <div className="page-grid">
      {error && <p className="status error">{error}</p>}
      {message && <p className="status success">{message}</p>}

      <SectionCard title="Departments" subtitle="Create and update department records">
        <form
          className="inline-form"
          onSubmit={(event) => {
            event.preventDefault();
            runAction(
              () => api.createDepartment({ departmentName: departmentForm.departmentName }),
              "Department created."
            );
            setDepartmentForm({ departmentName: "" });
          }}
        >
          <label>
            Department Name
            <input
              type="text"
              value={departmentForm.departmentName}
              onChange={(event) =>
                setDepartmentForm({ departmentName: event.target.value })
              }
              required
            />
          </label>
          <button type="submit" className="button primary">Create</button>
        </form>

        <form
          className="inline-form"
          onSubmit={(event) => {
            event.preventDefault();
            runAction(
              () =>
                api.updateDepartment(Number(departmentUpdateForm.id), {
                  departmentName: departmentUpdateForm.departmentName,
                }),
              "Department updated."
            );
          }}
        >
          <label>
            Department
            <select
              value={departmentUpdateForm.id}
              onChange={(event) => {
                const department = departments.find(
                  (item) => String(item.DepartmentID) === event.target.value
                );
                setDepartmentUpdateForm({
                  id: event.target.value,
                  departmentName: department?.DepartmentName || "",
                });
              }}
              required
            >
              <option value="">Select</option>
              {departments.map((department) => (
                <option key={department.DepartmentID} value={department.DepartmentID}>
                  {department.DepartmentName}
                </option>
              ))}
            </select>
          </label>
          <label>
            New Name
            <input
              type="text"
              value={departmentUpdateForm.departmentName}
              onChange={(event) =>
                setDepartmentUpdateForm((prev) => ({
                  ...prev,
                  departmentName: event.target.value,
                }))
              }
              required
            />
          </label>
          <button type="submit" className="button secondary">Update</button>
        </form>
      </SectionCard>

      <SectionCard title="Designations" subtitle="Manage titles and basic salary slabs">
        <form
          className="grid-form"
          onSubmit={(event) => {
            event.preventDefault();
            runAction(
              () =>
                api.createDesignation({
                  designationTitle: designationForm.designationTitle,
                  basicSalary: Number(designationForm.basicSalary),
                  departmentId: Number(designationForm.departmentId),
                }),
              "Designation created."
            );
            setDesignationForm({ designationTitle: "", basicSalary: "", departmentId: "" });
          }}
        >
          <label>
            Title
            <input
              type="text"
              value={designationForm.designationTitle}
              onChange={(event) =>
                setDesignationForm((prev) => ({ ...prev, designationTitle: event.target.value }))
              }
              required
            />
          </label>
          <label>
            Basic Salary
            <input
              type="number"
              min="0"
              step="0.01"
              value={designationForm.basicSalary}
              onChange={(event) =>
                setDesignationForm((prev) => ({ ...prev, basicSalary: event.target.value }))
              }
              required
            />
          </label>
          <label>
            Department
            <select
              value={designationForm.departmentId}
              onChange={(event) =>
                setDesignationForm((prev) => ({ ...prev, departmentId: event.target.value }))
              }
              required
            >
              <option value="">Select</option>
              {departments.map((department) => (
                <option key={department.DepartmentID} value={department.DepartmentID}>
                  {department.DepartmentName}
                </option>
              ))}
            </select>
          </label>
          <button type="submit" className="button primary">Create Designation</button>
        </form>

        <form
          className="grid-form"
          onSubmit={(event) => {
            event.preventDefault();
            runAction(
              () =>
                api.updateDesignation(Number(designationUpdateForm.id), {
                  designationTitle: designationUpdateForm.designationTitle || undefined,
                  basicSalary: designationUpdateForm.basicSalary
                    ? Number(designationUpdateForm.basicSalary)
                    : undefined,
                  departmentId: designationUpdateForm.departmentId
                    ? Number(designationUpdateForm.departmentId)
                    : undefined,
                }),
              "Designation updated."
            );
          }}
        >
          <label>
            Designation
            <select
              value={designationUpdateForm.id}
              onChange={(event) => {
                const row = designations.find(
                  (item) => String(item.DesignationID) === event.target.value
                );
                setDesignationUpdateForm({
                  id: event.target.value,
                  designationTitle: row?.DesignationTitle || "",
                  basicSalary: row?.BasicSalary || "",
                  departmentId: row?.DepartmentID || "",
                });
              }}
            >
              <option value="">Select</option>
              {designations.map((designation) => (
                <option key={designation.DesignationID} value={designation.DesignationID}>
                  {designation.DesignationTitle}
                </option>
              ))}
            </select>
          </label>
          <label>
            Title
            <input
              type="text"
              value={designationUpdateForm.designationTitle}
              onChange={(event) =>
                setDesignationUpdateForm((prev) => ({ ...prev, designationTitle: event.target.value }))
              }
            />
          </label>
          <label>
            Basic Salary
            <input
              type="number"
              min="0"
              step="0.01"
              value={designationUpdateForm.basicSalary}
              onChange={(event) =>
                setDesignationUpdateForm((prev) => ({ ...prev, basicSalary: event.target.value }))
              }
            />
          </label>
          <label>
            Department
            <select
              value={designationUpdateForm.departmentId}
              onChange={(event) =>
                setDesignationUpdateForm((prev) => ({ ...prev, departmentId: event.target.value }))
              }
            >
              <option value="">Select</option>
              {departments.map((department) => (
                <option key={department.DepartmentID} value={department.DepartmentID}>
                  {department.DepartmentName}
                </option>
              ))}
            </select>
          </label>
          <div className="inline-form">
            <button type="submit" className="button secondary">Update</button>
            <button
              type="button"
              className="button danger"
              onClick={() =>
                runAction(
                  () => api.deleteDesignation(Number(designationUpdateForm.id)),
                  "Designation deleted."
                )
              }
              disabled={!designationUpdateForm.id}
            >
              Delete
            </button>
          </div>
        </form>
      </SectionCard>

      <SectionCard title="Leave Types" subtitle="Create and update leave categories and max days">
        <form
          className="inline-form"
          onSubmit={(event) => {
            event.preventDefault();
            runAction(
              () =>
                api.createLeaveType({
                  leaveName: leaveTypeForm.leaveName,
                  maxDays: Number(leaveTypeForm.maxDays),
                }),
              "Leave type created."
            );
            setLeaveTypeForm({ leaveName: "", maxDays: "" });
          }}
        >
          <label>
            Leave Name
            <input
              type="text"
              value={leaveTypeForm.leaveName}
              onChange={(event) =>
                setLeaveTypeForm((prev) => ({ ...prev, leaveName: event.target.value }))
              }
              required
            />
          </label>
          <label>
            Max Days
            <input
              type="number"
              min="0"
              value={leaveTypeForm.maxDays}
              onChange={(event) =>
                setLeaveTypeForm((prev) => ({ ...prev, maxDays: event.target.value }))
              }
              required
            />
          </label>
          <button type="submit" className="button primary">Create</button>
        </form>

        <form
          className="inline-form"
          onSubmit={(event) => {
            event.preventDefault();
            runAction(
              () =>
                api.updateLeaveType(Number(leaveTypeUpdateForm.id), {
                  leaveName: leaveTypeUpdateForm.leaveName || undefined,
                  maxDays: leaveTypeUpdateForm.maxDays
                    ? Number(leaveTypeUpdateForm.maxDays)
                    : undefined,
                }),
              "Leave type updated."
            );
          }}
        >
          <label>
            Leave Type
            <select
              value={leaveTypeUpdateForm.id}
              onChange={(event) => {
                const row = leaveTypes.find(
                  (item) => String(item.LeaveTypeID) === event.target.value
                );
                setLeaveTypeUpdateForm({
                  id: event.target.value,
                  leaveName: row?.LeaveName || "",
                  maxDays: row?.MaxDays || "",
                });
              }}
              required
            >
              <option value="">Select</option>
              {leaveTypes.map((leaveType) => (
                <option key={leaveType.LeaveTypeID} value={leaveType.LeaveTypeID}>
                  {leaveType.LeaveName}
                </option>
              ))}
            </select>
          </label>
          <label>
            Name
            <input
              type="text"
              value={leaveTypeUpdateForm.leaveName}
              onChange={(event) =>
                setLeaveTypeUpdateForm((prev) => ({ ...prev, leaveName: event.target.value }))
              }
            />
          </label>
          <label>
            Max Days
            <input
              type="number"
              min="0"
              value={leaveTypeUpdateForm.maxDays}
              onChange={(event) =>
                setLeaveTypeUpdateForm((prev) => ({ ...prev, maxDays: event.target.value }))
              }
            />
          </label>
          <button type="submit" className="button secondary">Update</button>
        </form>
      </SectionCard>
    </div>
  );
};

export default MasterDataPage;
