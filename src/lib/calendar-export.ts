export interface CalendarEntry { id: string; title: string; date: string }
export function validCalendarDate(date: string): boolean {
  const parsed = new Date(`${date}T00:00:00Z`);
  return /^\d{4}-\d{2}-\d{2}$/.test(date) && !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date;
}
function escapeText(value: string) {
  return value.replace(/\\/g, "\\\\").replace(/\r\n|\r|\n/g, "\\n").replace(/;/g, "\\;").replace(/,/g, "\\,");
}
function fold(line: string): string {
  const encoder = new TextEncoder(); let output = "", bytes = 0;
  for (const char of line) {
    const length = encoder.encode(char).length;
    if (bytes + length > 75) { output += "\r\n "; bytes = 1; }
    output += char; bytes += length;
  }
  return output;
}
/** Date-only export. No attendees, private notes, access tokens or automatic notifications. */
export function calendarFile(entry: CalendarEntry, now = new Date()): string {
  if (!validCalendarDate(entry.date)) throw new Error("Choose a valid saved date before exporting.");
  const end = new Date(`${entry.date}T00:00:00Z`); end.setUTCDate(end.getUTCDate() + 1);
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Job Tracker//Calendar Export//EN", "CALSCALE:GREGORIAN", "BEGIN:VEVENT",
    `UID:${encodeURIComponent(entry.id)}@job-tracker`,
    `DTSTAMP:${now.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "")}`,
    `DTSTART;VALUE=DATE:${entry.date.replace(/-/g, "")}`,
    `DTEND;VALUE=DATE:${end.toISOString().slice(0, 10).replace(/-/g, "")}`,
    `SUMMARY:${escapeText(entry.title)}`,
    "DESCRIPTION:Date-only entry exported from Job Tracker. Review the time and notification settings in your calendar. Changes in Job Tracker do not sync automatically.",
    "TRANSP:TRANSPARENT", "END:VEVENT", "END:VCALENDAR", ""].map(fold).join("\r\n");
}
