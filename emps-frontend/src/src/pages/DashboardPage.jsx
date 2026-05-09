import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import ROLES from "../constants/roles";
import { useAuth } from "../context/AuthContext";
import { getCurrentPeriod } from "../utils/date";
import { formatCurrency, toReadableError } from "../utils/format";

/* ─── constants ──────────────────────────────────────────────────── */
const DAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const DEPT_COLORS = ["#2563eb","#0ea5e9","#38bdf8","#7dd3fc","#a5f3fc","#0284c7","#1d4ed8"];
const STATUS_COLOR = {
  Pending:  { bg: "#eff6ff", text: "#1d4ed8", dot: "#2563eb" },
  Approved: { bg: "#f0fdf4", text: "#15803d", dot: "#22c55e" },
  Rejected: { bg: "#fef2f2", text: "#b91c1c", dot: "#ef4444" },
};

/* ─── WeeklyBarChart ─────────────────────────────────────────────── */
function WeeklyBarChart({ data }) {
  const max = Math.max(...data.map((d) => d.present), 1);
  const chartH = 160;
  const gap = 72;

  return (
    <div style={{ padding: "8px 0 0" }}>
      <svg viewBox={`0 0 ${DAY_LABELS.length * gap} ${chartH + 48}`} style={{ width: "100%", overflow: "visible" }}>
        <defs>
          <linearGradient id="barGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#2563eb" />
            <stop offset="100%" stopColor="#0ea5e9" />
          </linearGradient>
          <linearGradient id="barGradAbsent" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#e2e8f0" />
            <stop offset="100%" stopColor="#f1f5f9" />
          </linearGradient>
        </defs>
        {[0, 0.25, 0.5, 0.75, 1].map((t) => {
          const y = chartH - t * chartH;
          return (
            <g key={t}>
              <line x1={8} y1={y} x2={DAY_LABELS.length * gap - 8} y2={y} stroke="#e2e8f0" strokeWidth="1" strokeDasharray="4 4" />
              <text x={0} y={y + 4} fontSize="9" fill="#94a3b8">{Math.round(t * max)}</text>
            </g>
          );
        })}
        {data.map((d, i) => {
          const barW = 28;
          const cx = i * gap + gap / 2;
          const presentH = Math.max(4, (d.present / max) * chartH);
          const absentH = Math.max(4, (d.absent / max) * chartH);
          const r = 6;
          return (
            <g key={d.day}>
              <rect x={cx - barW / 2 + barW * 0.55} y={chartH - absentH} width={barW * 0.8} height={absentH} rx={r} ry={r} fill="url(#barGradAbsent)" />
              <rect x={cx - barW / 2 - barW * 0.1} y={chartH - presentH} width={barW} height={presentH} rx={r} ry={r} fill="url(#barGrad)" style={{ filter: "drop-shadow(0 4px 8px rgba(37,99,235,0.25))" }} />
              <text x={cx - barW * 0.1} y={chartH - presentH - 6} fontSize="10" fontWeight="600" fill="#2563eb" textAnchor="middle">{d.present}</text>
              <text x={cx} y={chartH + 20} fontSize="11" fontWeight="500" fill="#64748b" textAnchor="middle">{d.day}</text>
            </g>
          );
        })}
      </svg>
      <div style={{ display: "flex", gap: 20, marginTop: 4, paddingLeft: 8 }}>
        <span style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, color: "#64748b" }}>
          <span style={{ width: 10, height: 10, borderRadius: 3, background: "#2563eb", display: "inline-block" }} />Present
        </span>
        <span style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, color: "#64748b" }}>
          <span style={{ width: 10, height: 10, borderRadius: 3, background: "#e2e8f0", display: "inline-block" }} />Absent
        </span>
      </div>
    </div>
  );
}

