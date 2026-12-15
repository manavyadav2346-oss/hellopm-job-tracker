# Job Tracker V2

Goal: keep an opportunity, its known updates, preparation and chosen next steps together with less upkeep. Initial audience hypothesis: early-career applicants managing several applications. The segment and switching value still need validation.

## Release sequence

| Stage | Scope | Status |
| --- | --- | --- |
| 1. Foundation | Account error guidance, slow-opening recovery, simpler note/date update form | Implemented on V2 branch; automated checks and build below; live account and browser checks pending |
| 2. Preparation | Saved job description, interview date, role-specific checklist, notes and curated resources inside an application | Planned |
| 3. Faster capture | Paste extraction improvements, CSV import with review and duplicate handling | Planned |
| 4. Reminders | Add to calendar, opt-in task digest with frequency controls | Planned |
| 5. Integrations | Assess Gmail access, then reviewed update suggestions and disconnect/delete controls | Planned; feasibility and user demand to establish |
| 6. Insights | Personal application funnel and completed actions; no unsupported hiring predictions | Planned |
| 7. Further capture | Browser extension if copy-paste remains a repeated pain; assess supported LinkedIn access before promising sync | Conditional |
| 8. Preparation assistance | JD-grounded AI plans with editable output, explicit sources and evaluation examples | Conditional after non-AI preparation is tested |

## Stage 1 decisions

- Connection errors do not prove a paused service or invalid password. Give separate instructions for network/service errors, wrong credentials, confirmation and rate limits.
- Preserve existing account data and form values on a failed request. Do not copy sample records into an account.
- Show recovery guidance when account startup exceeds 12 seconds. Continue accepting a successful session if it arrives; do not force sample mode after this timer.
- Signup and password reset use an 8-character minimum. Existing shorter passwords can still sign in.
- In Add update, start with a short note; date defaults to today. Keep optional type, details and reply status behind an expandable control.
- Received updates, future tasks, stage changes and confirmed closure remain separate. No reply is not rejection.

## Stage 1 verification result

81 tests across 7 suites passed; Next.js production build passed. Browser QA could not run: the managed preview launcher supplies Vite flags (`--host`, `--strictPort`) to the Next.js dev command. No deployment or live account verification has occurred for this branch.

## Verification gates

Run the regression suite and production build for each code release. Before merging this stage, check mobile and desktop: signup and confirmation; existing login; wrong password; offline/service failure; recovery; signed-in refresh; note-only update; optional fields; paste then review; saved history; unchanged task and stage. Use fictional records. Never record passwords or raw private email contents in analytics.

Supabase availability and plan configuration are operational work outside the UI change. This stage does not repair an unhealthy hosted database or promise uptime. Check current service health independently.

## Learning plan

Observe unaided application capture and note creation, record task completion and correction needs, then follow meaningful return use during an active search. Keep founder checks, automated checks, tester reports and observed usage separate. Do not turn a small convenience sample into a population success rate.

## Portfolio evidence

Keep a dated change log, before/after journey, test results, anonymised observations and decisions. Four original discovery interviews; four initial trials reported with three detailed feedback records; one returning response documented in the previous submission. These activities may overlap.
