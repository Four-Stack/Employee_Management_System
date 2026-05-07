import { useMemo, useState } from "react";
import { NavLink, Outlet } from "react-router-dom";
import ROLES from "../constants/roles";
import { useAuth } from "../context/AuthContext";

const AppLayout = () => {
  const { user, logout } = useAuth();
  const [navOpen, setNavOpen] = useState(false);

  const navItems = useMemo(
    () => [
      { to: "/", label: "Dashboard", roles: [ROLES.ADMIN, ROLES.HR, ROLES.EMPLOYEE, ROLES.FINANCE] },
      { to: "/employees", label: "Employees", roles: [ROLES.ADMIN, ROLES.HR, ROLES.FINANCE] },
      { to: "/attendance", label: "Attendance", roles: [ROLES.ADMIN, ROLES.HR] },
      { to: "/leaves", label: "Leaves", roles: [ROLES.ADMIN, ROLES.HR, ROLES.EMPLOYEE, ROLES.FINANCE] },
      { to: "/overtime", label: "Overtime", roles: [ROLES.ADMIN, ROLES.HR] },
      { to: "/deductions", label: "Deductions", roles: [ROLES.ADMIN, ROLES.HR] },
      { to: "/payroll", label: "Payroll", roles: [ROLES.ADMIN, ROLES.HR, ROLES.EMPLOYEE, ROLES.FINANCE] },
      { to: "/fund-requests", label: "Fund Requests", roles: [ROLES.ADMIN, ROLES.FINANCE] },
      { to: "/master-data", label: "Master Data", roles: [ROLES.ADMIN] },
    ],
    []
  );

  const filteredItems = navItems.filter((item) => item.roles.includes(user?.role));

  return (
    <div className="app-layout">
      <aside className={`sidebar ${navOpen ? "open" : ""}`}>
        <div className="brand-block">
          <span className="brand-kicker">EMPS</span>
          <h1>Employee Management</h1>
          <p>Backend-first payroll operations console</p>
        </div>

        <nav>
          {filteredItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `nav-link ${isActive ? "active" : ""}`.trim()
              }
              onClick={() => setNavOpen(false)}
              end={item.to === "/"}
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

       
      </aside>

      <div className="content-shell">
        <header className="topbar">
          <button
            type="button"
            className="button ghost nav-toggle"
            onClick={() => setNavOpen((prev) => !prev)}
          >
            Menu
          </button>
          <div>
            <p className="topbar-heading">Operations Workspace</p>
            <p className="topbar-sub">Monitor people, time, and payroll with one contract-safe UI.</p>
          </div>
          <div style={{
            display: "flex",
            alignItems: "center",
            gap: "0.6rem",
            background: "rgba(0,0,0,0.06)",
            border: "1px solid rgba(0,0,0,0.1)",
            borderRadius: "999px",
            padding: "0.35rem 0.5rem 0.35rem 0.9rem",
          }}>
            <div style={{ lineHeight: 1.2 }}>
              <span style={{ fontSize: "0.85rem", fontWeight: 600 }}>{user?.username}</span>
              <small style={{ display: "block", fontSize: "0.72rem", color: "#666" }}>{user?.role}</small>
            </div>
            <button
              type="button"
              onClick={logout}
              style={{
                background: "#e03131",
                color: "#fff",
                border: "none",
                borderRadius: "999px",
                padding: "0.35rem 0.9rem",
                fontWeight: 600,
                fontSize: "0.82rem",
                cursor: "pointer",
                whiteSpace: "nowrap",
              }}
            >
              Logout
            </button>
          </div>
        </header>
        <main className="page-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default AppLayout;
