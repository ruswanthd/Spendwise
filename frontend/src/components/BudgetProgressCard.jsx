import { AlertTriangle, CheckCircle2, Pencil, Trash2 } from "lucide-react";
import { formatCurrency } from "../utils/format";
import { CategoryBadge } from "./CategoryIcon";

export function BudgetProgressCard({ budget, currency = "INR", onEdit, onDelete }) {
  const pct = Number(budget.percentage || 0);
  const clampedWidth = Math.min(Math.max(pct, 0), 100);
  const isExceeded = budget.status === "exceeded";
  const isWarning = budget.status === "warning";

  const barColor = isExceeded
    ? "bg-red-500"
    : isWarning
    ? "bg-amber-500"
    : "bg-gradient-to-r from-indigo-500 to-blue-500";

  const statusBadge = isExceeded ? (
    <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-semibold text-red-700">
      <AlertTriangle className="h-3.5 w-3.5" />
      Exceeded
    </span>
  ) : isWarning ? (
    <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-700">
      <AlertTriangle className="h-3.5 w-3.5" />
      Near Limit
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
      <CheckCircle2 className="h-3.5 w-3.5" />
      On Track
    </span>
  );

  return (
    <div className="card card-hover p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          {budget.is_overall ? (
            <div className="h-10 w-10 rounded-xl bg-indigo-50 flex items-center justify-center shrink-0">
              <span className="text-indigo-600 font-bold text-sm">ALL</span>
            </div>
          ) : (
            <CategoryBadge category={budget.category} />
          )}
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-slate-900 truncate">
              {budget.is_overall ? "Overall Monthly Budget" : budget.category?.name}
            </h3>
            <p className="text-xs text-slate-500">
              Limit: <span className="tabular-nums font-medium">{formatCurrency(budget.amount, currency)}</span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {statusBadge}
          {(onEdit || onDelete) && (
            <div className="flex items-center ml-1">
              {onEdit && (
                <button
                  type="button"
                  onClick={() => onEdit(budget)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 transition-colors"
                  aria-label="Edit budget"
                >
                  <Pencil className="h-4 w-4" />
                </button>
              )}
              {onDelete && (
                <button
                  type="button"
                  onClick={() => onDelete(budget)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                  aria-label="Delete budget"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="mt-4">
        <div className="flex items-center justify-between text-xs font-medium mb-1.5">
          <span className="text-slate-600">
            Spent: <span className="text-slate-900 font-semibold tabular-nums">{formatCurrency(budget.spent, currency)}</span>
          </span>
          <span className={`tabular-nums font-bold ${isExceeded ? "text-red-600" : isWarning ? "text-amber-600" : "text-indigo-600"}`}>
            {pct.toFixed(1)}%
          </span>
        </div>
        <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-500 ${barColor}`}
            style={{ width: `${clampedWidth}%` }}
          />
        </div>
        <p className="mt-2 text-xs text-slate-500">
          {Number(budget.remaining) >= 0 ? (
            <>
              <span className="font-semibold text-emerald-700 tabular-nums">
                {formatCurrency(budget.remaining, currency)}
              </span>{" "}
              remaining this month
            </>
          ) : (
            <>
              Exceeded by{" "}
              <span className="font-semibold text-red-600 tabular-nums">
                {formatCurrency(Math.abs(Number(budget.remaining)), currency)}
              </span>
            </>
          )}
        </p>
      </div>
    </div>
  );
}
