import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ToastProvider } from "../context/ToastContext";
import { AuthProvider } from "../context/AuthContext";
import LoginPage from "../pages/LoginPage";
import RegisterPage from "../pages/RegisterPage";
import DashboardPage from "../pages/DashboardPage";
import { TransactionForm } from "../components/TransactionModal";
import { formatCurrency } from "../utils/format";

vi.mock("../services/api", () => ({
  authAPI: {
    me: vi.fn().mockRejectedValue(new Error("Unauthorized")),
    login: vi.fn(),
    register: vi.fn(),
    logout: vi.fn(),
  },
  categoriesAPI: {
    list: vi.fn().mockResolvedValue({
      data: [
        { id: 1, name: "Food", category_type: "expense", icon: "utensils", color: "#F97316" },
        { id: 2, name: "Salary", category_type: "income", icon: "briefcase", color: "#10B981" },
      ],
    }),
  },
  transactionsAPI: {
    create: vi.fn().mockResolvedValue({ data: { id: 101 } }),
    update: vi.fn(),
  },
  dashboardAPI: {
    summary: vi.fn(),
    recentTransactions: vi.fn(),
    monthlyOverview: vi.fn(),
    expenseBreakdown: vi.fn(),
  },
  setMemoryCsrfToken: vi.fn(),
  setOnUnauthorized: vi.fn(),
}));

import { authAPI, dashboardAPI, transactionsAPI } from "../services/api";

describe("SpendWise Frontend", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    authAPI.me.mockRejectedValue(new Error("Unauthorized"));
  });

  it("formats INR currency with Indian number grouping", () => {
    const formatted = formatCurrency("125000.50", "INR");
    expect(formatted).toContain("1,25,000.50");
  });

  it("validates login form empty submission", async () => {
    const user = userEvent.setup();
    render(
      <ToastProvider>
        <AuthProvider>
          <MemoryRouter>
            <LoginPage />
          </MemoryRouter>
        </AuthProvider>
      </ToastProvider>
    );

    await user.click(screen.getByRole("button", { name: /sign in/i }));
    expect(
      await screen.findByText(/please enter both your email address and password/i)
    ).toBeInTheDocument();
  });

  it("enforces strong password validation on registration", async () => {
    const user = userEvent.setup();
    render(
      <ToastProvider>
        <AuthProvider>
          <MemoryRouter>
            <RegisterPage />
          </MemoryRouter>
        </AuthProvider>
      </ToastProvider>
    );

    await user.type(screen.getByLabelText(/full name/i), "Priya Nair");
    await user.type(screen.getByLabelText(/email address/i), "priya@example.com");
    await user.type(screen.getByLabelText(/^password$/i), "weak");
    await user.type(screen.getByLabelText(/confirm password/i), "weak");
    await user.click(screen.getByRole("button", { name: /create account/i }));

    expect(
      (await screen.findAllByText(/at least 8 characters with uppercase/i)).length
    ).toBeGreaterThanOrEqual(2);
  });

  it("validates and submits TransactionForm with positive amount", async () => {
    const user = userEvent.setup();
    const onSuccess = vi.fn();

    render(
      <ToastProvider>
        <TransactionForm initialType="expense" onSuccess={onSuccess} />
      </ToastProvider>
    );

    await waitFor(() => expect(screen.getByRole("option", { name: "Food" })).toBeInTheDocument());

    // Submit empty -> validation errors
    await user.click(screen.getByRole("button", { name: /add expense/i }));
    expect(await screen.findByText(/transaction title is required/i)).toBeInTheDocument();
    expect(screen.getByText(/enter a valid positive amount/i)).toBeInTheDocument();

    // Valid submit
    await user.type(screen.getByLabelText(/title/i), "Grocery Store");
    await user.type(screen.getByLabelText(/amount/i), "850.50");
    await user.click(screen.getByRole("button", { name: /add expense/i }));

    await waitFor(() => expect(transactionsAPI.create).toHaveBeenCalledTimes(1));
    expect(onSuccess).toHaveBeenCalledTimes(1);
  });

  it("renders Dashboard KPI summary from API and handles error state", async () => {
    authAPI.me.mockResolvedValue({
      data: { id: 1, full_name: "Aarav Sharma", currency: "INR", email: "a@example.com" },
    });
    dashboardAPI.summary.mockResolvedValue({
      data: {
        total_balance: "50000.00",
        total_income: "80000.00",
        total_expenses: "30000.00",
        monthly_income: "80000.00",
        monthly_expenses: "30000.00",
        monthly_savings: "50000.00",
        current_month: 12,
        current_year: 2026,
        overall_budget: null,
        category_budgets: [],
        transaction_count: 2,
      },
    });
    dashboardAPI.recentTransactions.mockResolvedValue({ data: [] });
    dashboardAPI.monthlyOverview.mockResolvedValue({ data: [] });
    dashboardAPI.expenseBreakdown.mockResolvedValue({ data: [] });

    render(
      <ToastProvider>
        <AuthProvider>
          <MemoryRouter initialEntries={["/dashboard"]}>
            <Routes>
              <Route path="/dashboard" element={<DashboardPage />} />
            </Routes>
          </MemoryRouter>
        </AuthProvider>
      </ToastProvider>
    );

    expect(await screen.findByText(/Total Balance/i)).toBeInTheDocument();
    expect(screen.getAllByText(/50,000\.00/).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/80,000\.00/).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/30,000\.00/).length).toBeGreaterThanOrEqual(1);
  });

  it("displays API error state on dashboard failure", async () => {
    authAPI.me.mockResolvedValue({
      data: { id: 1, full_name: "Aarav Sharma", currency: "INR", email: "a@example.com" },
    });
    dashboardAPI.summary.mockRejectedValue({
      response: { data: { detail: "Database connection unavailable." } },
    });
    dashboardAPI.recentTransactions.mockResolvedValue({ data: [] });
    dashboardAPI.monthlyOverview.mockResolvedValue({ data: [] });
    dashboardAPI.expenseBreakdown.mockResolvedValue({ data: [] });

    render(
      <ToastProvider>
        <AuthProvider>
          <MemoryRouter initialEntries={["/dashboard"]}>
            <Routes>
              <Route path="/dashboard" element={<DashboardPage />} />
            </Routes>
          </MemoryRouter>
        </AuthProvider>
      </ToastProvider>
    );

    expect(await screen.findByText(/unable to load data/i)).toBeInTheDocument();
    expect(screen.getByText(/database connection unavailable/i)).toBeInTheDocument();
  });
});
