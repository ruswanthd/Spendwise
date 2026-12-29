import { Link } from "react-router-dom";
import { ArrowLeft, MailWarning } from "lucide-react";
import { AuthShell } from "../components/AuthShell";

export default function ForgotPasswordPage() {
  return (
    <AuthShell
      title="Password recovery"
      subtitle="Important information about resetting your password."
    >
      <div className="space-y-5">
        <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-amber-900">
          <MailWarning className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="text-sm leading-relaxed space-y-2">
            <p className="font-semibold">Email delivery is not configured yet</p>
            <p>
              To avoid a fake or insecure password-reset flow, SpendWise does not pretend to send
              reset emails without a real SMTP / email provider configured on the backend.
            </p>
            <p className="text-amber-800/90">
              If you are currently signed in, you can securely change your password anytime from{" "}
              <strong>Settings</strong>. For self-hosted setups, you can enable password reset
              emails later by configuring an SMTP server and signed reset-token endpoint.
            </p>
          </div>
        </div>

        <Link to="/login" className="btn-primary w-full py-3">
          <ArrowLeft className="h-4 w-4" />
          Back to Sign In
        </Link>
      </div>
    </AuthShell>
  );
}
