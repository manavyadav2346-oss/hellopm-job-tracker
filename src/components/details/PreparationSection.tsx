"use client";
import { CalendarExport } from "@/components/common/CalendarExport";
import { useEffect, useState } from "react";
import type { Application } from "@/types/job";
import { emptyPreparation, PREPARATION_TASKS, Preparation, validatePreparation } from "@/lib/preparation";

export function PreparationSection({ application, onSave }: {
  application: Application; onSave: (value: Preparation) => Promise<void>;
}) {
  const [draft, setDraft] = useState<Preparation>(application.preparation || emptyPreparation());
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const dirty = JSON.stringify(draft) !== JSON.stringify(application.preparation || emptyPreparation());
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  const change = (updates: Partial<Preparation>) => { setDraft(value => ({ ...value, ...updates })); setMessage(""); setError(""); };
  const field = "w-full rounded-lg border border-stone-300 p-3 text-base focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-60";
  return <section className="rounded-xl border border-stone-200 bg-white p-6 space-y-4">
    <button type="button" aria-expanded={open} aria-controls="application-preparation" onClick={() => setOpen(!open)} className="w-full text-left">
      <h2 className="text-lg font-semibold text-stone-900">Prepare for this opportunity</h2>
      <p className="text-sm text-stone-600 mt-1">Keep the job description, interview date and preparation together.</p>
    </button>
    <div id="application-preparation" hidden={!open}>
      {application.preparation?.interviewDate && <div className="mb-5"><CalendarExport entry={{ id: `interview-${application.id}`, title: `Interview: ${application.role} at ${application.company}`, date: application.preparation.interviewDate }} /></div>}
      <form className="space-y-5" onSubmit={async event => {
        event.preventDefault(); if (busy) return;
        const invalid = validatePreparation(draft); if (invalid) { setError(invalid); return; }
        setBusy(true); setError(""); setMessage("");
        try { await onSave(draft); setMessage("Preparation saved."); }
        catch { setError("Preparation could not be saved. Your edits are still here. Please try again; if this continues, contact the app owner."); }
        finally { setBusy(false); }
      }}>
        <fieldset disabled={busy} className="space-y-5">
          <div><label htmlFor="prep-jd" className="block text-sm font-medium mb-2">Job description</label>
            <textarea id="prep-jd" rows={5} maxLength={30000} value={draft.jobDescription} onChange={e => change({ jobDescription: e.target.value })} placeholder="Paste the requirements so you can refer to them even if the job post disappears." className={field} /></div>
          <div><label htmlFor="prep-date" className="block text-sm font-medium mb-2">Interview date (optional)</label>
            <input id="prep-date" type="date" value={draft.interviewDate} onChange={e => change({ interviewDate: e.target.value })} className={field} />
            <p className="text-sm text-stone-500 mt-2">Save the date first, then export it to your calendar below. No automatic reminders are sent.</p></div>
          <div className="space-y-3"><h3 className="font-medium">Preparation checklist</h3>
            <p className="text-sm text-stone-500">Suggested starting points; choose what fits this role. These are separate from Next actions.</p>
            {PREPARATION_TASKS.map(task => <label key={task.id} className="flex gap-3 items-start text-base">
              <input type="checkbox" className="mt-1 h-4 w-4" checked={draft.completed.includes(task.id)} onChange={e => change({ completed: e.target.checked ? [...draft.completed, task.id] : draft.completed.filter(id => id !== task.id) })} />{task.label}</label>)}
          </div>
          <div><label htmlFor="prep-notes" className="block text-sm font-medium mb-2">Your preparation notes</label>
            <textarea id="prep-notes" rows={4} maxLength={30000} value={draft.notes} onChange={e => change({ notes: e.target.value })} placeholder="Project examples, practice answers and questions to ask." className={field} /></div>
          <div className="space-y-3"><h3 className="font-medium">Your resource links</h3>
            <p className="text-sm text-stone-500">Add resources you trust. Links are user-provided, not reviewed recommendations.</p>
            {draft.resources.map((resource, i) => <div key={i} className="rounded-lg border border-stone-200 p-3 space-y-2">
              <label className="block text-sm">Resource title<input value={resource.title} maxLength={200} onChange={e => change({ resources: draft.resources.map((item, index) => index === i ? { ...item, title: e.target.value } : item) })} className={field} /></label>
              <label className="block text-sm">Resource URL<input type="url" value={resource.url} onChange={e => change({ resources: draft.resources.map((item, index) => index === i ? { ...item, url: e.target.value } : item) })} className={field} /></label>
              {!validatePreparation({ ...emptyPreparation(), resources: [resource] }) && <a href={resource.url} target="_blank" rel="noopener noreferrer" className="inline-block text-sm text-indigo-700 underline">Open resource in a new tab</a>}
              <button type="button" onClick={() => change({ resources: draft.resources.filter((_, index) => index !== i) })} className="block text-sm text-rose-700">Remove link</button>
            </div>)}
            <button type="button" disabled={draft.resources.length >= 20} onClick={() => change({ resources: [...draft.resources, { title: "", url: "" }] })} className="text-sm font-medium text-indigo-700 disabled:opacity-50">Add a resource link</button>
          </div>
        </fieldset>
        {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
        {message && <p role="status" className="text-sm text-emerald-700">{message}</p>}
        <div className="flex flex-wrap gap-3 items-center">
          <button disabled={busy || !dirty} className="rounded-lg bg-indigo-600 px-4 py-3 text-white font-medium disabled:opacity-50">{busy ? "Saving…" : "Save preparation"}</button>
          {dirty && <span className="text-sm text-amber-800">Unsaved changes — save before leaving this application.</span>}
        </div>
      </form>
    </div>
  </section>;
}
