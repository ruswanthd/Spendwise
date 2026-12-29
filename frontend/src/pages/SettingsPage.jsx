import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { KeyRound, Loader2, LogOut, Save } from "lucide-react";
import { profileAPI } from "../services/api";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { getErrorMessage, PASSWORD_HINT, PASSWORD_REGEX } from "../utils/format";

const CURRENCIES = [
  { code: "INR", label: "INR (₹) — Indian Rupee" },
  { code: "USD", label: "USD ($) — US Dollar" },
  { code: "EUR", label: "EUR (€) — Euro" },
  { code: "GBP", label: "GBP (£) — British Pound" },
  { code: "AED", label: "AED — UAE Dirham" },
  { code: "SGD", label: "SGD — Singapore Dollar" },
];

const TIMEZONES = [
  "Asia/Kolkata",
  "UTC",
  "Asia/Dubai",
  "Asia/Singapore",
  "Europe/London",
  "America/New_York",
  "America/Los_Angeles",
];

export default function SettingsPage() {
  const { user, updateUser, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState(user?.full_name || "");
  const [currency, setCurrency] = useState(user?.currency || "INR");
  const [timezone, setTimezone] = useState(user?.timezone || "Asia/Kolkata");
  const [savingsGoal, setSavingsGoal] = useState(
    user?.monthly_savings_goal ? String(user.monthly_savings_goal) : ""
  );
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    if (fullName.trim().length < 2) {
      toast.error("Full name must be at least 2 characters.");
      return;
    }
    setSavingProfile(true);
    try {
      const payload = {
        full_name: fullName.trim(),
        currency,
        timezone,
        monthly_savings_goal: savingsGoal ? Number(savingsGoal).toFixed(2) : null,
      };
      const { data } = await profileAPI.update(payload);
      updateUser(data);
      toast.success("Preferences saved successfully.");
    } catch (err) {
      toast.error(getErrorMessage(err, "Could not update preferences."));
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (!currentPassword) {
      toast.error("Enter your current password.");
      return;
    }
    if (!PASSWORD_REGEX.test(newPassword)) {
      toast.error(PASSWORD_HINT);
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error("New passwords do not match.");
      return;
    }

    setSavingPassword(true);
    try {
      await profileAPI.changePassword({
        current_password: currentPassword,
        new_password: newPassword,
      });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      toast.success("Password updated successfully.");
    } catch (err) {
      toast.error(getErrorMessage(err, "Could not update password."));
    } finally {
      setSavingPassword(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    toast.info("Signed out successfully.");
    navigate("/login");
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900 tracking-tight">Settings</h2>
        <p className="text-sm text-slate-500 mt-0.5">
          Manage your profile, default currency, financial preferences, and security.
        </p>
      </div>

      {/* Preferences Form */}
      <form onSubmit={handleSaveProfile} className="card p-5 sm:p-6 space-y-5">
        <h3 className="text-base font-bold text-slate-900">Profile & Financial Preferences</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="set-name" className="label-text">
              Full Name
            </label>
            <input
              id="set-name"
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="input-field"
              required
            />
          </div>
          <div>
            <label htmlFor="set-email" className="label-text">
              Email Address
            </label>
            <input
              id="set-email"
              type="email"
              value={user?.email || ""}
              disabled
              className="input-field"
            />
          </div>
          <div>
            <label htmlFor="set-currency" className="label-text">
              Default Currency
            </label>
            <select
              id="set-currency"
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              className="input-field"
            >
              {CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="set-tz" className="label-text">
              Timezone
            </label>
            <select
              id="set-tz"
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
              className="input-field"
            >
              {TIMEZONES.map((tz) => (
                <option key={tz} value={tz}>
                  {tz}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="set-goal" className="label-text">
              Monthly Savings Goal ({currency}){" "}
              <span className="text-slate-400 font-normal">(optional)</span>
            </label>
            <input
              id="set-goal"
              type="number"
              step="0.01"
              min="0"
              value={savingsGoal}
              onChange={(e) => setSavingsGoal(e.target.value)}
              placeholder="e.g., 20000.00"
              className="input-field tabular-nums"
            />
          </div>
        </div>
        <div className="pt-2 flex justify-end">
          <button type="submit" className="btn-primary" disabled={savingProfile}>
            {savingProfile ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Save Preferences
          </button>
        </div>
      </form>

      {/* Change Password Form */}
      <form onSubmit={handleChangePassword} className="card p-5 sm:p-6 space-y-5">
        <div className="flex items-center gap-2">
          <KeyRound className="h-5 w-5 text-indigo-600" />
          <h3 className="text-base font-bold text-slate-900">Change Password</h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label htmlFor="pw-current" className="label-text">
              Current Password
            </label>
            <input
              id="pw-current"
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="input-field"
              autoComplete="current-password"
            />
          </div>
          <div>
            <label htmlFor="pw-new" className="label-text">
              New Password
            </label>
            <input
              id="pw-new"
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="input-field"
              autoComplete="new-password"
            />
            <p className="mt-1 text-xs text-slate-500">{PASSWORD_HINT}</p>
          </div>
          <div>
            <label htmlFor="pw-confirm" className="label-text">
              Confirm New Password
            </label>
            <input
              id="pw-confirm"
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="input-field"
              autoComplete="new-password"
            />
          </div>
        </div>
        <div className="pt-2 flex justify-end">
          <button type="submit" className="btn-secondary w-full sm:w-auto" disabled={savingPassword}>
            {savingPassword && <Loader2 className="h-4 w-4 animate-spin" />}
            Update Password
          </button>
        </div>
      </form>

      {/* Session / Logout */}
      <div className="card p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-red-100">
        <div>
          <h3 className="text-base font-bold text-slate-900">Sign Out</h3>
          <p className="text-sm text-slate-500">End your current SpendWise session on this browser.</p>
        </div>
        <button type="button" onClick={handleLogout} className="btn-danger w-full sm:w-auto">
          <LogOut className="h-4 w-4" />
          Logout
        </button>
      </div>
    </div>
  );
}
