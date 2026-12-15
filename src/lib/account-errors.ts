/** User-facing account errors. Never expose provider internals or infer an outage cause. */
export function accountErrorMessage(error: unknown): string {
  const item = error && typeof error === "object" ? error as { code?: string; status?: number; message?: string; name?: string } : {};
  const code = item.code || "";
  const message = item.message || "";
  if (code === "invalid_credentials") return "The email or password wasn’t recognised. Check both, or use Forgot password.";
  if (code === "email_not_confirmed") return "Confirm your email before signing in. Check your inbox and spam folder for the confirmation email.";
  if (item.status === 429 || ["over_request_rate_limit", "over_email_send_rate_limit", "over_sms_send_rate_limit"].includes(code)) return "Too many attempts. Please wait a few minutes before trying again.";
  if (code === "weak_password") return "Choose a stronger password with at least 8 characters.";
  if (code === "same_password") return "Choose a password different from your current password.";
  if (code === "otp_expired" || code === "flow_state_expired") return "This link has expired. Request a new link and use the newest email.";
  if (code === "signup_disabled" || code === "email_provider_disabled") return "Account access is temporarily unavailable. Please try again later.";
  if ((item.status && item.status >= 500) || code === "request_timeout" || item.name === "AbortError" || /failed to fetch|fetch failed|network|load failed|timed? ?out/i.test(message)) return "We couldn’t reach the account service. Check your connection and try again. If it continues, the service may be temporarily unavailable. Your saved applications have not been deleted.";
  return "We couldn’t complete that request. Please try again. If you were signing in, check your email and password.";
}
