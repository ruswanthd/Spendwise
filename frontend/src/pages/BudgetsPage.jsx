import { useCallback, useEffect, useState } from "react";
import { Loader2, PiggyBank, Plus } from "lucide-react";
import { budgetsAPI, categoriesAPI } from "../services/api";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { formatCurrency, getErrorMessage, getMonthName, getTodayISO } from "../utils/format";
import { BudgetProgressCard } from "../components/BudgetProgressCard";
import {
  ConfirmDialog,
  EmptyState,
  ErrorState,
  LoadingSpinner,
  Modal,
} from "../components/UIStates";

export default function BudgetsPage() {
  const { currency } = useAuth();
  const toast = useToast();

  const todayParts = getTodayISO().split("-").map(Number);
  const [month, setMonth] = useState(todayParts[1]);
  const [year, setYear] = useState(todayParts[0]);
  const [data, setData] = useState(null);
  const [expenseCats, setExpenseCats] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [scope, setScope] = useState("overall");
  const [categoryId, setCategoryId] = useState("");
  const [amount, setAmount] = useState("");
  const [saving, setSaving] = useState(false);
  const [deletingBudget, setDeletingBudget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    categoriesAPI
      .list("expense")
      .then(({ data: cats }) => {
        setExpenseCats(cats);
        if (cats[0]) setCategoryId(String(cats[0].id));
      })
      .catch(() => {});
  }, []);

  const loadBudgets = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const { data: res } = await budgetsAPI.list({ month, year });
      setData(res);
    } catch (err) {
      setError(getErrorMessage(err, "Failed to load budgets."));
    } finally {
      setLoading(false);
    }
  }, [month, year]);

  useEffect(() => {
    loadBudgets();
  }, [loadBudgets]);

  const openCreate = (defaultScope = "overall") => {
    setEditing(null);
    setScope(defaultScope);
    setAmount("");
    setModalOpen(true);
  };

  const openEdit = (budget) => {
    setEditing(budget);
    setScope(budget.is_overall ? "overall" : "category");
    setCategoryId(budget.category_id ? String(budget.category_id) : "");
    setAmount(String(budget.amount));
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const num = Number(amount);
    if (!amount || Number.isNaN(num) || num <= 0) {
      toast.error("Please enter a valid positive budget amount.");
      return;
    }

    setSaving(true);
    try {
      if (editing) {
        await budgetsAPI.update(editing.id, { amount: num.toFixed(2) });
        toast.success("Budget updated.");
      } else {
        await budgetsAPI.create({
          category_id: scope === "overall" ? null : Number(categoryId),
          amount: num.toFixed(2),
          month,
          year,
        });
        toast.success("Budget created.");
      }
      setModalOpen(false);
      loadBudgets();
    } catch (err) {
      toast.error(getErrorMessage(err, "Could not save budget."));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deletingBudget) return;
    setDeleting(true);
    try {
      await budgetsAPI.remove(deletingBudget.id);
      toast.success("Budget deleted.");
      setDeletingBudget(null);
      loadBudgets();
    } catch (err) {
      toast.error(getErrorMessage(err, "Could not delete budget."));
    } finally {
      setDeleting(false);
    }
  };

  const years = Array.from({ length: 6 }, (_, i) => todayParts[0] - 2 + i);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 tracking-tight">Monthly Budgets</h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Set overall and category spending limits with real-time progress tracking.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={month}
            onChange={(e) => setMonth(Number(e.target.value))}
            className="input-field w-auto py-2"
            aria-label="Budget month"
          >
            {Array.from({ length: 12 }, (_, idx) => (
              <option key={idx + 1} value={idx + 1}>
                {getMonthName(idx + 1)}
              </option>
            ))}
          </select>
          <select
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            className="input-field w-auto py-2"
            aria-label="Budget year"
          >
            {years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
          <button type="button" onClick={() => openCreate(data?.overall_budget ? "category" : "overall")} className="btn-primary">
            <Plus className="h-4 w-4" />
            Add Budget
          </button>
        </div>
      </div>

      {loading ? (
        <LoadingSpinner label="Calculating budget usage..." />
      ) : error ? (
        <ErrorState message={error} onRetry={loadBudgets} />
      ) : (
        <div className="space-y-6">
          {/* Quick stats */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="card p-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Actual Expenses ({getMonthName(month)})
              </p>
              <p className="mt-2 text-2xl font-bold text-red-600 tabular-nums">
                {formatCurrency(data?.total_month_expenses, currency)}
              </p>
            </div>
            <div className="card p-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Overall Monthly Limit
              </p>
              <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
                {data?.overall_budget
                  ? formatCurrency(data.overall_budget.amount, currency)
                  : "Not set"}
              </p>
            </div>
            <div className="card p-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Sum of Category Budgets
              </p>
              <p className="mt-2 text-2xl font-bold text-indigo-600 tabular-nums">
                {formatCurrency(data?.total_allocated_categories, currency)}
              </p>
            </div>
          </div>

          {/* Overall Budget */}
          <div>
            <h3 className="text-base font-bold text-slate-900 mb-3">Overall Monthly Budget</h3>
            {data?.overall_budget ? (
              <div className="max-w-xl">
                <BudgetProgressCard
                  budget={data.overall_budget}
                  currency={currency}
                  onEdit={openEdit}
                  onDelete={setDeletingBudget}
                />
              </div>
            ) : (
              <div className="card p-6">
                <EmptyState
                  icon={PiggyBank}
                  title={`No overall budget for ${getMonthName(month)} ${year}`}
                  description="Create an overall cap to monitor total monthly spending in one progress bar."
                  action={
                    <button type="button" onClick={() => openCreate("overall")} className="btn-primary">
                      Set Overall Budget
                    </button>
                  }
                />
              </div>
            )}
          </div>

          {/* Category Budgets */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-base font-bold text-slate-900">Category Budgets</h3>
              <button
                type="button"
                onClick={() => openCreate("category")}
                className="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
              >
                + Add Category Limit
              </button>
            </div>
            {data?.category_budgets?.length ? (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {data.category_budgets.map((budget) => (
                  <BudgetProgressCard
                    key={budget.id}
                    budget={budget}
                    currency={currency}
                    onEdit={openEdit}
                    onDelete={setDeletingBudget}
                  />
                ))}
              </div>
            ) : (
              <div className="card">
                <EmptyState
                  icon={PiggyBank}
                  title="No category budgets yet"
                  description="Set individual limits for Food, Rent, Shopping, or Travel to stay on track."
                  action={
                    <button type="button" onClick={() => openCreate("category")} className="btn-secondary">
                      Add Category Budget
                    </button>
                  }
                />
              </div>
            )}
          </div>
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? "Edit Budget Limit" : `New Budget · ${getMonthName(month)} ${year}`}
      >
        <form onSubmit={handleSave} className="space-y-4">
          {!editing && (
            <>
              <div>
                <span className="label-text">Budget Scope</span>
                <div className="grid grid-cols-2 gap-2.5 p-1 bg-slate-100 rounded-xl">
                  <button
                    type="button"
                    onClick={() => setScope("overall")}
                    className={`py-2 rounded-lg text-sm font-semibold transition-all ${
                      scope === "overall" ? "bg-white text-indigo-600 shadow-sm" : "text-slate-600"
                    }`}
                  >
                    Overall Monthly
                  </button>
                  <button
                    type="button"
                    onClick={() => setScope("category")}
                    className={`py-2 rounded-lg text-sm font-semibold transition-all ${
                      scope === "category" ? "bg-white text-indigo-600 shadow-sm" : "text-slate-600"
                    }`}
                  >
                    Specific Category
                  </button>
                </div>
              </div>

              {scope === "category" && (
                <div>
                  <label htmlFor="budget-category" className="label-text">
                    Expense Category
                  </label>
                  <select
                    id="budget-category"
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                    className="input-field"
                    required
                  >
                    {expenseCats.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </>
          )}

          <div>
            <label htmlFor="budget-amount" className="label-text">
              Monthly Spending Limit ({currency})
            </label>
            <input
              id="budget-amount"
              type="number"
              step="0.01"
              min="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="e.g., 15000.00"
              className="input-field tabular-nums"
              required
            />
          </div>

          <div className="pt-2 flex justify-end gap-3">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" className="btn-primary" disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {editing ? "Save Changes" : "Create Budget"}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deletingBudget)}
        title="Delete Budget"
        message={`Remove the ${
          deletingBudget?.is_overall ? "overall monthly" : deletingBudget?.category?.name
        } budget for ${getMonthName(month)} ${year}?`}
        confirmLabel="Delete Budget"
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeletingBudget(null)}
      />
    </div>
  );
}
