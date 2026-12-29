import { Link } from "react-router-dom";
import {
  ArrowRight,
  BarChart3,
  FileBarChart2,
  Lock,
  PiggyBank,
  Play,
  ShieldCheck,
  Sparkles,
  TrendingDown,
  TrendingUp,
  UploadCloud,
  Volume2,
  VolumeX,
  Wallet,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useSound } from "../context/SoundContext";

const FEATURES = [
  {
    icon: BarChart3,
    title: "Real-Time Financial Analytics",
    desc: "Interactive income vs expense charts, category donuts, and savings trends calculated from exact decimal database records.",
    color: "from-indigo-500 to-blue-500",
  },
  {
    icon: UploadCloud,
    title: "Bank & Google Pay Import",
    desc: "Upload HDFC, SBI, ICICI, Axis CSV/Excel statements or Google Takeout JSON with auto-categorization and duplicate detection.",
    color: "from-blue-500 to-cyan-500",
  },
  {
    icon: PiggyBank,
    title: "Smart Monthly Budgets",
    desc: "Set overall and category spending caps with live progress bars and instant near-limit warnings.",
    color: "from-emerald-500 to-teal-500",
  },
  {
    icon: FileBarChart2,
    title: "Reports & Safe CSV Export",
    desc: "Generate monthly or annual printable statements and formula-injection-safe CSV exports anytime.",
    color: "from-violet-500 to-indigo-500",
  },
  {
    icon: ShieldCheck,
    title: "Strict Privacy & Security",
    desc: "Bcrypt hashing, HttpOnly cookie sessions, CSRF protection, and complete per-user database isolation.",
    color: "from-emerald-600 to-blue-600",
  },
  {
    icon: Lock,
    title: "Zero Bank Passwords Needed",
    desc: "SpendWise never asks for your net-banking password, OTP, or UPI PIN. Your finances stay 100% in your control.",
    color: "from-slate-600 to-indigo-600",
  },
];

const PREVIEW_BARS = [
  { label: "Jul", inc: 68, exp: 42 },
  { label: "Aug", inc: 74, exp: 48 },
  { label: "Sep", inc: 72, exp: 40 },
  { label: "Oct", inc: 84, exp: 52 },
  { label: "Nov", inc: 80, exp: 46 },
  { label: "Dec", inc: 95, exp: 49 },
];

