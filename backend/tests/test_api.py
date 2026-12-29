from datetime import date
from decimal import Decimal

from tests.conftest import register_and_get_headers


def _get_category_id(client, headers, name: str, cat_type: str) -> int:
    resp = client.get(f"/api/categories?category_type={cat_type}", headers=headers)
    assert resp.status_code == 200
    for cat in resp.json():
        if cat["name"] == name:
            return cat["id"]
    raise AssertionError(f"Category {name} ({cat_type}) not found")


def test_auth_registration_login_and_csrf_protection(client):
    # Weak password rejected
    bad_pw = client.post(
        "/api/auth/register",
        json={"full_name": "Test User", "email": "weak@example.com", "password": "password"},
    )
    assert bad_pw.status_code == 422

    # Valid registration
    headers, user = register_and_get_headers(client, email="priya@example.com")
    assert user["email"] == "priya@example.com"
    assert user["currency"] == "INR"
    assert user["timezone"] == "Asia/Kolkata"

    # Duplicate email rejected
    dup = client.post(
        "/api/auth/register",
        json={"full_name": "Duplicate", "email": "priya@example.com", "password": "StrongPass@123"},
    )
    assert dup.status_code == 409

    # Authenticated /me succeeds
    me = client.get("/api/auth/me")
    assert me.status_code == 200
    assert me.json()["full_name"] == "Aarav Sharma"

    # Cookie-authenticated state change without CSRF token is rejected
    food_id = _get_category_id(client, headers, "Food", "expense")
    no_csrf = client.post(
        "/api/transactions",
        json={
            "title": "Blocked",
            "amount": "100.00",
            "transaction_type": "expense",
            "category_id": food_id,
            "transaction_date": "2026-12-10",
        },
    )
    assert no_csrf.status_code == 403

    # Logout clears session
    logout_resp = client.post("/api/auth/logout", headers=headers)
    assert logout_resp.status_code == 200
    after_logout = client.get("/api/auth/me")
    assert after_logout.status_code == 401

    # Invalid login rejected
    bad_login = client.post(
        "/api/auth/login",
        json={"email": "priya@example.com", "password": "WrongPassword@1"},
    )
    assert bad_login.status_code == 401

    # Valid login succeeds
    good_login = client.post(
        "/api/auth/login",
        json={"email": "priya@example.com", "password": "StrongPass@123"},
    )
    assert good_login.status_code == 200
    assert good_login.json()["user"]["email"] == "priya@example.com"


def test_transactions_crud_filtering_and_dashboard_calculations(client):
    headers, _ = register_and_get_headers(client)
    salary_id = _get_category_id(client, headers, "Salary", "income")
    food_id = _get_category_id(client, headers, "Food", "expense")
    rent_id = _get_category_id(client, headers, "Rent", "expense")

    # Reject zero or negative amount
    zero = client.post(
        "/api/transactions",
        headers=headers,
        json={
            "title": "Invalid",
            "amount": "0",
            "transaction_type": "expense",
            "category_id": food_id,
            "transaction_date": "2026-12-01",
        },
    )
    assert zero.status_code == 422

    # Reject mismatched category type
    mismatch = client.post(
        "/api/transactions",
        headers=headers,
        json={
            "title": "Mismatch",
            "amount": "500.00",
            "transaction_type": "income",
            "category_id": food_id,
            "transaction_date": "2026-12-01",
        },
    )
    assert mismatch.status_code == 400

    # Create income & expenses with decimal precision
    tx1 = client.post(
        "/api/transactions",
        headers=headers,
        json={
            "title": "December Salary",
            "description": "Monthly payroll",
            "amount": "75000.50",
            "transaction_type": "income",
            "category_id": salary_id,
            "transaction_date": "2026-12-01",
        },
    )
    assert tx1.status_code == 201

    tx2 = client.post(
        "/api/transactions",
        headers=headers,
        json={
            "title": "Apartment Rent",
            "amount": "20000.00",
            "transaction_type": "expense",
            "category_id": rent_id,
            "transaction_date": "2026-12-03",
        },
    )
    assert tx2.status_code == 201

    tx3 = client.post(
        "/api/transactions",
        headers=headers,
        json={
            "title": "Grocery Run",
            "amount": "1499.75",
            "transaction_type": "expense",
            "category_id": food_id,
            "transaction_date": "2026-12-05",
        },
    )
    assert tx3.status_code == 201
    grocery_id = tx3.json()["id"]

    # Dashboard summary uses exact decimal balance: 75000.50 - 21499.75 = 53500.75
    summary = client.get("/api/dashboard/summary?month=12&year=2026", headers=headers)
    assert summary.status_code == 200
    data = summary.json()
    assert Decimal(data["total_income"]) == Decimal("75000.50")
    assert Decimal(data["total_expenses"]) == Decimal("21499.75")
    assert Decimal(data["total_balance"]) == Decimal("53500.75")
    assert Decimal(data["monthly_savings"]) == Decimal("53500.75")

    # Edit transaction
    edit = client.put(
        f"/api/transactions/{grocery_id}",
        headers=headers,
        json={"title": "Weekly Groceries", "amount": "2000.25"},
    )
    assert edit.status_code == 200
    assert edit.json()["title"] == "Weekly Groceries"

    # Filtering by search, type, category, date range, sort
    filtered = client.get(
        "/api/transactions?search=grocer&transaction_type=expense&sort=oldest",
        headers=headers,
    )
    assert filtered.status_code == 200
    assert filtered.json()["total"] == 1
    assert filtered.json()["items"][0]["id"] == grocery_id

    # Summary reflects edit immediately: 75000.50 - 22000.25 = 53000.25
    summary2 = client.get("/api/dashboard/summary?month=12&year=2026", headers=headers).json()
    assert Decimal(summary2["total_balance"]) == Decimal("53000.25")

    # Delete transaction
    del_resp = client.delete(f"/api/transactions/{grocery_id}", headers=headers)
    assert del_resp.status_code == 200
    summary3 = client.get("/api/dashboard/summary?month=12&year=2026", headers=headers).json()
    assert Decimal(summary3["total_balance"]) == Decimal("55000.50")


