import { useCallback, useEffect, useState } from "react";
import {
  Activity,
  BarChart3,
  Flame,
  PiggyBank,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { analyticsAPI } from "../services/api";
import { useAuth } from "../context/AuthContext";
import {
  formatCompactCurrency,
  formatCurrency,
  formatDate,
  getErrorMessage,
} from "../utils/format";
import { CategoryBadge } from "../components/CategoryIcon";
import { EmptyState, ErrorState, LoadingSpinner, SummaryCard } from "../components/UIStates";

const PRESETS = [
  { key: "this_month", label: "This Month" },
  { key: "last_month", label: "Last Month" },
  { key: "last_3_months", label: "Last 3 Months" },
  { key: "last_6_months", label: "Last 6 Months" },
  { key: "this_year", label: "This Year" },
  { key: "custom", label: "Custom Range" },
];

export default function AnalyticsPage() {
  const { currency } = useAuth();
  const [preset, setPreset] = useState("last_6_months");
  const [customStart, setCustomStart] = useState("");
  const [customEnd, setCustomEnd] = useState("");

  const [overview, setOverview] = useState(null);
  const [trends, setTrends] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadAnalytics = useCallback(async () => {
    if (preset === "custom" && (!customStart || !customEnd)) return;
    setLoading(true);
    setError("");
    try {
      const params =
        preset === "custom"
          ? { start_date: customStart, end_date: customEnd }
          : { preset };
      const [ovRes, trRes, catRes] = await Promise.all([
        analyticsAPI.overview(params),
        analyticsAPI.monthlyTrends(params),
        analyticsAPI.categoryBreakdown({ ...params, transaction_type: "expense" }),
      ]);
      setOverview(ovRes.data);
      setTrends(
        trRes.data.map((pt) => ({
          ...pt,
          income: Number(pt.income),
          expenses: Number(pt.expenses),
          savings: Number(pt.savings),
        }))
      );
      setCategories(
        catRes.data.map((item) => ({
          ...item,
          amount: Number(item.amount),
          percentage: Number(item.percentage),
        }))
      );
    } catch (err) {
      setError(getErrorMessage(err, "Failed to load analytics."));
    } finally {
      setLoading(false);
    }
  }, [preset, customStart, customEnd]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 tracking-tight">Analytics</h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Explore income, spending patterns, and savings trends from your real transactions.
          </p>
        </div>

        {/* Filter Chips */}
        <div className="card p-4 flex flex-col gap-3">
          <div className="flex flex-wrap gap-2">
            {PRESETS.map((p) => (
              <button
                key={p.key}
                type="button"
                onClick={() => setPreset(p.key)}
                className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition-all ${
                  preset === p.key
                    ? "bg-gradient-to-r from-indigo-600 to-blue-600 text-white shadow-sm"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          {preset === "custom" && (
            <div className="flex flex-wrap items-end gap-3 pt-1">
              <div>
                <label className="label-text text-xs">Start Date</label>
                <input
                  type="date"
                  value={customStart}
                  onChange={(e) => setCustomStart(e.target.value)}
                  className="input-field py-2 w-auto"
                />
              </div>
              <div>
                <label className="label-text text-xs">End Date</label>
                <input
                  type="date"
                  value={customEnd}
                  onChange={(e) => setCustomEnd(e.target.value)}
                  className="input-field py-2 w-auto"
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {loading ? (
        <LoadingSpinner label="Crunching your financial analytics..." />
      ) : error ? (
        <ErrorState message={error} onRetry={loadAnalytics} />
      ) : (
        <>
          {overview && (
            <p className="text-xs font-medium text-slate-500">
              Showing data from{" "}
              <span className="text-slate-800">{formatDate(overview.start_date)}</span> to{" "}
              <span className="text-slate-800">{formatDate(overview.end_date)}</span> (
              {overview.transaction_count} transactions)
            </p>
          )}

          {/* Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <SummaryCard
              title="Total Income"
              value={formatCurrency(overview?.total_income, currency)}
              subtitle="Selected period"
              icon={TrendingUp}
              iconBg="bg-emerald-50"
              iconColor="text-emerald-600"
              valueColor="text-emerald-700"
            />
            <SummaryCard
              title="Total Expenses"
              value={formatCurrency(overview?.total_expenses, currency)}
              subtitle={`Avg daily: ${formatCurrency(overview?.average_daily_expense, currency)}`}
              icon={TrendingDown}
              iconBg="bg-red-50"
              iconColor="text-red-600"
              valueColor="text-red-600"
            />
            <SummaryCard
              title="Net Savings"
              value={formatCurrency(overview?.net_savings, currency)}
              subtitle={`Savings rate: ${Number(overview?.savings_rate || 0).toFixed(1)}%`}
              icon={PiggyBank}
              iconBg="bg-indigo-50"
              iconColor="text-indigo-600"
              valueColor={Number(overview?.net_savings || 0) < 0 ? "text-red-600" : "text-indigo-700"}
            />
            <SummaryCard
              title="Top Expense"
              value={overview?.highest_expense_category?.name || "—"}
              subtitle={
                overview?.highest_expense_category
                  ? `${formatCurrency(overview.highest_expense_category.amount, currency)} (${Number(
                      overview.highest_expense_category.percentage
                    ).toFixed(1)}%)`
                  : "No expenses in range"
              }
              icon={Flame}
              iconBg="bg-amber-50"
              iconColor="text-amber-600"
            />
          </div>

          {/* Charts Grid */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            {/* Monthly Income vs Expenses */}
            <div className="card p-5 sm:p-6 min-w-0">
              <div className="mb-4">
                <h3 className="text-base font-bold text-slate-900">Monthly Income vs Expenses</h3>
                <p className="text-xs text-slate-500 mt-0.5">Side-by-side cashflow comparison</p>
              </div>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={trends} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                    <XAxis dataKey="month" tick={{ fill: "#64748B", fontSize: 12 }} axisLine={false} tickLine={false} />
                    <YAxis
                      tick={{ fill: "#64748B", fontSize: 12 }}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(v) => formatCompactCurrency(v, currency)}
                    />
                    <Tooltip
                      formatter={(v) => formatCurrency(v, currency)}
                      contentStyle={{ borderRadius: "12px", border: "1px solid #E2E8F0" }}
                    />
                    <Legend wrapperStyle={{ fontSize: "12px" }} />
                    <Bar dataKey="income" name="Income" fill="#10B981" radius={[6, 6, 0, 0]} maxBarSize={28} />
                    <Bar dataKey="expenses" name="Expenses" fill="#EF4444" radius={[6, 6, 0, 0]} maxBarSize={28} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Category Donut */}
            <div className="card p-5 sm:p-6 min-w-0">
              <div className="mb-4">
                <h3 className="text-base font-bold text-slate-900">Category-wise Expenses</h3>
                <p className="text-xs text-slate-500 mt-0.5">Share of spending by category</p>
              </div>
              {categories.length === 0 ? (
                <EmptyState
                  icon={BarChart3}
                  title="No expenses in this period"
                  description="Try choosing a wider date range or adding expense transactions."
                />
              ) : (
                <div className="h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={categories}
                        dataKey="amount"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={62}
                        outerRadius={98}
                        paddingAngle={3}
                      >
                        {categories.map((entry) => (
                          <Cell key={entry.category_id} fill={entry.color || "#6366F1"} />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(v) => formatCurrency(v, currency)}
                        contentStyle={{ borderRadius: "12px", border: "1px solid #E2E8F0" }}
                      />
                      <Legend wrapperStyle={{ fontSize: "12px" }} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            {/* Monthly Spending Trend */}
            <div className="card p-5 sm:p-6 min-w-0">
              <div className="mb-4">
                <h3 className="text-base font-bold text-slate-900">Monthly Spending Trend</h3>
                <p className="text-xs text-slate-500 mt-0.5">Track how your expenses evolve over time</p>
              </div>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={trends} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
                    <defs>
                      <linearGradient id="expenseFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#EF4444" stopOpacity={0.25} />
                        <stop offset="95%" stopColor="#EF4444" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                    <XAxis dataKey="month" tick={{ fill: "#64748B", fontSize: 12 }} axisLine={false} tickLine={false} />
                    <YAxis
                      tick={{ fill: "#64748B", fontSize: 12 }}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(v) => formatCompactCurrency(v, currency)}
                    />
                    <Tooltip
                      formatter={(v) => formatCurrency(v, currency)}
                      contentStyle={{ borderRadius: "12px", border: "1px solid #E2E8F0" }}
                    />
                    <Area
                      type="monotone"
                      dataKey="expenses"
                      name="Spending"
                      stroke="#EF4444"
                      strokeWidth={2.5}
                      fill="url(#expenseFill)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Savings Trend */}
            <div className="card p-5 sm:p-6 min-w-0">
              <div className="mb-4">
                <h3 className="text-base font-bold text-slate-900">Savings Trend</h3>
                <p className="text-xs text-slate-500 mt-0.5">Net monthly savings (income minus expenses)</p>
              </div>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={trends} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                    <XAxis dataKey="month" tick={{ fill: "#64748B", fontSize: 12 }} axisLine={false} tickLine={false} />
                    <YAxis
                      tick={{ fill: "#64748B", fontSize: 12 }}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(v) => formatCompactCurrency(v, currency)}
                    />
                    <Tooltip
                      formatter={(v) => formatCurrency(v, currency)}
                      contentStyle={{ borderRadius: "12px", border: "1px solid #E2E8F0" }}
                    />
                    <Line
                      type="monotone"
                      dataKey="savings"
                      name="Net Savings"
                      stroke="#4F46E5"
                      strokeWidth={3}
                      dot={{ r: 4, fill: "#4F46E5" }}
                      activeDot={{ r: 6 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Highest Spending Categories List */}
          <div className="card p-5 sm:p-6">
            <div className="flex items-center gap-2 mb-4">
              <Activity className="h-5 w-5 text-indigo-600" />
              <h3 className="text-base font-bold text-slate-900">Highest Spending Categories</h3>
            </div>
            {categories.length === 0 ? (
              <p className="text-sm text-slate-500">No expense categories to rank for this range.</p>
            ) : (
              <div className="space-y-4">
                {categories.map((cat) => (
                  <div key={cat.category_id} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <CategoryBadge category={cat} size="sm" />
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-900 truncate">{cat.name}</p>
                          <p className="text-xs text-slate-500">
                            {cat.transaction_count} transaction{cat.transaction_count === 1 ? "" : "s"}
                          </p>
                        </div>
                      </div>
                      <div className="text-right tabular-nums shrink-0">
                        <p className="text-sm font-bold text-slate-900">
                          {formatCurrency(cat.amount, currency)}
                        </p>
                        <p className="text-xs text-slate-500">{cat.percentage.toFixed(1)}%</p>
                      </div>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{ width: `${Math.min(cat.percentage, 100)}%`, backgroundColor: cat.color }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
