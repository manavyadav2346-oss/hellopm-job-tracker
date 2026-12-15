"use client";
import { useCallback,useEffect,useState } from "react";
import Link from "next/link";
import { useApp } from "@/context/AppContext";
import { DataService } from "@/lib/data-service";
import { progressSummary } from "@/lib/progress";
export default function ProgressPage(){
 const {user,isPreviewMode}=useApp();
 const [summary,setSummary]=useState<ReturnType<typeof progressSummary>|null>(null),[busy,setBusy]=useState(true),[error,setError]=useState("");
 const load=useCallback(async()=>{setBusy(true);setError("");setSummary(null);
  try{const data=await DataService.getProgressData(user?.id);setSummary(progressSummary(data.applications,data.actions));}
  catch{setError("We couldn’t load your progress. Try again; counts are not available until loading succeeds.");}
  finally{setBusy(false);}
 },[user?.id,isPreviewMode]);
 useEffect(()=>{load();window.addEventListener("preview-data-reset",load);return()=>window.removeEventListener("preview-data-reset",load);},[load]);
 return <div className="max-w-5xl mx-auto space-y-6">
  <header className="flex flex-wrap gap-4 justify-between items-start"><div><h1 className="text-2xl font-bold text-stone-900">My progress</h1><p className="text-base text-stone-600 mt-2">A summary of your saved applications and chosen actions.</p></div><button disabled={busy} onClick={load} className="rounded-lg border border-stone-300 px-4 py-2 text-sm disabled:opacity-50">Refresh summary</button></header>
  {isPreviewMode && <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">Sample data only — these are fictional examples.</p>}
  {busy && <p role="status">Loading your summary…</p>}
  {error && <p role="alert" className="text-rose-700">{error}</p>}
  {!busy && summary && <>
   {summary.total===0 && <p className="rounded-lg bg-indigo-50 p-4">No applications yet. <Link className="text-indigo-700 underline" href="/applications/new">Add your first application</Link> to start your summary.</p>}
   <section className="rounded-xl bg-white border border-stone-200 p-6"><h2 className="text-lg font-semibold">Applications by current stage</h2><p className="text-sm text-stone-500 mt-1">{summary.total} saved records. Current stages, not conversion rates or a history of stage changes.</p>
    <dl className="grid grid-cols-2 sm:grid-cols-3 gap-5 mt-5">{summary.stages.map(s=><div key={s.stage}><dt className="text-sm text-stone-600">{s.stage}</dt><dd className="text-3xl font-semibold text-stone-900 mt-1">{s.count}</dd></div>)}</dl></section>
   <section className="rounded-xl bg-white border border-stone-200 p-6"><h2 className="text-lg font-semibold">Your tasks</h2>
    <dl className="grid grid-cols-2 sm:grid-cols-4 gap-5 mt-5">{[["Pending",summary.pending],["Overdue",summary.overdue],["Due today",summary.today],["Completed",summary.completed]].map(([label,count])=><div key={label}><dt className="text-sm text-stone-600">{label}</dt><dd className="text-3xl font-semibold mt-1">{count}</dd></div>)}</dl>
    <p className="text-sm text-stone-500 mt-4">Pending tasks belong to active submitted applications; drafts and closed records are excluded. Completed counts saved completed tasks across all applications. Overdue and due today are included in pending. Dates use your device’s local date.</p>
    <Link href="/" className="inline-block mt-4 text-indigo-700 underline text-sm">View Needs attention</Link>
   </section>
   <section className="rounded-xl bg-white border border-stone-200 p-6"><h2 className="text-lg font-semibold">No next action set: {summary.withoutAction}</h2><p className="text-base text-stone-600 mt-2">Active submitted applications without a pending task. This is not a warning: waiting may be the right choice. No reply does not mean rejection.</p></section>
   <section className="rounded-xl bg-white border border-stone-200 p-6"><h2 className="text-lg font-semibold">Saved interview dates — today and upcoming</h2><p className="text-sm text-stone-500 mt-1">Dates you recorded in Preparation for active submitted applications; not verified recruiter bookings.</p>
    {summary.interviews.length ? <ul className="divide-y divide-stone-100 mt-4">{summary.interviews.map(app=><li key={app.id} className="py-3 flex flex-wrap gap-3 justify-between"><Link href={`/applications/${app.id}`} className="text-indigo-700 underline">{app.company} · {app.role}</Link><time dateTime={app.preparation!.interviewDate}>{app.preparation!.interviewDate}</time></li>)}</ul>:<p className="text-base text-stone-600 mt-4">No upcoming interview dates recorded.</p>}
   </section>
  </>}
 </div>;
}
