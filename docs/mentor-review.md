# HelloPM mentor resubmission

Working target: Thursday 19 November 2026 evening IST (individual extension). The portal screenshot lists a general deadline of 16 November, 11:30 pm IST. Confirm the extension is processed and the form still accepts uploads. Deliverables: revised pitch PDF, working product URL, and real-user feedback evidence. Portal naming: Assignment 4 - Manav Yadav C52. Check Cohort 52 Submissions after uploading; the portal says updates can take 3–5 minutes. Schedule the 1:1 after submitting.

## Evidence to collect

| Reviewer request | What counts |
| --- | --- |
| Re-interview three applicants | Three specific past-behaviour interviews, including cases where no follow-up was missed. Name the deck opener only with permission. |
| Test 15 real emails | Redacted samples from LinkedIn, Instahyre and Naukri; aim for five each. Report field accuracy before/after, sample mix, misses and unsupported fills. |
| Compare alternatives | Same job-to-action scenario across Huntr, Teal, a Sheet template and Job Tracker. Distinguish documented capability from observed completion/time. |
| Retest the original three testers | Log task completion, elapsed time, corrections and help. Report actual returns within seven days if known; otherwise show elapsed observation window and pending status. A prompted retest is not an organic return. |
| Name first ten applicants | Private list of ten real prospects, with source, invitation and response status. Attach the actual 26 Oct outreach and replies with unrelated details redacted. |

Interview prompts: Tell me about the last application where you planned a follow-up. What triggered it? How did you keep track? What actually happened? If it was late or missed, what was the consequence? When did this last happen before? What did you use? If it never happened, capture that too. Keep the original missed-follow-up idea as a hypothesis unless real incidents support it.

Retest prompt: Use a redacted real application message. Add it, correct the suggested details, record a recruiter update, and set a next action only if the situation calls for one. Find it in Needs attention when due. Record time to useful saved record, help needed, and corrections. Do not count opening the link as a successful return.

## Paste benchmark

Store redacted email samples under the Git-ignored `.research-private/` directory. Remove candidate names, personal addresses, IDs and tracking tokens. Preserve message structure. Use consistent placeholders where needed for a scored field. Label expected field values before running either version, with null for fields not supported by the message. Keep some messages aside from rule tuning. Never submit raw recruiter correspondence by default.

Fixture format (synthetic example; not benchmark evidence):

```json
[
  {
    "platform": "LinkedIn",
    "text": "Thanks for applying for the Analyst role at Example Co.",
    "expected": {
      "company": "Example Co",
      "role": "Analyst",
      "application_date": null,
      "job_url": null,
      "contact_channel": null,
      "deadline": null
    }
  }
]
```

```sh
mkdir -p .research-private
git show 70e380f:src/lib/paste-capture.ts > .research-private/baseline.ts
node scripts/score-paste.mjs .research-private/emails.json .research-private/baseline.ts
node scripts/score-paste.mjs .research-private/emails.json
```

Accuracy = correct fills / expected extractable fields; blanks for absent fields do not inflate accuracy. Report unsupported fills separately. Score the same fixture set against both versions, before manual correction and form defaults. This measures the parser on that sample, not general accuracy.

## Competitor comparison, documented capabilities

| Alternative | Capture | Next action |
| --- | --- | --- |
| [Huntr](https://help.huntr.co/en/articles/10477521-what-is-huntr) | Browser job clipper | [Job-linked activities, due dates and completion filters](https://help.huntr.co/en/articles/10042702-activities) |
| [Teal](https://www.tealhq.com/tools/job-tracker) | Chrome extension bookmarks job listings | Application checklists and follow-up planning/templates |
| [Jobless Sheets template](https://jobless.dev/tools/job-application-tracker-template) | Manually maintained application rows | Follow-up date and overdue flag |
| Job Tracker | Paste a message, review extracted fields, save | Optional dated action shown in Needs attention; update and action history stay linked |

Differentiation to test: can an applicant turn a recruiter message into a correctly saved record and a relevant next step with less work? No claim of superiority until a comparable task test supports it. Out of scope this round: inbox sync, scraping, auto-sending messages, inferred rejection, resume tooling, and general job discovery.

## 18 November email iteration — implemented locally

Sixteen supplied messages were checked: four LinkedIn, six Indeed, one Naukri and five company/ATS/vendor messages. Instahyre remains untested. Evidence consists of one redacted pasted excerpt and fifteen manual screenshot transcriptions/excerpts, not original clipboard text or complete email exports. Footer text was omitted and invisible link targets were unavailable. These examples were used to develop the rules; they are a development-set check, not an independent accuracy estimate.

| Parser-only result on the same excerpts | Deployed-code baseline `70e380f` | Revised parser |
| --- | ---: | ---: |
| Correct expected company/role/date fields | 3/35 (8.6%) | 35/35 (100%) |
| Missing expected fields | 27 | 0 |
| Incorrect expected fields | 5 | 0 |
| Unsupported fills across scored fields | 15 | 0 |

Scoring includes company, role, application date, job URL, contact channel and action deadline; only 35 company/role/date fields had non-null expected values. Absent values do not count as correct extractions. URL extraction success cannot be evaluated from screenshot link text. Source, stage and review notices are checked separately in regression tests, not included in the 35-field result. The result does not measure general real-email accuracy, time saved, full UI completion or user retention. Original message IDs, personal interview links and applicant contact details are excluded from public fixtures.

Changes: recognise common receipt layouts, join wrapped Indeed titles when the subject is absent, isolate primary applications before recommended jobs, accept explicit “Applied on” dates without a colon, preserve employer punctuation, and ignore applicant-contact/footer text. An interview invitation can prefill Interviewing for review. Explicit rejection surfaces a notice directing the user to Mark rejected; pasting never closes an application or completes/cancels tasks. Conditional rejection language in a receipt is not a rejection. Missing roles and yearless dates remain unset in the parser; the existing form's default date still needs review. Vendor support is not inferred to be a recruiter. Job-board source details are now retained on save.

Verification rerun locally: 72 automated checks across six suites passed, TypeScript passed, production build passed. No deployment, independent tester retest or full browser walkthrough of this iteration is claimed. Next: check the actual paste/review/save flow with copied text, then deploy and invite the original three testers for a prompted retest. Record any observation window honestly; seven-day retention cannot be inferred from a short retest.

### Pre-tester QA, 18 November

Live sample-mode checks passed: reschedule using Tomorrow (card moves to upcoming and increments history); complete with notes (action disappears while application stage remains Interviewing); completion note retained in both action history and interaction history; save a received update with Update received state (does not create an action or change stage); create a next action; confirm rejection (closes the application and removes its pending action, retaining prior history); duplicate capture warns and links to the existing application. An attempted programmatic date entry did not change the created action's default date; manual date-picker entry has not been verified and is not counted as passed.

Two clarity fixes from this inspection: past interactions now show ordinary calendar dates rather than task-style “overdue”; an email capture without an explicit full application date now leaves the required date blank with guidance, rather than silently using today. Added wrapping safeguards for long history text, the preview banner and the main flex layout. Code review of responsive rules is not a real phone/viewport test. Signed-in create/refresh persistence and narrow-screen usability remain pending, not passed. Automated checks rerun: 72/72 and production build passed.