def test_categories_management_and_constraints(client):
    headers, _ = register_and_get_headers(client)
    cats = client.get("/api/categories", headers=headers).json()
    assert len(cats) == 16  # 10 expense + 6 income defaults

    # Cannot delete default category
    default_food = next(c for c in cats if c["name"] == "Food" and c["category_type"] == "expense")
    del_default = client.delete(f"/api/categories/{default_food['id']}", headers=headers)
    assert del_default.status_code == 403

    # Create custom category
    custom = client.post(
        "/api/categories",
        headers=headers,
        json={"name": "Subscriptions", "category_type": "expense", "icon": "repeat", "color": "#8B5CF6"},
    )
    assert custom.status_code == 201
    custom_id = custom.json()["id"]

    # Edit custom category
    upd = client.put(
        f"/api/categories/{custom_id}",
        headers=headers,
        json={"name": "Digital Subscriptions"},
    )
    assert upd.status_code == 200
    assert upd.json()["name"] == "Digital Subscriptions"

    # Use custom category in a transaction -> deletion blocked
    tx = client.post(
        "/api/transactions",
        headers=headers,
        json={
            "title": "Cloud Backup",
            "amount": "299.00",
            "transaction_type": "expense",
            "category_id": custom_id,
            "transaction_date": "2026-12-08",
        },
    )
    assert tx.status_code == 201
    blocked = client.delete(f"/api/categories/{custom_id}", headers=headers)
    assert blocked.status_code == 409

    # Remove transaction -> deletion succeeds
    client.delete(f"/api/transactions/{tx.json()['id']}", headers=headers)
    deleted = client.delete(f"/api/categories/{custom_id}", headers=headers)
    assert deleted.status_code == 200


