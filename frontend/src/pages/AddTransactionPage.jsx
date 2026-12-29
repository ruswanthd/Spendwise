import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { TransactionForm } from "../components/TransactionModal";

export default function AddTransactionPage() {
  const navigate = useNavigate();

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <Link to="/transactions" className="btn-secondary p-2.5">
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <div>
          <h2 className="text-2xl font-bold text-slate-900 tracking-tight">Add Transaction</h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Record a new income or expense entry into your SpendWise ledger.
          </p>
        </div>
      </div>

      <div className="card p-6 sm:p-8">
        <TransactionForm
          onSuccess={() => navigate("/transactions")}
          onCancel={() => navigate(-1)}
        />
      </div>
    </div>
  );
}
