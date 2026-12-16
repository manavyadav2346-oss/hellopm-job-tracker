"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useApp } from "@/context/AppContext";
import { getSupabaseClient } from "@/lib/supabase/client";
import { DataService } from "@/lib/data-service";
import { GmailPreview, applicationSuggestions, isPossibleJobAlert } from "@/lib/gmail-review";
import { getTodayLocalDateString } from "@/lib/dates";
import type { Application } from "@/types/job";

async function api(action?: string, payload: Record<string, unknown> = {}) {
  const client = getSupabaseClient();
  const { data } = client ? await client.auth.getSession() : { data: { session: null } };
  if (!data.session) throw new Error("Sign in to Job Tracker first.");
  const response = await fetch("/api/integrations/gmail", { method: action ? "POST" : "GET", headers: { Authorization: `Bearer ${data.session.access_token}`, ...(action ? { "Content-Type": "application/json" } : {}) }, body: action ? JSON.stringify({ action, ...payload }) : undefined, cache: "no-store", signal: AbortSignal.timeout(60000) });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "Could not complete this request.");
  return result;
}
const button = "min-h-11 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600";
const field = "block min-w-0 max-w-full w-full min-h-11 rounded-lg border border-stone-300 bg-white px-3 py-2 text-base sm:text-sm";
export default function GmailPage() {
  const { user, isPreviewMode } = useApp();
  const [status, setStatus] = useState<{ connected: boolean; email?: string; expiresAt?: number }>();
  const [emails, setEmails] = useState<GmailPreview[]>([]);
  const [apps, setApps] = useState<Application[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [hasMore, setHasMore] = useState(false);
  const [checked, setChecked] = useState(false);
  const [review, setReview] = useState<GmailPreview | null>(null);
  const [applicationId, setApplicationId] = useState("");
  const [summary, setSummary] = useState("");
  const [details, setDetails] = useState("");
  const [date, setDate] = useState("");
  useEffect(() => {
    if (!user || isPreviewMode) return;
    let live = true;
    const callback = new URLSearchParams(window.location.search).get("gmail");
    if (callback) {
      setNotice(callback === "connected" ? "Gmail connected. Click Check for updates when you are ready." : callback === "cancelled" ? "Gmail connection cancelled. Nothing was imported." : "Gmail connection did not finish. Please connect again.");
      window.history.replaceState(null, "", "/integrations/gmail");
    }
    setBusy(true);
    api().then(value => { if (live) setStatus(value); }).catch(err => { if (live) setError(err.message); }).finally(() => { if (live) setBusy(false); });
    return () => { live = false; };
  }, [user?.id, isPreviewMode]);
  async function run(action: string) {
    if (busy) return;
    setBusy(true); setError(""); setNotice("");
    try {
      if (action === "check") {
        setReview(null); setEmails([]); setChecked(false);
        const owned = await DataService.getApplications(user?.id);
        const value = await api("check");
        setApps(owned); setEmails(value.emails); setHasMore(value.hasMore); setChecked(true);
      } else if (action === "connect") {
        const value = await api("connect"); window.location.assign(value.url);
      } else {
        const value = await api("disconnect"); setStatus({ connected: false }); setEmails([]); setReview(null); setChecked(false); setNotice(value.message);
      }
    } catch (err) { setError(err instanceof Error ? err.message : "Please try again."); }
    finally { setBusy(false); }
  }
  async function save(e: React.FormEvent) {
    e.preventDefault(); if (busy || !review) return;
    setBusy(true); setError("");
    try {
      const result = await api("save", { receipt: review.receipt, applicationId, summary, details, date });
      setEmails(items => items.map(m => m.source === review.source ? { ...m, saved: true } : m));
      setNotice(result.alreadySaved ? "This email was already saved. No duplicate was added." : "Update saved to the selected application's history. Its stage and next action have not changed.");
      setReview(null);
    } catch (err) { setError(err instanceof Error ? err.message : "Please try again."); }
    finally { setBusy(false); }
  }
  return <div className="space-y-5 max-w-3xl min-w-0">
    <div><p className="text-xs font-semibold text-indigo-700 uppercase tracking-wide">Private pilot</p><h1 className="text-2xl font-bold mt-1">Gmail updates</h1><p className="text-sm text-stone-600 mt-2">Find recent job-related emails, then choose which ones belong in your application history.</p></div>
    <div className="rounded-xl border border-indigo-200 bg-indigo-50 p-4 text-sm space-y-2">
      <p>Google's read-only permission covers your mailbox. This pilot fetches up to 20 matching emails from the last 30 days only when you click Check for updates.</p>
      <details><summary className="cursor-pointer min-h-11 flex items-center font-medium">How Gmail access and saving work</summary><p>We show the sender, subject and a short preview. We do not send or delete emails, fetch attachments, or change your application status automatically.</p>
      <p>The connection lasts up to one hour. There is no background sync or refresh token. Only the note you review and save is stored in Job Tracker, with a duplicate-check key.</p></details>
    </div>
    {(!user || isPreviewMode) ? <p className="rounded-xl border bg-white p-5">Gmail is available for invited signed-in accounts, outside sample preview. <Link className="text-indigo-700 underline" href="/auth">Open your account</Link></p> : <>
      {error && <p role="alert" className="rounded-lg bg-rose-50 border border-rose-200 p-4 text-sm text-rose-800">{error}</p>}
      {notice && <p role="status" className="rounded-lg bg-stone-100 p-4 text-sm">{notice}</p>}
      <section className="rounded-xl border bg-white p-5 space-y-3">
        {status?.connected ? <>
          <p className="text-sm break-all">Connected mailbox: <strong>{status.email}</strong></p>
          <p className="text-xs text-stone-500">Reconnect after {status.expiresAt ? new Date(status.expiresAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "the session expires"}. You can also remove access in your Google Account's third-party connections.</p>
          <div className="flex flex-wrap gap-3"><button disabled={busy} onClick={() => run("check")} className={button}>{busy ? "Working…" : "Check for updates"}</button><button disabled={busy} onClick={() => run("disconnect")} className="min-h-11 text-sm underline disabled:opacity-50">Disconnect Gmail</button></div>
        </> : <><p className="text-sm">Choose your Google test account to connect. Your Job Tracker login stays the same.</p><button className={button} disabled={busy || !status} onClick={() => run("connect")}>{busy ? "Checking…" : "Connect Gmail"}</button></>}
      </section>
      {checked && <p className="text-sm text-stone-600">{emails.length ? `${emails.length} matching emails found. Review carefully: alerts and recommendations may also appear.` : "No emails matched this limited search. This does not mean you have no recruiter updates."} {hasMore && "More matches exist; this pilot shows only the first 20."}</p>}
      <div className="space-y-3">{emails.map(mail => {
        const suggestions = applicationSuggestions(mail, apps);
        const alert = isPossibleJobAlert(mail);
        return <article key={mail.source} className="min-w-0 scroll-mt-20 rounded-xl border bg-white p-4 space-y-2">
          <h2 className="font-semibold [overflow-wrap:anywhere]">{mail.subject}</h2><p className="text-xs text-stone-500 [overflow-wrap:anywhere]">{mail.from} · {new Date(mail.receivedAt).toLocaleDateString()}</p>
          <p className="text-sm text-stone-600 break-words whitespace-pre-wrap">{mail.snippet}</p>
          {alert && <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">This may be a job alert or recommendation. It does not confirm that you applied.</p>}
          {suggestions.length > 0 ? <div className="text-sm rounded-lg bg-indigo-50 p-3 space-y-2"><p className="font-medium text-indigo-900">Possible application matches — confirm before saving</p>{suggestions.map(({ application: a, reasons }) => <div key={a.id} className="min-w-0"><p className="break-words">{a.company} — {a.role}</p><p className="text-xs text-stone-600">{reasons.join(" · ")}</p></div>)}</div> : <p className="text-xs text-stone-500">No clear application match. You can choose one yourself after checking the email.</p>}
          <div className="flex flex-col items-stretch sm:flex-row sm:items-center gap-2 sm:gap-4"><a href={mail.gmailUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-sm text-indigo-700 underline">Open in Gmail</a><button disabled={busy || mail.saved} className="min-h-11 text-left text-sm font-semibold text-indigo-700 disabled:text-stone-400" onClick={() => { setReview(mail); setApplicationId(""); setSummary(mail.subject.slice(0, 500)); setDetails(""); setDate(getTodayLocalDateString(new Date(mail.receivedAt))); setError(""); setNotice(""); }}>{mail.saved ? "Already saved" : "Review and save"}</button></div>
          {review?.source === mail.source && <form onSubmit={save} className="border-t mt-3 pt-4 space-y-3">
            <p className="text-xs text-stone-600">Choose an existing application. An email recommendation is not a new application. If needed, <Link href="/applications/new" className="underline text-indigo-700">add an application</Link> first, then check again.</p>
            <label className="block text-sm">Application<select required disabled={busy} value={applicationId} onChange={e => setApplicationId(e.target.value)} className={field}><option value="">Choose the correct application</option>{apps.map(a => <option key={a.id} value={a.id}>{a.company} — {a.role} ({a.stage})</option>)}</select></label>
            <label className="block text-sm">What happened?<input required maxLength={500} className={field} value={summary} onChange={e => setSummary(e.target.value)} /></label>
            <label className="block text-sm">Date received<input type="date" required max={getTodayLocalDateString()} className={field} value={date} onChange={e => setDate(e.target.value)} /></label>
            <label className="block text-sm">Your notes (optional)<textarea maxLength={5000} rows={3} className={field} value={details} onChange={e => setDetails(e.target.value)} placeholder="Only write details you want saved to this application." /></label>
            <p className="text-xs text-stone-500">Only these reviewed fields are saved. This does not change the stage, reply status or next action.</p>
            <div className="flex flex-wrap gap-4"><button type="submit" disabled={busy} className={button}>{busy ? "Saving…" : "Save update"}</button><button type="button" disabled={busy} className="min-h-11 text-sm underline" onClick={() => setReview(null)}>Cancel</button></div>
          </form>}
        </article>;
      })}</div>
    </>}
  </div>;
}