export default function LandingPage({ onReplayIntro }) {
  const { isAuthenticated } = useAuth();
  const { soundEnabled, toggleSound, play } = useSound();

  return (
    <div className="min-h-screen bg-[#070B16] text-white overflow-x-hidden relative">
      {/* Ambient Animated Background */}
      <div className="fixed inset-0 bg-cinema-grid opacity-45 pointer-events-none" />
      <div className="fixed -top-32 -left-32 h-96 w-96 rounded-full bg-indigo-600/25 blur-[130px] animate-orb-float pointer-events-none" />
      <div className="fixed top-1/3 -right-32 h-96 w-96 rounded-full bg-blue-600/20 blur-[130px] animate-orb-float-alt pointer-events-none" />
      <div className="fixed bottom-0 left-1/3 h-80 w-80 rounded-full bg-emerald-500/10 blur-[120px] pointer-events-none" />

      {/* Top Glass Navbar */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#070B16]/75 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
          <Link to="/" onClick={() => play("click")} className="flex items-center gap-2.5 shrink-0">
            <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-indigo-500 via-blue-600 to-emerald-500 flex items-center justify-center shadow-lg shadow-indigo-900/40">
              <Wallet className="h-5 w-5 text-white" />
            </div>
            <div>
              <p className="font-extrabold text-base tracking-tight leading-none">
                Spend<span className="text-indigo-400">Wise</span>
              </p>
              <p className="text-[10px] text-slate-400 leading-none mt-1 hidden sm:block">
                Take Control of Your Money
              </p>
            </div>
          </Link>

          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={toggleSound}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/5 hover:bg-white/15 border border-white/10 px-3 py-2 text-xs font-semibold text-slate-200 transition-colors"
              aria-label={soundEnabled ? "Mute sound effects" : "Enable sound effects"}
              title={soundEnabled ? "Sound effects on" : "Sound effects muted"}
            >
              {soundEnabled ? (
                <Volume2 className="h-4 w-4 text-emerald-400" />
              ) : (
                <VolumeX className="h-4 w-4 text-slate-400" />
              )}
              <span className="hidden md:inline">{soundEnabled ? "Sound On" : "Muted"}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                play("whoosh");
                onReplayIntro?.();
              }}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-xl bg-white/5 hover:bg-white/15 border border-white/10 px-3 py-2 text-xs font-semibold text-slate-200 transition-colors"
            >
              <Play className="h-3.5 w-3.5 text-indigo-300" />
              Replay Intro
            </button>

            {isAuthenticated ? (
              <Link
                to="/dashboard"
                onClick={() => play("click")}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-500 hover:to-blue-500 px-4 py-2 text-xs sm:text-sm font-semibold text-white shadow-lg shadow-indigo-900/40 transition-all"
              >
                Dashboard
                <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  onClick={() => play("click")}
                  className="text-xs sm:text-sm font-semibold text-slate-200 hover:text-white px-2.5 sm:px-3 py-2 transition-colors"
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  onClick={() => play("click")}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-500 hover:to-blue-500 px-3.5 sm:px-4 py-2 text-xs sm:text-sm font-semibold text-white shadow-lg shadow-indigo-900/40 transition-all"
                >
                  Get Started
                  <ArrowRight className="h-3.5 w-3.5 hidden sm:inline" />
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <main className="relative z-10">
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-16 sm:pt-20 sm:pb-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            {/* Left Copy */}
            <div className="lg:col-span-6 text-center lg:text-left space-y-6">
              <div className="inline-flex items-center gap-2 rounded-full border border-indigo-400/30 bg-indigo-500/10 px-4 py-1.5 text-xs font-semibold text-indigo-200 animate-fade-in-up">
                <Sparkles className="h-3.5 w-3.5 text-emerald-300" />
                Personal Finance Reimagined · INR (₹)
              </div>

              <h1
                className="text-4xl sm:text-5xl xl:text-6xl font-extrabold tracking-tight leading-[1.08] animate-fade-in-up"
                style={{ animationDelay: "0.08s" }}
              >
                Take Control of{" "}
                <span className="bg-gradient-to-r from-indigo-400 via-blue-400 to-emerald-400 bg-clip-text text-transparent animate-gradient-text">
                  Every Rupee
                </span>{" "}
                You Earn &amp; Spend.
              </h1>

              <p
                className="text-base sm:text-lg text-slate-300 max-w-xl mx-auto lg:mx-0 leading-relaxed animate-fade-in-up"
                style={{ animationDelay: "0.16s" }}
              >
                Track income, expenses, budgets, and savings in one sleek dashboard. Import Indian
                bank CSV/Excel statements or Google Pay Takeout exports in seconds — completely free
                and private.
              </p>

              <div
                className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center lg:justify-start gap-3 pt-2 animate-fade-in-up"
                style={{ animationDelay: "0.24s" }}
              >
                {isAuthenticated ? (
                  <Link
                    to="/dashboard"
                    onClick={() => play("success")}
                    className="inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-500 hover:to-blue-500 px-7 py-3.5 text-sm sm:text-base font-bold text-white shadow-xl shadow-indigo-900/50 transition-all hover:-translate-y-0.5 active:scale-[0.98]"
                  >
                    Open My Dashboard
                    <ArrowRight className="h-4.5 w-4.5" />
                  </Link>
                ) : (
                  <Link
                    to="/register"
                    onClick={() => play("success")}
                    className="inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-500 hover:to-blue-500 px-7 py-3.5 text-sm sm:text-base font-bold text-white shadow-xl shadow-indigo-900/50 transition-all hover:-translate-y-0.5 active:scale-[0.98]"
                  >
                    Create Free Account
                    <ArrowRight className="h-4.5 w-4.5" />
                  </Link>
                )}

                <button
                  type="button"
                  onClick={() => {
                    play("whoosh");
                    onReplayIntro?.();
                  }}
                  className="inline-flex items-center justify-center gap-2 rounded-2xl border border-white/15 bg-white/5 hover:bg-white/10 backdrop-blur-md px-6 py-3.5 text-sm sm:text-base font-semibold text-white transition-all hover:-translate-y-0.5 active:scale-[0.98]"
                >
                  <Play className="h-4 w-4 text-emerald-300" />
                  Watch Title Intro
                </button>
              </div>

              {/* Trust Strip */}
              <div
                className="flex flex-wrap items-center justify-center lg:justify-start gap-x-6 gap-y-2 pt-3 text-xs text-slate-400 animate-fade-in-up"
                style={{ animationDelay: "0.32s" }}
              >
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4 text-emerald-400" />
                  Private per-user accounts
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Wallet className="h-4 w-4 text-indigo-400" />
                  Exact INR decimal math
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <UploadCloud className="h-4 w-4 text-blue-400" />
                  Bank &amp; GPay import
                </span>
              </div>
            </div>

            {/* Right Animated Dashboard Showcase (Illustrative Preview) */}
            <div
              className="lg:col-span-6 animate-fade-in-up"
              style={{ animationDelay: "0.2s" }}
            >
              <div className="relative animate-float-gentle">
                {/* Glow halo */}
                <div className="absolute -inset-2 rounded-3xl bg-gradient-to-r from-indigo-500/30 via-blue-500/20 to-emerald-500/25 blur-2xl pointer-events-none" />

                <div className="relative rounded-3xl border border-white/15 bg-[#0F172A]/90 backdrop-blur-xl p-5 sm:p-6 shadow-2xl overflow-hidden">
                  {/* Mock window bar */}
                  <div className="flex items-center justify-between mb-5">
                    <div className="flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-full bg-red-400/80" />
                      <span className="h-2.5 w-2.5 rounded-full bg-amber-400/80" />
                      <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/80" />
                    </div>
                    <span className="text-[11px] font-medium text-slate-400">
                      Illustrative Preview · SpendWise
                    </span>
                  </div>

                  {/* Mini KPI Row */}
                  <div className="grid grid-cols-3 gap-2.5 sm:gap-3 mb-5">
                    <div className="rounded-2xl bg-white/5 border border-white/10 p-3 sm:p-3.5">
                      <p className="text-[10px] sm:text-xs text-slate-400">Balance</p>
                      <p className="mt-1 text-sm sm:text-lg font-bold text-white tabular-nums">
                        ₹1,24,500
                      </p>
                    </div>
                    <div className="rounded-2xl bg-emerald-500/10 border border-emerald-400/20 p-3 sm:p-3.5">
                      <p className="text-[10px] sm:text-xs text-emerald-300 flex items-center gap-1">
                        <TrendingUp className="h-3 w-3" /> Income
                      </p>
                      <p className="mt-1 text-sm sm:text-lg font-bold text-emerald-300 tabular-nums">
                        ₹85,000
                      </p>
                    </div>
                    <div className="rounded-2xl bg-red-500/10 border border-red-400/20 p-3 sm:p-3.5">
                      <p className="text-[10px] sm:text-xs text-red-300 flex items-center gap-1">
                        <TrendingDown className="h-3 w-3" /> Spend
                      </p>
                      <p className="mt-1 text-sm sm:text-lg font-bold text-red-300 tabular-nums">
                        ₹38,200
                      </p>
                    </div>
                  </div>

                  {/* Animated Bar Chart */}
                  <div className="rounded-2xl bg-white/5 border border-white/10 p-4">
                    <div className="flex items-center justify-between mb-4">
                      <p className="text-xs font-semibold text-slate-200">
                        Income vs Expenses Trend
                      </p>
                      <span className="text-[11px] font-semibold text-emerald-300">
                        +55% Savings Rate
                      </span>
                    </div>
                    <div className="h-36 sm:h-40 flex items-end justify-between gap-2 sm:gap-4 px-1">
                      {PREVIEW_BARS.map((b, idx) => (
                        <div key={b.label} className="flex-1 flex flex-col items-center gap-2 h-full justify-end">
                          <div className="w-full flex items-end justify-center gap-1 h-full">
                            <div
                              className="w-2.5 sm:w-3.5 rounded-t-md bg-gradient-to-t from-emerald-600 to-emerald-400 animate-bar-grow"
                              style={{ height: `${b.inc}%`, animationDelay: `${0.25 + idx * 0.08}s` }}
                            />
                            <div
                              className="w-2.5 sm:w-3.5 rounded-t-md bg-gradient-to-t from-rose-600 to-red-400 animate-bar-grow"
                              style={{ height: `${b.exp}%`, animationDelay: `${0.35 + idx * 0.08}s` }}
                            />
                          </div>
                          <span className="text-[10px] text-slate-400">{b.label}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Light sweep glint */}
                  <div
                    className="absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent pointer-events-none animate-light-sweep"
                    style={{ animationDelay: "1.2s" }}
                  />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Feature Grid */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-20">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-indigo-300">
              Everything You Need
            </p>
            <h2 className="mt-2 text-2xl sm:text-4xl font-extrabold tracking-tight">
              Built like a modern finance product
            </h2>
            <p className="mt-3 text-sm sm:text-base text-slate-400">
              Powered by React, FastAPI, and PostgreSQL — responsive on Windows, macOS, Android, and iOS.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {FEATURES.map(({ icon: Icon, title, desc, color }, idx) => (
              <div
                key={title}
                className="group rounded-2xl border border-white/10 bg-white/[0.04] hover:bg-white/[0.08] backdrop-blur-md p-6 transition-all duration-300 hover:-translate-y-1 hover:border-indigo-400/40 animate-fade-in-up"
                style={{ animationDelay: `${0.08 + idx * 0.06}s` }}
              >
                <div
                  className={`h-11 w-11 rounded-xl bg-gradient-to-br ${color} flex items-center justify-center shadow-lg mb-4 group-hover:scale-110 transition-transform duration-300`}
                >
                  <Icon className="h-5 w-5 text-white" />
                </div>
                <h3 className="text-base font-bold text-white">{title}</h3>
                <p className="mt-2 text-sm text-slate-400 leading-relaxed">{desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Bottom CTA */}
        <section className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pb-20">
          <div className="relative overflow-hidden rounded-3xl border border-indigo-400/30 bg-gradient-to-r from-indigo-900/70 via-blue-900/60 to-slate-900/80 p-8 sm:p-12 text-center shadow-2xl">
            <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight">
              Ready to take control of your money?
            </h2>
            <p className="mt-3 text-sm sm:text-base text-slate-300 max-w-xl mx-auto">
              Create your private SpendWise account in under 30 seconds — completely free forever.
            </p>
            <div className="mt-7 flex flex-col sm:flex-row items-center justify-center gap-3">
              <Link
                to={isAuthenticated ? "/dashboard" : "/register"}
                onClick={() => play("success")}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-2xl bg-white text-slate-900 hover:bg-indigo-50 px-8 py-3.5 text-sm sm:text-base font-bold shadow-xl transition-all hover:-translate-y-0.5 active:scale-[0.98]"
              >
                {isAuthenticated ? "Go to Dashboard" : "Launch SpendWise Free"}
                <ArrowRight className="h-4.5 w-4.5" />
              </Link>
              <Link
                to="/login"
                onClick={() => play("click")}
                className="w-full sm:w-auto inline-flex items-center justify-center rounded-2xl border border-white/25 hover:bg-white/10 px-7 py-3.5 text-sm sm:text-base font-semibold text-white transition-colors"
              >
                Sign In
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="relative z-10 border-t border-white/10 py-6 text-center text-xs text-slate-500 px-4">
        SpendWise · Take Control of Your Money · Built for INR (₹) &amp; Asia/Kolkata
      </footer>
    </div>
  );
}
