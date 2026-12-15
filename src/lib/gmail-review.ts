export interface GmailPreview {
  source: string; subject: string; from: string; snippet: string; receivedAt: string;
  receipt: string; gmailUrl: string; saved: boolean;
}
/** Hints only: never picks an application or infers a hiring outcome. */
export function suggestedApplications<T extends { id: string; company: string; role: string }>(mail: Pick<GmailPreview, "subject" | "snippet">, applications: T[]): T[] {
  const normalize = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  const text = " " + normalize(mail.subject + " " + mail.snippet) + " ";
  return applications.filter(app => {
    const company = normalize(app.company);
    return company.length >= 3 && text.includes(" " + company + " ");
  }).slice(0, 3);
}
