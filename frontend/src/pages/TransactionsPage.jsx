import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowDownLeft,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Eye,
  Pencil,
  Plus,
  ReceiptText,
  RotateCcw,
  Search,
  Trash2,
  UploadCloud,
} from "lucide-react";
import { categoriesAPI, transactionsAPI } from "../services/api";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { formatCurrency, formatDate, getErrorMessage } from "../utils/format";
import { CategoryBadge } from "../components/CategoryIcon";
import { TransactionModal } from "../components/TransactionModal";
import {
  ConfirmDialog,
  EmptyState,
  ErrorState,
  LoadingSpinner,
  Modal,
} from "../components/UIStates";

export default function TransactionsPage() {
  const { currency } = useAuth();
  const toast = useToast();

  const [items, setItems] = useState([]);
  const [categories, setCategories] = useState([]);
  const [meta, setMeta] = useState({
    total: 0,
    page: 1,
    total_pages: 1,
    total_income: "0.00",
    total_expenses: "0.00",
  });

  const [filters, setFilters] = useState({
    search: "",
    transaction_type: "",
    category_id: "",
    start_date: "",
    end_date: "",
    sort: "newest",
    page: 1,
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState(null);
  const [viewingTx, setViewingTx] = useState(null);
  const [deletingTx, setDeletingTx] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    categoriesAPI
      .list()
      .then(({ data }) => setCategories(data))
      .catch(() => {});
  }, []);

  const fetchTransactions = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = {
        sort: filters.sort,
        page: filters.page,
        page_size: 12,
      };
      if (filters.search.trim()) params.search = filters.search.trim();
      if (filters.transaction_type) params.transaction_type = filters.transaction_type;
      if (filters.category_id) params.category_id = Number(filters.category_id);
      if (filters.start_date) params.start_date = filters.start_date;
      if (filters.end_date) params.end_date = filters.end_date;

      const { data } = await transactionsAPI.list(params);
      setItems(data.items);
      setMeta({
        total: data.total,
        page: data.page,
        total_pages: data.total_pages,
        total_income: data.total_income,
        total_expenses: data.total_expenses,
      });
    } catch (err) {
      setError(getErrorMessage(err, "Failed to load transactions."));
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    const timer = setTimeout(fetchTransactions, filters.search ? 250 : 0);
    return () => clearTimeout(timer);
  }, [fetchTransactions, filters.search]);

  const updateFilter = (key, value) => {
    setFilters((prev) => ({
      ...prev,
      [key]: value,
      page: key === "page" ? value : 1,
    }));
  };

  const resetFilters = () => {
    setFilters({
      search: "",
      transaction_type: "",
      category_id: "",
      start_date: "",
      end_date: "",
      sort: "newest",
      page: 1,
    });
  };

  const handleConfirmDelete = async () => {
    if (!deletingTx) return;
    setDeleting(true);
    try {
      await transactionsAPI.remove(deletingTx.id);
      toast.success("Transaction deleted.");
      setDeletingTx(null);
      fetchTransactions();
    } catch (err) {
      toast.error(getErrorMessage(err, "Could not delete transaction."));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 tracking-tight">Transactions</h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Search, filter, edit, and manage all your income and expense entries.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Link to="/import" className="btn-secondary">
            <UploadCloud className="h-4 w-4" />
            Import Statement
          </Link>
          <button
            type="button"
            onClick={() => {
              setEditingTx(null);
              setModalOpen(true);
            }}
            className="btn-primary"
          >
            <Plus className="h-4 w-4" />
            Add Transaction
          </button>
        </div>
      </div>

      {/* Filtered Totals Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="card p-4 flex items-center justify-between">
          <span className="text-sm font-medium text-slate-500">Matching Entries</span>
          <span className="text-lg font-bold text-slate-900 tabular-nums">{meta.total}</span>
        </div>
        <div className="card p-4 flex items-center justify-between">
          <span className="text-sm font-medium text-slate-500">Filtered Income</span>
          <span className="text-lg font-bold text-emerald-600 tabular-nums">
            {formatCurrency(meta.total_income, currency)}
          </span>
        </div>
        <div className="card p-4 flex items-center justify-between">
          <span className="text-sm font-medium text-slate-500">Filtered Expenses</span>
          <span className="text-lg font-bold text-red-600 tabular-nums">
            {formatCurrency(meta.total_expenses, currency)}
          </span>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="card p-4 sm:p-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <div className="relative sm:col-span-2">
            <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={filters.search}
              onChange={(e) => updateFilter("search", e.target.value)}
              placeholder="Search title or notes..."
              className="input-field pl-10"
            />
          </div>

          <select
            value={filters.transaction_type}
            onChange={(e) => updateFilter("transaction_type", e.target.value)}
            className="input-field"
            aria-label="Filter by type"
          >
            <option value="">All Types</option>
            <option value="income">Income</option>
            <option value="expense">Expense</option>
          </select>

          <select
            value={filters.category_id}
            onChange={(e) => updateFilter("category_id", e.target.value)}
            className="input-field"
            aria-label="Filter by category"
          >
            <option value="">All Categories</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name} ({cat.category_type})
              </option>
            ))}
          </select>

          <input
            type="date"
            value={filters.start_date}
            onChange={(e) => updateFilter("start_date", e.target.value)}
            className="input-field"
            aria-label="Start date"
          />

          <input
            type="date"
            value={filters.end_date}
            onChange={(e) => updateFilter("end_date", e.target.value)}
            className="input-field"
            aria-label="End date"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex items-center gap-2 text-sm">
            <span className="text-slate-500">Sort:</span>
            <select
              value={filters.sort}
              onChange={(e) => updateFilter("sort", e.target.value)}
              className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            >
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
            </select>
          </div>
          <button type="button" onClick={resetFilters} className="btn-secondary py-1.5 px-3 text-xs">
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Filters
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="card overflow-hidden">
        {loading ? (
          <LoadingSpinner label="Loading transactions..." />
        ) : error ? (
          <ErrorState message={error} onRetry={fetchTransactions} />
        ) : items.length === 0 ? (
          <EmptyState
            icon={ReceiptText}
            title="No transactions found"
            description="Try adjusting your filters or add a new transaction."
            action={
              <button
                type="button"
                onClick={() => {
                  setEditingTx(null);
                  setModalOpen(true);
                }}
                className="btn-primary"
              >
                <Plus className="h-4 w-4" />
                Add Transaction
              </button>
            }
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 border-b border-slate-200/80">
                  <tr className="text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                    <th className="py-3.5 px-5">Transaction</th>
                    <th className="py-3.5 px-4 hidden md:table-cell">Category</th>
                    <th className="py-3.5 px-4 hidden sm:table-cell">Type</th>
                    <th className="py-3.5 px-4 hidden lg:table-cell">Date</th>
                    <th className="py-3.5 px-4 text-right">Amount</th>
                    <th className="py-3.5 px-5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.map((tx) => {
                    const isIncome = tx.transaction_type === "income";
                    return (
                      <tr key={tx.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3.5 px-5">
                          <div className="flex items-center gap-3 min-w-0">
                            <CategoryBadge category={tx.category} size="sm" />
                            <div className="min-w-0">
                              <p className="font-semibold text-slate-900 truncate max-w-[160px] sm:max-w-[240px]">
                                {tx.title}
                              </p>
                              <p className="text-xs text-slate-500 lg:hidden">
                                {formatDate(tx.transaction_date)}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5 px-4 hidden md:table-cell text-slate-600">
                          {tx.category?.name}
                        </td>
                        <td className="py-3.5 px-4 hidden sm:table-cell">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                              isIncome
                                ? "bg-emerald-50 text-emerald-700"
                                : "bg-red-50 text-red-700"
                            }`}
                          >
                            {isIncome ? (
                              <ArrowDownLeft className="h-3 w-3" />
                            ) : (
                              <ArrowUpRight className="h-3 w-3" />
                            )}
                            {isIncome ? "Income" : "Expense"}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 hidden lg:table-cell text-slate-500 whitespace-nowrap">
                          {formatDate(tx.transaction_date)}
                        </td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <span
                            className={`font-bold tabular-nums ${
                              isIncome ? "text-emerald-600" : "text-red-600"
                            }`}
                          >
                            {isIncome ? "+" : "-"}
                            {formatCurrency(tx.amount, currency)}
                          </span>
                        </td>
                        <td className="py-3.5 px-5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => setViewingTx(tx)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                              aria-label="View details"
                            >
                              <Eye className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingTx(tx);
                                setModalOpen(true);
                              }}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-indigo-50"
                              aria-label="Edit transaction"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeletingTx(tx)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50"
                              aria-label="Delete transaction"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-5 py-4 border-t border-slate-100 bg-slate-50/40">
              <p className="text-xs text-slate-500">
                Page <span className="font-semibold text-slate-700">{meta.page}</span> of{" "}
                <span className="font-semibold text-slate-700">{meta.total_pages}</span> ({meta.total}{" "}
                records)
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={meta.page <= 1}
                  onClick={() => updateFilter("page", meta.page - 1)}
                  className="btn-secondary py-1.5 px-3 text-xs"
                >
                  <ChevronLeft className="h-4 w-4" />
                  Previous
                </button>
                <button
                  type="button"
                  disabled={meta.page >= meta.total_pages}
                  onClick={() => updateFilter("page", meta.page + 1)}
                  className="btn-secondary py-1.5 px-3 text-xs"
                >
                  Next
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Add/Edit Modal */}
      <TransactionModal
        open={modalOpen}
        editingTransaction={editingTx}
        onClose={() => setModalOpen(false)}
        onSaved={fetchTransactions}
      />

      {/* Details Modal */}
      <Modal
        open={Boolean(viewingTx)}
        onClose={() => setViewingTx(null)}
        title="Transaction Details"
        maxWidth="max-w-md"
      >
        {viewingTx && (
          <div className="space-y-4 text-sm">
            <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
              <CategoryBadge category={viewingTx.category} />
              <div>
                <p className="font-bold text-slate-900 text-base">{viewingTx.title}</p>
                <p className="text-xs text-slate-500">{viewingTx.category?.name}</p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <p className="text-xs text-slate-400 uppercase font-semibold">Amount</p>
                <p
                  className={`mt-0.5 text-lg font-bold tabular-nums ${
                    viewingTx.transaction_type === "income" ? "text-emerald-600" : "text-red-600"
                  }`}
                >
                  {formatCurrency(viewingTx.amount, currency)}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-400 uppercase font-semibold">Date</p>
                <p className="mt-0.5 font-medium text-slate-800">
                  {formatDate(viewingTx.transaction_date)}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-400 uppercase font-semibold">Type</p>
                <p className="mt-0.5 font-medium capitalize text-slate-800">
                  {viewingTx.transaction_type}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-400 uppercase font-semibold">Record ID</p>
                <p className="mt-0.5 font-medium text-slate-800">#{viewingTx.id}</p>
              </div>
            </div>
            {viewingTx.description && (
              <div>
                <p className="text-xs text-slate-400 uppercase font-semibold">Notes</p>
                <p className="mt-1 text-slate-700 bg-slate-50 rounded-xl p-3">
                  {viewingTx.description}
                </p>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={Boolean(deletingTx)}
        title="Delete Transaction"
        message={`Are you sure you want to delete "${deletingTx?.title}"? This will immediately update your dashboard totals and budgets.`}
        confirmLabel="Delete Transaction"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeletingTx(null)}
      />
    </div>
  );
}
