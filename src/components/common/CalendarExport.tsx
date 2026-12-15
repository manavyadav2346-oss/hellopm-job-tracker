"use client";
import { useState } from "react";
import { CalendarEntry, calendarFile, validCalendarDate } from "@/lib/calendar-export";
export function CalendarExport({ entry }: { entry: CalendarEntry }) {
  const [error, setError] = useState("");
  if (!validCalendarDate(entry.date)) return null;
  return <div className="space-y-2">
    <button type="button" className="text-sm font-medium text-indigo-700 underline underline-offset-4" onClick={() => {
      setError("");
      try {
        const url = URL.createObjectURL(new Blob([calendarFile(entry)], { type: "text/calendar;charset=utf-8" }));
        const link = document.createElement("a"); link.href = url; link.download = "job-tracker-event.ics";
        document.body.appendChild(link); link.click(); link.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 10000);
      } catch { setError("Unable to export this date. Please try again."); }
    }}>Add to calendar (.ics)</button>
    <p className="text-sm text-stone-500">Downloads an all-day event. Open it in your calendar and review the time and alerts. Changes, rescheduling and completion do not sync; exporting again may create a duplicate.</p>
    {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
  </div>;
}
