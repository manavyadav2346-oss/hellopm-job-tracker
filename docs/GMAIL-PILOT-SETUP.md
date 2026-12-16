# Gmail read-only pilot (V2 preview only)

Status: implemented behind server-side configuration gates. No live OAuth connection or Gmail fetch has been verified yet. Production is deliberately rejected by this version.

## Scope and behavior

- Existing Supabase login stays separate. Only confirmed Job Tracker emails in `GMAIL_PILOT_EMAILS` may use the API.
- User starts OAuth; encrypted, HttpOnly, Secure, SameSite=Lax host-only cookies hold state and a mailbox access token. State expires after ten minutes; authorization uses PKCE S256.
- Google read-only scope covers the entire mailbox. A fixed query narrows what this implementation fetches, not what OAuth technically permits.
- No offline access/refresh token is requested or stored. Connection expires after at most one hour. Reconnect manually.
- Manual check: at most twenty matches in the last thirty days, excluding sent, drafts, spam and trash. Four metadata requests at a time. Fetches sender, subject, snippet and received timestamp, not full bodies or attachments. Search is heuristic and incomplete; newsletters/recommendations can appear and real updates can be missed.
- Results stay in page memory. No email content is logged. Serverless/provider infrastructure may still record request metadata; inspect deployment logging/retention before broad release.
- User selects an owned existing application and edits a note/date. Only these approved fields plus a hashed mailbox/message key are saved to `interactions`, under the user's Supabase bearer token and RLS. No stage/reply-status/task changes.
- A short-lived encrypted receipt binds each save to a preview fetched by that account. Unique user/message index makes retries idempotent, including across applications.
- Disconnect attempts Google token revocation and removes local cookies even if revocation fails. UI tells user when Google could not confirm revocation and points to Google Account connections. Saved notes remain; removing access does not delete them. After expiry, use Google Account connections to remove the consent grant if desired.

## 1. Database migration

Run `supabase/migrations/0004_gmail_email_deduplication.sql` in the existing project's SQL editor. It adds a nullable column and partial unique index; existing notes remain unchanged. This does not require the disabled reminder migration.

## 2. Google Cloud

Gmail API enabled; OAuth audience External / Testing. Add the Google test account under Audience. In Data Access add only `https://www.googleapis.com/auth/gmail.readonly` and save. Create a Web application OAuth client. JavaScript origins empty (server authorization flow).

Authorized redirect URI, exact:

```
https://hellopm-job-tracker-git-v2-reliable-accounts-9a94f6-manav-acb7.vercel.app/api/integrations/gmail/callback
```

Keep the client secret/credential JSON private. Do not commit it, paste it into chat, or put it in a `NEXT_PUBLIC_` variable.

## 3. Vercel environment variables

Set **Preview**, restricted to branch `v2/reliable-accounts-simple-updates`. Retain existing Supabase public configuration. Do not set for Production.

| Variable | Value |
| --- | --- |
| `GMAIL_CLIENT_ID` | Google Web client ID |
| `GMAIL_CLIENT_SECRET` | Google Web client secret; sensitive |
| `GMAIL_COOKIE_KEY` | Fresh cryptographic random 32-byte key, encoded as 64 hexadecimal characters; sensitive |
| `GMAIL_BASE_URL` | `https://hellopm-job-tracker-git-v2-reliable-accounts-9a94f6-manav-acb7.vercel.app` (no trailing slash) |
| `GMAIL_PILOT_EMAILS` | Comma-separated confirmed Job Tracker login emails invited to pilot |
| `GMAIL_PILOT_ENABLED` | `true`, once migration and all settings exist |

`VERCEL_ENV=preview` is supplied by Vercel. No service-role key is used by Gmail.

Generate `GMAIL_COOKIE_KEY` locally with `openssl rand -hex 32`, or Windows PowerShell:

```powershell
$gmailBytes = New-Object byte[] 32
$gmailRng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
$gmailRng.GetBytes($gmailBytes)
[BitConverter]::ToString($gmailBytes).Replace('-', '').ToLower()
$gmailRng.Dispose()
```

Copy the generated value directly to Vercel. Do not share it. Rotating this key invalidates all pilot cookies and review receipts.

Redeploy branch after saving variables. Use the exact stable branch URL above, not an individual deployment URL: origin enforcement intentionally rejects others.

## 4. Live acceptance (pending)

1. Login to invited Job Tracker account; Gmail pilot -> Connect Gmail. Only grant intended Gmail test mailbox. Confirm cancellation leaves app unchanged.
2. Confirm mailbox displayed correctly; Check for updates. Confirm previews belong to that mailbox, some unrelated matches possible, no writes yet. No search results is not proof there are no emails.
3. Choose one email, select a fictional application, edit the note. Save; open application history and refresh. Stage/reply status/task unchanged.
4. Check again: saved message marked Already saved. Concurrent/retried save cannot produce another row because of unique index.
5. Disconnect; check unavailable, reconnect required. Google Account -> third-party connections can remove grant explicitly.
6. Sign into another/non-pilot Job Tracker account: no mailbox data accessible even if a cookie remains in that browser. Never claim this live test passed based on mocked tests.
7. Test on an actual mobile device.

Automated tests cover config/auth/origin gates, encrypted cookie tampering/expiry, state/PKCE, account binding, callback cancellation, ownership and duplicate handling. They are not live Google/Supabase integration evidence.

## Before expansion

Keep private while testing. Public Gmail access requires assessing Google's current restricted-scope verification/assessment rules, privacy disclosure, verified domains, deletion/retention controls, and user support. This pilot has no background sync, pagination beyond first twenty, durable distributed rate limiting or long-lived connection storage. Add per-user quotas and audit-safe operational monitoring before opening access beyond a small trusted group. No email sending or autonomous application outcomes are planned here.

## Desktop pilot evidence — 16 December 2026

Founder supplied screenshots showed the invited secondary account connecting, retrieving one fictional email sent from another account, saving a reviewed note to the fictional QA application, and showing that email as Already saved on a later check. The application detail still showed Applied, no pending next action, and the new Email Received history entry. Disconnect returned the Connect Gmail screen and removed results. These are founder-run desktop checks, not independent user validation, a full account-isolation audit or a mobile test. Persistence after a hard refresh and retention after disconnect were not separately confirmed by a supplied screenshot.

## Matching and small-screen refinement

- Hints now explain company, role and exact saved-contact-email evidence. A matching role ranks two applications at the same company, but no application is selected automatically.
- Ignores role-only matches and employer-name substrings. Legal endings can be normalized; common words/very short names require additional evidence.
- Recommendation-like subjects carry an explicit caution. Company-only mentions inside these alerts do not generate a suggestion. Users can still review an email and manually pick a record.
- Twelve synthetic fixture checks exercise direct recruiter messages, ambiguous same-company roles, sender matches, short names, Unicode names, newsletters, lookalike domains and an explicit rejection. Fixtures are fictional; passing them does not establish real-mail matching accuracy.
- Mobile-oriented controls use at least 44px heights, larger small-screen input text, stacked actions and long-word wrapping. Detailed permission copy is expandable. Actual phone testing is still pending: browser tooling in this session does not expose viewport/device emulation.
