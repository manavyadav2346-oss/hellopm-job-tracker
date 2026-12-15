"use client";
import { useEffect, useState } from "react";
import { useApp } from "@/context/AppContext";
import { getSupabaseClient } from "@/lib/supabase/client";
import type { ReminderFrequency } from "@/lib/reminders";
export function EmailReminders() {
  const {user,isPreviewMode}=useApp();
  const [open,setOpen]=useState(false),[frequency,setFrequency]=useState<ReminderFrequency>("off"),[busy,setBusy]=useState(false),[loaded,setLoaded]=useState(false),[error,setError]=useState(""),[message,setMessage]=useState("");
  useEffect(()=>{
    let active=true; setLoaded(false); setError("");setMessage("");setFrequency("off");
    if(!user || isPreviewMode) return;
    const client=getSupabaseClient(); if(!client) return;
    client.from("reminder_preferences").select("frequency").eq("user_id",user.id).maybeSingle().then(({data,error})=>{
      if(!active)return;
      if(error)setError("Reminder settings are not available yet. Your current preference has not changed.");
      else {setFrequency(data?.frequency || "off");setLoaded(true);}
    });
    return ()=>{active=false;};
  },[user?.id,isPreviewMode]);
  if(!user || isPreviewMode)return null;
  return <section className="rounded-xl border border-stone-200 bg-white p-4 space-y-3">
    <button type="button" aria-expanded={open} onClick={()=>setOpen(!open)} className="text-sm font-semibold text-indigo-700">Email reminders</button>
    {open && <div className="space-y-3">
      <p className="text-sm text-stone-600">Optional digest to your account email, with a count of pending tasks due today or overdue. No email when there are no due tasks. Dates use India Standard Time.</p>
      <p className="text-sm text-amber-800">Setup required: preferences alone do not enable delivery. Email sending stays off until the app owner configures and verifies the sender and schedule.</p>
      <label className="block text-sm font-medium">Frequency<select disabled={!loaded || busy} value={frequency} onChange={e=>{setFrequency(e.target.value as ReminderFrequency);setMessage("");}} className="block mt-2 rounded-lg border border-stone-300 p-3 text-base">
        <option value="off">Off</option><option value="daily">Daily</option><option value="weekly">Weekly (Monday)</option>
      </select></label>
      <button disabled={!loaded || busy} className="rounded-lg bg-indigo-600 px-4 py-3 text-white disabled:opacity-50" onClick={async()=>{
        if(!user || busy)return;setBusy(true);setError("");setMessage("");
        try {const client=getSupabaseClient();if(!client)throw new Error();
          const {error}=await client.from("reminder_preferences").upsert({user_id:user.id,frequency,updated_at:new Date().toISOString()});
          if(error)throw error;setMessage(frequency==="off"?"Reminders turned off. A message already being sent may still arrive.":"Preference saved. Delivery depends on sender and schedule setup.");
        }catch{setError("Could not save your preference. Please try again.");}finally{setBusy(false);}
      }}>{busy?"Saving…":"Save reminder preference"}</button>
      {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}{message && <p role="status" className="text-sm text-emerald-700">{message}</p>}
    </div>}
  </section>;
}
