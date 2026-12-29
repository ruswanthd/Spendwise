import { useEffect, useState } from "react";
import { ArrowDownLeft, ArrowUpRight, Loader2 } from "lucide-react";
import { categoriesAPI, transactionsAPI } from "../services/api";
import { getErrorMessage, getTodayISO } from "../utils/format";
import { useToast } from "../context/ToastContext";
import { Modal } from "./UIStates";

export function TransactionForm({
  initialType = "expense",
  editingTransaction = null,
  onSuccess,
  onCancel,
}) {
  const toast = useToast();
  const [txType, setTxType] = useState(editingTransaction?.transaction_type || initialType);
  const [title, setTitle] = useState(editingTransaction?.title || "");
  const [amount, setAmount] = useState(
    editingTransaction ? String(editingTransaction.amount) : ""
  );
  const [categoryId, setCategoryId] = useState(
    editingTransaction ? String(editingTransaction.category_id) : ""
  );
  const [transactionDate, setTransactionDate] = useState(
    editingTransaction?.transaction_date || getTodayISO()
  );
  const [description, setDescription] = useState(editingTransaction?.description || "");
  const [categories, setCategories] = useState([]);
  const [loadingCats, setLoadingCats] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState({});

  useEffect(() => {
    let active = true;
    setLoadingCats(true);
    categoriesAPI
      .list(txType)
      .then(({ data }) => {
        if (!active) return;
        setCategories(data);
        setCategoryId((prev) => {
          if (prev && data.some((c) => String(c.id) === String(prev))) return prev;
          return data[0] ? String(data[0].id) : "";
        });
      })
      .catch((err) => {
        if (active) toast.error(getErrorMessage(err, "Failed to load categories."));
      })
      .finally(() => {
        if (active) setLoadingCats(false);
      });
    return () => {
      active = false;
    };
  }, [txType, toast]);

  const validate = () => {
    const next = {};
    if (!title.trim()) next.title = "Transaction title is required.";
    const parsedAmount = Number(amount);
    if (!amount || Number.isNaN(parsedAmount) || parsedAmount <= 0) {
      next.amount = "Enter a valid positive amount.";
    }
    if (!categoryId) next.category_id = "Please select a category.";
    if (!transactionDate) next.transaction_date = "Please choose a date.";
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;

    setSubmitting(true);
    try {
      const payload = {
        title: title.trim(),
        amount: Number(amount).toFixed(2),
        transaction_type: txType,
        category_id: Number(categoryId),
        transaction_date: transactionDate,
        description: description.trim() || null,
      };

      if (editingTransaction) {
        const { data } = await transactionsAPI.update(editingTransaction.id, payload);
        toast.success("Transaction updated successfully.");
        onSuccess?.(data);
      } else {
        const { data } = await transactionsAPI.create(payload);
        toast.success(
          txType === "income" ? "Income added successfully." : "Expense added successfully."
        );
        onSuccess?.(data);
      }
    } catch (err) {
      toast.error(getErrorMessage(err, "Could not save transaction."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      {/* Type toggle */}
      <div>
        <span className="label-text">Transaction Type</span>
        <div className="grid grid-cols-2 gap-2.5 p-1 bg-slate-100 rounded-xl">
          <button
            type="button"
            onClick={() => setTxType("expense")}
            className={`flex items-center justify-center gap-2 rounded-lg py-2.5 text-sm font-semibold transition-all ${
              txType === "expense"
                ? "bg-white text-red-600 shadow-sm ring-1 ring-red-100"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <ArrowUpRight className="h-4 w-4" />
            Expense
          </button>
          <button
            type="button"
            onClick={() => setTxType("income")}
            className={`flex items-center justify-center gap-2 rounded-lg py-2.5 text-sm font-semibold transition-all ${
              txType === "income"
                ? "bg-white text-emerald-600 shadow-sm ring-1 ring-emerald-100"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <ArrowDownLeft className="h-4 w-4" />
            Income
          </button>
        </div>
      </div>

      <div>
        <label htmlFor="tx-title" className="label-text">
          Title
        </label>
        <input
          id="tx-title"
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={txType === "income" ? "e.g., Monthly Salary" : "e.g., Grocery Shopping"}
          className="input-field"
          maxLength={150}
        />
        {errors.title && <p className="mt-1 text-xs text-red-600">{errors.title}</p>}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="tx-amount" className="label-text">
            Amount
          </label>
          <input
            id="tx-amount"
            type="number"
            step="0.01"
            min="0.01"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="0.00"
            className="input-field tabular-nums"
          />
          {errors.amount && <p className="mt-1 text-xs text-red-600">{errors.amount}</p>}
        </div>

        <div>
          <label htmlFor="tx-date" className="label-text">
            Date
          </label>
          <input
            id="tx-date"
            type="date"
            value={transactionDate}
            onChange={(e) => setTransactionDate(e.target.value)}
            className="input-field"
          />
          {errors.transaction_date && (
            <p className="mt-1 text-xs text-red-600">{errors.transaction_date}</p>
          )}
        </div>
      </div>

      <div>
        <label htmlFor="tx-category" className="label-text">
          Category
        </label>
        <select
          id="tx-category"
          value={categoryId}
          onChange={(e) => setCategoryId(e.target.value)}
          className="input-field"
          disabled={loadingCats}
        >
          {loadingCats && <option value="">Loading categories...</option>}
          {!loadingCats &&
            categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
        </select>
        {errors.category_id && <p className="mt-1 text-xs text-red-600">{errors.category_id}</p>}
      </div>

      <div>
        <label htmlFor="tx-description" className="label-text">
          Description <span className="text-slate-400 font-normal">(optional)</span>
        </label>
        <textarea
          id="tx-description"
          rows={3}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Add notes, vendor details, or payment method..."
          className="input-field resize-none"
          maxLength={1000}
        />
      </div>

      <div className="pt-2 flex items-center justify-end gap-3">
        {onCancel && (
          <button type="button" onClick={onCancel} className="btn-secondary" disabled={submitting}>
            Cancel
          </button>
        )}
        <button type="submit" className="btn-primary" disabled={submitting || loadingCats}>
          {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
          {editingTransaction
            ? "Save Changes"
            : txType === "income"
            ? "Add Income"
            : "Add Expense"}
        </button>
      </div>
    </form>
  );
}

export function TransactionModal({
  open,
  onClose,
  initialType = "expense",
  editingTransaction = null,
  onSaved,
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editingTransaction ? "Edit Transaction" : "Add Transaction"}
      subtitle={
        editingTransaction
          ? "Update details and keep your financial records accurate."
          : "Record a new income or expense entry in SpendWise."
      }
    >
      <TransactionForm
        initialType={initialType}
        editingTransaction={editingTransaction}
        onSuccess={(tx) => {
          onSaved?.(tx);
          onClose();
        }}
        onCancel={onClose}
      />
    </Modal>
  );
}
