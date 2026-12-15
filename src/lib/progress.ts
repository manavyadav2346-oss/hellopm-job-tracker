import type { Application, NextAction, ApplicationStage } from "../types/job";
import { getTodayLocalDateString } from "./dates";
export const STAGES: ApplicationStage[] = ["Draft", "Applied", "Screening", "Interviewing", "Offer", "Closed"];
export function progressSummary(apps: Application[], actions: NextAction[], today = getTodayLocalDateString()) {
  const ids=new Set(apps.map(a=>a.id));
  const active=new Set(apps.filter(a=>a.stage!=="Closed" && a.stage!=="Draft").map(a=>a.id));
  const pending=actions.filter(a=>a.status==="pending" && active.has(a.application_id));
  const tasksByApp=new Set(pending.map(a=>a.application_id));
  const interviews=apps.filter(a=>active.has(a.id) && a.preparation?.interviewDate && a.preparation.interviewDate>=today).sort((a,b)=>a.preparation!.interviewDate.localeCompare(b.preparation!.interviewDate));
  return {
    total:apps.length,
    stages:STAGES.map(stage=>({stage,count:apps.filter(a=>a.stage===stage).length})),
    pending:pending.length,
    overdue:pending.filter(a=>a.due_date<today).length,
    today:pending.filter(a=>a.due_date===today).length,
    completed:actions.filter(a=>a.status==="completed" && ids.has(a.application_id)).length,
    withoutAction:apps.filter(a=>active.has(a.id) && !tasksByApp.has(a.id)).length,
    interviews,
  };
}
