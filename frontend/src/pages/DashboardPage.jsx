import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  PiggyBank,
  Plus,
  ReceiptText,
  TrendingDown,
  TrendingUp,
  Wallet,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { dashboardAPI } from "../services/api";
import { useAuth } from "../context/AuthContext";
import {
  formatCompactCurrency,
  formatCurrency,
  formatDate,
  getErrorMessage,
  getMonthName,
} from "../utils/format";
import { CategoryBadge } from "../components/CategoryIcon";
import { BudgetProgressCard } from "../components/BudgetProgressCard";
import { TransactionModal } from "../components/TransactionModal";
import { EmptyState, ErrorState, LoadingSpinner, SummaryCard } from "../components/UIStates";

export default function DashboardPage() {
  const { user, currency } = useAuth();
  const [summary, setSummary] = useState(null);
  const [recent, setRecent] = useState([]);
  const [monthly, setMonthly] = useState([]);
  const [breakdown, setBreakdown] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [modalState, setModalState] = useState({ open: false, type: "expense" });

  const loadDashboard = useCallback(async () => {
    setError("");
    try {
      const [sumRes, recRes, monRes, brkRes] = await Promise.all([
        dashboardAPI.summary(),
        dashboardAPI.recentTransactions(6),
        dashboardAPI.monthlyOverview(6),
        dashboardAPI.expenseBreakdown(),
      ]);
      setSummary(sumRes.data);
      setRecent(recRes.data);
      setMonthly(
        monRes.data.map((pt) => ({
          ...pt,
          income: Number(pt.income),
          expenses: Number(pt.expenses),
          savings: Number(pt.savings),
        }))
      );
      setBreakdown(
        brkRes.data.map((item) => ({
          ...item,
          amount: Number(item.amount),
          percentage: Number(item.percentage),
        }))
      );
    } catch (err) {
      setError(getErrorMessage(err, "Failed to load dashboard data."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  if (loading) {
    return <LoadingSpinner label="Loading your financial dashboard..." />;
  }

  if (error) {
    return <ErrorState message={error} onRetry={loadDashboard} />;
  }

  const currentLabel = summary
    ? `${getMonthName(summary.current_month)} ${summary.current_year}`
    : "This Month";
  const balanceNum = Number(summary?.total_balance ?? 0);
  const savingsNum = Number(summary?.monthly_savings ?? 0);

  return (
    <div className="space-y-6">
      {/* Header Welcome + Quick Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
            Hello, {user?.full_name?.split(" ")[0] || "there"}
          </h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Here&apos;s your financial snapshot for <span className="font-medium text-slate-700">{currentLabel}</span>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setModalState({ open: true, type: "income" })}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-emerald-700 transition-colors"
          >
            <ArrowDownLeft className="h-4 w-4" />
            Add Income
          </button>
          <button
            type="button"
            onClick={() => setModalState({ open: true, type: "expense" })}
            className="btn-primary"
          >
            <Plus className="h-4 w-4" />
            Add Expense
          </button>
          <Link to="/transactions" className="btn-secondary">
            <ReceiptText className="h-4 w-4" />
            View All
          </Link>
        </div>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <SummaryCard
          title="Total Balance"
          value={formatCurrency(summary?.total_balance, currency)}
          subtitle="All-time income minus expenses"
          icon={Wallet}
          iconBg="bg-indigo-50"
          iconColor="text-indigo-600"
          valueColor={balanceNum < 0 ? "text-red-600" : "text-slate-900"}
        />
        <SummaryCard
          title="Total Income"
          value={formatCurrency(summary?.total_income, currency)}
          subtitle={`This month: ${formatCurrency(summary?.monthly_income, currency)}`}
          icon={TrendingUp}
          iconBg="bg-emerald-50"
          iconColor="text-emerald-600"
          valueColor="text-emerald-700"
        />
        <SummaryCard
          title="Total Expenses"
          value={formatCurrency(summary?.total_expenses, currency)}
          subtitle={`This month: ${formatCurrency(summary?.monthly_expenses, currency)}`}
          icon={TrendingDown}
          iconBg="bg-red-50"
          iconColor="text-red-600"
          valueColor="text-red-600"
        />
        <SummaryCard
          title="Monthly Savings"
          value={formatCurrency(summary?.monthly_savings, currency)}
          subtitle={`Net savings for ${currentLabel}`}
          icon={PiggyBank}
          iconBg="bg-blue-50"
          iconColor="text-blue-600"
          valueColor={savingsNum < 0 ? "text-red-600" : "text-blue-700"}
        />
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Financial Overview Bar Chart */}
        <div className="card p-5 sm:p-6 xl:col-span-2 min-w-0">
          <div className="flex items-center justify-between gap-3 mb-5">
            <div>
              <h3 className="text-base font-bold text-slate-900">Financial Overview</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Income vs expenses over the last 6 months
              </p>
            </div>
            <Link
              to="/analytics"
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 inline-flex items-center gap-1"
            >
              Deep Analytics
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthly} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="month"
                  tick={{ fill: "#64748B", fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: "#64748B", fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(val) => formatCompactCurrency(val, currency)}
                />
                <Tooltip
                  formatter={(value) => formatCurrency(value, currency)}
                  contentStyle={{
                    borderRadius: "12px",
                    border: "1px solid #E2E8F0",
                    boxShadow: "0 10px 25px -5px rgba(15, 23, 42, 0.1)",
                  }}
                />
                <Legend wrapperStyle={{ fontSize: "12px", paddingTop: "8px" }} />
                <Bar dataKey="income" name="Income" fill="#10B981" radius={[6, 6, 0, 0]} maxBarSize={32} />
                <Bar dataKey="expenses" name="Expenses" fill="#EF4444" radius={[6, 6, 0, 0]} maxBarSize={32} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Expense Breakdown Donut */}
        <div className="card p-5 sm:p-6 min-w-0 flex flex-col">
          <div className="mb-4">
            <h3 className="text-base font-bold text-slate-900">Expense Breakdown</h3>
            <p className="text-xs text-slate-500 mt-0.5">Category share for {currentLabel}</p>
          </div>

          {breakdown.length === 0 ? (
            <div className="flex-1 flex items-center justify-center">
              <EmptyState
                icon={PiggyBank}
                title="No expenses yet"
                description="Add an expense to see your category breakdown."
              />
            </div>
          ) : (
            <div className="flex-1 flex flex-col">
              <div className="h-48 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={breakdown}
                      dataKey="amount"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={52}
                      outerRadius={78}
                      paddingAngle={3}
                    >
                      {breakdown.map((entry) => (
                        <Cell key={entry.category_id} fill={entry.color || "#6366F1"} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(value) => formatCurrency(value, currency)}
                      contentStyle={{ borderRadius: "12px", border: "1px solid #E2E8F0" }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <ul className="mt-3 space-y-2 max-h-40 overflow-y-auto pr-1">
                {breakdown.slice(0, 5).map((item) => (
                  <li key={item.category_id} className="flex items-center justify-between text-xs gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="h-2.5 w-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: item.color }}
                      />
                      <span className="font-medium text-slate-700 truncate">{item.name}</span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0 tabular-nums">
                      <span className="text-slate-400">{item.percentage.toFixed(0)}%</span>
                      <span className="font-semibold text-slate-900">
                        {formatCurrency(item.amount, currency)}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Row: Recent Transactions & Budget Overview */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Recent Transactions */}
        <div className="card p-5 sm:p-6 xl:col-span-2 min-w-0">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div>
              <h3 className="text-base font-bold text-slate-900">Recent Transactions</h3>
              <p className="text-xs text-slate-500 mt-0.5">Your latest financial activity</p>
            </div>
            <Link
              to="/transactions"
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 inline-flex items-center gap-1"
            >
              See all
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {recent.length === 0 ? (
            <EmptyState
              icon={ReceiptText}
              title="No transactions recorded"
              description="Start by adding your first income or expense entry to power your dashboard."
              action={
                <button
                  type="button"
                  onClick={() => setModalState({ open: true, type: "expense" })}
                  className="btn-primary"
                >
                  <Plus className="h-4 w-4" />
                  Add First Transaction
                </button>
              }
            />
          ) : (
            <div className="overflow-x-auto -mx-2 px-2">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs font-semibold uppercase tracking-wider text-slate-400 border-b border-slate-100">
                    <th className="pb-3 pr-4">Transaction</th>
                    <th className="pb-3 pr-4 hidden sm:table-cell">Category</th>
                    <th className="pb-3 pr-4 hidden md:table-cell">Date</th>
                    <th className="pb-3 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {recent.map((tx) => {
                    const isIncome = tx.transaction_type === "income";
                    return (
                      <tr key={tx.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3 pr-4">
                          <div className="flex items-center gap-3 min-w-0">
                            <CategoryBadge category={tx.category} size="sm" />
                            <div className="min-w-0">
                              <p className="font-semibold text-slate-900 truncate max-w-[180px] sm:max-w-xs">
                                {tx.title}
                              </p>
                              <p className="text-xs text-slate-500 sm:hidden">
                                {tx.category?.name} · {formatDate(tx.transaction_date)}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 pr-4 hidden sm:table-cell text-slate-600">
                          {tx.category?.name}
                        </td>
                        <td className="py-3 pr-4 hidden md:table-cell text-slate-500 whitespace-nowrap">
                          {formatDate(tx.transaction_date)}
                        </td>
                        <td className="py-3 text-right whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1 font-bold tabular-nums ${
                              isIncome ? "text-emerald-600" : "text-red-600"
                            }`}
                          >
                            {isIncome ? (
                              <ArrowDownLeft className="h-3.5 w-3.5" />
                            ) : (
                              <ArrowUpRight className="h-3.5 w-3.5" />
                            )}
                            {isIncome ? "+" : "-"}
                            {formatCurrency(tx.amount, currency)}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Budget Overview */}
        <div className="space-y-4 min-w-0">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-slate-900">Budget Overview</h3>
            <Link
              to="/budgets"
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 inline-flex items-center gap-1"
            >
              Manage
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {summary?.overall_budget ? (
            <BudgetProgressCard budget={summary.overall_budget} currency={currency} />
          ) : (
            <div className="card p-5">
              <EmptyState
                icon={PiggyBank}
                title="No monthly budget set"
                description={`Set an overall spending target for ${currentLabel} to track progress.`}
                action={
                  <Link to="/budgets" className="btn-primary">
                    Set Budget
                  </Link>
                }
              />
            </div>
          )}

          {summary?.category_budgets?.slice(0, 2).map((b) => (
            <BudgetProgressCard key={b.id} budget={b} currency={currency} />
          ))}
        </div>
      </div>

      <TransactionModal
        open={modalState.open}
        initialType={modalState.type}
        onClose={() => setModalState((prev) => ({ ...prev, open: false }))}
        onSaved={loadDashboard}
      />
    </div>
  );
}
