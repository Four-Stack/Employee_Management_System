# EMPS Run Guide (Windows, macOS, Linux)

This is a step-by-step checklist for running the project after cloning.

## 0) Prerequisites (All OS)

- Git
- Node.js LTS (recommended: `20.x` or `22.x`)
- npm (comes with Node)
- Docker Desktop (Windows/macOS) or Docker Engine (Linux)

Verify:

Directory: `any`
```bash
node -v
npm -v
docker --version
git --version
```

---

## 1) Windows (PowerShell)

### Step 1: Clone and enter repo
Directory: `where you keep projects`
```powershell
git clone https://github.com/Four-Stack/Employee_Management_System.git
cd Employee_Management_System
```

### Step 2: Configure backend env
Directory: `Employee_Management_System/emps-backend`
```powershell
cd emps-backend
Copy-Item .env.example .env
```

Now open `emps-backend/.env` and set:

```env
NODE_ENV=development
PORT=3000

DB_SERVER=localhost
DB_PORT=1433
DB_NAME=EMPS
DB_USER=sa
DB_PASSWORD=YourStrong@Passw0rd
DB_ENCRYPT=false
DB_TRUST_SERVER_CERTIFICATE=true

JWT_ACCESS_SECRET=replace-with-a-long-random-string
JWT_REFRESH_SECRET=replace-with-a-long-random-string
JWT_ACCESS_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=7d
```

### Step 3: Install backend dependencies
Directory: `Employee_Management_System/emps-backend`
```powershell
npm install
```

### Step 4: Start SQL Server container
Directory: `any`
```powershell
docker run -e "ACCEPT_EULA=Y" -e "MSSQL_SA_PASSWORD=YourStrong@Passw0rd" -e "MSSQL_PID=Developer" -p 1433:1433 --name emps-sqlserver --hostname emps-sqlserver -d mcr.microsoft.com/mssql/server:2022-latest
```

If container already exists:

Directory: `any`
```powershell
docker start emps-sqlserver
```

### Step 5: Create database
Directory: `any`
```powershell
docker exec -it emps-sqlserver /opt/mssql-tools18/bin/sqlcmd -C -S localhost -U sa -P "YourStrong@Passw0rd" -Q "IF DB_ID('EMPS') IS NULL CREATE DATABASE EMPS;"
```

### Step 6: Run migrations and seed
Directory: `Employee_Management_System/emps-backend`
```powershell
cd emps-backend
npm run migrate
npm run seed
```

### Step 7: Start backend
Directory: `Employee_Management_System/emps-backend`
```powershell
npm run dev
```

### Step 8: Configure frontend env
Open a second terminal.

Directory: `Employee_Management_System/emps-frontend`
```powershell
cd emps-frontend
Copy-Item .env.example .env
```

Ensure `emps-frontend/.env` contains:
```env
VITE_API_BASE_URL=http://localhost:3000/api
```

### Step 9: Install and start frontend
Directory: `Employee_Management_System/emps-frontend`
```powershell
npm install
npm run dev
```

App URLs:
- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:3000/api`
- Health: `http://localhost:3000/api/health`

---

## 2) macOS (zsh/bash)

### Step 1: Clone and enter repo
Directory: `where you keep projects`
```bash
git clone https://github.com/Four-Stack/Employee_Management_System.git
cd Employee_Management_System
```

### Step 2: Configure backend env
Directory: `Employee_Management_System/emps-backend`
```bash
cd emps-backend
cp .env.example .env
```

Now edit `emps-backend/.env`:
```env
NODE_ENV=development
PORT=3000

DB_SERVER=localhost
DB_PORT=1433
DB_NAME=EMPS
DB_USER=sa
DB_PASSWORD=YourStrong@Passw0rd
DB_ENCRYPT=false
DB_TRUST_SERVER_CERTIFICATE=true

JWT_ACCESS_SECRET=replace-with-a-long-random-string
JWT_REFRESH_SECRET=replace-with-a-long-random-string
JWT_ACCESS_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=7d
```

### Step 3: Install backend dependencies
Directory: `Employee_Management_System/emps-backend`
```bash
npm install
```

### Step 4: Start SQL Server container
Directory: `any`
```bash
docker run -e "ACCEPT_EULA=Y" -e "MSSQL_SA_PASSWORD=YourStrong@Passw0rd" -e "MSSQL_PID=Developer" -p 1433:1433 --name emps-sqlserver --hostname emps-sqlserver -d mcr.microsoft.com/mssql/server:2022-latest
```

