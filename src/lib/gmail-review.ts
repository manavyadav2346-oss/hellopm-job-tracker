export interface GmailPreview {
  source: string; subject: string; from: string; snippet: string; receivedAt: string;
  receipt: string; gmailUrl: string; saved: boolean;
}
type MatchableApplication = { id: string; company: string; role: string; contact_channel?: string | null };
export interface ApplicationSuggestion<T> { application: T; reasons: string[] }
function normalize(text: string) {
  return text.normalize("NFKC").toLowerCase().replace(/&amp;/g, " and ").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}
function contains(text: string, phrase: string) { return Boolean(phrase) && (` ${text} `).includes(` ${phrase} `); }
function email(text: string) { return text.match(/[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9.-]+\.[a-z]{2,}/i)?.[0].toLowerCase(); }
/** A recommendation can mention a company without being about an application. Never infer a stage. */
export function isPossibleJobAlert(mail: Pick<GmailPreview, "subject">): boolean {
  return /\b(job alerts?|jobs? (?:for you|recommended|matching)|recommended (?:jobs?|roles?)|top jobs?|similar jobs?|new jobs?|jobs? you may|job recommendations?)\b/i.test(mail.subject);
}
/** Explainable hints only: never picks an application or infers a hiring outcome. */
export function applicationSuggestions<T extends MatchableApplication>(mail: Pick<GmailPreview, "subject" | "snippet"> & { from?: string }, applications: T[]): ApplicationSuggestion<T>[] {
  const subject = normalize(mail.subject), snippet = normalize(mail.snippet);
  const sender = email(mail.from || "");
  const generic = new Set(["next", "indeed", "linkedin", "company", "careers", "team", "jobs", "recruiter", "recruitment"]);
  const alert = isPossibleJobAlert(mail);
  return applications.map((application, index) => {
    const fullCompany = normalize(application.company);
    // Remove only legal endings, never shorten a company to an arbitrary first word.
    const company = fullCompany.replace(/(?:\s+(?:private limited|pvt ltd|pvt limited|limited|ltd|incorporated|inc|llc))+$/, "");
    const role = normalize(application.role);
    const roleMatch = role.length >= 5 && contains(subject + " " + snippet, role);
    const contact = email(application.contact_channel || "");
    const contactMatch = Boolean(sender && contact && sender === contact);
    const companySubject = company.length >= 2 && contains(subject, company);
    const companyBody = company.length >= 2 && contains(snippet, company);
    const companyMatch = companySubject || companyBody;
    const distinctive = company.length >= 3 && !generic.has(company);
    const reasons: string[] = [];
    if (contactMatch) reasons.push("Sender matches saved contact");
    if (companyMatch) reasons.push(companySubject ? "Company mentioned in subject" : "Company mentioned in preview");
    if (roleMatch) reasons.push("Role mentioned");
    // Avoid role-only matches, common-word employers, short brands without role evidence,
    // and recommendation emails that merely list a company.
    const eligible = contactMatch || (companyMatch && (distinctive || roleMatch) && (!alert || roleMatch));
    return { application, reasons, score: eligible ? (contactMatch ? 10 : 0) + (companySubject ? 4 : companyBody ? 2 : 0) + (roleMatch ? 3 : 0) : 0, index };
  }).filter(item => item.score > 0).sort((a, b) => b.score - a.score || a.index - b.index).slice(0, 3).map(({ application, reasons }) => ({ application, reasons }));
}
export function suggestedApplications<T extends MatchableApplication>(mail: Pick<GmailPreview, "subject" | "snippet"> & { from?: string }, applications: T[]): T[] {
  return applicationSuggestions(mail, applications).map(item => item.application);
}
