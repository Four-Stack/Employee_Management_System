/**
 * src/services/api.js
 *
 * Unified API client for EMPS.
 * Used by AuthContext to build the `api` object passed into components.
 *
 * Usage in AuthContext:
 *   import { buildApi } from '../services/api';
 *   const api = buildApi(BASE_URL, () => localStorage.getItem('emps_token'));
 */

const BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';

// ── HTTP helper ───────────────────────────────────────────────────────────────
async function request(method, url, body, token) {
  const opts = {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  };
  if (body !== undefined) opts.body = JSON.stringify(body);

  const res  = await fetch(url, opts);
  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    const msg = data?.error || data?.message || `HTTP ${res.status}`;
    throw new Error(msg);
  }
  return data;
}

// ── buildApi ──────────────────────────────────────────────────────────────────
export function buildApi(baseUrl = BASE_URL, getToken = () => null) {
  const B = baseUrl.replace(/\/$/, '');
  const t = () => getToken() ?? null;

  const get   = (path, params) => {
    const url = new URL(`${B}${path}`);
    if (params) {
      Object.entries(params).forEach(([k, v]) => {
        if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, String(v));
      });
    }
    return request('GET', url.toString(), undefined, t());
  };
  const post  = (path, body) => request('POST',  `${B}${path}`, body, t());
  const patch = (path, body) => request('PATCH', `${B}${path}`, body, t());

  return {
    // ── Auth ──────────────────────────────────────────────────────────────────
    login:  ({ username, password }) => post('/auth/login', { username, password }),
    logout: ()                        => post('/auth/logout'),
    me:     ()                        => get('/auth/me'),

    // ── Employees ─────────────────────────────────────────────────────────────
    listEmployees: ({ includeDeleted = false, search, status } = {}) =>
      get('/employees', {
        includeDeleted: includeDeleted ? 'true' : 'false',
        ...(search ? { search } : {}),
        ...(status ? { status } : {}),
      }),

    createEmployee: (body) => post('/employees', body),

    updateEmployee: (employeeId, body) =>
      request('PUT', `${B}/employees/${employeeId}`, body, t()),

    updateEmployeeStatus: (employeeId, body) =>
      request('PUT', `${B}/employees/${employeeId}/status`, body, t()),

    deleteEmployee: (employeeId) =>
      request('DELETE', `${B}/employees/${employeeId}`, undefined, t()),

    getEmployeeHistory: (employeeId) =>
      get(`/employees/${employeeId}/history`),

    listDepartments: () => get('/master/departments'),

    listDesignations: () => get('/master/designations'),

    // ── Attendance ────────────────────────────────────────────────────────────

    /**
     * Bulk upsert attendance for one date.
     * @param {{ date, overwrite, entries: Array<{employeeId, status, notes?, lateMarkTime?}> }} opts
     */
    markAttendance: ({ date, overwrite = true, entries }) =>
      post('/attendance/mark', { date, overwrite, entries }),

    /**
     * Attendance history with optional filters.
     * @param {{ employeeId?, from?, to? }} opts
     */
    attendanceHistory: ({ employeeId, from, to } = {}) =>
      get('/attendance/history', { employeeId, from, to }),

    /**
     * Monthly attendance summary — counts per status per employee.
     * @param {{ month, year, employeeId? }} opts
     */
    attendanceMonthlySummary: ({ month, year, employeeId } = {}) =>
      get('/attendance/summary', { month, year, employeeId }),

    /**
     * Working days (Present + Late) per employee for a month.
     * @param {{ month, year, employeeId? }} opts
     */
    attendanceWorkingDays: ({ month, year, employeeId } = {}) =>
      get('/attendance/working-days', { month, year, employeeId }),

    // ── Deductions ────────────────────────────────────────────────────────────

    /**
     * List DeductionTypes.
     * @param {{ includeInactive? }} opts
     */
    listDeductionTypes: ({ includeInactive = false } = {}) =>
      get('/deductions/types', { includeInactive: includeInactive ? 'true' : 'false' }),

    /**
     * List individual deduction rows.
     * @param {{ month?, year?, employeeId? }} opts
     */
    listDeductions: ({ month, year, employeeId } = {}) =>
      get('/deductions', { month, year, employeeId }),

    /**
     * Create a new deduction entry.
     * @param {{ employeeId, deductionTypeId, amount, deductionDate, note?, isRecurring? }} body
     */
    createDeduction: (body) => post('/deductions', body),

    /**
     * Accept a deduction → DeductionStatus = 'Applied'
     * @param {number} deductionId
     */
    acceptDeduction: (deductionId) => patch(`/deductions/${deductionId}/accept`),

    /**
     * Waive a deduction → DeductionStatus = 'Waived'
     * @param {number} deductionId
     */
    waiveDeduction: (deductionId) => patch(`/deductions/${deductionId}/waive`),

    /**
     * Aggregated deduction report.
     * @param {{ month, year, employeeId? }} opts
     */
    deductionReport: ({ month, year, employeeId } = {}) =>
      get('/deductions/report', { month, year, employeeId }),

    /**
     * Auto-create late penalty deductions from attendance.
     * Idempotent — safe to run multiple times.
     * @param {{ month, year, amountPerLate }} body
     */
    runLatePenalty: ({ month, year, amountPerLate }) =>
      post('/deductions/run-late-penalty', { month, year, amountPerLate }),
  };
}
