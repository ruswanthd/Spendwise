import { BarChart3, PiggyBank, ShieldCheck, Volume2, VolumeX, Wallet } from "lucide-react";
import { useSound } from "../context/SoundContext";

export function AuthShell({ title, subtitle, children }) {
  const { soundEnabled, toggleSound } = useSound();
  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-[#F4F6FA] relative">
      {/* Subtle sound toggle in top-right corner */}
      <button
        type="button"
        onClick={toggleSound}
        className="fixed top-4 right-4 z-30 inline-flex items-center gap-1.5 rounded-full bg-white/90 hover:bg-white border border-slate-200 shadow-sm px-3 py-2 text-xs font-semibold text-slate-600 hover:text-indigo-600 transition-colors"
        aria-label={soundEnabled ? "Mute sound effects" : "Enable sound effects"}
        title={soundEnabled ? "Sound effects on" : "Sound effects muted"}
      >
        {soundEnabled ? (
          <Volume2 className="h-4 w-4 text-indigo-600" />
        ) : (
          <VolumeX className="h-4 w-4 text-slate-400" />
        )}
        <span className="hidden sm:inline">{soundEnabled ? "Sound On" : "Muted"}</span>
      </button>
      {/* Left Brand Panel */}
      <div className="hidden lg:flex flex-col justify-between bg-navy-900 text-white p-12 relative overflow-hidden">
        <div className="absolute -top-24 -right-24 h-80 w-80 rounded-full bg-indigo-600/25 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -left-24 h-80 w-80 rounded-full bg-blue-600/20 blur-3xl pointer-events-none" />

        <div className="relative z-10 flex items-center gap-3">
          <div className="h-11 w-11 rounded-2xl bg-gradient-to-br from-indigo-500 to-blue-600 flex items-center justify-center shadow-lg">
            <Wallet className="h-6 w-6 text-white" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight leading-none">SpendWise</h1>
            <p className="text-xs text-slate-400 mt-1">Take Control of Your Money.</p>
          </div>
        </div>

        <div className="relative z-10 max-w-md space-y-8">
          <div>
            <h2 className="text-4xl font-extrabold tracking-tight leading-tight">
              Clarity for every rupee you earn and spend.
            </h2>
            <p className="mt-4 text-slate-300 text-base leading-relaxed">
              Track income and expenses, monitor monthly budgets, visualize spending trends, and
              export accurate financial reports in one clean workspace.
            </p>
          </div>

          <div className="space-y-4">
            {[
              {
                icon: BarChart3,
                title: "Real-Time Financial Analytics",
                desc: "Interactive charts calculated directly from your database transactions.",
              },
              {
                icon: PiggyBank,
                title: "Smart Monthly Budgets",
                desc: "Set overall and category limits with instant near-limit warnings.",
              },
              {
                icon: ShieldCheck,
                title: "Private & Secure by Design",
                desc: "Strict user isolation, bcrypt hashing, and HttpOnly cookie sessions.",
              },
            ].map(({ icon: Icon, title: itemTitle, desc }) => (
              <div key={itemTitle} className="flex items-start gap-3.5">
                <div className="h-9 w-9 rounded-xl bg-white/10 flex items-center justify-center shrink-0 mt-0.5">
                  <Icon className="h-4.5 w-4.5 text-indigo-300" />
                </div>
                <div>
                  <p className="font-semibold text-sm text-white">{itemTitle}</p>
                  <p className="text-xs text-slate-400 mt-0.5">{desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <p className="relative z-10 text-xs text-slate-500">
          SpendWise · Built for INR (₹) · Asia/Kolkata
        </p>
      </div>

      {/* Right Form Panel */}
      <div className="flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md">
          <div className="lg:hidden flex items-center gap-2.5 mb-8 justify-center">
            <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-indigo-600 to-blue-600 flex items-center justify-center shadow-md">
              <Wallet className="h-5 w-5 text-white" />
            </div>
            <div>
              <p className="font-bold text-lg text-slate-900 leading-none">SpendWise</p>
              <p className="text-xs text-slate-500 mt-1">Take Control of Your Money.</p>
            </div>
          </div>

          <div className="card p-7 sm:p-8">
            <div className="mb-6">
              <h2 className="text-2xl font-bold text-slate-900 tracking-tight">{title}</h2>
              {subtitle && <p className="mt-1.5 text-sm text-slate-500">{subtitle}</p>}
            </div>
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}
