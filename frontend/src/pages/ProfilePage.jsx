import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  Calendar,
  FileBarChart2,
  Globe,
  KeyRound,
  LogOut,
  Mail,
  PiggyBank,
  ReceiptText,
  Settings,
  ShieldCheck,
  Sparkles,
  TrendingDown,
  TrendingUp,
  UploadCloud,
  Wallet,
} from "lucide-react";
import { dashboardAPI } from "../services/api";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { formatCurrency, formatDate, getMonthName } from "../utils/format";

export default function ProfilePage() {
  const { user, currency, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [stats, setStats] = useState(null);
  const [loadingStats, setLoadingStats] = useState(true);

  useEffect(() => {
    let active = true;
    setLoadingStats(true);
    dashboardAPI
      .summary()
      .then(({ data }) => {
        if (active) setStats(data);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingStats(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const initials = (user?.full_name || "U")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join("");

  const monthlyIncome = Number(stats?.monthly_income ?? 0);
  const monthlyExpenses = Number(stats?.monthly_expenses ?? 0);
  const monthlySavings = Number(stats?.monthly_savings ?? 0);
  const totalBalance = Number(stats?.total_balance ?? 0);
  const savingsGoal = Number(user?.monthly_savings_goal ?? 0);
  const goalProgress =
    savingsGoal > 0 ? Math.max(0, Math.min((monthlySavings / savingsGoal) * 100, 100)) : 0;
  const savingsRate =
    monthlyIncome > 0 ? ((monthlySavings / monthlyIncome) * 100).toFixed(1) : "0.0";
  const periodLabel = stats
    ? `${getMonthName(stats.current_month)} ${stats.current_year}`
    : "This Month";

  const handleLogout = async () => {
    await logout();
    toast.info("Signed out successfully.");
    navigate("/login");
  };

  const accountDetails = [
    {
      label: "Email Address",
      value: user?.email || "—",
      icon: Mail,
      iconBg: "bg-indigo-50",
      iconColor: "text-indigo-600",
      breakAll: true,
    },
    {
      label: "Default Currency",
      value: `${currency} (${currency === "INR" ? "₹" : currency})`,
      icon: Wallet,
      iconBg: "bg-emerald-50",
      iconColor: "text-emerald-600",
    },
    {
      label: "Timezone",
      value: user?.timezone || "Asia/Kolkata",
      icon: Globe,
      iconBg: "bg-blue-50",
      iconColor: "text-blue-600",
    },
    {
      label: "Member Since",
      value: user?.created_at ? formatDate(user.created_at) : "—",
      icon: Calendar,
      iconBg: "bg-violet-50",
      iconColor: "text-violet-600",
    },
    {
      label: "Monthly Savings Goal",
      value: savingsGoal > 0 ? formatCurrency(savingsGoal, currency) : "Not configured",
      icon: PiggyBank,
      iconBg: "bg-amber-50",
      iconColor: "text-amber-600",
      tabular: true,
    },
    {
      label: "Session Security",
      value: "HttpOnly + CSRF Active",
      icon: ShieldCheck,
      iconBg: "bg-teal-50",
      iconColor: "text-teal-600",
    },
  ];

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Hero Profile Card */}
      <div className="card overflow-hidden">
        {/* Decorative Gradient Banner */}
        <div className="relative h-28 sm:h-36 bg-gradient-to-r from-[#0F172A] via-indigo-900 to-blue-700 overflow-hidden">
          <div className="absolute -top-12 -right-12 h-48 w-48 rounded-full bg-indigo-400/25 blur-3xl pointer-events-none" />
          <div className="absolute -bottom-14 left-1/4 h-44 w-44 rounded-full bg-blue-400/20 blur-3xl pointer-events-none" />
          <div className="absolute top-4 right-4 sm:top-5 sm:right-6 inline-flex items-center gap-1.5 rounded-full bg-white/10 backdrop-blur-md border border-white/20 px-3 py-1 text-[11px] font-semibold text-white/95">
            <Sparkles className="h-3.5 w-3.5 text-indigo-200" />
            SpendWise Account
          </div>
        </div>

        {/* Profile Identity Row (cleanly separated from banner so text NEVER overlaps dark gradient) */}
        <div className="px-5 sm:px-8 pb-6 sm:pb-7">
          <div className="relative flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
            {/* Avatar overlaps banner cleanly; text starts below banner on white background */}
            <div className="flex flex-col sm:flex-row items-center sm:items-start gap-4 min-w-0">
              <div className="-mt-12 sm:-mt-14 h-24 w-24 sm:h-28 sm:w-28 rounded-2xl bg-gradient-to-br from-indigo-600 to-blue-600 ring-4 ring-white shadow-xl flex items-center justify-center text-white text-3xl sm:text-4xl font-extrabold tracking-tight shrink-0">
                {initials}
              </div>

              <div className="text-center sm:text-left pt-1 sm:pt-3.5 min-w-0">
                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                  <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight break-words">
                    {user?.full_name || "SpendWise User"}
                  </h2>
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200/80 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                    Active
                  </span>
                </div>
                <p className="mt-1 text-sm text-slate-500 break-all">{user?.email}</p>
                <p className="mt-1.5 text-xs text-slate-400">
                  {currency} · {user?.timezone || "Asia/Kolkata"}
                  {user?.created_at ? ` · Joined ${formatDate(user.created_at)}` : ""}
                </p>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 sm:pt-3.5 shrink-0">
              <Link to="/import" className="btn-secondary justify-center py-2.5">
                <UploadCloud className="h-4 w-4" />
                Import Data
              </Link>
              <Link to="/settings" className="btn-primary justify-center py-2.5">
                <Settings className="h-4 w-4" />
                Edit Profile
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* 4-Column Financial Snapshot */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="card card-hover p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Current Balance
              </p>
              <p
                className={`mt-2 text-2xl font-bold tracking-tight tabular-nums truncate ${
                  totalBalance < 0 ? "text-red-600" : "text-slate-900"
                }`}
              >
                {loadingStats ? "—" : formatCurrency(totalBalance, currency)}
              </p>
              <p className="mt-1 text-xs text-slate-500">All-time net position</p>
            </div>
            <div className="h-11 w-11 rounded-xl bg-indigo-50 flex items-center justify-center shrink-0">
              <Wallet className="h-5 w-5 text-indigo-600" />
            </div>
          </div>
        </div>

        <div className="card card-hover p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Monthly Income
              </p>
              <p className="mt-2 text-2xl font-bold tracking-tight text-emerald-700 tabular-nums truncate">
                {loadingStats ? "—" : formatCurrency(monthlyIncome, currency)}
              </p>
              <p className="mt-1 text-xs text-slate-500 truncate">{periodLabel}</p>
            </div>
            <div className="h-11 w-11 rounded-xl bg-emerald-50 flex items-center justify-center shrink-0">
              <TrendingUp className="h-5 w-5 text-emerald-600" />
            </div>
          </div>
        </div>

        <div className="card card-hover p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Monthly Expenses
              </p>
              <p className="mt-2 text-2xl font-bold tracking-tight text-red-600 tabular-nums truncate">
                {loadingStats ? "—" : formatCurrency(monthlyExpenses, currency)}
              </p>
              <p className="mt-1 text-xs text-slate-500 truncate">{periodLabel}</p>
            </div>
            <div className="h-11 w-11 rounded-xl bg-red-50 flex items-center justify-center shrink-0">
              <TrendingDown className="h-5 w-5 text-red-600" />
            </div>
          </div>
        </div>

        <div className="card card-hover p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Transactions
              </p>
              <p className="mt-2 text-2xl font-bold tracking-tight text-blue-700 tabular-nums">
                {loadingStats ? "—" : stats?.transaction_count ?? 0}
              </p>
              <p className="mt-1 text-xs text-slate-500">Savings rate: {savingsRate}%</p>
            </div>
            <div className="h-11 w-11 rounded-xl bg-blue-50 flex items-center justify-center shrink-0">
              <ReceiptText className="h-5 w-5 text-blue-600" />
            </div>
          </div>
        </div>
      </div>

      {/* Lower Balanced Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Account & Preferences (6 balanced tiles — no orphan slot!) */}
        <div className="card p-5 sm:p-6 lg:col-span-2 min-w-0">
          <div className="flex items-center justify-between gap-3 mb-5">
            <div>
              <h3 className="text-base font-bold text-slate-900">Account & Preferences</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Your personal profile details and regional defaults
              </p>
            </div>
            <Link
              to="/settings"
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 inline-flex items-center gap-1 shrink-0"
            >
              Update
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {accountDetails.map(
              ({ label, value, icon: Icon, iconBg, iconColor, breakAll, tabular }) => (
                <div
                  key={label}
                  className="flex items-center gap-3.5 rounded-xl border border-slate-100 bg-slate-50/70 px-4 py-3.5 hover:bg-slate-50 hover:border-slate-200 transition-colors min-w-0"
                >
                  <div
                    className={`h-10 w-10 rounded-xl ${iconBg} flex items-center justify-center shrink-0`}
                  >
                    <Icon className={`h-4.5 w-4.5 ${iconColor}`} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                      {label}
                    </p>
                    <p
                      className={`mt-0.5 text-sm font-semibold text-slate-800 leading-snug ${
                        breakAll ? "break-all" : "truncate"
                      } ${tabular ? "tabular-nums" : ""}`}
                    >
                      {value}
                    </p>
                  </div>
                </div>
              )
            )}
          </div>
        </div>

        {/* Right Column: Savings Goal + Quick Actions */}
        <div className="space-y-6 min-w-0">
          {/* Monthly Savings Goal Card */}
          <div className="card p-5 sm:p-6">
            <div className="flex items-center justify-between gap-2 mb-3">
              <h3 className="text-base font-bold text-slate-900">Savings Goal</h3>
              <span className="inline-flex items-center rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700 tabular-nums">
                {savingsGoal > 0 ? `${goalProgress.toFixed(0)}%` : "Unset"}
              </span>
            </div>

            {savingsGoal > 0 ? (
              <div className="space-y-3">
                <div className="flex items-baseline justify-between gap-2 text-sm">
                  <span className="font-bold text-slate-900 tabular-nums">
                    {formatCurrency(monthlySavings, currency)}
                  </span>
                  <span className="text-xs text-slate-500 tabular-nums">
                    of {formatCurrency(savingsGoal, currency)}
                  </span>
                </div>
                <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      goalProgress >= 100
                        ? "bg-emerald-500"
                        : "bg-gradient-to-r from-indigo-500 to-blue-500"
                    }`}
                    style={{ width: `${goalProgress}%` }}
                  />
                </div>
                <p className="text-xs text-slate-500 leading-relaxed">
                  {monthlySavings >= savingsGoal
                    ? "Awesome work — you hit your monthly savings target!"
                    : `Save ${formatCurrency(
                        savingsGoal - Math.max(monthlySavings, 0),
                        currency
                      )} more to reach your goal for ${periodLabel}.`}
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-xs text-slate-500 leading-relaxed">
                  Set a monthly savings goal in Settings to track your progress right on your profile.
                </p>
                <Link to="/settings" className="btn-secondary w-full justify-center py-2 text-xs">
                  <PiggyBank className="h-4 w-4 text-indigo-600" />
                  Set Savings Goal
                </Link>
              </div>
            )}
          </div>

          {/* Quick Account Actions */}
          <div className="card p-5 sm:p-6 space-y-2">
            <h3 className="text-base font-bold text-slate-900 mb-3">Quick Actions</h3>
            {[
              { to: "/budgets", label: "Manage Budgets", icon: PiggyBank },
              { to: "/reports", label: "Download Reports", icon: FileBarChart2 },
              { to: "/settings", label: "Change Password", icon: KeyRound },
            ].map(({ to, label, icon: Icon }) => (
              <Link
                key={label}
                to={to}
                className="flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 hover:text-indigo-600 transition-colors"
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="h-4 w-4 text-slate-400" />
                  {label}
                </span>
                <ArrowRight className="h-4 w-4 text-slate-300" />
              </Link>
            ))}

            <div className="pt-2 mt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={handleLogout}
                className="w-full flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-red-600 hover:bg-red-50 transition-colors"
              >
                <LogOut className="h-4 w-4" />
                Sign Out
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
