import { useMemo, useState } from "react";
import { NavLink, Outlet } from "react-router-dom";
import ROLES from "../constants/roles";
import { useAuth } from "../context/AuthContext";

const AppLayout = () => {
  const { user, logout } = useAuth();
  const [navOpen, setNavOpen] = useState(false);

  const navItems = useMemo(
    () => [
      { to: "/", label: "Dashboard", roles: [ROLES.ADMIN, ROLES.HR, ROLES.EMPLOYEE] },
      { to: "/employees", label: "Employees", roles: [ROLES.ADMIN, ROLES.HR] },
      { to: "/attendance", label: "Attendance", roles: [ROLES.ADMIN, ROLES.HR] },
      { to: "/leaves", label: "Leaves", roles: [ROLES.ADMIN, ROLES.HR, ROLES.EMPLOYEE] },
      { to: "/overtime", label: "Overtime", roles: [ROLES.ADMIN, ROLES.HR] },
      { to: "/deductions", label: "Deductions", roles: [ROLES.ADMIN, ROLES.HR] },
      { to: "/payroll", label: "Payroll", roles: [ROLES.ADMIN, ROLES.HR, ROLES.EMPLOYEE] },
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

        <div className="sidebar-footer">
          <div className="user-chip">
            <span>{user?.username}</span>
            <small>{user?.role}</small>
          </div>
          <button type="button" className="button ghost" onClick={logout}>
            Logout
          </button>
        </div>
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
        </header>
        <main className="page-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default AppLayout;
