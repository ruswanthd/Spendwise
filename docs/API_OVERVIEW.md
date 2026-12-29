# SpendWise REST API Reference

Base URL: `http://localhost:8000/api`  
Interactive Swagger UI: `http://localhost:8000/docs`

All protected endpoints accept either:
- The `HttpOnly` `access_token` cookie (plus `X-CSRF-Token` header for `POST`/`PUT`/`PATCH`/`DELETE`), or
- An `Authorization: Bearer <token>` header (convenient for API testing / Swagger).

| Group | Method | Path | Description |
| :--- | :--- | :--- | :--- |
| Health | GET | `/health` | Service and PostgreSQL connection status |
| Auth | POST | `/auth/register` | Create user account and set session cookies |
| Auth | POST | `/auth/login` | Authenticate user and set session cookies |
| Auth | GET | `/auth/me` | Return current authenticated user |
| Auth | POST | `/auth/logout` | Clear session cookies |
| Profile | GET | `/profile` | Fetch current user profile & preferences |
| Profile | PUT | `/profile` | Update name, currency, timezone, savings goal |
| Profile | PUT | `/profile/change-password` | Change password (verifies current password) |
| Categories | GET | `/categories` | List default + user custom categories |
| Categories | POST | `/categories` | Create a custom category |
| Categories | PUT | `/categories/{id}` | Edit a custom category |
| Categories | DELETE | `/categories/{id}` | Delete unused custom category |
| Transactions | GET | `/transactions` | Search, filter, sort, paginate transactions |
| Transactions | POST | `/transactions` | Create income or expense entry |
| Transactions | GET | `/transactions/{id}` | Get transaction details |
| Transactions | PUT | `/transactions/{id}` | Update transaction |
| Transactions | DELETE | `/transactions/{id}` | Delete transaction |
| Budgets | GET | `/budgets` | List monthly overall & category budgets with live usage |
| Budgets | POST | `/budgets` | Create monthly budget (overall or category) |
| Budgets | PUT | `/budgets/{id}` | Update budget limit |
| Budgets | DELETE | `/budgets/{id}` | Delete budget |
| Dashboard | GET | `/dashboard/summary` | Exact balance, income, expenses, savings, budget snapshot |
| Dashboard | GET | `/dashboard/recent-transactions` | Latest transactions |
| Dashboard | GET | `/dashboard/monthly-overview` | Monthly income vs expenses series |
| Dashboard | GET | `/dashboard/expense-breakdown` | Monthly expense breakdown by category |
| Analytics | GET | `/analytics/overview` | Period KPIs, savings rate, avg daily spend, top category |
| Analytics | GET | `/analytics/monthly-trends` | Monthly cashflow & savings series for period |
| Analytics | GET | `/analytics/category-breakdown` | Category share for period |
| Reports | GET | `/reports/monthly` | Monthly summary & category tables |
| Reports | GET | `/reports/yearly` | Annual summary, monthly series, category breakdown |
| Reports | GET | `/reports/export-csv` | Download formula-safe CSV export |
| Imports | POST | `/imports/preview` | Upload CSV, Excel (`.xlsx`), or Google Pay Takeout JSON for preview, auto-categorization & duplicate detection |
| Imports | POST | `/imports/commit` | Atomically import user-reviewed transactions into PostgreSQL |
