# SpendWise – Personal Expense Tracker

**Take Control of Your Money.**

Live Demo: **https://spendwise-finance-tracker-bj3q.netlify.app**  
API Docs: **https://spendwise-api-production.up.railway.app/docs**

SpendWise is a full-stack personal finance management application built with **React**, **Vite**, **Tailwind CSS**, **FastAPI**, **SQLAlchemy**, **Alembic**, and **PostgreSQL**. It uses **INR (₹)** and **Asia/Kolkata** as defaults and calculates every balance, budget, chart, and report directly from exact decimal database transactions.

---

## Features

- **Authentication & Security**
  - Registration, Login, Logout, Profile, and Change Password
  - Bcrypt password hashing + strong password validation
  - JWT authentication stored in **HttpOnly cookies** (no `localStorage` tokens) with **double-submit CSRF protection** (`X-CSRF-Token`)
  - Strict per-user data isolation on every API endpoint
  - Honest **Forgot Password** page explaining that SMTP email delivery is not configured yet
- **Dashboard**
  - Live KPI cards: **Total Balance**, **Total Income**, **Total Expenses**, **Monthly Savings**
  - 6-month **Financial Overview** bar chart (Income vs Expenses)
  - Monthly **Expense Breakdown** donut chart
  - **Recent Transactions** table & **Budget Overview** progress cards
  - Quick Actions (`Add Income`, `Add Expense`, `View All`)
- **Transactions**
  - Add (via modal or dedicated `/transactions/new` page), Edit, Delete, and View Details
  - Search, filter by type/category/date range, sort newest/oldest, and pagination
- **Categories**
  - 10 default expense categories + 6 default income categories seeded automatically
  - Create, edit, and delete custom categories (protected when in use)
- **Budgets**
  - Monthly overall spending budget + individual category budgets
  - Real-time consumed amount, remaining amount, progress percentage, and **On Track / Near Limit / Exceeded** alerts
- **Analytics**
  - Presets: *This Month*, *Last Month*, *Last 3 Months*, *Last 6 Months*, *This Year*, *Custom Range*
  - Monthly Income vs Expenses, Category Donut, Monthly Spending Trend, Savings Trend, Highest Spending Categories
- **Reports**
  - Monthly & yearly financial statements
  - Printable report layout (`Print Report`)
  - Safe **CSV Export** with spreadsheet formula-injection neutralization
- **Settings & Profile**
  - Update profile name, default currency, timezone, and optional monthly savings goal
  - Change password securely

---

## Technology Stack

| Layer | Technology |
| :--- | :--- |
| Frontend | React 18, Vite 6, JavaScript, Tailwind CSS 3, React Router 7, Axios, Recharts, Lucide Icons |
| Backend | Python 3.13, FastAPI, SQLAlchemy 2, Pydantic 2, PyJWT, bcrypt, Alembic |
| Database | PostgreSQL (via `psycopg` v3 binary driver) |
| Testing | Pytest + FastAPI TestClient (backend), Vitest + Testing Library (frontend) |
| API Docs | FastAPI Swagger UI (`/docs`) & ReDoc (`/redoc`) |

---

## Project Structure

```text
PersonalExpenseTracker/
├── frontend/
│   ├── src/
│   │   ├── components/     # AuthShell, BudgetProgressCard, CategoryIcon, ProtectedRoute, TransactionModal, UIStates
│   │   ├── context/        # AuthContext, ToastContext
│   │   ├── layouts/        # DashboardLayout (navy sidebar + responsive navbar)
│   │   ├── pages/          # Login, Register, ForgotPassword, Dashboard, Transactions, AddTransaction, Categories, Budgets, Analytics, Reports, Settings, Profile
│   │   ├── services/       # Axios instance (withCredentials + CSRF) & API helpers
│   │   ├── tests/          # Vitest setup & component/validation tests
│   │   ├── utils/          # Currency (en-IN), date (IST), error & password helpers
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── .env.example
│   ├── package.json
│   └── vite.config.js
│
├── backend/
│   ├── alembic/
│   │   ├── versions/0001_initial_schema.py
│   │   └── env.py
│   ├── app/
│   │   ├── api/            # auth, profile, categories, transactions, budgets, dashboard, analytics, reports, deps
│   │   ├── core/           # config, security, money/timezone/CSV helpers
│   │   ├── db/             # session & idempotent category seed
│   │   ├── models/         # User, Category, Transaction, Budget
│   │   ├── schemas/        # Pydantic v2 request/response schemas
│   │   ├── services/       # Exact Decimal financial calculations
│   │   └── main.py
│   ├── tests/
│   ├── alembic.ini
│   ├── .env.example
│   └── requirements.txt
│
├── docs/
│   └── API_OVERVIEW.md
├── .gitignore
└── README.md
```

