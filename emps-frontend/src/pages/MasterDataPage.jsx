import { useEffect, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { toReadableError } from "../utils/format";

/* ── tiny shared styles ─────────────────────────────────────── */
const css = `
  .md-page { display: flex; flex-direction: column; gap: 24px; padding: 24px; }

  .md-banner { display: flex; align-items: center; gap: 8px; padding: 10px 14px;
    border-radius: 8px; font-size: 13px; font-weight: 500; }
  .md-banner.err { background: #fff1f0; border: 1px solid #fca5a5; color: #b91c1c; }
  .md-banner.ok  { background: #f0fdf4; border: 1px solid #86efac; color: #15803d; }

  .md-section { background: #fff; border-radius: 14px;
    border: 1px solid #e8e8f0; box-shadow: 0 1px 4px rgba(0,0,0,0.05); overflow: hidden; }

  .md-section-head { padding: 18px 22px 14px; border-bottom: 1px solid #f0f0f5; }
  .md-section-head h2 { margin: 0; font-size: 16px; font-weight: 700; color: #1a1a2e; }
  .md-section-head p  { margin: 3px 0 0; font-size: 12px; color: #888; }

  .md-body { display: grid; grid-template-columns: 1fr 320px; }

  /* left — table */
  .md-table-wrap { overflow-x: auto; border-right: 1px solid #f0f0f5; }
  .md-table { width: 100%; border-collapse: collapse; font-size: 13px; }
  .md-table th { padding: 9px 16px; background: #f9fafb; text-align: left;
    font-size: 11px; font-weight: 700; letter-spacing: .05em; text-transform: uppercase;
    color: #6b7280; border-bottom: 1px solid #e5e7eb; white-space: nowrap; }
  .md-table td { padding: 10px 16px; color: #374151; border-bottom: 1px solid #f3f4f6;
    white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 200px; }
  .md-table tbody tr:last-child td { border-bottom: none; }
  .md-table tbody tr { cursor: pointer; transition: background .1s; }
  .md-table tbody tr:hover td { background: #f5f7ff; }
  .md-table tbody tr.selected td { background: #eff2ff; }
  .md-table .md-empty td { color: #aaa; text-align: center; padding: 28px; cursor: default; }
  .md-table .md-empty td:hover { background: none; }

  /* right — form panel */
  .md-form-panel { padding: 20px; display: flex; flex-direction: column; gap: 0;
    background: #fafafa; }
  .md-form-mode { display: flex; gap: 6px; margin-bottom: 16px; }
  .md-mode-btn { flex: 1; padding: 7px; border-radius: 8px; border: 1.5px solid #e5e7eb;
    font-size: 12px; font-weight: 600; cursor: pointer; background: #fff; color: #6b7280;
    transition: all .15s; }
  .md-mode-btn.active { background: #1a2744; border-color: #1a2744; color: #fff; }

  .md-field { display: flex; flex-direction: column; gap: 5px; margin-bottom: 12px; }
  .md-field label { font-size: 11px; font-weight: 700; color: #4b5563;
    text-transform: uppercase; letter-spacing: .04em; }
  .md-field input, .md-field select {
    padding: 8px 10px; border-radius: 8px; border: 1.5px solid #e5e7eb;
    background: #fff; font-size: 13px; color: #111; outline: none;
    transition: border-color .15s, box-shadow .15s; }
  .md-field input:focus, .md-field select:focus {
    border-color: #6366f1; box-shadow: 0 0 0 3px rgba(99,102,241,.12); }

  .md-actions { display: flex; gap: 8px; margin-top: 4px; }
  .md-btn { padding: 9px 18px; border-radius: 8px; border: none; font-size: 13px;
    font-weight: 600; cursor: pointer; transition: opacity .15s, transform .1s; }
  .md-btn:active { transform: scale(.97); }
  .md-btn.primary { background: #1a2744; color: #fff; flex: 1; }
  .md-btn.primary:hover { opacity: .88; }
  .md-btn.danger  { background: #fff0f0; color: #b91c1c; border: 1.5px solid #fca5a5; }
  .md-btn.danger:hover { background: #fee2e2; }
  .md-btn:disabled { opacity: .45; cursor: not-allowed; }

  .md-hint { font-size: 11px; color: #aaa; margin-top: 8px; text-align: center; }
`;

/* ── reusable section ───────────────────────────────────────── */
const Section = ({ title, subtitle, cols, rows, rowKey, renderRow,
                   addFields, editFields, onAdd, onEdit, onDelete }) => {
  const [mode, setMode] = useState("add");       // "add" | "edit"
  const [selected, setSelected] = useState(null); // row object

  const handleRowClick = (row) => {
    setSelected(row);
    setMode("edit");
  };

  const handleAdd = (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const data = Object.fromEntries(fd.entries());
    onAdd(data, () => e.target.reset());
  };

  const handleEdit = (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const data = Object.fromEntries(fd.entries());
    onEdit(selected, data);
  };

  const handleDelete = () => {
    if (selected) onDelete(selected);
  };

  return (
    <div className="md-section">
      <div className="md-section-head">
        <h2>{title}</h2>
        <p>{subtitle}</p>
      </div>
      <div className="md-body">

        {/* Table */}
        <div className="md-table-wrap">
          <table className="md-table">
            <thead>
              <tr>{cols.map((c) => <th key={c}>{c}</th>)}</tr>
            </thead>
            <tbody>
              {rows.length === 0
                ? <tr className="md-empty"><td colSpan={cols.length}>No records yet.</td></tr>
                : rows.map((row) => (
                    <tr key={row[rowKey]}
                        className={selected?.[rowKey] === row[rowKey] ? "selected" : ""}
                        onClick={() => handleRowClick(row)}>
                      {renderRow(row)}
                    </tr>
                  ))
              }
            </tbody>
          </table>
        </div>

        {/* Form panel */}
        <div className="md-form-panel">
          <div className="md-form-mode">
            <button type="button" className={`md-mode-btn ${mode === "add" ? "active" : ""}`}
              onClick={() => { setMode("add"); setSelected(null); }}>
              + Add New
            </button>
            <button type="button" className={`md-mode-btn ${mode === "edit" ? "active" : ""}`}
              onClick={() => setMode("edit")} disabled={!selected}>
              ✎ Edit
            </button>
          </div>

          {mode === "add" ? (
            <form onSubmit={handleAdd}>
              {addFields}
              <div className="md-actions">
                <button type="submit" className="md-btn primary">Create</button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleEdit} key={selected?.[rowKey]}>
              {editFields(selected)}
              <div className="md-actions">
                <button type="submit" className="md-btn primary" disabled={!selected}>Save</button>
                <button type="button" className="md-btn danger" disabled={!selected}
                  onClick={handleDelete}>Delete</button>
              </div>
              {!selected && <p className="md-hint">← Click a row to edit it</p>}
            </form>
          )}
        </div>

      </div>
    </div>
  );
};

