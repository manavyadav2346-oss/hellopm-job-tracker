export type ReminderFrequency = "off" | "daily" | "weekly";
export function reminderDay(now: Date): string {
  return new Intl.DateTimeFormat("en-CA", {timeZone:"Asia/Kolkata",year:"numeric",month:"2-digit",day:"2-digit"}).format(now);
}
export function shouldSendDigest(frequency: string, now: Date): boolean {
  return frequency === "daily" || (frequency === "weekly" && new Date(`${reminderDay(now)}T00:00:00Z`).getUTCDay() === 1);
}
export function digestText(count: number, appUrl: string): string {
  return `You have ${count} pending Job Tracker task(s) due today or overdue.\n\nReview your tasks: ${appUrl}\n\nYou chose these reminders. Turn them off or change frequency in Applications > Email reminders.\nDates use India Standard Time. This message does not imply a recruiter update or rejection.`;
}
