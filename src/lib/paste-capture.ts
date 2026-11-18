import type { ApplicationFormData, InteractionType } from "../types/job";

export interface CapturedDetails {
  application: Partial<ApplicationFormData>;
  summary: string;
  interactionType: InteractionType;
  originalText: string;
  reviewNotice?: string;
  suggestedAction?: { title: string; dueDate: string };
}

function clean(value?: string): string | undefined {
  return value?.trim().replace(/[.!;,]+$/, "").trim() || undefined;
}

// Only accept unambiguous, explicitly dated calendar dates. Never guess the year.
export function parseExplicitDate(text: string): string | undefined {
  const iso = text.match(/\b(20\d{2})-(\d{2})-(\d{2})\b/);
  const named = text.match(/\b(\d{1,2})(?:st|nd|rd|th)?\s+(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s*,?\s*(20\d{2})\b/i);
  const us = text.match(/\b(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+(\d{1,2})(?:st|nd|rd|th)?\s*,?\s*(20\d{2})\b/i);
  const months = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
  let y: number, m: number, d: number;
  if (iso) { y = +iso[1]; m = +iso[2]; d = +iso[3]; }
  else if (named) { y = +named[3]; m = months.indexOf(named[2].slice(0, 3).toLowerCase()) + 1; d = +named[1]; }
  else if (us) { y = +us[3]; m = months.indexOf(us[1].slice(0, 3).toLowerCase()) + 1; d = +us[2]; }
  else return;
  const date = new Date(Date.UTC(y, m - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) return;
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

// Restrict template extraction to the primary application, before recommendations.
function primaryMessage(text: string): string {
  return text.split(/^\s*(?:View similar jobs|Similar jobs for you|Top jobs looking for your skills|Now, take these next steps|Boost your hiring potential)\b/im)[0];
}

function emailDetails(text: string): { company?: string; role?: string } {
  const lines = text.split(/\n/).map(line => line.trim()).filter(Boolean);
  const sentIndex = lines.findIndex(line => /^Your application was sent to(?:\s|$)/i.test(line));
  if (sentIndex >= 0) {
    const inline = lines[sentIndex].replace(/^Your application was sent to\s*/i, "");
    const company = inline || lines[sentIndex + 1];
    const role = lines[sentIndex + (inline ? 1 : 2)];
    if (company && role && !/^(?:Applied on|Track application|https?:)/i.test(role)) return { company, role };
  }
  // Indeed supplies an explicit subject and a separate submitted-to sentence.
  const indeedRole = text.match(/^(?:Subject:\s*)?Indeed Application:\s*(.+)$/im)?.[1];
  const indeedCompany = text.match(/The following items were sent to (.+?)\. Good luck!/i)?.[1];
  if (indeedCompany && /Application submitted/i.test(text)) {
    const submitted = lines.findIndex(line => /^Application submitted$/i.test(line));
    const employer = lines.findIndex((line, index) => index > submitted && line.startsWith(indeedCompany));
    const bodyRole = submitted >= 0 && employer > submitted ? lines.slice(submitted + 1, employer).join(" ") : undefined;
    if (indeedRole || bodyRole) return { company: indeedCompany, role: indeedRole || bodyRole };
  }
  // Naukri's receipt puts date, role and employer before the Track application link.
  const appliedIndex = lines.findIndex(line => /^Applied on\s+/i.test(line));
  if (/\bnaukri\b/i.test(text) && /Your application was sent,?\s*Good luck!/i.test(text) && appliedIndex >= 0) {
    const role = lines[appliedIndex + 1], company = lines[appliedIndex + 2];
    if (role && company && /^Track application$/i.test(lines[appliedIndex + 3] ?? "")) return { company, role };
  }
  const acknowledgement = text.match(/^(?:Subject:\s*)?Application acknowledgement for (.+?) at (.+)$/im);
  if (acknowledgement) return { company: acknowledgement[2], role: acknowledgement[1] };
  const applicationSubject = text.match(/^(?:Subject:\s*)?Your application to (.+?) at (.+)$/im);
  if (applicationSubject) return { role: applicationSubject[1], company: applicationSubject[2] };
  const interest = text.match(/Thank you for your interest in the (.+?) position at ([^\n]+)/i);
  if (interest) return { role: interest[1], company: interest[2].replace(/ in .+$/, "").replace(/[.]+$/, "") };
  const receiptRole = text.match(/(?:received your application for|receive your application for the position)\s+(.+?)(?:, and| and want to|\n|$)/i)?.[1];
  const interestCompany = text.match(/(?:thank you for your interest in|Thank you for your interest in|Thanks for applying to) ([^!\n.]+)/i)?.[1];
  return { role: receiptRole, company: interestCompany };
}

export function captureApplicationText(input: string): CapturedDetails {
  const text = input.trim();
  if (!text) throw new Error("Paste a message or job description first.");
  if (text.length > 12000) throw new Error("Please paste up to 12,000 characters at a time.");
  const primary = primaryMessage(text);
  const template = emailDetails(primary);
  const companyLabel = primary.match(/^\s*(?:company|organisation|organization|employer)\s*:\s*(.+)$/im);
  const roleLabel = primary.match(/^\s*(?:role|job title|position)\s*:\s*(.+)$/im);
  const confirmation = primary.match(/(?:applying|applied|application)\s+(?:for|to)\s+(?:the\s+)?([^\n.!?]+?)\s+(?:role\s+|position\s+)?at\s+([^\n.!?]+)/i);
  const roleAt = primary.match(/^(?:subject:\s*|job title:\s*)?([^\n:!?]{2,90}?)\s+at\s+([^\n.!?]{2,90})\s*[.!]?\s*$/im);
  const fallback = roleAt && !/^(?:please|contact|find|visit|reach|meet|join|interview|thank|thanks|we|you|i|recruiter)\b/i.test(roleAt[1].trim()) ? roleAt : null;
  const company = (companyLabel?.[1] || template.company || confirmation?.[2] || fallback?.[2])?.trim().replace(/[.;,]+$/, "").trim() || undefined;
  const role = clean(roleLabel?.[1] || template.role || confirmation?.[1] || fallback?.[1])?.replace(/\s+(?:role|position)$/i, "");
  const labelledUrl = text.match(/^\s*(?:job url|job link|job posting|posting url)\s*:\s*(https?:\/\/[^\s<>"']+)/im)?.[1];
  const links = primary.match(/https?:\/\/[^\s<>"']+/gi) ?? [];
  const jobLink = links.map(link => {
    try {
      const { hostname, pathname } = new URL(link);
      if (/(?:^|\.)linkedin\.com$/i.test(hostname) && /^\/jobs\/view\//i.test(pathname)) return { link, source: "LinkedIn" as const, name: "LinkedIn" };
      if (/(?:^|\.)naukri\.com$/i.test(hostname) && /^\/job-listings-/i.test(pathname)) return { link, source: "Job Board" as const, name: "Naukri" };
      if (/(?:^|\.)instahyre\.com$/i.test(hostname) && /^\/job-/i.test(pathname)) return { link, source: "Job Board" as const, name: "Instahyre" };
    } catch { /* Ignore malformed links. */ }
  }).find(item => item && (!labelledUrl || item.link === labelledUrl));
  const url = (labelledUrl || jobLink?.link)?.replace(/[).,;]+$/, "");
  const contact = text.match(/^\s*(?:recruiter email|contact email|reply-to)\s*:\s*(?:[^\n<>]*<)?([A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,})/im)?.[1];
  const email = contact && !/^(?:no[._-]?reply|do[._-]?not[._-]?reply)(?:[+._-][^@]*)?@/i.test(contact) ? contact : undefined;
  const receipt = /\b(?:thank(?:s| you) for applying|thank you for your application|we (?:have )?received your application|receive your application for the position|application (?:has been )?(?:submitted|received)|your application was sent|you(?:'ve| have) applied)\b/i.test(primary);
  const invitation = /(?:invite you to|invitation to).{0,100}interview|(?:short,?\s*AI interview)/is.test(primary);
  // Explicit negative outcome is surfaced for review; never close an application by pasting.
  const rejection = /(?:we will not be moving forward with your application|we (?:are unable|will not be able) to proceed with your application|your application (?:has been|was) unsuccessful)/i.test(primary);
  const reviewNotice = rejection ? "This message reports a rejection. Review the details, then use Mark rejected on the application to close it and clear pending actions." : invitation ? "Interview invitation detected. No deadline was found unless shown below. Review the stage and choose your next action." : undefined;
  const dateLine = primary.match(/^\s*(?:application date|date applied|applied on)(?:\s*:\s*|\s+)(.+)$/im)?.[1];
  // Only a clearly stated action deadline becomes a suggestion; review is required.
  const actionLine = text.split(/\n|(?<=[.!?])\s+/).find(line => /\b(?:submit|complete|send)\b/i.test(line) && /\b(?:by|before|due|deadline)\b/i.test(line));
  const dueDate = actionLine ? parseExplicitDate(actionLine) : undefined;
  const suggestedAction = dueDate && actionLine ? { title: actionLine.trim().slice(0, 180), dueDate } : undefined;
  const interactionType: InteractionType = /\b(?:assignment|assessment|take-home)\b/i.test(text) ? "Take-home Assessment" : "Note / Update";
  const summary = text.replace(/\s+/g, " ").slice(0, 240);
  return {
    originalText: text, summary, interactionType, suggestedAction, reviewNotice,
    application: {
      company, role,
      // A job listing alone is not evidence that an application was submitted.
      stage: invitation ? "Interviewing" : receipt || rejection ? "Applied" : "Draft",
      application_date: dateLine ? parseExplicitDate(dateLine) : undefined,
      source: jobLink?.source ?? (/^(?:From:\s*)?LinkedIn(?:\s*<|\s*$)|jobs-noreply@linkedin\.com/im.test(primary) ? "LinkedIn" : /^(?:From:\s*)?(?:Naukri|Indeed(?: Apply)?|Instahyre)(?:\s*<|\s*$)|(?:info@naukri\.com|indeedapply@indeed\.com)/im.test(primary) ? "Job Board" : "Other"),
      source_details: jobLink?.name ?? primary.match(/\b(naukri|indeed|instahyre)\b/i)?.[1] ?? "Pasted text",
      job_url: url,
      contact_channel: email,
      notes: `Original pasted text:\n${text}`,
    },
  };
}

export function possibleDuplicate(app: { company: string; role: string; job_url?: string | null }, draft: Partial<ApplicationFormData>): boolean {
  const normalize = (s?: string | null) => (s || "").trim().toLowerCase().replace(/\s+/g, " ");
  return Boolean((draft.company && draft.role && normalize(app.company) === normalize(draft.company) && normalize(app.role) === normalize(draft.role)) || (draft.job_url && normalize(app.job_url) === normalize(draft.job_url)));
}
