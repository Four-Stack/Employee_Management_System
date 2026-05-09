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
    if (value === undefined || value === null || value === "") {
      return;
    }
    if (typeof value === "boolean") {
      if (!value) {
        return;
      }
      params.set(key, "true");
      return;
    }
    params.set(key, String(value));
  });

  const queryString = params.toString();
  return queryString ? `?${queryString}` : "";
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

    if (accessToken) {
      headers.Authorization = `Bearer ${accessToken}`;
    }

    const response = await fetch(`${baseUrl}${path}${asQueryString(query)}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });

    let payload = null;
    try {
      payload = await response.json();
    } catch (_error) {
      payload = null;
    }

    if (response.status === 401 && !skipAuth && retry) {
      const refreshedToken = await authBridge.refreshTokens();
      if (refreshedToken) {
        return rawRequest(path, options, false);
      }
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

    login: (credentials) =>
      request("/auth/login", {
        method: "POST",
        body: credentials,
        skipAuth: true,
      }),

    logout: (refreshToken) =>
      request("/auth/logout", {
        method: "POST",
        body: { refreshToken },
        skipAuth: true,
      }),

    refresh: (refreshToken) =>
      request("/auth/refresh", {
        method: "POST",
        body: { refreshToken },
        skipAuth: true,
      }),

    listEmployees: (query) => request("/employees", { query }),
    createEmployee: (body) => request("/employees", { method: "POST", body }),
    updateEmployeeStatus: (id, body) =>
      request(`/employees/${id}/status`, { method: "PUT", body }),
    deleteEmployee: (id) => request(`/employees/${id}`, { method: "DELETE" }),
    getEmployeeHistory: (id) => request(`/employees/${id}/history`),

    listDepartments: () => request("/departments"),
    createDepartment: (body) =>
      request("/departments", { method: "POST", body }),
    updateDepartment: (id, body) =>
      request(`/departments/${id}`, { method: "PUT", body }),

    listDesignations: () => request("/designations"),
    createDesignation: (body) =>
      request("/designations", { method: "POST", body }),
    updateDesignation: (id, body) =>
      request(`/designations/${id}`, { method: "PUT", body }),
    deleteDesignation: (id) =>
      request(`/designations/${id}`, { method: "DELETE" }),

    markAttendance: (body) =>
      request("/attendance/mark", { method: "POST", body }),
    attendanceHistory: (query) => request("/attendance/history", { query }),
    attendanceMonthlySummary: (query) =>
      request("/attendance/monthly-summary", { query }),
    attendanceWorkingDays: (query) =>
      request("/attendance/working-days", { query }),

    listLeaveTypes: () => request("/leave-types"),
    createLeaveType: (body) => request("/leave-types", { method: "POST", body }),
    updateLeaveType: (id, body) =>
      request(`/leave-types/${id}`, { method: "PUT", body }),

    requestLeave: (body) => request("/leaves/request", { method: "POST", body }),
    leaveDecision: (id, body) =>
      request(`/leaves/${id}/decision`, { method: "PUT", body }),
    leaveBalance: (query) => request("/leaves/balance", { query }),

    listOvertimeRates: () => request("/overtime/rates"),
    upsertOvertimeRate: (body) =>
      request("/overtime/rates", { method: "POST", body }),
    createOvertimeRecord: (body) =>
      request("/overtime/records", { method: "POST", body }),
    overtimeSummary: (query) => request("/overtime/summary", { query }),

    listDeductionTypes: (query) => request("/deduction-types", { query }),
    createDeductionType: (body) =>
      request("/deduction-types", { method: "POST", body }),

    createDeduction: (body) => request("/deductions", { method: "POST", body }),
    runLatePenalty: (body) =>
      request("/deductions/late-penalty/run", { method: "POST", body }),
    deductionReport: (query) => request("/deductions/report", { query }),
    waiveDeduction: (id) =>
      request(`/deductions/${id}/waive`, { method: "PATCH" }),

    payrollCalculate: (body) =>
      request("/payroll/calculate", { method: "POST", body }),
    payrollProcess: (body) => request("/payroll/process", { method: "POST", body }),
    payrollHistory: (query) => request("/payroll/history", { query }),
    payrollPayslip: ({ employeeId, year, month }) =>
      request(`/payroll/payslip/${employeeId}/${year}/${month}`),

    listBankAccounts: (query) => request("/bank-accounts", { query }),
    updateBankAccountBalance: (id, body) =>
      request(`/bank-accounts/${id}/balance`, { method: "PUT", body }),

    createFundRequest: (body) =>
      request("/fund-requests", { method: "POST", body }),
    listFundRequests: (query) => request("/fund-requests", { query }),
    approveFundRequest: (id) =>
      request(`/fund-requests/${id}/approve`, { method: "PUT" }),
    rejectFundRequest: (id) =>
      request(`/fund-requests/${id}/reject`, { method: "PUT" }),
  };
};