If container already exists:

Directory: `any`
```bash
docker start emps-sqlserver
```

### Step 5: Create database
Directory: `any`
```bash
docker exec -it emps-sqlserver /opt/mssql-tools18/bin/sqlcmd -C -S localhost -U sa -P "YourStrong@Passw0rd" -Q "IF DB_ID('EMPS') IS NULL CREATE DATABASE EMPS;"
```

### Step 6: Run migrations and seed
Directory: `Employee_Management_System/emps-backend`
```bash
cd emps-backend
npm run migrate
npm run seed
```

### Step 7: Start backend
Directory: `Employee_Management_System/emps-backend`
```bash
npm run dev
```

### Step 8: Configure frontend env
Open a second terminal.

Directory: `Employee_Management_System/emps-frontend`
```bash
cd emps-frontend
cp .env.example .env
```

Ensure `emps-frontend/.env` contains:
```env
VITE_API_BASE_URL=http://localhost:3000/api
```

### Step 9: Install and start frontend
Directory: `Employee_Management_System/emps-frontend`
```bash
npm install
npm run dev
```

App URLs:
- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:3000/api`
- Health: `http://localhost:3000/api/health`

---

## 3) Linux (bash)

### Step 1: Clone and enter repo
Directory: `where you keep projects`
```bash
git clone https://github.com/Four-Stack/Employee_Management_System.git
cd Employee_Management_System
```

### Step 2: Configure backend env
Directory: `Employee_Management_System/emps-backend`
```bash
cd emps-backend
cp .env.example .env
```

Now edit `emps-backend/.env`:
```env
NODE_ENV=development
PORT=3000

DB_SERVER=localhost
DB_PORT=1433
DB_NAME=EMPS
DB_USER=sa
DB_PASSWORD=YourStrong@Passw0rd
DB_ENCRYPT=false
DB_TRUST_SERVER_CERTIFICATE=true

JWT_ACCESS_SECRET=replace-with-a-long-random-string
JWT_REFRESH_SECRET=replace-with-a-long-random-string
JWT_ACCESS_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=7d
```

### Step 3: Install backend dependencies
Directory: `Employee_Management_System/emps-backend`
```bash
npm install
```

### Step 4: Start SQL Server container
Directory: `any`
```bash
docker run -e "ACCEPT_EULA=Y" -e "MSSQL_SA_PASSWORD=YourStrong@Passw0rd" -e "MSSQL_PID=Developer" -p 1433:1433 --name emps-sqlserver --hostname emps-sqlserver -d mcr.microsoft.com/mssql/server:2022-latest
```

If container already exists:

Directory: `any`
```bash
docker start emps-sqlserver
```

### Step 5: Create database
Directory: `any`
```bash
docker exec -it emps-sqlserver /opt/mssql-tools18/bin/sqlcmd -C -S localhost -U sa -P "YourStrong@Passw0rd" -Q "IF DB_ID('EMPS') IS NULL CREATE DATABASE EMPS;"
```

### Step 6: Run migrations and seed
Directory: `Employee_Management_System/emps-backend`
```bash
cd emps-backend
npm run migrate
npm run seed
```

### Step 7: Start backend
Directory: `Employee_Management_System/emps-backend`
```bash
npm run dev
```

### Step 8: Configure frontend env
Open a second terminal.

Directory: `Employee_Management_System/emps-frontend`
```bash
cd emps-frontend
cp .env.example .env
```

Ensure `emps-frontend/.env` contains:
```env
VITE_API_BASE_URL=http://localhost:3000/api
```

### Step 9: Install and start frontend
Directory: `Employee_Management_System/emps-frontend`
```bash
npm install
npm run dev
```

App URLs:
- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:3000/api`
- Health: `http://localhost:3000/api/health`

---

## Quick Troubleshooting

- `Failed to connect to localhost:1433`
  - Check DB container is running:
  ```bash
  docker ps
  ```
  - Start it if needed:
  ```bash
  docker start emps-sqlserver
  ```
- `Login failed for user 'sa'`
  - Password in `emps-backend/.env` must match container password.
- Frontend cannot call backend
  - Verify `emps-frontend/.env` is exactly:
  ```env
  VITE_API_BASE_URL=http://localhost:3000/api
  ```

