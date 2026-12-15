import { describe,it,expect } from "vitest";
import {progressSummary} from "../src/lib/progress";
import type {Application,NextAction} from "../src/types/job";
describe("Personal progress",()=>{
 it("keeps zero data neutral",()=>{const s=progressSummary([],[]);expect(s.total).toBe(0);expect(s.withoutAction).toBe(0);expect(s.interviews).toEqual([]);});
 it("excludes closed/draft pending tasks, includes completed history, and uses saved interview dates",()=>{
  const apps=[{id:"a",stage:"Applied",preparation:{interviewDate:"2026-12-20"}},{id:"b",stage:"Closed",preparation:{interviewDate:"2026-12-20"}},{id:"c",stage:"Draft"},{id:"d",stage:"Interviewing"}] as Application[];
  const tasks=[{application_id:"a",status:"pending",due_date:"2026-12-15"},{application_id:"b",status:"pending",due_date:"2026-12-01"},{application_id:"c",status:"pending",due_date:"2026-12-01"},{application_id:"b",status:"completed"},{application_id:"a",status:"cancelled"},{application_id:"unknown",status:"completed"}] as NextAction[];
  const s=progressSummary(apps,tasks,"2026-12-15");expect(s.pending).toBe(1);expect(s.today).toBe(1);expect(s.overdue).toBe(0);expect(s.completed).toBe(1);expect(s.withoutAction).toBe(1);expect(s.interviews.map(a=>a.id)).toEqual(["a"]);expect(s.stages.reduce((n,x)=>n+x.count,0)).toBe(4);
 });
});
