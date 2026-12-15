# Email digest pilot — disabled until configured

Implemented: private opt-in preferences (off/daily/weekly Monday), authenticated production-only sender endpoint, India date boundaries, pending due/overdue tasks for active owned applications, confirmed account email only, no email when no tasks are due, count-only email with settings link. No private task titles, notes or recruiter contents are sent to Resend. Email acceptance is not inbox delivery.

## Before enabling

1. Apply `supabase/migrations/0003_email_reminders.sql` once. Never expose the service-role key to the browser.
2. Choose a sender domain you own, verify it with Resend, and configure server-only Vercel environment variables: `RESEND_API_KEY`, `REMINDER_FROM_EMAIL`, `SUPABASE_SERVICE_ROLE_KEY`, `CRON_SECRET`, `APP_BASE_URL` (production HTTPS origin). Do not paste secrets in chat or commit them. Do not use NEXT_PUBLIC prefixes for secrets.
3. Keep `REMINDERS_ENABLED` unset/false. Preview sends are always disabled by the VERCEL_ENV guard. Test with mocked services first, then explicitly opt in a test account for a supervised production pilot.
4. Configure one daily invocation of `/api/reminders/digest` around 03:30 UTC (09:00 IST), using the hosting provider's supported scheduler and `Authorization: Bearer CRON_SECRET`. Check current plan schedule limits before activation. No scheduler is enabled in this commit.
5. Only enable `REMINDERS_ENABLED=true` after sender, secrets, schedule, consent and duplicate-prevention checks. Weekly recipients are considered only on Monday. Actual delivery time is best effort.

## Reliability limits

Pilot is capped at 20 opted-in accounts and returns an explicit error above this limit. Add paginated queued work and deadline handling before expansion. Unique user/date claims prevent concurrent duplicate attempts; a failed or ambiguous attempt is not retried automatically that day. Review provider results before any manual recovery. Do not delete a claim to retry blindly. Resend idempotency keys provide additional protection. Monitor aggregate accepted/failed counts and provider bounces. Accepted does not mean delivered.

Opt-out is rechecked immediately before claiming a send; an in-flight message can still arrive. Add one-click email unsubscribe, bounce webhooks and stronger operational monitoring before broader public rollout. These are pilot limitations, not shipped capabilities.

No email was sent as part of implementation. Preferences, RLS and real provider delivery still require live verification after configuration.
