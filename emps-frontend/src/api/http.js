const DEFAULT_API_URL = "http://localhost:3000/api";

export class ApiClientError extends Error {
  constructor(message, options = {}) {
    super(message);
    this.name = "ApiClientError";
    this.status = options.status || 500;
    this.errorCode = options.errorCode || "UNKNOWN_ERROR";
    this.details = options.details || null;
  }
}

const asQueryString = (query = {}) => {
  const params = new URLSearchParams();
  Object.entries(query).forEach(([key, value]) => {
    if (value === undefined || value === null || value === "") return;
    if (typeof value === "boolean") {
      if (!value) return;
      params.set(key, "true");
      return;
    }
    params.set(key, String(value));
  });
  const qs = params.toString();
  return qs ? `?${qs}` : "";
};

export const createApiClient = (authBridge) => {
  const viteApiUrl =
    typeof import.meta !== "undefined" && import.meta.env
      ? import.meta.env.VITE_API_BASE_URL
      : undefined;
  const legacyApiUrl =
    typeof process !== "undefined" ? process.env?.REACT_APP_API_BASE_URL : undefined;
  const baseUrl = viteApiUrl || legacyApiUrl || DEFAULT_API_URL;

  const rawRequest = async (path, options = {}, retry = true) => {
    const {
      method = "GET",
      body,
      query,
      skipAuth = false,
      customAccessToken,
      customHeaders = {},
    } = options;

    const headers = {
      "Content-Type": "application/json",
      ...customHeaders,
    };

    const accessToken =
      customAccessToken || (skipAuth ? null : authBridge.getAccessToken());
    if (accessToken) headers.Authorization = `Bearer ${accessToken}`;

    const response = await fetch(`${baseUrl}${path}${asQueryString(query)}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });

    let payload = null;
    try { payload = await response.json(); } catch (_) { payload = null; }

    if (response.status === 401 && !skipAuth && retry) {
      const refreshedToken = await authBridge.refreshTokens();
      if (refreshedToken) return rawRequest(path, options, false);
    }

    if (!response.ok || !payload?.success) {
      throw new ApiClientError(payload?.message || "Request failed", {
        status: response.status,
        errorCode: payload?.errorCode,
        details: payload?.details,
      });
    }

    return payload.data;
  };

  const request = (path, options) => rawRequest(path, options, true);

  return {
    request,

    // ── Auth ────────────────────────────────────────────────────────────────
    login: (credentials) =>
      request("/auth/login", { method: "POST", body: credentials, skipAuth: true }),
    logout: (refreshToken) =>
      request("/auth/logout", { method: "POST", body: { refreshToken }, skipAuth: true }),
    refresh: (refreshToken) =>
      request("/auth/refresh", { method: "POST", body: { refreshToken }, skipAuth: true }),
    me: () => request("/auth/me"),

    // ── Dashboard ────────────────────────────────────────────────────────────
    getDashboard: () => request("/dashboard"),

    // ── Employees ────────────────────────────────────────────────────────────
    listEmployees: ({ includeDeleted = false } = {}) =>
      request("/employees", { query: { includeDeleted: includeDeleted ? "true" : "false" } }),
    createEmployee: (body) => request("/employees", { method: "POST", body }),
    updateEmployeeStatus: (id, body) =>
      request(`/employees/${id}/status`, { method: "PUT", body }),
    deleteEmployee: (id) => request(`/employees/${id}`, { method: "DELETE" }),
    getEmployeeHistory: (id) => request(`/employees/${id}/history`),

    // ── Departments ──────────────────────────────────────────────────────────
    listDepartments: () => request("/departments"),
    createDepartment: (body) => request("/departments", { method: "POST", body }),
    updateDepartment: (id, body) => request(`/departments/${id}`, { method: "PUT", body }),

    // ── Designations ─────────────────────────────────────────────────────────
    listDesignations: () => request("/designations"),
    createDesignation: (body) => request("/designations", { method: "POST", body }),
    updateDesignation: (id, body) => request(`/designations/${id}`, { method: "PUT", body }),
    deleteDesignation: (id) => request(`/designations/${id}`, { method: "DELETE" }),

    // ── Attendance ───────────────────────────────────────────────────────────
    markAttendance: ({ date, overwrite = true, entries }) =>
      request("/attendance/mark", { method: "POST", body: { date, overwrite, entries } }),
    attendanceHistory: ({ employeeId, from, to } = {}) =>
      request("/attendance/history", { query: { employeeId, from, to } }),
    attendanceMonthlySummary: ({ month, year, employeeId } = {}) =>
      request("/attendance/summary", { query: { month, year, employeeId } }),
    attendanceWorkingDays: ({ month, year, employeeId } = {}) =>
      request("/attendance/working-days", { query: { month, year, employeeId } }),
    submitAttendanceReview: (body) =>
      request("/attendance/review-request", { method: "POST", body }),
    listAttendanceReviews: (query) =>
      request("/attendance/review-requests", { query }),

    // ── Leave Types ──────────────────────────────────────────────────────────
    listLeaveTypes: () => request("/leave-types"),
    createLeaveType: (body) => request("/leave-types", { method: "POST", body }),
    updateLeaveType: (id, body) => request(`/leave-types/${id}`, { method: "PUT", body }),

    // ── Leaves ───────────────────────────────────────────────────────────────
    listLeaves: (query) => request("/leaves", { query }),
    requestLeave: (body) => request("/leaves/request", { method: "POST", body }),
    leaveDecision: (id, body) => request(`/leaves/${id}/decision`, { method: "PUT", body }),
    leaveBalance: (query) => request("/leaves/balance", { query }),

    // ── Overtime ─────────────────────────────────────────────────────────────
    listOvertimeRates: () => request("/overtime/rates"),
    upsertOvertimeRate: (body) => request("/overtime/rates", { method: "POST", body }),
    createOvertimeRecord: (body) => request("/overtime/records", { method: "POST", body }),
    overtimeSummary: (query) => request("/overtime/summary", { query }),

    // ── Deduction Types ──────────────────────────────────────────────────────
    // FIX: was pointing to /deduction-types — backend serves this at /deductions/types
    listDeductionTypes: ({ includeInactive = false } = {}) =>
      request("/deductions/types", { query: { includeInactive: includeInactive ? "true" : "false" } }),
    createDeductionType: (body) =>
      request("/deduction-types", { method: "POST", body }),

    // ── Deductions ───────────────────────────────────────────────────────────
    // FIX: listDeductions was missing entirely from the second http.js
    listDeductions: ({ month, year, employeeId } = {}) =>
      request("/deductions", { query: { month, year, employeeId } }),
    createDeduction: (body) =>
      request("/deductions", { method: "POST", body }),
    // FIX: acceptDeduction was missing entirely from the second http.js
    acceptDeduction: (id) =>
      request(`/deductions/${id}/accept`, { method: "PATCH" }),
    waiveDeduction: (id) =>
      request(`/deductions/${id}/waive`, { method: "PATCH" }),
    // FIX: was pointing to /deductions/late-penalty/run — backend expects /deductions/run-late-penalty
    runLatePenalty: (body) =>
      request("/deductions/run-late-penalty", { method: "POST", body }),
    deductionReport: ({ month, year, employeeId } = {}) =>
      request("/deductions/report", { query: { month, year, employeeId } }),

    // ── Payroll ──────────────────────────────────────────────────────────────
    payrollCalculate: (body) => request("/payroll/calculate", { method: "POST", body }),
    payrollProcess: (body) => request("/payroll/process", { method: "POST", body }),
    payrollHistory: (query) => request("/payroll/history", { query }),
    payrollPayslip: ({ employeeId, year, month }) =>
      request(`/payroll/payslip/${employeeId}/${year}/${month}`),

    // ── Bank Accounts ────────────────────────────────────────────────────────
    listBankAccounts: (query) => request("/bank-accounts", { query }),
    updateBankAccountBalance: (id, body) =>
      request(`/bank-accounts/${id}/balance`, { method: "PUT", body }),

    // ── Fund Requests ────────────────────────────────────────────────────────
    createFundRequest: (body) => request("/fund-requests", { method: "POST", body }),
    listFundRequests: (query) => request("/fund-requests", { query }),
    approveFundRequest: (id) => request(`/fund-requests/${id}/approve`, { method: "PUT" }),
    rejectFundRequest: (id) => request(`/fund-requests/${id}/reject`, { method: "PUT" }),
  };
};
