import "./App.css";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import AppLayout from "./components/AppLayout";
import ProtectedRoute from "./components/ProtectedRoute";
import ROLES from "./constants/roles";
import { AuthProvider, useAuth } from "./context/AuthContext";
import AttendancePage from "./pages/AttendancePage";
import DashboardPage from "./pages/DashboardPage";
import DeductionsPage from "./pages/DeductionsPage";
import EmployeesPage from "./pages/EmployeesPage";
import EmployeePortalPage from "./pages/EmployeePortalPage";
import LeavesPage from "./pages/LeavesPage";
import LoginPage from "./pages/LoginPage";
import MasterDataPage from "./pages/MasterDataPage";
import NotFoundPage from "./pages/NotFoundPage";
import OvertimePage from "./pages/OvertimePage";
import PayrollPage from "./pages/PayrollPage";
import UnauthorizedPage from "./pages/UnauthorizedPage";

const AuthAwareLoginRoute = () => {
  const { isAuthenticated, isReady } = useAuth();

  if (!isReady) {
    return <div className="loading-shell">Loading application...</div>;
  }

  if (isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  return <LoginPage />;
};

const allRoles = [ROLES.ADMIN, ROLES.HR, ROLES.EMPLOYEE, ROLES.FINANCE];

const AppRoutes = () => (
  <Routes>
    <Route path="/login" element={<AuthAwareLoginRoute />} />
    <Route path="/unauthorized" element={<UnauthorizedPage />} />

    <Route element={<ProtectedRoute roles={allRoles} />}>
      <Route element={<AppLayout />}>
        <Route index element={<DashboardPage />} />

        {/* Admin + HR + Finance: employee management */}
        <Route element={<ProtectedRoute roles={[ROLES.ADMIN, ROLES.HR, ROLES.FINANCE]} />}>
          <Route path="employees" element={<EmployeesPage />} />
          <Route path="attendance" element={<AttendancePage />} />
          <Route path="overtime" element={<OvertimePage />} />
          <Route path="deductions" element={<DeductionsPage />} />
        </Route>

        {/* HR + Admin: leave management (list view) */}
        <Route element={<ProtectedRoute roles={[ROLES.ADMIN, ROLES.HR]} />}>
          <Route path="leaves" element={<LeavesPage />} />
        </Route>

        {/* Admin + Finance only: payroll */}
        <Route element={<ProtectedRoute roles={[ROLES.ADMIN, ROLES.FINANCE]} />}>
          <Route path="payroll" element={<PayrollPage />} />
        </Route>

        {/* Employee portal: leave requests, balance, payslips, attendance review */}
        <Route element={<ProtectedRoute roles={[ROLES.EMPLOYEE]} />}>
          <Route path="my-portal" element={<EmployeePortalPage />} />
        </Route>

        {/* Admin only */}
        <Route element={<ProtectedRoute roles={[ROLES.ADMIN]} />}>
          <Route path="master-data" element={<MasterDataPage />} />
        </Route>
      </Route>
    </Route>

    <Route path="*" element={<NotFoundPage />} />
  </Routes>
);

const App = () => (
  <AuthProvider>
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  </AuthProvider>
);

export default App;
