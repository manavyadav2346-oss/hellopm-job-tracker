import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";
import { GMAIL_COOKIE, GmailSession, unseal } from "./gmail-security";
export class GmailError extends Error { constructor(message: string, public status = 400) { super(message); } }
export function gmailConfig(request: NextRequest) {
  if (process.env.GMAIL_PILOT_ENABLED !== "true" || process.env.VERCEL_ENV !== "preview") throw new GmailError("Gmail pilot is not enabled on this deployment.", 503);
  const base = process.env.GMAIL_BASE_URL || "";
  let url: URL;
  try { url = new URL(base); } catch { throw new GmailError("Gmail setup is incomplete.", 503); }
  if (url.protocol !== "https:" || url.origin !== base || request.nextUrl.origin !== base || !process.env.GMAIL_CLIENT_ID || !process.env.GMAIL_CLIENT_SECRET || !/^[a-f0-9]{64}$/i.test(process.env.GMAIL_COOKIE_KEY || "") || !process.env.GMAIL_PILOT_EMAILS?.trim()) throw new GmailError("Open the configured V2 preview address, or finish Gmail setup.", 503);
  return { base, callback: base + "/api/integrations/gmail/callback", clientId: process.env.GMAIL_CLIENT_ID, secret: process.env.GMAIL_CLIENT_SECRET };
}
export async function gmailUser(request: NextRequest, mutation = false) {
  const config = gmailConfig(request);
  if (mutation && request.headers.get("origin") !== config.base) throw new GmailError("Please reload this page and try again.", 403);
  const bearer = request.headers.get("authorization") || "";
  if (!bearer.startsWith("Bearer ") || bearer.length > 10000) throw new GmailError("Sign in to Job Tracker first.", 401);
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) throw new GmailError("Account setup is incomplete.", 503);
  const client = createClient(url, key, { global: { headers: { Authorization: bearer } }, auth: { persistSession: false, autoRefreshToken: false } });
  const { data: { user }, error } = await client.auth.getUser(bearer.slice(7));
  if (error || !user?.email || !user.email_confirmed_at) throw new GmailError("Sign in with a confirmed Job Tracker account.", 401);
  const allowed = (process.env.GMAIL_PILOT_EMAILS || "").toLowerCase().split(",").map(s => s.trim()).filter(Boolean);
  if (!allowed.includes(user.email.toLowerCase())) throw new GmailError("Gmail is currently available only to invited pilot accounts.", 403);
  return { user, client, config };
}
export function gmailSession(request: NextRequest, uid: string): GmailSession {
  const value = unseal(request.cookies.get(GMAIL_COOKIE)?.value, "session") as GmailSession | null;
  if (!value || value.uid !== uid || typeof value.token !== "string") throw new GmailError("Connect Gmail again; the session may have expired.", 401);
  return value;
}
export const cookieOptions = { httpOnly: true, secure: true, sameSite: "lax" as const, path: "/" };
export function privateJSON(data: unknown, status = 200) { return NextResponse.json(data, { status, headers: { "Cache-Control": "no-store, private", "Referrer-Policy": "no-referrer" } }); }
export function gmailFailure(error: unknown) {
  return privateJSON({ error: error instanceof GmailError ? error.message : "Could not reach Gmail or your account. Please try again." }, error instanceof GmailError ? error.status : 503);
}
export async function googleJSON(url: string, token: string) {
  const response = await fetch(url, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store", signal: AbortSignal.timeout(8000) });
  if (!response.ok) throw new GmailError(response.status === 401 ? "Gmail access expired. Disconnect and connect again." : "Gmail could not complete this check. Please try again later.", response.status === 401 ? 401 : 503);
  return response.json();
}
