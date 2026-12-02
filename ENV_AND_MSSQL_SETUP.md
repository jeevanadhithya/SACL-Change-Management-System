# Environment (`.env`) & Microsoft SQL Server (MSSQL) Setup Guide

This guide explains how to configure environment variables and connect the **Sakthi Auto Component Limited (SACL) — 4M Change Management System** to a local or Dockerized **Microsoft SQL Server (MSSQL)** database.

---

## 1. Architecture Overview

The project supports two runtime modes:

| Mode | Entry Point | Database | When to Use |
|---|---|---|---|
| **MSSQL Production / Local DB Mode** | `backend/server.js` (port `5000`) + `frontend` Vite app (port `3000`) | **Microsoft SQL Server (`SACL`)** | Local Windows/Linux MSSQL, SSMS, Docker SQL Server, or production deployment |
| **Integrated Preview Mode** | `backend/previewServer.ts` (port `3000`) | Local JSON store (`data/sacl-db.json`) | AI Studio hosted preview sandbox |

To use your **real MSSQL database**, configure the `.env` files below and start `backend/server.js` together with the `frontend` app.

---

## 2. Configure Environment Variables (`.env`)

Never commit real `.env` files with production passwords to Git. Create them locally by copying the `.env.example` templates.

### A. Backend Environment (`backend/.env`)

Copy `backend/.env.example` to `backend/.env`:

```bash
# Windows (Command Prompt)
copy backend\.env.example backend\.env

# Windows (PowerShell) / Linux / macOS
cp backend/.env.example backend/.env
```

Edit `backend/.env` with your local SQL Server credentials:

```env
# Express API Server Port
PORT=5000

# Microsoft SQL Server Connection Settings
DB_USER=sa
DB_PASSWORD=YourStrongPassword123!
DB_SERVER=localhost
DB_PORT=1433
DB_DATABASE=SACL

# JWT Signing Secret (replace with a long random string in production)
JWT_SECRET=change_this_to_a_long_random_secret_string

# Allowed Frontend Origins (comma-separated for CORS)
CORS_ORIGIN=http://localhost:3000,http://127.0.0.1:3000
```

#### Variable Reference (`backend/.env`)

| Variable | Required | Default | Description |
|---|---|---|---|
| `PORT` | No | `5000` | Port where `backend/server.js` listens for `/api/*` requests. |
| `DB_USER` | Yes | `sa` | SQL Server login username (SQL Server Authentication). |
| `DB_PASSWORD` | Yes | — | Password for `DB_USER`. |
| `DB_SERVER` | Yes | `localhost` | Hostname or IP of your MSSQL Server (e.g., `localhost`, `127.0.0.1`, or `192.168.x.x`). |
| `DB_PORT` | No | `1433` | TCP port SQL Server listens on (standard default is `1433`). |
| `DB_DATABASE` | Yes | `SACL` | Target database name created by `mssql/sacl_database.sql`. |
| `JWT_SECRET` | Yes | — | Secret key used to sign and verify 12-hour HS256 JWT tokens. |
| `CORS_ORIGIN` | No | All origins | Comma-separated list of allowed frontend URLs (e.g., `http://localhost:3000`). |

> **Important (Using SQL Server Express / Named Instance like `localhost\SQLEXPRESS`):**
> `backend/config/db.js` connects over TCP using `DB_SERVER` and `DB_PORT` (`1433`). If you use `SQLEXPRESS`, enable **TCP/IP** and set the static TCP Port to `1433` in **SQL Server Configuration Manager** (see Section 5), then keep `DB_SERVER=localhost` and `DB_PORT=1433`.

---

### B. Frontend Environment (`frontend/.env`)

Copy `frontend/.env.example` to `frontend/.env`:

```bash
# Windows (Command Prompt)
copy frontend\.env.example frontend\.env

# PowerShell / Linux / macOS
cp frontend/.env.example frontend/.env
```

Set `frontend/.env` to point the React app to your MSSQL backend (`http://localhost:5000`):

```env
REACT_APP_API_URL=http://localhost:5000
```

> `frontend/vite.config.ts` enables `envPrefix: ['VITE_', 'REACT_APP_']`, so `frontend/src/config/apiConfig.ts` automatically reads either `REACT_APP_API_URL` or `VITE_API_URL`.

---

### C. Docker Compose Environment (Optional — Root `.env`)

Only needed if you run SQL Server via `docker-compose.yml`:

```env
SA_PASSWORD=YourStrongPassword123!
CLOUDFLARE_TUNNEL_TOKEN=optional_tunnel_token
```

