import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Calendar, Globe, Mail, PiggyBank, Settings, Wallet } from "lucide-react";
import { dashboardAPI } from "../services/api";
import { useAuth } from "../context/AuthContext";
import { formatCurrency, formatDate } from "../utils/format";

export default function ProfilePage() {
  const { user, currency } = useAuth();
  const [stats, setStats] = useState(null);

  useEffect(() => {
    dashboardAPI
      .summary()
      .then(({ data }) => setStats(data))
      .catch(() => {});
  }, []);

  const initials = (user?.full_name || "U")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join("");

  return (
    <div className="max-w-3xl space-y-6">
      <div className="card overflow-hidden">
        <div className="h-28 bg-gradient-to-r from-navy-900 via-indigo-900 to-blue-800" />
        <div className="px-6 pb-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 -mt-12 mb-5">
            <div className="flex items-end gap-4">
              <div className="h-24 w-24 rounded-2xl bg-gradient-to-br from-indigo-600 to-blue-600 ring-4 ring-white flex items-center justify-center text-white text-2xl font-bold shadow-lg">
                {initials}
              </div>
              <div className="pb-1">
                <h2 className="text-2xl font-bold text-slate-900">{user?.full_name}</h2>
                <p className="text-sm text-slate-500">{user?.email}</p>
              </div>
            </div>
            <Link to="/settings" className="btn-secondary">
              <Settings className="h-4 w-4" />
              Edit Profile
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-slate-100">
            <div className="flex items-center gap-3 text-sm">
              <Mail className="h-4 w-4 text-slate-400" />
              <div>
                <p className="text-xs text-slate-400">Email</p>
                <p className="font-medium text-slate-800">{user?.email}</p>
              </div>
            </div>
            <div className="flex items-center gap-3 text-sm">
              <Wallet className="h-4 w-4 text-slate-400" />
              <div>
                <p className="text-xs text-slate-400">Default Currency</p>
                <p className="font-medium text-slate-800">{currency}</p>
              </div>
            </div>
            <div className="flex items-center gap-3 text-sm">
              <Globe className="h-4 w-4 text-slate-400" />
              <div>
                <p className="text-xs text-slate-400">Timezone</p>
                <p className="font-medium text-slate-800">{user?.timezone || "Asia/Kolkata"}</p>
              </div>
            </div>
            <div className="flex items-center gap-3 text-sm">
              <Calendar className="h-4 w-4 text-slate-400" />
              <div>
                <p className="text-xs text-slate-400">Member Since</p>
                <p className="font-medium text-slate-800">{formatDate(user?.created_at)}</p>
              </div>
            </div>
            <div className="flex items-center gap-3 text-sm">
              <PiggyBank className="h-4 w-4 text-slate-400" />
              <div>
                <p className="text-xs text-slate-400">Monthly Savings Goal</p>
                <p className="font-medium text-slate-800 tabular-nums">
                  {user?.monthly_savings_goal
                    ? formatCurrency(user.monthly_savings_goal, currency)
                    : "Not set"}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {stats && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="card p-5">
            <p className="text-xs font-semibold uppercase text-slate-400">Current Balance</p>
            <p className="mt-1.5 text-xl font-bold text-slate-900 tabular-nums">
              {formatCurrency(stats.total_balance, currency)}
            </p>
          </div>
          <div className="card p-5">
            <p className="text-xs font-semibold uppercase text-slate-400">Total Transactions</p>
            <p className="mt-1.5 text-xl font-bold text-indigo-600 tabular-nums">
              {stats.transaction_count}
            </p>
          </div>
          <div className="card p-5">
            <p className="text-xs font-semibold uppercase text-slate-400">This Month Savings</p>
            <p className="mt-1.5 text-xl font-bold text-emerald-600 tabular-nums">
              {formatCurrency(stats.monthly_savings, currency)}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