def test_budget_calculations_and_warnings(client):
    headers, _ = register_and_get_headers(client)
    food_id = _get_category_id(client, headers, "Food", "expense")

    # Overall budget of 10,000
    overall = client.post(
        "/api/budgets",
        headers=headers,
        json={"category_id": None, "amount": "10000.00", "month": 12, "year": 2026},
    )
    assert overall.status_code == 201

    # Category budget for Food of 3,000
    food_budget = client.post(
        "/api/budgets",
        headers=headers,
        json={"category_id": food_id, "amount": "3000.00", "month": 12, "year": 2026},
    )
    assert food_budget.status_code == 201

    # Duplicate overall budget rejected
    dup = client.post(
        "/api/budgets",
        headers=headers,
        json={"category_id": None, "amount": "12000.00", "month": 12, "year": 2026},
    )
    assert dup.status_code == 409

    # Spend 2,500 on Food (83.33% -> warning)
    client.post(
        "/api/transactions",
        headers=headers,
        json={
            "title": "Dining Out",
            "amount": "2500.00",
            "transaction_type": "expense",
            "category_id": food_id,
            "transaction_date": "2026-12-10",
        },
    )
    budgets = client.get("/api/budgets?month=12&year=2026", headers=headers).json()
    assert budgets["overall_budget"]["status"] == "on_track"
    assert Decimal(budgets["overall_budget"]["remaining"]) == Decimal("7500.00")
    assert budgets["category_budgets"][0]["status"] == "warning"
    assert Decimal(budgets["category_budgets"][0]["spent"]) == Decimal("2500.00")

    # Spend 800 more on Food (total 3,300 -> 110% exceeded)
    client.post(
        "/api/transactions",
        headers=headers,
        json={
            "title": "Coffee & Snacks",
            "amount": "800.00",
            "transaction_type": "expense",
            "category_id": food_id,
            "transaction_date": "2026-12-11",
        },
    )
    budgets2 = client.get("/api/budgets?month=12&year=2026", headers=headers).json()
    assert budgets2["category_budgets"][0]["status"] == "exceeded"
    assert Decimal(budgets2["category_budgets"][0]["remaining"]) == Decimal("-300.00")


def test_user_data_isolation_and_csv_export(client):
    # User A registers and adds a transaction with formula-like title
    headers_a, _ = register_and_get_headers(client, full_name="User A", email="usera@example.com")
    food_id = _get_category_id(client, headers_a, "Food", "expense")
    tx_a = client.post(
        "/api/transactions",
        headers=headers_a,
        json={
            "title": "=SUM(A1:A2) Lunch",
            "amount": "450.00",
            "transaction_type": "expense",
            "category_id": food_id,
            "transaction_date": date(2026, 12, 12).isoformat(),
        },
    )
    assert tx_a.status_code == 201
    tx_a_id = tx_a.json()["id"]

    # Export CSV neutralizes formula injection
    csv_resp = client.get("/api/reports/export-csv", headers=headers_a)
    assert csv_resp.status_code == 200
    assert "text/csv" in csv_resp.headers["content-type"]
    assert "'=SUM(A1:A2) Lunch" in csv_resp.text

    # User B registers (replaces cookies on client)
    headers_b, _ = register_and_get_headers(client, full_name="User B", email="userb@example.com")
    assert client.get(f"/api/transactions/{tx_a_id}", headers=headers_b).status_code == 404
    assert client.put(f"/api/transactions/{tx_a_id}", headers=headers_b, json={"title": "Hacked"}).status_code == 404
    assert client.delete(f"/api/transactions/{tx_a_id}", headers=headers_b).status_code == 404
    assert client.get("/api/transactions", headers=headers_b).json()["total"] == 0
    assert Decimal(client.get("/api/dashboard/summary", headers=headers_b).json()["total_expenses"]) == Decimal("0.00")


def test_profile_update_and_password_change(client):
    headers, _ = register_and_get_headers(client, email="rohan@example.com")
    upd = client.put(
        "/api/profile",
        headers=headers,
        json={
            "full_name": "Rohan Kulkarni",
            "currency": "INR",
            "timezone": "Asia/Kolkata",
            "monthly_savings_goal": "25000.00",
        },
    )
    assert upd.status_code == 200
    assert upd.json()["full_name"] == "Rohan Kulkarni"
    assert Decimal(upd.json()["monthly_savings_goal"]) == Decimal("25000.00")

    bad_cp = client.put(
        "/api/profile/change-password",
        headers=headers,
        json={"current_password": "Wrong@123", "new_password": "NewStrong@456"},
    )
    assert bad_cp.status_code == 400

    good_cp = client.put(
        "/api/profile/change-password",
        headers=headers,
        json={"current_password": "StrongPass@123", "new_password": "NewStrong@456"},
    )
    assert good_cp.status_code == 200

    client.post("/api/auth/logout", headers=headers)
    assert client.post("/api/auth/login", json={"email": "rohan@example.com", "password": "StrongPass@123"}).status_code == 401
    assert client.post("/api/auth/login", json={"email": "rohan@example.com", "password": "NewStrong@456"}).status_code == 200
