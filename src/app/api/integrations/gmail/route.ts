import { NextRequest } from "next/server";
import { authorizationURL, GMAIL_COOKIE, STATE_COOKIE, newOAuthState, seal, unseal, sourceKey, validReview, GmailReceipt } from "../../../../lib/gmail-security";
import { cookieOptions, GmailError, gmailFailure, gmailSession, gmailUser, googleJSON, privateJSON } from "../../../../lib/gmail-server";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 60;

export async function GET(request: NextRequest) {
  try {
    const { user } = await gmailUser(request);
    let session; try { session = gmailSession(request, user.id); } catch { /* Not connected. */ }
    return privateJSON({ connected: Boolean(session), email: session?.email, expiresAt: session?.exp });
  } catch (error) { return gmailFailure(error); }
}
export async function POST(request: NextRequest) {
  try {
    const { user, client, config } = await gmailUser(request, true);
    if (Number(request.headers.get("content-length") || 0) > 15000) throw new GmailError("Request too large.");
    const raw = await request.text();
    if (raw.length > 15000) throw new GmailError("Request too large.");
    let body; try { body = JSON.parse(raw); } catch { throw new GmailError("Invalid request."); }
    if (body.action === "connect") {
      const state = newOAuthState(user.id);
      const response = privateJSON({ url: authorizationURL(config.clientId, config.callback, state) });
      response.cookies.set(STATE_COOKIE, seal(state), { ...cookieOptions, maxAge: 600 });
      return response;
    }
    if (body.action === "disconnect") {
      let session; try { session = gmailSession(request, user.id); } catch { /* Expired. */ }
      let revoked = !session;
      if (session) {
        try {
          const result = await fetch("https://oauth2.googleapis.com/revoke", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ token: session.token }), signal: AbortSignal.timeout(8000) });
          revoked = result.ok;
        } catch { /* Local credentials still removed. */ }
      }
      const response = privateJSON({ disconnected: true, revoked, message: revoked ? "Gmail disconnected. Previously saved notes remain in Job Tracker." : "Local connection removed. Google could not confirm revocation. Remove Job Tracker access in your Google Account connections as well." });
      response.cookies.set(GMAIL_COOKIE, "", { ...cookieOptions, maxAge: 0 });
      response.cookies.set(STATE_COOKIE, "", { ...cookieOptions, maxAge: 0 });
      return response;
    }
    const session = gmailSession(request, user.id);
    if (body.action === "check") {
      // Fixed, bounded search. The OAuth permission itself still covers the whole mailbox.
      const query = 'newer_than:30d -in:sent -in:drafts -in:spam -in:trash {"your application" "application received" interview recruiter assessment "hiring process" "not moving forward"}';
      const list = await googleJSON("https://gmail.googleapis.com/gmail/v1/users/me/messages?" + new URLSearchParams({ q: query, maxResults: "20" }), session.token);
      const emails = [];
      // Four concurrent reads at a time; any failure fails the check, never appears as no mail.
      const ids: { id: string }[] = (list.messages || []).slice(0, 20);
      for (let i = 0; i < ids.length; i += 4) {
        const batch = await Promise.all(ids.slice(i, i + 4).map(async ({ id }) => {
          if (!/^[a-f0-9]+$/i.test(id)) throw new GmailError("Gmail returned an unexpected message.", 503);
          const message = await googleJSON(`https://gmail.googleapis.com/gmail/v1/users/me/messages/${id}?format=metadata&metadataHeaders=Subject&metadataHeaders=From`, session.token);
          const header = (name: string) => String(message.payload?.headers?.find((h: { name: string }) => h.name.toLowerCase() === name.toLowerCase())?.value || "").slice(0, 1000);
          const received = Number(message.internalDate);
          if (!Number.isFinite(received)) throw new GmailError("Gmail returned an invalid message date.", 503);
          const source = sourceKey(session.email, id);
          return { source, subject: header("Subject") || "(No subject)", from: header("From"), snippet: String(message.snippet || "").slice(0, 1000), receivedAt: new Date(received).toISOString(), receipt: seal({ kind: "receipt", uid: user.id, source, exp: Math.min(session.exp, Date.now() + 15 * 60_000) }), gmailUrl: `https://mail.google.com/mail/u/${encodeURIComponent(session.email)}/#all/${id}` };
        }));
        emails.push(...batch);
      }
      const { data: saved, error } = emails.length ? await client.from("interactions").select("source_message_id").eq("user_id", user.id).in("source_message_id", emails.map(m => m.source)) : { data: [], error: null };
      if (error) throw new GmailError("Finish the Gmail database setup before checking emails.", 503);
      const savedKeys = new Set((saved || []).map(s => s.source_message_id));
      return privateJSON({ emails: emails.map(m => ({ ...m, saved: savedKeys.has(m.source) })), hasMore: Boolean(list.nextPageToken) });
    }
    if (body.action === "save") {
      const receipt = typeof body.receipt === "string" ? unseal(body.receipt, "receipt") as GmailReceipt | null : null;
      if (!receipt || receipt.uid !== user.id || !/^gmail:[a-f0-9]{64}$/.test(receipt.source)) throw new GmailError("This review expired. Check for updates again.", 401);
      if (typeof body.applicationId !== "string" || !/^[a-f0-9-]{36}$/i.test(body.applicationId) || !validReview(body.summary, body.details, body.date)) throw new GmailError("Choose an application, a valid past date and a note of up to 500 characters.");
      const { data: app, error: appError } = await client.from("applications").select("id").eq("id", body.applicationId).eq("user_id", user.id).single();
      if (appError || !app) throw new GmailError("That application is not available in your account.", 404);
      const { data, error } = await client.from("interactions").insert({ user_id: user.id, application_id: app.id, interaction_date: body.date, type: "Email Received", summary: body.summary.trim(), details: body.details.trim() || null, source_message_id: receipt.source }).select("id").single();
      if (error?.code === "23505") return privateJSON({ saved: true, alreadySaved: true });
      if (error || !data) throw new GmailError("Could not confirm the save. Check again before retrying; the email may already be saved.", 503);
      return privateJSON({ saved: true });
    }
    throw new GmailError("Unknown action.");
  } catch (error) { return gmailFailure(error); }
}
