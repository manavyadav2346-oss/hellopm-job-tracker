"use client";
import { useState } from "react";
import { applicationKey, ImportRow, reviewCsv } from "@/lib/csv-import";
import { DataService } from "@/lib/data-service";
import { useApp } from "@/context/AppContext";

export function CsvImport({ onImported }: { onImported: () => Promise<void> }) {
  const { user, isPreviewMode } = useApp();
  const [open, setOpen] = useState(false), [busy, setBusy] = useState(false);
  const [rows, setRows] = useState<ImportRow[]>([]), [selected, setSelected] = useState<number[]>([]);
  const [error, setError] = useState(""), [message, setMessage] = useState("");
  return <section className="rounded-xl border border-stone-200 bg-white p-4 space-y-4">
    <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="text-sm font-semibold text-indigo-700">Import applications from a CSV</button>
    {open && <div className="space-y-4">
      <p className="text-sm text-stone-600">Export your sheet as CSV. Required columns: company, role, application_date (YYYY-MM-DD). Optional: notes. Other columns are ignored. Imports start as Applied / No update received, with no next action. Review the rows before saving.</p>
      <a download="job-tracker-import-template.csv" href="data:text/csv;charset=utf-8,company%2Crole%2Capplication_date%2Cnotes%0AExample%20Company%2CProduct%20Analyst%2C2026-01-01%2CFictional%20example" className="text-sm text-indigo-700 underline">Download CSV template</a>
      <label className="block text-sm font-medium">Choose a CSV (maximum 500 KB, 100 applications)
        <input type="file" accept=".csv,text/csv" disabled={busy} className="mt-2 block w-full text-sm" onChange={async event => {
          const file = event.target.files?.[0]; setRows([]); setSelected([]); setError(""); setMessage("");
          if (!file) return;
          if (file.size > 500000) { setError("Choose a CSV under 500 KB."); return; }
          setBusy(true);
          try {
            const current = await DataService.getApplications(user?.id);
            const parsed = reviewCsv(await file.text(), current);
            setRows(parsed); setSelected(parsed.filter(r => !r.error && !r.duplicate).map(r => r.line));
          } catch (e) { setError(e instanceof Error ? e.message : "Unable to review this file."); }
          finally { setBusy(false); }
        }} />
      </label>
      <p className="text-sm text-stone-500">The CSV is read in your browser. Only selected application fields are sent to your account when you import. {isPreviewMode && "Sample mode: imports are temporary and disappear on refresh."}</p>
      {rows.length > 0 && <>
        <p className="text-sm font-medium">{selected.length} selected. Possible duplicates are unchecked; select one only if it is a separate application.</p>
        <div className="overflow-x-auto"><table className="w-full text-sm text-left"><thead><tr><th className="p-2">Select</th><th className="p-2">Company / role</th><th className="p-2">Date</th><th className="p-2">Review</th></tr></thead><tbody>{rows.map(row => <tr key={row.line} className="border-t border-stone-100">
          <td className="p-2"><input type="checkbox" aria-label={`Import row ${row.line}: ${row.data.company}`} disabled={busy || Boolean(row.error)} checked={selected.includes(row.line)} onChange={e => setSelected(values => e.target.checked ? [...values, row.line] : values.filter(n => n !== row.line))} /></td>
          <td className="p-2 break-words">{row.data.company}<br />{row.data.role}</td><td className="p-2">{row.data.application_date}</td><td className="p-2">{row.error || (row.duplicate ? "Possible duplicate" : "Ready")}</td>
        </tr>)}</tbody></table></div>
        <button disabled={busy || !selected.length} className="rounded-lg bg-indigo-600 px-4 py-3 text-white font-medium disabled:opacity-50" onClick={async () => {
          if (busy) return; setBusy(true); setError(""); setMessage("");
          const imported = new Set<number>(); let stopped = "";
          try {
            const current = await DataService.getApplications(user?.id);
            const currentKeys = new Set(current.map(app => applicationKey(app.company, app.role)));
            for (const row of rows.filter(r => selected.includes(r.line) && !r.error)) {
              if (!row.duplicate && currentKeys.has(applicationKey(row.data.company, row.data.role))) { stopped = "The application list changed. Choose the CSV again to review duplicates."; break; }
              try { await DataService.createApplication(row.data, user?.id); imported.add(row.line); }
              catch { stopped = `Stopped at row ${row.line}. Check the applications list before retrying: a request may have reached the server even if confirmation failed. Choose the CSV again to recheck duplicates.`; break; }
            }
            setRows(values => values.filter(r => !imported.has(r.line))); setSelected([]);
            setMessage(`${imported.size} application(s) imported.${isPreviewMode ? " Sample data only." : ""}`);
            if (stopped) setError(stopped);
            await onImported();
          } catch { setError("Import could not finish. Check the applications list, then choose the CSV again before retrying."); setSelected([]); }
          finally { setBusy(false); }
        }}>{busy ? "Working…" : `Import ${selected.length} selected application(s)`}</button>
      </>}
      {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
      {message && <p role="status" className="text-sm text-emerald-700">{message}</p>}
    </div>}
  </section>;
}
