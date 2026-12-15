import { describe, it, expect } from "vitest";
import { calendarFile } from "../src/lib/calendar-export";
describe("Calendar date-only export", () => {
  it("uses next-day exclusive end across year boundaries", () => {
    const file=calendarFile({id:"task-1",title:"Prepare",date:"2026-12-31"});
    expect(file).toContain("DTSTART;VALUE=DATE:20261231");
    expect(file).toContain("DTEND;VALUE=DATE:20270101");
    expect(file).not.toMatch(/ATTENDEE|VALARM/);
  });
  it("escapes injected properties and folds Unicode safely", () => {
    const file=calendarFile({id:"id\r\n",title:"Hello\nATTENDEE:someone; " + "面".repeat(80),date:"2028-02-29"});
    expect(file).not.toContain("\r\nATTENDEE:");
    expect(file).toContain("Hello\\nATTENDEE:someone\\;");
    expect(file.split("\r\n").every(line=>new TextEncoder().encode(line).length<=75)).toBe(true);
  });
  it("rejects impossible dates", () => {
    expect(()=>calendarFile({id:"1",title:"Test",date:"2026-02-30"})).toThrow();
  });
});
