# User Logins - Employee Management System

> **Password for ALL users:** `Password@123`
>
> ⚠️ **Warning:** This file contains credentials. Do NOT commit to version control. Add to `.gitignore` if needed.

## Admin Users

| Username | Password | Role | Employee Name |
|----------|----------|------|---------------|
| admin | Password@123 | Admin | - |
| ali.admin | Password@123 | Admin | Ali Raza |

## HR Users

| Username | Password | Role | Employee Name |
|----------|----------|------|---------------|
| sara.hr | Password@123 | HR | Sara Iqbal |
| hamza.hr | Password@123 | HR | Hamza Siddiqui |

## Finance Users

| Username | Password | Role | Employee Name |
|----------|----------|------|---------------|
| omar.finance | Password@123 | Finance | Omar Farooq |

## Employee Users

| Username | Password | Role | Employee Name | Status |
|----------|----------|------|---------------|--------|
| ayesha.emp | Password@123 | Employee | Ayesha Khan | Active |
| bilal.emp | Password@123 | Employee | Bilal Ahmed | Active |
| hassan.emp | Password@123 | Employee | Hassan Javed | Active |
| hira.emp | Password@123 | Employee | Hira Salman | Active |
| mahnoor.emp | Password@123 | Employee | Mahnoor Aslam | Active |
| nida.emp | Password@123 | Employee | Nida Malik | Active |
| omar.emp | Password@123 | Employee | Omar Farooq | Active |
| usman.emp | Password@123 | Employee | Usman Tariq | Active |
| zainab.emp | Password@123 | Employee | Zainab Noor | Active |
| fahad.emp | Password@123 | Employee | Fahad Qureshi | Inactive |

## Role Permissions

| Feature | Admin | HR | Finance | Employee |
|---------|-------|-----|--------|----------|
| Dashboard | ✅ | ✅ | ✅ | ✅ (limited) |
| Employees | ✅ | ✅ | ✅ (view) | ❌ |
| Attendance | ✅ | ✅ | ❌ | ❌ |
| Overtime | ✅ | ✅ | ❌ | ❌ |
| Deductions | ✅ | ✅ | ❌ | ❌ |
| Leaves | ✅ (approve) | ✅ (approve) | ✅ (view) | ✅ (request) |
| Payroll | ✅ | ✅ | ✅ (view) | ✅ (view own) |
| Fund Requests | ✅ | ❌ | ✅ | ❌ |
| Master Data | ✅ | ❌ | ❌ | ❌ |
| Bank Accounts | ✅ | ❌ | ✅ | ❌ |
