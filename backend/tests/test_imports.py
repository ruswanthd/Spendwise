from decimal import Decimal
import io
import json

from openpyxl import Workbook

from tests.conftest import register_and_get_headers


def test_hdfc_csv_import_preview_autocat_and_dedupe(client):
    headers, _ = register_and_get_headers(client, email="imp1@example.com")

    csv_content = (
        "HDFC Bank Account Statement\n"
        "Account Number: XXXX1234\n"
        "\n"
        "Date,Narration,Value Dt,Withdrawal Amt.,Deposit Amt.\n"
        "15/12/2026,UPI-SWIGGY-swiggy@icici-UTIB0000123-435678901234-Dinner,15/12/2026,549.50,\n"
        "16/12/2026,UPI-UBER INDIA-uber@axisbank-987654321-Cab ride,16/12/2026,280.00,\n"
        "17/12/2026,NEFT CR-SALARY CREDIT DEC 2026,17/12/2026,,65000.00\n"
    ).encode("utf-8")

    resp = client.post(
        "/api/imports/preview",
        headers=headers,
        files={"file": ("hdfc_dec.csv", io.BytesIO(csv_content), "text/csv")},
    )
    assert resp.status_code == 200, resp.text
    data = resp.json()
    assert data["detected_format"] == "HDFC Bank Statement"
    assert data["valid_rows"] == 3
    assert data["duplicate_rows"] == 0

    rows = data["rows"]
    assert rows[0]["title"] == "Swiggy"
    assert rows[0]["suggested_category_name"] == "Food"
    assert rows[0]["transaction_type"] == "expense"
    assert Decimal(rows[0]["amount"]) == Decimal("549.50")

    assert rows[1]["title"] == "Uber India"
    assert rows[1]["suggested_category_name"] == "Transportation"

    assert rows[2]["transaction_type"] == "income"
    assert rows[2]["suggested_category_name"] == "Salary"
    assert Decimal(rows[2]["amount"]) == Decimal("65000.00")

    # Commit all 3
    commit_payload = {
        "transactions": [
            {
                "title": r["title"],
                "description": r["description"],
                "amount": r["amount"],
                "transaction_type": r["transaction_type"],
                "category_id": r["suggested_category_id"],
                "transaction_date": r["transaction_date"],
            }
            for r in rows
        ]
    }
    commit_resp = client.post("/api/imports/commit", headers=headers, json=commit_payload)
    assert commit_resp.status_code == 201, commit_resp.text
    assert commit_resp.json()["imported_count"] == 3
    assert Decimal(commit_resp.json()["total_income"]) == Decimal("65000.00")
    assert Decimal(commit_resp.json()["total_expenses"]) == Decimal("829.50")

    # Re-uploading same file flags all 3 as duplicates and unchecks them
    re_preview = client.post(
        "/api/imports/preview",
        headers=headers,
        files={"file": ("hdfc_dec.csv", io.BytesIO(csv_content), "text/csv")},
    )
    assert re_preview.status_code == 200
    re_data = re_preview.json()
    assert re_data["duplicate_rows"] == 3
    assert all(r["is_duplicate"] and not r["selected"] for r in re_data["rows"])


def test_google_pay_takeout_json_import(client):
    headers, _ = register_and_get_headers(client, email="gpay@example.com")

    takeout_data = [
        {
            "header": "Google Pay",
            "title": "Paid ₹420.00 to Zomato",
            "description": "Paid using Bank Account XXXX4321",
            "time": "2026-12-20T14:22:10.000Z",
            "subtitles": [{"name": "Completed"}],
        },
        {
            "header": "Google Pay",
            "title": "Received ₹5,000.00 from Freelance Client",
            "time": "2026-12-21T09:00:00.000Z",
            "subtitles": [{"name": "Completed"}],
        },
        {
            "header": "Google Pay",
            "title": "Refund of ₹199.00 from Amazon",
            "time": "2026-12-22T10:15:00.000Z",
            "subtitles": [{"name": "Completed"}],
        },
        {
            "header": "Google Pay",
            "title": "Paid ₹999.00 to Failed Merchant",
            "time": "2026-12-22T11:00:00.000Z",
            "subtitles": [{"name": "Failed"}],
        },
    ]

    resp = client.post(
        "/api/imports/preview",
        headers=headers,
        files={
            "file": (
                "MyActivity.json",
                io.BytesIO(json.dumps(takeout_data).encode("utf-8")),
                "application/json",
            )
        },
    )
    assert resp.status_code == 200, resp.text
    data = resp.json()
    assert data["detected_format"] == "Google Pay Takeout JSON"
    assert data["valid_rows"] == 3
    assert data["skipped_rows"] == 1

    zomato = data["rows"][0]
    assert zomato["title"] == "Zomato"
    assert zomato["transaction_type"] == "expense"
    assert zomato["suggested_category_name"] == "Food"
    assert Decimal(zomato["amount"]) == Decimal("420.00")

    freelance = data["rows"][1]
    assert freelance["transaction_type"] == "income"
    assert freelance["suggested_category_name"] == "Freelancing"
    assert Decimal(freelance["amount"]) == Decimal("5000.00")

    refund = data["rows"][2]
    assert refund["transaction_type"] == "income"
    assert Decimal(refund["amount"]) == Decimal("199.00")


def test_excel_bank_statement_import_and_bad_extension(client):
    headers, _ = register_and_get_headers(client, email="xlsx@example.com")

    wb = Workbook()
    ws = wb.active
    ws.append(["Date", "Description", "Debit", "Credit"])
    ws.append(["2026-12-18", "NETFLIX INDIA", 649.00, None])
    ws.append(["2026-12-19", "BESCOM ELECTRICITY BILL", 1850.25, None])
    buf = io.BytesIO()
    wb.save(buf)
    buf.seek(0)

    resp = client.post(
        "/api/imports/preview",
        headers=headers,
        files={
            "file": (
                "statement.xlsx",
                buf,
                "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            )
        },
    )
    assert resp.status_code == 200, resp.text
    data = resp.json()
    assert data["valid_rows"] == 2
    assert data["rows"][0]["suggested_category_name"] == "Entertainment"
    assert data["rows"][1]["suggested_category_name"] == "Bills"

    bad = client.post(
        "/api/imports/preview",
        headers=headers,
        files={"file": ("notes.txt", io.BytesIO(b"hello"), "text/plain")},
    )
    assert bad.status_code == 400
