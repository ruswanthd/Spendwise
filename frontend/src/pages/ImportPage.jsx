import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  FileJson,
  FileSpreadsheet,
  Landmark,
  Loader2,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  UploadCloud,
} from "lucide-react";
import { categoriesAPI, importsAPI } from "../services/api";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { formatCurrency, getErrorMessage } from "../utils/format";

const SAMPLE_CSV = `Date,Narration,Withdrawal Amt.,Deposit Amt.
15/12/2026,UPI-SWIGGY-swiggy@icici-UTIB0000123-435678901234-Dinner,549.50,
16/12/2026,UPI-UBER INDIA-uber@axisbank-987654321-Cab ride,280.00,
17/12/2026,NEFT CR-SALARY CREDIT DEC 2026,,65000.00
18/12/2026,UPI-NETFLIX INDIA-netflix@okaxis-123456789-Monthly plan,649.00,
19/12/2026,UPI-BESCOM ELECTRICITY BILL-987654321,1850.00,
`;

export default function ImportPage() {
  const { currency } = useAuth();
  const toast = useToast();
  const fileInputRef = useRef(null);

  const [categories, setCategories] = useState([]);
  const [dragActive, setDragActive] = useState(false);
  const [parsing, setParsing] = useState(false);
  const [committing, setCommitting] = useState(false);
  const [preview, setPreview] = useState(null);
  const [rows, setRows] = useState([]);
  const [showSkipped, setShowSkipped] = useState(false);
  const [importResult, setImportResult] = useState(null);

  useEffect(() => {
    categoriesAPI
      .list()
      .then(({ data }) => setCategories(data))
      .catch(() => {});
  }, []);

  const downloadSampleCsv = () => {
    const blob = new Blob([SAMPLE_CSV], { type: "text/csv;charset=utf-8;" });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", "spendwise_sample_bank_statement.csv");
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  };

  const handleFile = async (file) => {
    if (!file) return;
    setParsing(true);
    setImportResult(null);
    try {
      const { data } = await importsAPI.preview(file);
      setPreview(data);
      setRows(
        data.rows.map((r) => ({
          ...r,
          amount: String(r.amount),
        }))
      );
      if (data.valid_rows === 0) {
        toast.info("No importable transactions found in that file.");
      } else {
        toast.success(`Detected ${data.valid_rows} transaction(s) from ${data.detected_format}.`);
      }
    } catch (err) {
      toast.error(getErrorMessage(err, "Could not parse the uploaded statement."));
    } finally {
      setParsing(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const updateRow = (rowId, field, value) => {
    setRows((prev) =>
      prev.map((row) => {
        if (row.row_id !== rowId) return row;
        const updated = { ...row, [field]: value };
        if (field === "transaction_type") {
          const validCats = categories.filter((c) => c.category_type === value);
          const fallback =
            validCats.find((c) => c.name.toLowerCase() === "other") || validCats[0];
          if (fallback) {
            updated.suggested_category_id = fallback.id;
            updated.suggested_category_name = fallback.name;
          }
        }
        return updated;
      })
    );
  };

  const toggleAll = (checked) => {
    setRows((prev) => prev.map((r) => ({ ...r, selected: checked })));
  };

  const deselectDuplicates = () => {
    setRows((prev) => prev.map((r) => (r.is_duplicate ? { ...r, selected: false } : r)));
  };

  const selectedRows = rows.filter((r) => r.selected);
  const selectedIncome = selectedRows
    .filter((r) => r.transaction_type === "income")
    .reduce((sum, r) => sum + Number(r.amount || 0), 0);
  const selectedExpenses = selectedRows
    .filter((r) => r.transaction_type === "expense")
    .reduce((sum, r) => sum + Number(r.amount || 0), 0);

  const handleCommit = async () => {
    if (selectedRows.length === 0) {
      toast.error("Select at least one transaction to import.");
      return;
    }

    const payload = [];
    for (const r of selectedRows) {
      const amt = Number(r.amount);
      if (!r.title.trim()) {
        toast.error("Every selected transaction must have a title.");
        return;
      }
      if (!amt || Number.isNaN(amt) || amt <= 0) {
        toast.error(`Invalid amount for "${r.title}".`);
        return;
      }
      payload.push({
        title: r.title.trim(),
        description: r.description || null,
        amount: amt.toFixed(2),
        transaction_type: r.transaction_type,
        category_id: Number(r.suggested_category_id),
        transaction_date: r.transaction_date,
      });
    }

    setCommitting(true);
    try {
      const { data } = await importsAPI.commit(payload);
      setImportResult(data);
      setPreview(null);
      setRows([]);
      toast.success(data.message);
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to import transactions."));
    } finally {
      setCommitting(false);
    }
  };

  const resetAll = () => {
    setPreview(null);
    setRows([]);
    setImportResult(null);
    setShowSkipped(false);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
            Import Bank & Google Pay Statements
          </h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Upload your CSV, Excel, or Google Takeout JSON export. Review, auto-categorize, and skip duplicates before saving.
          </p>
        </div>
        <button type="button" onClick={downloadSampleCsv} className="btn-secondary shrink-0">
          <Download className="h-4 w-4" />
          Download Sample CSV
        </button>
      </div>

      {/* Privacy Notice */}
      <div className="flex items-start gap-3 rounded-2xl border border-indigo-100 bg-indigo-50/70 px-4 py-3.5 text-sm text-indigo-900">
        <ShieldCheck className="h-5 w-5 text-indigo-600 shrink-0 mt-0.5" />
        <p>
          <strong>100% private & local:</strong> Files are parsed directly on your SpendWise server and never ask for bank passwords, OTPs, or UPI PINs. Nothing is saved until you click <strong>Import Selected</strong>.
        </p>
      </div>

      {/* Success Banner after import */}
      {importResult && (
        <div className="card p-6 border-emerald-200 bg-emerald-50/60">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="h-6 w-6 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <h3 className="text-base font-bold text-emerald-950">{importResult.message}</h3>
                <p className="text-sm text-emerald-800 mt-1 tabular-nums">
                  Income added: <strong>{formatCurrency(importResult.total_income, currency)}</strong> · Expenses added:{" "}
                  <strong>{formatCurrency(importResult.total_expenses, currency)}</strong>
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <button type="button" onClick={resetAll} className="btn-secondary">
                Import Another
              </button>
              <Link to="/transactions" className="btn-primary">
                View Transactions
              </Link>
              <Link to="/dashboard" className="btn-secondary">
                Open Dashboard
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Upload Dropzone & Format Guide (when not previewing) */}
      {!preview && (
        <>
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragActive(false);
              const file = e.dataTransfer.files?.[0];
              handleFile(file);
            }}
            className={`card border-2 border-dashed p-10 text-center transition-all ${
              dragActive
                ? "border-indigo-500 bg-indigo-50/50 scale-[1.005]"
                : "border-slate-300 hover:border-indigo-400"
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,.xlsx,.xlsm,.json"
              className="hidden"
              onChange={(e) => handleFile(e.target.files?.[0])}
            />

            <div className="h-14 w-14 rounded-2xl bg-indigo-50 flex items-center justify-center mx-auto mb-4">
              {parsing ? (
                <Loader2 className="h-7 w-7 text-indigo-600 animate-spin" />
              ) : (
                <UploadCloud className="h-7 w-7 text-indigo-600" />
              )}
            </div>

            <h3 className="text-lg font-bold text-slate-900">
              {parsing ? "Analyzing your statement..." : "Drop your statement file here"}
            </h3>
            <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">
              Supports Indian bank statements (<strong>.csv</strong>, <strong>.xlsx</strong>) and Google Pay Takeout exports (<strong>.json</strong>) up to 10 MB.
            </p>

            <button
              type="button"
              disabled={parsing}
              onClick={() => fileInputRef.current?.click()}
              className="btn-primary mt-5"
            >
              <UploadCloud className="h-4 w-4" />
              Choose File
            </button>
          </div>

          {/* Supported Sources Guide */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="card p-5 space-y-2">
              <div className="flex items-center gap-2.5 text-indigo-600">
                <Landmark className="h-5 w-5" />
                <h4 className="font-bold text-slate-900 text-sm">Indian Bank CSV / Excel</h4>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                Download your statement from <strong>HDFC, SBI, ICICI, Axis, Kotak, or PNB</strong> net banking as CSV or Excel (<code>.xlsx</code>). SpendWise skips bank header rows and cleans messy UPI narrations automatically.
              </p>
            </div>

            <div className="card p-5 space-y-2">
              <div className="flex items-center gap-2.5 text-blue-600">
                <Smartphone className="h-5 w-5" />
                <h4 className="font-bold text-slate-900 text-sm">Google Pay (Takeout JSON)</h4>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                Visit <strong>takeout.google.com</strong> → select only <strong>Google Pay</strong> → export and upload <code>MyActivity.json</code>. Completed payments, received money, and refunds are parsed automatically.
              </p>
            </div>

            <div className="card p-5 space-y-2">
              <div className="flex items-center gap-2.5 text-emerald-600">
                <FileSpreadsheet className="h-5 w-5" />
                <h4 className="font-bold text-slate-900 text-sm">Smart Auto-Categorization</h4>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                Merchants like Swiggy, Zomato, Uber, Amazon, Netflix, Jio, Airtel, and BESCOM are auto-mapped to your categories. Duplicate entries are automatically detected and unchecked before saving.
              </p>
            </div>
          </div>
        </>
      )}

      {/* Preview & Review Step */}
      {preview && (
        <div className="space-y-4">
          {/* Summary Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="card p-4">
              <p className="text-xs font-semibold uppercase text-slate-400">Detected Format</p>
              <p className="mt-1 text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <FileJson className="h-4 w-4 text-indigo-600 shrink-0" />
                <span className="truncate">{preview.detected_format}</span>
              </p>
              <p className="text-xs text-slate-500 truncate mt-0.5">{preview.filename}</p>
            </div>
            <div className="card p-4">
              <p className="text-xs font-semibold uppercase text-slate-400">Ready to Import</p>
              <p className="mt-1 text-xl font-bold text-emerald-600 tabular-nums">
                {selectedRows.length} / {rows.length}
              </p>
            </div>
            <div className="card p-4">
              <p className="text-xs font-semibold uppercase text-slate-400">Possible Duplicates</p>
              <p className="mt-1 text-xl font-bold text-amber-600 tabular-nums">
                {preview.duplicate_rows}
              </p>
            </div>
            <div className="card p-4">
              <p className="text-xs font-semibold uppercase text-slate-400">Skipped Rows</p>
              <p className="mt-1 text-xl font-bold text-slate-600 tabular-nums">
                {preview.skipped_rows}
              </p>
            </div>
          </div>

          {/* Action Toolbar */}
          <div className="card p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-2.5 text-xs font-semibold">
              <button type="button" onClick={() => toggleAll(true)} className="btn-secondary py-1.5 px-3 text-xs">
                Select All
              </button>
              <button type="button" onClick={deselectDuplicates} className="btn-secondary py-1.5 px-3 text-xs">
                Skip Duplicates
              </button>
              <button type="button" onClick={() => toggleAll(false)} className="btn-secondary py-1.5 px-3 text-xs">
                Clear Selection
              </button>
              <span className="text-slate-500 ml-1 tabular-nums">
                Selected: <span className="text-emerald-600">+{formatCurrency(selectedIncome, currency)}</span>{" "}
                / <span className="text-red-600">-{formatCurrency(selectedExpenses, currency)}</span>
              </span>
            </div>

            <div className="flex items-center gap-2.5">
              <button type="button" onClick={resetAll} className="btn-secondary">
                <RotateCcw className="h-4 w-4" />
                Cancel
              </button>
              <button
                type="button"
                disabled={committing || selectedRows.length === 0}
                onClick={handleCommit}
                className="btn-primary"
              >
                {committing ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Importing...
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-4 w-4" />
                    Import Selected ({selectedRows.length})
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Editable Preview Table */}
          <div className="card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm min-w-[820px]">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase font-semibold text-slate-500">
                  <tr>
                    <th className="py-3 px-4 w-10">
                      <input
                        type="checkbox"
                        checked={rows.length > 0 && selectedRows.length === rows.length}
                        onChange={(e) => toggleAll(e.target.checked)}
                        aria-label="Select all transactions"
                      />
                    </th>
                    <th className="py-3 px-3 text-left">Date</th>
                    <th className="py-3 px-3 text-left">Title & Status</th>
                    <th className="py-3 px-3 text-left">Type</th>
                    <th className="py-3 px-3 text-left">Category</th>
                    <th className="py-3 px-4 text-right">Amount ({currency})</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rows.map((row) => {
                    const typedCats = categories.filter(
                      (c) => c.category_type === row.transaction_type
                    );
                    return (
                      <tr
                        key={row.row_id}
                        className={
                          row.is_duplicate
                            ? "bg-amber-50/50"
                            : row.selected
                            ? "bg-white"
                            : "bg-slate-50/50 opacity-70"
                        }
                      >
                        <td className="py-3 px-4 align-top">
                          <input
                            type="checkbox"
                            checked={row.selected}
                            onChange={(e) => updateRow(row.row_id, "selected", e.target.checked)}
                            aria-label={`Select ${row.title}`}
                          />
                        </td>
                        <td className="py-2.5 px-3 align-top">
                          <input
                            type="date"
                            value={row.transaction_date}
                            onChange={(e) =>
                              updateRow(row.row_id, "transaction_date", e.target.value)
                            }
                            className="input-field py-1.5 px-2 text-xs w-36"
                          />
                        </td>
                        <td className="py-2.5 px-3 align-top space-y-1">
                          <input
                            type="text"
                            value={row.title}
                            onChange={(e) => updateRow(row.row_id, "title", e.target.value)}
                            className="input-field py-1.5 px-2.5 text-xs font-medium"
                          />
                          {row.is_duplicate && (
                            <p className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700">
                              <AlertTriangle className="h-3.5 w-3.5" />
                              {row.duplicate_reason || "Possible duplicate"}
                            </p>
                          )}
                          {row.description && !row.is_duplicate && (
                            <p className="text-[11px] text-slate-400 truncate max-w-xs" title={row.description}>
                              {row.description}
                            </p>
                          )}
                        </td>
                        <td className="py-2.5 px-3 align-top">
                          <select
                            value={row.transaction_type}
                            onChange={(e) =>
                              updateRow(row.row_id, "transaction_type", e.target.value)
                            }
                            className="input-field py-1.5 px-2 text-xs w-28"
                          >
                            <option value="expense">Expense</option>
                            <option value="income">Income</option>
                          </select>
                        </td>
                        <td className="py-2.5 px-3 align-top">
                          <select
                            value={row.suggested_category_id}
                            onChange={(e) =>
                              updateRow(row.row_id, "suggested_category_id", Number(e.target.value))
                            }
                            className="input-field py-1.5 px-2 text-xs w-40"
                          >
                            {typedCats.map((cat) => (
                              <option key={cat.id} value={cat.id}>
                                {cat.name}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-2.5 px-4 align-top text-right">
                          <input
                            type="number"
                            step="0.01"
                            min="0.01"
                            value={row.amount}
                            onChange={(e) => updateRow(row.row_id, "amount", e.target.value)}
                            className={`input-field py-1.5 px-2 text-xs text-right font-bold tabular-nums w-28 ml-auto ${
                              row.transaction_type === "income"
                                ? "text-emerald-700"
                                : "text-red-600"
                            }`}
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Expandable Skipped Details */}
          {preview.skipped_details?.length > 0 && (
            <div className="card overflow-hidden">
              <button
                type="button"
                onClick={() => setShowSkipped((p) => !p)}
                className="w-full px-5 py-3.5 flex items-center justify-between text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                <span>
                  Skipped rows ({preview.skipped_rows}) — failed payments or non-transaction lines
                </span>
                {showSkipped ? (
                  <ChevronUp className="h-4 w-4 text-slate-400" />
                ) : (
                  <ChevronDown className="h-4 w-4 text-slate-400" />
                )}
              </button>
              {showSkipped && (
                <div className="border-t border-slate-100 px-5 py-3 space-y-2 max-h-60 overflow-y-auto text-xs">
                  {preview.skipped_details.map((s, idx) => (
                    <div key={`${s.row_ref}-${idx}`} className="flex items-center justify-between gap-4 text-slate-600">
                      <span className="font-medium text-slate-800 truncate">
                        {s.row_ref}: {s.raw_label}
                      </span>
                      <span className="text-slate-500 shrink-0">{s.reason}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