---

## Prerequisites

- **Python** 3.11+ (verified with `3.13.7`)
- **Node.js** 18+ and **npm** (verified with `v24.11.0` / `11.6.1`)
- **PostgreSQL** 15+ (local installation or hosted instance such as Neon, Supabase, or Railway)

### Installing PostgreSQL on Windows (if missing)
```powershell
winget install PostgreSQL.PostgreSQL.18
```
During setup, note the `postgres` superuser password you choose and leave the port at `5432`.

---

## Setup Instructions

### 1. Create the PostgreSQL Database

Open **pgAdmin** or **SQL Shell (`psql`)** and run:
```sql
CREATE DATABASE spendwise;
```

### 2. Configure Backend Environment

Copy `backend/.env.example` to `backend/.env` and update your credentials:
```powershell
Copy-Item "backend\.env.example" "backend\.env"
```

Generate a strong `SECRET_KEY`:
```powershell
backend\.venv\Scripts\python.exe -c "import secrets; print(secrets.token_urlsafe(48))"
```

Update `backend/.env`:
```env
DATABASE_URL=postgresql+psycopg://postgres:YOUR_PASSWORD@localhost:5432/spendwise
SECRET_KEY=paste-your-generated-secret-key
COOKIE_SECURE=false
CORS_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
```

> **Note:** Never commit `.env` to Git. It is already listed in `.gitignore`.

### 3. Install Backend Dependencies & Run Migrations

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
alembic upgrade head
```

This creates all 4 PostgreSQL tables (`users`, `categories`, `transactions`, `budgets`) with constraints, indexes, and seeds the 16 default categories automatically.

### 4. Start the Backend Server

```powershell
cd backend
.\.venv\Scripts\uvicorn.exe app.main:app --reload --host 127.0.0.1 --port 8000
```

- API Health Check: `http://localhost:8000/api/health`
- Interactive Swagger Docs: `http://localhost:8000/docs`
- ReDoc: `http://localhost:8000/redoc`

### 5. Install Frontend Dependencies & Start Dev Server

In a second terminal:
```powershell
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` in your browser! (Vite proxies `/api` requests cleanly to `http://localhost:8000`, so cookies work seamlessly on the same origin during local development.)

---

## Running Tests

### Backend (Pytest)
Uses an isolated in-memory SQLite database so tests run safely without touching PostgreSQL:
```powershell
cd backend
.\.venv\Scripts\pytest.exe -v
```

### Frontend (Vitest)
```powershell
cd frontend
npm test
```

### Production Frontend Build
```powershell
cd frontend
npm run build
```

---

## API Overview

See [docs/API_OVERVIEW.md](docs/API_OVERVIEW.md) for the complete endpoint reference, or browse the live interactive schema at `http://localhost:8000/docs`.

---

## Deploying Live for Free

See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) for step-by-step instructions to push to GitHub and deploy **SpendWise** for free using **Neon** (PostgreSQL) + **Render** (FastAPI Docker) + **Netlify / Vercel** (React frontend with same-origin `/api` proxy).

---

## Troubleshooting

- **`Database connection unavailable` (HTTP 503):** Ensure PostgreSQL is running, the `spendwise` database exists, and `DATABASE_URL` in `backend/.env` matches your username/password/port.
- **`alembic upgrade head` fails with authentication error:** Check the password in `DATABASE_URL`. If it contains special characters (`@`, `:`, `#`, `%`), URL-encode them.
- **403 `Invalid or missing CSRF token`:** Ensure cookies are enabled in your browser and access the app via `http://localhost:5173` (which proxies `/api` seamlessly to port `8000`).
- **Port already in use:** Change the backend port with `--port 8001` and update `vite.config.js` proxy target accordingly.
- **Forgot Password:** Email reset is intentionally disabled until a real SMTP provider is configured. Logged-in users can change their password from **Settings**.
