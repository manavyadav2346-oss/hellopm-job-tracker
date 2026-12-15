export const PREPARATION_TASKS = [
  { id: "company", label: "Research the company and its product" },
  { id: "role", label: "Review the job requirements" },
  { id: "projects", label: "Prepare relevant project examples" },
  { id: "practice", label: "Practise role-specific questions" },
  { id: "questions", label: "Prepare questions for the interviewer" },
] as const;
export interface Preparation {
  jobDescription: string;
  interviewDate: string;
  notes: string;
  completed: string[];
  resources: { title: string; url: string }[];
}
export function emptyPreparation(): Preparation {
  return { jobDescription: "", interviewDate: "", notes: "", completed: [], resources: [] };
}
export function validatePreparation(value: Preparation): string | null {
  if (value.jobDescription.length > 30000 || value.notes.length > 30000) return "Keep each text field under 30,000 characters.";
  if (value.interviewDate) {
    const date = new Date(`${value.interviewDate}T00:00:00Z`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value.interviewDate) || Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value.interviewDate) return "Choose a valid interview date.";
  }
  if (value.resources.length > 20) return "Save up to 20 resources per application.";
  for (const resource of value.resources) {
    if (!resource.title.trim() || resource.title.length > 200) return "Give each resource a title of up to 200 characters.";
    try {
      const url = new URL(resource.url);
      if (!["https:", "http:"].includes(url.protocol) || url.username || url.password) return "Use a public http or https resource link without login details.";
    } catch { return "Enter a full resource link starting with https:// or http://."; }
  }
  if (value.completed.some(id => !PREPARATION_TASKS.some(task => task.id === id))) return "One checklist item is not recognised.";
  return null;
}
