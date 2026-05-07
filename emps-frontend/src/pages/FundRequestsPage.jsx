import { useEffect, useState } from "react";
import SectionCard from "../components/SectionCard";
import ROLES from "../constants/roles";
import { useAuth } from "../context/AuthContext";
import { formatCurrency, toReadableError } from "../utils/format";

const FundRequestsPage = () => {
  const { api, user } = useAuth();
  const isFinance = user?.role === ROLES.FINANCE;
  const isAdmin = user?.role === ROLES.ADMIN;
  const canManageRequests = isFinance || isAdmin;

  const [requests, setRequests] = useState([]);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);

  const [form, setForm] = useState({
    amount: "",
    reason: "",
  });

  useEffect(() => {
    let ignore = false;

    const load = async () => {
      try {
        const data = await api.listFundRequests();
        if (!ignore) {
          setRequests(data || []);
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
  }, [api]);

  const submitRequest = async (event) => {
    event.preventDefault();
    setError("");
    setMessage("");

    try {
      await api.createFundRequest({
        amount: Number(form.amount),
        reason: form.reason,
      });
      setMessage("Fund request created successfully.");
      setForm({ amount: "", reason: "" });
      // Reload requests
      const data = await api.listFundRequests();
      setRequests(data || []);
    } catch (requestError) {
      setError(toReadableError(requestError));
    }
  };

  const handleApprove = async (id) => {
    if (!window.confirm("Are you sure you want to approve this fund request?")) {
      return;
    }
    try {
      await api.approveFundRequest(id);
      setMessage("Fund request approved.");
      const data = await api.listFundRequests();
      setRequests(data || []);
    } catch (requestError) {
      setError(toReadableError(requestError));
    }
  };

  const handleReject = async (id) => {
    if (!window.confirm("Are you sure you want to reject this fund request?")) {
      return;
    }
    try {
      await api.rejectFundRequest(id);
      setMessage("Fund request rejected.");
      const data = await api.listFundRequests();
      setRequests(data || []);
    } catch (requestError) {
      setError(toReadableError(requestError));
    }
  };

  if (loading) {
    return <div className="loading-shell">Loading fund requests...</div>;
  }

  return (
    <div className="page-grid">
      {error && <p className="status error">{error}</p>}
      {message && <p className="status success">{message}</p>}

      {canManageRequests && (
        <SectionCard title="Create Fund Request" subtitle="Request funds from Finance department">
          <form className="grid-form" onSubmit={submitRequest}>
            <label>
              Amount
              <input
                type="number"
                min="0"
                step="0.01"
                value={form.amount}
                onChange={(e) => setForm((prev) => ({ ...prev, amount: e.target.value }))}
                required
              />
            </label>
            <label className="full-row">
              Reason
              <input
                type="text"
                value={form.reason}
                onChange={(e) => setForm((prev) => ({ ...prev, reason: e.target.value }))}
                placeholder="Enter reason for fund request"
                required
                minLength={10}
              />
            </label>
            <button type="submit" className="button primary">
              Submit Request
            </button>
          </form>
        </SectionCard>
      )}

      <SectionCard title="Fund Requests" subtitle="List of all fund requests">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>ID</th>
                <th>Requested By</th>
                <th>Amount</th>
                <th>Reason</th>
                <th>Status</th>
                <th>Requested At</th>
                <th>Processed At</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {requests.map((row) => (
                <tr key={row.FundRequestID}>
                  <td>{row.FundRequestID}</td>
                  <td>{row.Username}</td>
                  <td>{formatCurrency(row.Amount)}</td>
                  <td>{row.Reason}</td>
                  <td>
                    <span className={`status-badge ${row.Status.toLowerCase()}`}>
                      {row.Status}
                    </span>
                  </td>
                  <td>{row.RequestedAt ? new Date(row.RequestedAt).toLocaleDateString() : "N/A"}</td>
                  <td>{row.ProcessedAt ? new Date(row.ProcessedAt).toLocaleDateString() : "N/A"}</td>
                  <td>
                    {canManageRequests && row.Status === "Pending" && (
                      <>
                        <button
                          className="button small"
                          onClick={() => handleApprove(row.FundRequestID)}
                          style={{ marginRight: "8px", backgroundColor: "#059669" }}
                        >
                          Approve
                        </button>
                        <button
                          className="button small danger"
                          onClick={() => handleReject(row.FundRequestID)}
                        >
                          Reject
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
              {requests.length === 0 && (
                <tr>
                  <td colSpan={8}>No fund requests found.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </SectionCard>
    </div>
  );
};

export default FundRequestsPage;