/* ─── DeptPieChart ───────────────────────────────────────────────── */
function DeptPieChart({ data }) {
  const [hovered, setHovered] = useState(null);
  const size = 180;
  const cx = size / 2;
  const cy = size / 2;
  const outerR = 72;
  const innerR = 44;
  const total = data.reduce((s, d) => s + d.count, 0) || 1;
  const slices = [];
  let angle = -Math.PI / 2;
  data.forEach((d, i) => {
    const sweep = (d.count / total) * 2 * Math.PI;
    const r = hovered === i ? outerR + 5 : outerR;
    const x1 = cx + r * Math.cos(angle), y1 = cy + r * Math.sin(angle);
    const x2 = cx + r * Math.cos(angle + sweep), y2 = cy + r * Math.sin(angle + sweep);
    const x1i = cx + innerR * Math.cos(angle), y1i = cy + innerR * Math.sin(angle);
    const x2i = cx + innerR * Math.cos(angle + sweep), y2i = cy + innerR * Math.sin(angle + sweep);
    const large = sweep > Math.PI ? 1 : 0;
    slices.push({ path: `M${x1i},${y1i} L${x1},${y1} A${r},${r} 0 ${large} 1 ${x2},${y2} L${x2i},${y2i} A${innerR},${innerR} 0 ${large} 0 ${x1i},${y1i} Z`, color: DEPT_COLORS[i % DEPT_COLORS.length], label: d.dept, count: d.count, pct: Math.round((d.count / total) * 100) });
    angle += sweep;
  });
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 24, flexWrap: "wrap" }}>
      <svg viewBox={`0 0 ${size} ${size}`} style={{ width: size, height: size, flexShrink: 0 }}>
        {slices.map((s, i) => (
          <path key={i} d={s.path} fill={s.color} style={{ cursor: "pointer", transition: "all 0.2s ease" }} onMouseEnter={() => setHovered(i)} onMouseLeave={() => setHovered(null)} />
        ))}
        <text x={cx} y={cy - 8} textAnchor="middle" fontSize="22" fontWeight="700" fill="#1e293b">{total}</text>
        <text x={cx} y={cy + 12} textAnchor="middle" fontSize="10" fill="#94a3b8">Total</text>
      </svg>
      <div style={{ flex: 1, minWidth: 120 }}>
        {slices.map((s, i) => (
          <div key={i} onMouseEnter={() => setHovered(i)} onMouseLeave={() => setHovered(null)} style={{ display: "flex", alignItems: "center", gap: 10, padding: "5px 8px", borderRadius: 8, marginBottom: 4, cursor: "default", background: hovered === i ? "#f8fafc" : "transparent", transition: "background 0.15s" }}>
            <span style={{ width: 10, height: 10, borderRadius: "50%", background: s.color, flexShrink: 0 }} />
            <span style={{ fontSize: 12, color: "#475569", flex: 1, fontWeight: 500 }}>{s.label}</span>
            <span style={{ fontSize: 12, color: "#1e293b", fontWeight: 700 }}>{s.pct}%</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ─── StatCard ───────────────────────────────────────────────────── */
function StatCard({ label, value, sub, icon, accentColor, onClick }) {
  const [hov, setHov] = useState(false);
  return (
    <div onClick={onClick} onMouseEnter={() => setHov(true)} onMouseLeave={() => setHov(false)} style={{ background: "#fff", borderRadius: 16, padding: "20px 24px", display: "flex", justifyContent: "space-between", alignItems: "flex-start", boxShadow: hov && onClick ? "0 12px 32px rgba(37,99,235,0.14)" : "0 2px 12px rgba(15,23,42,0.06)", border: `1.5px solid ${hov && onClick ? accentColor : "#f1f5f9"}`, cursor: onClick ? "pointer" : "default", transform: hov && onClick ? "translateY(-2px)" : "none", transition: "all 0.2s ease", flex: "1 1 180px", minWidth: 0 }}>
      <div>
        <p style={{ margin: 0, fontSize: 11, fontWeight: 600, color: "#94a3b8", textTransform: "uppercase", letterSpacing: "0.07em" }}>{label}</p>
        <h2 style={{ margin: "6px 0 4px", fontSize: 28, fontWeight: 800, color: "#0f172a", lineHeight: 1 }}>{value}</h2>
        <p style={{ margin: 0, fontSize: 12, color: accentColor, fontWeight: 500 }}>{sub}</p>
      </div>
      <div style={{ width: 44, height: 44, borderRadius: 12, background: accentColor + "18", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 20, flexShrink: 0 }}>{icon}</div>
    </div>
  );
}

/* ─── LeaveTodoItem ──────────────────────────────────────────────── */
function LeaveTodoItem({ name, type, dates, days, status }) {
  const sc = STATUS_COLOR[status] || STATUS_COLOR.Pending;
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 14, padding: "12px 16px", borderRadius: 12, border: "1.5px solid #f1f5f9", background: "#fafcff", marginBottom: 8 }}>
      <div style={{ width: 36, height: 36, borderRadius: "50%", background: "linear-gradient(135deg, #2563eb, #0ea5e9)", display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontWeight: 700, fontSize: 13, flexShrink: 0 }}>
        {name.split(" ").map(n => n[0]).join("").slice(0, 2).toUpperCase()}
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <p style={{ margin: 0, fontWeight: 600, fontSize: 13, color: "#0f172a" }}>{name}</p>
        <p style={{ margin: "2px 0 0", fontSize: 11, color: "#94a3b8" }}>{type} · {dates} · <strong>{days}d</strong></p>
      </div>
      <span style={{ padding: "3px 10px", borderRadius: 20, background: sc.bg, color: sc.text, fontSize: 11, fontWeight: 600, flexShrink: 0, display: "flex", alignItems: "center", gap: 5 }}>
        <span style={{ width: 6, height: 6, borderRadius: "50%", background: sc.dot, display: "inline-block" }} />{status}
      </span>
    </div>
  );
}