/* ══════════════════════════════════════════════════════════════ */
const MasterDataPage = () => {
  const { api } = useAuth();

  const [departments,  setDepartments]  = useState([]);
  const [designations, setDesignations] = useState([]);
  const [leaveTypes,   setLeaveTypes]   = useState([]);
  const [error,   setError]   = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);

  const loadData = async () => {
    const [depts, desigs, lvTypes] = await Promise.all([
      api.listDepartments(),
      api.listDesignations(),
      api.listLeaveTypes(),
    ]);
    setDepartments(depts);
    setDesignations(desigs);
    setLeaveTypes(lvTypes);
  };

  useEffect(() => {
    let ignore = false;
    const load = async () => {
      try { await loadData(); }
      catch (err) { if (!ignore) setError(toReadableError(err)); }
      finally { if (!ignore) setLoading(false); }
    };
    load();
    return () => { ignore = true; };
  }, [api]);

  const run = async (fn, successMsg) => {
    setError(""); setMessage("");
    try { await fn(); setMessage(successMsg); await loadData(); }
    catch (err) { setError(toReadableError(err)); }
  };

  if (loading) return <div className="loading-shell">Loading master data…</div>;

  return (
    <>
      <style>{css}</style>
      <div className="md-page">
        {error   && <div className="md-banner err">⚠ {error}</div>}
        {message && <div className="md-banner ok">✓ {message}</div>}

        {/* ── Departments ──────────────────────────────────────── */}
        <Section
          title="Departments"
          subtitle="Create or rename department records"
          cols={["#", "Name"]}
          rows={departments}
          rowKey="DepartmentID"
          renderRow={(r) => (<>
            <td style={{ color:"#aaa", width:40 }}>{r.DepartmentID}</td>
            <td>{r.DepartmentName}</td>
          </>)}
          addFields={
            <div className="md-field">
              <label>Department Name</label>
              <input name="departmentName" type="text" placeholder="e.g. Engineering" required />
            </div>
          }
          editFields={(row) => (
            <div className="md-field">
              <label>New Name</label>
              <input name="departmentName" type="text"
                defaultValue={row?.DepartmentName || ""} required />
            </div>
          )}
          onAdd={(data, reset) => run(
            () => api.createDepartment({ departmentName: data.departmentName }),
            "Department created."
          ).then(reset)}
          onEdit={(row, data) => run(
            () => api.updateDepartment(row.DepartmentID, { departmentName: data.departmentName }),
            "Department updated."
          )}
          onDelete={(row) => run(
            () => api.deleteDepartment?.(row.DepartmentID),
            "Department deleted."
          )}
        />

        {/* ── Designations ─────────────────────────────────────── */}
        <Section
          title="Designations"
          subtitle="Manage job titles and base salary slabs"
          cols={["#", "Title", "Basic Salary", "Department"]}
          rows={designations}
          rowKey="DesignationID"
          renderRow={(r) => (<>
            <td style={{ color:"#aaa", width:40 }}>{r.DesignationID}</td>
            <td>{r.DesignationTitle}</td>
            <td>PKR {Number(r.BasicSalary || 0).toLocaleString()}</td>
            <td>{r.DepartmentName || "—"}</td>
          </>)}
          addFields={<>
            <div className="md-field">
              <label>Title</label>
              <input name="designationTitle" type="text" placeholder="e.g. Software Engineer" required />
            </div>
            <div className="md-field">
              <label>Basic Salary (PKR)</label>
              <input name="basicSalary" type="number" min="0" step="0.01" placeholder="0.00" required />
            </div>
            <div className="md-field">
              <label>Department</label>
              <select name="departmentId" required>
                <option value="">Select department</option>
                {departments.map((d) => (
                  <option key={d.DepartmentID} value={d.DepartmentID}>{d.DepartmentName}</option>
                ))}
              </select>
            </div>
          </>}
          editFields={(row) => (<>
            <div className="md-field">
              <label>Title</label>
              <input name="designationTitle" type="text" defaultValue={row?.DesignationTitle || ""} />
            </div>
            <div className="md-field">
              <label>Basic Salary (PKR)</label>
              <input name="basicSalary" type="number" min="0" step="0.01" defaultValue={row?.BasicSalary || ""} />
            </div>
            <div className="md-field">
              <label>Department</label>
              <select name="departmentId" defaultValue={row?.DepartmentID || ""}>
                <option value="">— unchanged —</option>
                {departments.map((d) => (
                  <option key={d.DepartmentID} value={d.DepartmentID}>{d.DepartmentName}</option>
                ))}
              </select>
            </div>
          </>)}
          onAdd={(data, reset) => run(
            () => api.createDesignation({
              designationTitle: data.designationTitle,
              basicSalary: Number(data.basicSalary),
              departmentId: Number(data.departmentId),
            }),
            "Designation created."
          ).then(reset)}
          onEdit={(row, data) => run(
            () => api.updateDesignation(row.DesignationID, {
              designationTitle: data.designationTitle || undefined,
              basicSalary: data.basicSalary ? Number(data.basicSalary) : undefined,
              departmentId: data.departmentId ? Number(data.departmentId) : undefined,
            }),
            "Designation updated."
          )}
          onDelete={(row) => run(
            () => api.deleteDesignation(row.DesignationID),
            "Designation deleted."
          )}
        />

        {/* ── Leave Types ───────────────────────────────────────── */}
        <Section
          title="Leave Types"
          subtitle="Define leave categories and annual day limits"
          cols={["#", "Leave Name", "Max Days"]}
          rows={leaveTypes}
          rowKey="LeaveTypeID"
          renderRow={(r) => (<>
            <td style={{ color:"#aaa", width:40 }}>{r.LeaveTypeID}</td>
            <td>{r.LeaveName}</td>
            <td>{r.MaxDays} days</td>
          </>)}
          addFields={<>
            <div className="md-field">
              <label>Leave Name</label>
              <input name="leaveName" type="text" placeholder="e.g. Annual Leave" required />
            </div>
            <div className="md-field">
              <label>Max Days</label>
              <input name="maxDays" type="number" min="1" placeholder="e.g. 20" required />
            </div>
          </>}
          editFields={(row) => (<>
            <div className="md-field">
              <label>Leave Name</label>
              <input name="leaveName" type="text" defaultValue={row?.LeaveName || ""} />
            </div>
            <div className="md-field">
              <label>Max Days</label>
              <input name="maxDays" type="number" min="1" defaultValue={row?.MaxDays || ""} />
            </div>
          </>)}
          onAdd={(data, reset) => run(
            () => api.createLeaveType({
              leaveName: data.leaveName,
              maxDays: Number(data.maxDays),
            }),
            "Leave type created."
          ).then(reset)}
          onEdit={(row, data) => run(
            () => api.updateLeaveType(row.LeaveTypeID, {
              leaveName: data.leaveName || undefined,
              maxDays: data.maxDays ? Number(data.maxDays) : undefined,
            }),
            "Leave type updated."
          )}
          onDelete={(row) => run(
            () => api.deleteLeaveType?.(row.LeaveTypeID),
            "Leave type deleted."
          )}
        />

      </div>
    </>
  );
};

export default MasterDataPage;
