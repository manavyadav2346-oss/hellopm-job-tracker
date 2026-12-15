import { NextRequest, NextResponse } from "next/server";
import { GMAIL_COOKIE, GMAIL_SCOPE, STATE_COOKIE, GmailState, matchesState, seal, unseal } from "../../../../../lib/gmail-security";
import { cookieOptions, gmailConfig, googleJSON } from "../../../../../lib/gmail-server";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export async function GET(request: NextRequest) {
  let base: string;
  try { base = gmailConfig(request).base; } catch { return NextResponse.json({ error: "Gmail callback is not configured for this deployment." }, { status: 503, headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } }); }
  const finish = (result: string) => {
    const response = NextResponse.redirect(base + "/integrations/gmail?gmail=" + result, 303);
    response.headers.set("Cache-Control", "no-store"); response.headers.set("Referrer-Policy", "no-referrer");
    response.cookies.set(STATE_COOKIE, "", { ...cookieOptions, maxAge: 0 });
    return response;
  };
  const state = unseal(request.cookies.get(STATE_COOKIE)?.value, "state") as GmailState | null;
  const received = request.nextUrl.searchParams.get("state") || "";
  if (!state || typeof state.state !== "string" || !matchesState(state.state, received)) return finish("invalid_state");
  if (request.nextUrl.searchParams.has("error")) return finish("cancelled");
  const code = request.nextUrl.searchParams.get("code");
  if (!code || code.length > 4000) return finish("failed");
  let token: string | undefined;
  try {
    const config = gmailConfig(request);
    const result = await fetch("https://oauth2.googleapis.com/token", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ code, client_id: config.clientId, client_secret: config.secret, redirect_uri: config.callback, grant_type: "authorization_code", code_verifier: state.verifier }), cache: "no-store", signal: AbortSignal.timeout(10000) });
    if (!result.ok) return finish("failed");
    const data = await result.json(); token = data.access_token;
    if (typeof token !== "string" || token.length > 2000 || !String(data.scope || "").split(" ").includes(GMAIL_SCOPE) || !Number.isFinite(data.expires_in) || data.expires_in <= 0) throw new Error("Invalid authorization");
    const profile = await googleJSON("https://gmail.googleapis.com/gmail/v1/users/me/profile", token);
    if (typeof profile.emailAddress !== "string" || profile.emailAddress.length > 254) throw new Error("Missing mailbox");
    const exp = Date.now() + Math.min(data.expires_in, 3600) * 1000;
    const response = finish("connected");
    response.cookies.set(GMAIL_COOKIE, seal({ kind: "session", uid: state.uid, token, email: profile.emailAddress, exp }), { ...cookieOptions, maxAge: Math.floor((exp - Date.now()) / 1000) });
    return response;
  } catch {
    if (token) { try { await fetch("https://oauth2.googleapis.com/revoke", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ token }), signal: AbortSignal.timeout(5000) }); } catch { /* No token stored on failure. */ } }
    return finish("failed");
  }
}