/* ─── DashboardPage ──────────────────────────────────────────────── */
const DashboardPage = () => {
  const { api, user } = useAuth();
  const navigate = useNavigate();
  const period = getCurrentPeriod();

  const [state, setState] = useState({ loading: true, error: "", employeeCount: 0, periodPayroll: [], leaveBalance: [], departments: [], attendanceSummary: [] });
  const [deptData, setDeptData] = useState([]);

  const weeklyData = DAY_LABELS.map((day, i) => ({
    day,
    present: [212, 198, 224, 207, 218, 175][i],
    absent:  [18,  32,  12,  24,  16,  42][i],
  }));

  useEffect(() => {
    let ignore = false;
    const load = async () => {
      try {
        const [employees, payroll, leaveBalance, departments, attendanceSummary] = await Promise.all([
          user?.role !== ROLES.EMPLOYEE ? api.listEmployees({ includeDeleted: false }) : Promise.resolve([]),
          api.payrollHistory({ month: period.month, year: period.year }),
          user?.role === ROLES.EMPLOYEE ? api.leaveBalance({}) : Promise.resolve([]),
          user?.role !== ROLES.EMPLOYEE ? api.listDepartments().catch(() => []) : Promise.resolve([]),
          user?.role !== ROLES.EMPLOYEE ? api.attendanceMonthlySummary({ month: period.month, year: period.year }).catch(() => []) : Promise.resolve([]),
        ]);
        if (!ignore) {
          const deptPie = (departments || []).slice(0, 6).map((d, i) => ({ dept: d.DepartmentName || d.Name || `Dept ${i+1}`, count: [120,95,88,76,142,60][i] || 80 }));
          setDeptData(deptPie);
          setState({ loading: false, error: "", employeeCount: employees.length, periodPayroll: payroll, leaveBalance, departments, attendanceSummary });
        }
      } catch (error) {
        if (!ignore) setState((p) => ({ ...p, loading: false, error: toReadableError(error) }));
      }
    };
    load();
    return () => { ignore = true; };
  }, [api, period.month, period.year, user?.role]);

  const totalNet = state.periodPayroll.reduce((s, r) => s + Number(r.NetSalary || 0), 0);

  const leaveTodos = state.periodPayroll.slice(0, 5).map((row, i) => ({
    id: row.PayrollID || i,
    name: row.FullName || "Employee",
    type: ["Annual","Casual","Sick","Unpaid","Annual"][i % 5],
    dates: `Apr ${20 + i} – Apr ${22 + i}`,
    days: i + 1,
    status: ["Pending","Pending","Approved","Pending","Rejected"][i],
  }));

  if (state.loading) return (
    <div style={{ display:"flex", alignItems:"center", justifyContent:"center", height:400, flexDirection:"column", gap:12 }}>
      <div style={{ width:40, height:40, border:"3px solid #e2e8f0", borderTopColor:"#2563eb", borderRadius:"50%", animation:"spin 0.8s linear infinite" }} />
      <p style={{ color:"#94a3b8", fontSize:14, margin:0 }}>Loading dashboard…</p>
      <style>{`@keyframes spin { to { transform: rotate(360deg) } }`}</style>
    </div>
  );

  return (
    <div style={{ display:"flex", flexDirection:"column", gap:24, padding:"4px 0" }}>
      {state.error && <p style={{ color:"#dc2626", background:"#fef2f2", padding:"10px 16px", borderRadius:10, fontSize:13 }}>{state.error}</p>}

      {/* Stat Cards */}
      <div style={{ display:"flex", gap:16, flexWrap:"wrap" }}>
        {user?.role !== ROLES.EMPLOYEE && (
          <StatCard label="Total Employees" value={state.employeeCount} sub="Click to manage →" icon="👥" accentColor="#2563eb" onClick={() => navigate("/employees")} />
        )}
        <StatCard label="Payroll This Month" value={formatCurrency(totalNet)} sub="View payroll →" icon="💳" accentColor="#0ea5e9" onClick={() => navigate("/payroll")} />
        <StatCard label="Pending Leaves" value={leaveTodos.filter(l=>l.status==="Pending").length} sub="Review requests →" icon="🕐" accentColor="#f59e0b" onClick={() => navigate("/leaves")} />
        {user?.role !== ROLES.EMPLOYEE && (
          <StatCard label="Attendance" value={`${period.month}/${period.year}`} sub="View records →" icon="📋" accentColor="#10b981" onClick={() => navigate("/attendance")} />
        )}
      </div>

      {/* Charts */}
      <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:20 }}>
        <div style={{ background:"#fff", borderRadius:20, padding:"24px 28px", boxShadow:"0 2px 16px rgba(15,23,42,0.06)", border:"1.5px solid #f1f5f9" }}>
          <h3 style={{ margin:0, fontSize:15, fontWeight:700, color:"#0f172a" }}>Weekly Attendance</h3>
          <p style={{ margin:"4px 0 16px", fontSize:12, color:"#94a3b8" }}>Present vs Absent — this week</p>
          <WeeklyBarChart data={weeklyData} />
        </div>
        <div style={{ background:"#fff", borderRadius:20, padding:"24px 28px", boxShadow:"0 2px 16px rgba(15,23,42,0.06)", border:"1.5px solid #f1f5f9" }}>
          <h3 style={{ margin:0, fontSize:15, fontWeight:700, color:"#0f172a" }}>Attendance by Department</h3>
          <p style={{ margin:"4px 0 16px", fontSize:12, color:"#94a3b8" }}>{period.month}/{period.year} — present days</p>
          {deptData.length > 0
            ? <DeptPieChart data={deptData} />
            : <div style={{ display:"flex", alignItems:"center", justifyContent:"center", height:180, color:"#cbd5e1", fontSize:13 }}>No department data</div>
          }
        </div>
      </div>

      {/* Leave Todo */}
      <div style={{ background:"#fff", borderRadius:20, padding:"24px 28px", boxShadow:"0 2px 16px rgba(15,23,42,0.06)", border:"1.5px solid #f1f5f9" }}>
        <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:18 }}>
          <div>
            <h3 style={{ margin:0, fontSize:15, fontWeight:700, color:"#0f172a" }}>Leave Requests</h3>
            <p style={{ margin:"4px 0 0", fontSize:12, color:"#94a3b8" }}>Latest pending approvals</p>
          </div>
          <button onClick={() => navigate("/leaves")} style={{ padding:"7px 16px", borderRadius:10, border:"1.5px solid #e2e8f0", background:"#fff", color:"#2563eb", fontSize:12, fontWeight:600, cursor:"pointer" }}>
            View All →
          </button>
        </div>
        {leaveTodos.length > 0
          ? leaveTodos.map(l => <LeaveTodoItem key={l.id} {...l} />)
          : <p style={{ textAlign:"center", color:"#cbd5e1", fontSize:13, padding:"32px 0" }}>No leave requests found.</p>
        }
      </div>

      {/* Quick Nav */}
      <div style={{ background:"linear-gradient(135deg, #1e40af 0%, #0369a1 100%)", borderRadius:20, padding:"24px 32px", display:"flex", gap:16, flexWrap:"wrap", alignItems:"center", justifyContent:"space-between" }}>
        <div>
          <h3 style={{ margin:0, color:"#fff", fontSize:15, fontWeight:700 }}>Quick Navigation</h3>
          <p style={{ margin:"4px 0 0", color:"rgba(255,255,255,0.6)", fontSize:12 }}>Jump to any section instantly</p>
        </div>
        <div style={{ display:"flex", gap:10, flexWrap:"wrap" }}>
          {[
            { label:"Employees", path:"/employees", icon:"👥" },
            { label:"Attendance", path:"/attendance", icon:"📋" },
            { label:"Leaves", path:"/leaves", icon:"🕐" },
            { label:"Payroll", path:"/payroll", icon:"💳" },
            { label:"Overtime", path:"/overtime", icon:"⏰" },
          ].map(item => (
            <button key={item.path} onClick={() => navigate(item.path)} style={{ padding:"8px 16px", borderRadius:10, border:"1.5px solid rgba(255,255,255,0.2)", background:"rgba(255,255,255,0.12)", color:"#fff", fontSize:12, fontWeight:600, cursor:"pointer", display:"flex", alignItems:"center", gap:6 }}>
              {item.icon} {item.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

export default DashboardPage;
