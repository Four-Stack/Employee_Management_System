# EMPS Backend

Backend-first implementation for Employee Management & Payroll System using:
- Node.js + Express
- Microsoft SQL Server (`mssql`)
- JWT access/refresh authentication
- Layered architecture (`routes -> controllers -> services -> repositories -> SQL`)

## Quick Start

1. Copy env file:
```bash
cp .env.example .env
```
2. Install dependencies:
```bash
npm install
```
3. Run schema + reference migrations:
```bash
npm run migrate
```
4. Seed admin user:
```bash
npm run seed
```
5. Start server:
```bash
npm run dev
```

Security check:
```bash
npm audit --audit-level=moderate
```

Default admin after seed:
- Username: `admin`
- Password: `Admin@123`

## API base URL

`http://localhost:3000/api`

Health check:
- `GET /api/health`

## Contract

All API responses follow:
```json
{
  "success": true,
  "data": {},
  "message": "OK",
  "errorCode": null
}
```
