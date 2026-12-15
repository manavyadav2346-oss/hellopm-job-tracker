import type { ApplicationFormData } from "../types/job";
import { getTodayLocalDateString } from "./dates";
export interface ImportRow { line: number; data: ApplicationFormData; error: string; duplicate: boolean }
export function applicationKey(company: string, role: string) {
  return [company, role].map(s => s.trim().replace(/\s+/g, " ").toLowerCase()).join("\u0000");
}
export function parseCsv(text: string): string[][] {
  if (text.length > 500000) throw new Error("Choose a CSV under 500 KB.");
  const rows: string[][] = []; let row: string[] = [], field = "", quoted = false, closed = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') { quoted = false; closed = true; }
      else field += c;
    } else if (c === '"') {
      if (field || closed) throw new Error("Unexpected quote in CSV. Export the sheet as CSV again.");
      quoted = true;
    } else if (c === ',' || c === '\n' || c === '\r') {
      row.push(field); field = ""; closed = false;
      if (c !== ',') {
        if (c === '\r' && text[i + 1] === '\n') i++;
        if (row.some(v => v.trim())) rows.push(row);
        row = [];
      }
    } else { if (closed) throw new Error("Unexpected text after a quoted field."); field += c; }
  }
  if (quoted) throw new Error("A quoted CSV field is unfinished.");
  row.push(field); if (row.some(v => v.trim())) rows.push(row);
  return rows;
}
export function reviewCsv(text: string, existing: {company: string; role: string}[], today = getTodayLocalDateString()): ImportRow[] {
  const records = parseCsv(text.replace(/^\uFEFF/, ""));
  if (records.length < 2) throw new Error("Include a header and at least one application.");
  if (records.length > 101) throw new Error("Import up to 100 applications at a time.");
  const headers = records[0].map(s => s.trim().toLowerCase().replace(/\s+/g, "_"));
  if (new Set(headers).size !== headers.length) throw new Error("Remove duplicate column headers.");
  for (const required of ["company", "role", "application_date"]) if (!headers.includes(required)) throw new Error(`Missing column: ${required}. Use the template below.`);
  const keys = new Set(existing.map(x => applicationKey(x.company, x.role)));
  return records.slice(1).map((cells, index) => {
    const get = (name: string) => (cells[headers.indexOf(name)] || "").trim();
    const date = get("application_date");
    const data: ApplicationFormData = { company: get("company"), role: get("role"), application_date: date, source: "Other", source_details: "CSV import", stage: "Applied", communication_state: "No update received", notes: get("notes") };
    let error = "";
    const parsed = new Date(`${date}T00:00:00Z`);
    if (cells.length !== headers.length) error = "Column count does not match the header.";
    else if (!data.company || !data.role) error = "Company and role are required.";
    else if (data.company.length > 200 || data.role.length > 200 || (data.notes?.length || 0) > 30000) error = "Company/role must be under 200 characters; notes under 30,000.";
    else if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0,10) !== date) error = "Use a valid date in YYYY-MM-DD format.";
    else if (date > today) error = "Applied date cannot be in the future.";
    const key = applicationKey(data.company, data.role), duplicate = keys.has(key);
    if (!error) keys.add(key);
    return { line: index + 2, data, error, duplicate };
  });
}
