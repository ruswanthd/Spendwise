import { useCallback, useEffect, useState } from "react";
import { Download, FileBarChart2, Loader2, Printer } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { reportsAPI, transactionsAPI } from "../services/api";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import {
  formatCompactCurrency,
  formatCurrency,
  formatDate,
  getErrorMessage,
  getMonthName,
  getTodayISO,
} from "../utils/format";
import { EmptyState, ErrorState, LoadingSpinner } from "../components/UIStates";

export default function ReportsPage() {
  const { user, currency } = useAuth();
  const toast = useToast();
  const todayParts = getTodayISO().split("-").map(Number);

  const [mode, setMode] = useState("monthly");
  const [month, setMonth] = useState(todayParts[1]);
  const [year, setYear] = useState(todayParts[0]);
  const [report, setReport] = useState(null);
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [exporting, setExporting] = useState(false);

  const getPeriodBounds = useCallback(() => {
    if (mode === "monthly") {
      const lastDay = new Date(year, month, 0).getDate();
      const mm = String(month).padStart(2, "0");
      return {
        start_date: `${year}-${mm}-01`,
        end_date: `${year}-${mm}-${String(lastDay).padStart(2, "0")}`,
      };
    }
    return {
      start_date: `${year}-01-01`,
      end_date: `${year}-12-31`,
    };
  }, [mode, month, year]);

  const loadReport = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const bounds = getPeriodBounds();
      const [repRes, txRes] = await Promise.all([
        mode === "monthly" ? reportsAPI.monthly({ month, year }) : reportsAPI.yearly({ year }),
        transactionsAPI.list({ ...bounds, page: 1, page_size: 100, sort: "newest" }),
      ]);
      setReport(repRes.data);
      setTransactions(txRes.data.items);
    } catch (err) {
      setError(getErrorMessage(err, "Failed to generate report."));
    } finally {
      setLoading(false);
    }
  }, [mode, month, year, getPeriodBounds]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  const handleExportCsv = async () => {
    setExporting(true);
    try {
      const bounds = getPeriodBounds();
      const response = await reportsAPI.exportCsv(bounds);
      const blob = new Blob([response.data], { type: "text/csv;charset=utf-8;" });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute(
        "download",
        `spendwise_report_${bounds.start_date}_to_${bounds.end_date}.csv`
      );
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      toast.success("CSV report downloaded.");
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to export CSV."));
    } finally {
      setExporting(false);
    }
  };

  const years = Array.from({ length: 6 }, (_, i) => todayParts[0] - 3 + i);
  const reportTitle =
    mode === "monthly" ? `${getMonthName(month)} ${year} Financial Report` : `${year} Annual Financial Report`;

  return (
    <div className="space-y-6">
      {/* Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 no-print">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 tracking-tight">Reports</h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Generate monthly or yearly summaries, print statements, and export safe CSV files.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex p-1 bg-slate-200/70 rounded-xl">
            {["monthly", "yearly"].map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold capitalize transition-all ${
                  mode === m ? "bg-white text-slate-900 shadow-sm" : "text-slate-600"
                }`}
              >
                {m}
              </button>
            ))}
          </div>

          {mode === "monthly" && (
            <select
              value={month}
              onChange={(e) => setMonth(Number(e.target.value))}
              className="input-field w-auto py-2"
            >
              {Array.from({ length: 12 }, (_, idx) => (
                <option key={idx + 1} value={idx + 1}>
                  {getMonthName(idx + 1)}
                </option>
              ))}
            </select>
          )}

          <select
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            className="input-field w-auto py-2"
          >
            {years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>

          <button type="button" onClick={handleExportCsv} disabled={exporting} className="btn-secondary py-2">
            {exporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
            Export CSV
          </button>

          <button type="button" onClick={() => window.print()} className="btn-primary py-2">
            <Printer className="h-4 w-4" />
            Print Report
          </button>
        </div>
      </div>

      {loading ? (
        <LoadingSpinner label="Preparing financial report..." />
      ) : error ? (
        <ErrorState message={error} onRetry={loadReport} />
      ) : (
        <div className="space-y-6">
          {/* Printable Report Header */}
          <div className="card p-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-5 border-b border-slate-100">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-indigo-600">
                  SpendWise Financial Statement
                </p>
                <h3 className="text-2xl font-bold text-slate-900 mt-1">{reportTitle}</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Prepared for {user?.full_name} ({user?.email}) · Currency: {currency}
                </p>
              </div>
              <div className="text-sm text-slate-500 sm:text-right">
                <p>Total Entries</p>
                <p className="text-xl font-bold text-slate-900 tabular-nums">
                  {report?.transaction_count ?? 0}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-5">
              <div className="rounded-xl bg-emerald-50/70 p-4 border border-emerald-100">
                <p className="text-xs font-semibold text-emerald-700">Total Income</p>
                <p className="mt-1 text-xl font-bold text-emerald-800 tabular-nums">
                  {formatCurrency(report?.total_income, currency)}
                </p>
              </div>
              <div className="rounded-xl bg-red-50/70 p-4 border border-red-100">
                <p className="text-xs font-semibold text-red-700">Total Expenses</p>
                <p className="mt-1 text-xl font-bold text-red-800 tabular-nums">
                  {formatCurrency(report?.total_expenses, currency)}
                </p>
              </div>
              <div className="rounded-xl bg-indigo-50/70 p-4 border border-indigo-100">
                <p className="text-xs font-semibold text-indigo-700">Total Savings</p>
                <p className="mt-1 text-xl font-bold text-indigo-800 tabular-nums">
                  {formatCurrency(report?.total_savings, currency)}
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 p-4 border border-slate-200/80">
                <p className="text-xs font-semibold text-slate-600">Savings Rate</p>
                <p className="mt-1 text-xl font-bold text-slate-900 tabular-nums">
                  {Number(report?.savings_rate || 0).toFixed(1)}%
                </p>
              </div>
            </div>
          </div>

          {/* Yearly Chart */}
          {mode === "yearly" && report?.monthly_breakdown?.length > 0 && (
            <div className="card p-6">
              <h4 className="text-base font-bold text-slate-900 mb-4">Month-by-Month Summary</h4>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={report.monthly_breakdown.map((p) => ({
                      ...p,
                      income: Number(p.income),
                      expenses: Number(p.expenses),
                    }))}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                    <XAxis dataKey="month" tick={{ fill: "#64748B", fontSize: 12 }} axisLine={false} tickLine={false} />
                    <YAxis
                      tick={{ fill: "#64748B", fontSize: 12 }}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(v) => formatCompactCurrency(v, currency)}
                    />
                    <Tooltip formatter={(v) => formatCurrency(v, currency)} />
                    <Legend wrapperStyle={{ fontSize: "12px" }} />
                    <Bar dataKey="income" name="Income" fill="#10B981" radius={[5, 5, 0, 0]} />
                    <Bar dataKey="expenses" name="Expenses" fill="#EF4444" radius={[5, 5, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {/* Category Breakdown Table */}
          <div className="card p-6">
            <h4 className="text-base font-bold text-slate-900 mb-4">Expense Category Breakdown</h4>
            {!report?.category_breakdown?.length ? (
              <p className="text-sm text-slate-500">No expenses recorded during this period.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="py-2.5 text-left">Category</th>
                      <th className="py-2.5 text-right">Transactions</th>
                      <th className="py-2.5 text-right">Share</th>
                      <th className="py-2.5 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {report.category_breakdown.map((item) => (
                      <tr key={item.category_id}>
                        <td className="py-2.5 font-medium text-slate-800">{item.name}</td>
                        <td className="py-2.5 text-right text-slate-600 tabular-nums">
                          {item.transaction_count}
                        </td>
                        <td className="py-2.5 text-right text-slate-600 tabular-nums">
                          {Number(item.percentage).toFixed(1)}%
                        </td>
                        <td className="py-2.5 text-right font-bold text-slate-900 tabular-nums">
                          {formatCurrency(item.amount, currency)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Detailed Transaction History */}
          <div className="card p-6">
            <h4 className="text-base font-bold text-slate-900 mb-4">
              Transaction History {transactions.length === 100 && <span className="text-xs font-normal text-slate-500">(showing latest 100; export CSV for full list)</span>}
            </h4>
            {transactions.length === 0 ? (
              <EmptyState
                icon={FileBarChart2}
                title="No transactions in this period"
                description="Transactions matching the selected month or year will appear here."
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="py-2.5 text-left">Date</th>
                      <th className="py-2.5 text-left">Title</th>
                      <th className="py-2.5 text-left">Category</th>
                      <th className="py-2.5 text-left">Type</th>
                      <th className="py-2.5 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {transactions.map((tx) => (
                      <tr key={tx.id}>
                        <td className="py-2.5 text-slate-600 whitespace-nowrap">
                          {formatDate(tx.transaction_date)}
                        </td>
                        <td className="py-2.5 font-medium text-slate-900">{tx.title}</td>
                        <td className="py-2.5 text-slate-600">{tx.category?.name}</td>
                        <td className="py-2.5 capitalize text-slate-600">{tx.transaction_type}</td>
                        <td
                          className={`py-2.5 text-right font-bold tabular-nums whitespace-nowrap ${
                            tx.transaction_type === "income" ? "text-emerald-600" : "text-red-600"
                          }`}
                        >
                          {tx.transaction_type === "income" ? "+" : "-"}
                          {formatCurrency(tx.amount, currency)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
