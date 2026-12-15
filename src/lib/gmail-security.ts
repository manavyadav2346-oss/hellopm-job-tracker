import { createCipheriv, createDecipheriv, createHash, randomBytes, timingSafeEqual } from "node:crypto";

export const GMAIL_SCOPE = "https://www.googleapis.com/auth/gmail.readonly";
export const GMAIL_COOKIE = "__Host-jt-gmail";
export const STATE_COOKIE = "__Host-jt-gmail-state";
export interface GmailSession { kind: "session"; uid: string; token: string; email: string; exp: number }
export interface GmailState { kind: "state"; uid: string; state: string; verifier: string; exp: number }
export interface GmailReceipt { kind: "receipt"; uid: string; source: string; exp: number }
export type GmailEnvelope = GmailSession | GmailState | GmailReceipt;

function key() {
  const value = process.env.GMAIL_COOKIE_KEY || "";
  if (!/^[a-f0-9]{64}$/i.test(value)) throw new Error("Gmail configuration incomplete.");
  return Buffer.from(value, "hex");
}
export function seal(value: GmailEnvelope): string {
  const iv = randomBytes(12), cipher = createCipheriv("aes-256-gcm", key(), iv);
  const body = Buffer.concat([cipher.update(JSON.stringify(value), "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), body]).toString("base64url");
}
export function unseal(value: string | undefined, kind: GmailEnvelope["kind"], now = Date.now()): GmailEnvelope | null {
  if (!value || value.length > 6000) return null;
  try {
    const bytes = Buffer.from(value, "base64url");
    const decipher = createDecipheriv("aes-256-gcm", key(), bytes.subarray(0, 12));
    decipher.setAuthTag(bytes.subarray(12, 28));
    const data = JSON.parse(Buffer.concat([decipher.update(bytes.subarray(28)), decipher.final()]).toString("utf8"));
    return data.kind === kind && typeof data.uid === "string" && Number.isFinite(data.exp) && data.exp > now ? data : null;
  } catch { return null; }
}
export function matchesState(a: string, b: string) {
  const left = Buffer.from(a), right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}
export function newOAuthState(uid: string): GmailState {
  return { kind: "state", uid, state: randomBytes(32).toString("base64url"), verifier: randomBytes(32).toString("base64url"), exp: Date.now() + 10 * 60_000 };
}
export function authorizationURL(clientId: string, callback: string, state: GmailState) {
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.search = new URLSearchParams({ client_id: clientId, redirect_uri: callback, response_type: "code", scope: GMAIL_SCOPE, state: state.state, code_challenge: createHash("sha256").update(state.verifier).digest("base64url"), code_challenge_method: "S256", access_type: "online", prompt: "consent select_account", include_granted_scopes: "false" }).toString();
  return url.toString();
}
export function sourceKey(email: string, messageId: string) {
  return "gmail:" + createHash("sha256").update(email.toLowerCase() + ":" + messageId).digest("hex");
}
export function validReview(summary: unknown, details: unknown, date: unknown) {
  if (typeof summary !== "string" || !summary.trim() || summary.length > 500 || typeof details !== "string" || details.length > 5000 || typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const parsed = new Date(date + "T00:00:00Z");
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date && date <= new Date(Date.now() + 14 * 3600_000).toISOString().slice(0, 10);
}