---

## 3. Create & Initialize the MSSQL Database

The repository provides a single unified idempotent SQL script at:

```text
mssql/sacl_database.sql
```

It creates the `[SACL]` database, all 15 relational tables, indexes, views, stored procedures, and the 8 core Sakthi Auto portal accounts (default password: `password123`).

### Option 1: Using SQL Server Management Studio (SSMS) — Recommended on Windows

1. Open **SSMS** and connect to your SQL Server instance (`localhost` or `.\SQLEXPRESS`).
2. Click **File → Open → File...** and select `mssql/sacl_database.sql`.
3. Click **Execute** (or press `F5`).
4. Confirm the Messages tab reports completion without errors and that the **`SACL`** database appears under **Databases**.

### Option 2: Using `sqlcmd` from Command Line

```bash
sqlcmd -S localhost,1433 -U sa -P "YourStrongPassword123!" -C -i mssql/sacl_database.sql
```

### Option 3: Using Docker SQL Server

```bash
docker compose up -d database
docker cp mssql/sacl_database.sql sacl-sql2025:/tmp/sacl_database.sql
docker exec -it sacl-sql2025 /opt/mssql-tools18/bin/sqlcmd \
  -S localhost -U sa -P "YourStrongPassword123!" -C -i /tmp/sacl_database.sql
```

---

## 4. Install Dependencies & Start the Full-Stack App

Open **two terminal windows** in your project root:

### Terminal 1 — Start the MSSQL Backend API (Port `5000`)

```bash
cd backend
npm install
npm start
```

Expected console output:
```text
Connected to MSSQL database [SACL] on localhost
SACL 4M Backend listening on http://localhost:5000
```

Verify the live SQL connection in your browser or terminal:

```bash
curl http://localhost:5000/health
```

Expected response:
```json
{"ok":true,"db":"connected"}
```

### Terminal 2 — Start the React Frontend (Port `3000`)

```bash
cd frontend
npm install
npm run dev
```

Open **`http://localhost:3000`** in your browser. All login requests, user accounts, companies, parts, and PCRF Forms 1–7 now read and write directly to your `[SACL]` MSSQL database.

---

## 5. MSSQL Connection Prerequisites & Troubleshooting

### 1. Enable SQL Server & Windows Authentication Mode (Mixed Mode)
`backend/config/db.js` authenticates with `DB_USER` and `DB_PASSWORD` (SQL login):
1. In **SSMS**, right-click the SQL Server instance → **Properties** → **Security**.
2. Select **SQL Server and Windows Authentication mode** → **OK**.
3. Expand **Security → Logins → `sa`** → **Properties**:
   - Set a strong password (matching `DB_PASSWORD` in `backend/.env`).
   - Under **Status**, set **Login: Enabled**.
4. **Restart** the SQL Server service.

### 2. Enable TCP/IP & Static Port `1433`
1. Open **SQL Server Configuration Manager**.
2. Navigate to **SQL Server Network Configuration → Protocols for MSSQLSERVER** (or `SQLEXPRESS`).
3. Right-click **TCP/IP** → **Enable**.
4. Double-click **TCP/IP** → **IP Addresses** tab → scroll to **IPAll**:
   - Clear **TCP Dynamic Ports** (leave blank).
   - Set **TCP Port** to **`1433`**.
5. Restart the **SQL Server** Windows Service.

### 3. Common Connection Errors

| Error Message | Cause | Fix |
|---|---|---|
| `ECONNREFUSED` / `Failed to connect to localhost:1433` | TCP/IP disabled or SQL Server stopped | Enable TCP/IP on port `1433` in SQL Server Configuration Manager and start the SQL Server service. |
| `Login failed for user 'sa'` | Wrong password, `sa` disabled, or Windows-only auth | Enable Mixed Mode authentication, enable `sa` login, verify `DB_PASSWORD` in `backend/.env`, and restart SQL Server. |
| `Cannot open database "SACL"` | Database script not yet executed | Run `mssql/sacl_database.sql` in SSMS or via `sqlcmd`. |
| `CORS error` in browser console | Frontend URL not listed in `CORS_ORIGIN` | Add `http://localhost:3000` to `CORS_ORIGIN` in `backend/.env` and restart `backend/server.js`. |
| `self signed certificate` / TLS error | Connecting to cloud/remote SQL Server requiring TLS | Set `encrypt: true` (keeping `trustServerCertificate: true` for dev) in `backend/config/db.js`. |
