import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { toReadableError } from "../utils/format";

const LoginPage = () => {
  const { login, isAuthenticated, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [form, setForm] = useState({ username: "", password: "" });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Redirect once auth state is confirmed — role-aware
  useEffect(() => {
    if (isAuthenticated && user) {
      const isEmployee = user.role === "employee" || user.role === "EMPLOYEE";
      // If the router sent them here from a protected page, respect that.
      // Otherwise send employees → /portal, everyone else → /
      const intended = location.state?.from?.pathname;
      const destination = intended || (isEmployee ? "/portal" : "/");
      navigate(destination, { replace: true });
    }
  }, [isAuthenticated, user, navigate, location]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setLoading(true);
    setError("");

    try {
      await login(form);
      // redirect handled by the useEffect above once user + isAuthenticated update
    } catch (requestError) {
      setError(toReadableError(requestError));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-panel">
        <div className="auth-content">
          <p className="eyebrow">EMPS Control Panel</p>
          <h1>Sign in to continue</h1>
          <p>
            Use your backend account credentials. Session refresh is automatic, and logout revokes
            refresh tokens.
          </p>

          <form className="stacked-form" onSubmit={handleSubmit}>
            <label>
              Username
              <input
                type="text"
                value={form.username}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, username: event.target.value }))
                }
                required
              />
            </label>

            <label>
              Password
              <input
                type="password"
                value={form.password}
                onChange={(event) =>
                  setForm((prev) => ({ ...prev, password: event.target.value }))
                }
                required
              />
            </label>

            {error && <p className="status error">{error}</p>}

            <button type="submit" className="button primary" disabled={loading}>
              {loading ? "Signing in..." : "Sign In"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;
