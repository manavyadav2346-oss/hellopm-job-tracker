import { describe,it,expect } from "vitest";
import { reminderDay,shouldSendDigest,digestText } from "../src/lib/reminders";
describe("Reminder policy",()=>{
 it("uses IST at the UTC day boundary",()=>expect(reminderDay(new Date("2026-12-14T20:00:00Z"))).toBe("2026-12-15"));
 it("sends weekly only on Monday and never when off",()=>{
  const monday=new Date("2026-12-14T04:00:00Z"),tuesday=new Date("2026-12-15T04:00:00Z");
  expect(shouldSendDigest("weekly",monday)).toBe(true);expect(shouldSendDigest("weekly",tuesday)).toBe(false);
  expect(shouldSendDigest("off",monday)).toBe(false);expect(shouldSendDigest("daily",tuesday)).toBe(true);
 });
 it("keeps email contents minimal and includes off-switch guidance",()=>{
  const text=digestText(3,"https://example.com/applications");expect(text).toContain("3 pending");expect(text).toContain("Turn them off");expect(text).toContain("does not imply");
 });
});
