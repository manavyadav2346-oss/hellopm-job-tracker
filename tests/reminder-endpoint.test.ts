import {afterEach,describe,it,expect,vi} from "vitest";
import {GET} from "../src/app/api/reminders/digest/route";
afterEach(()=>vi.unstubAllEnvs());
describe("Reminder sender access gates",()=>{
 it("rejects missing credentials even when sending is disabled",async()=>{
  vi.stubEnv("CRON_SECRET","");expect((await GET(new Request("https://example.com"))).status).toBe(401);
 });
 it("does not send from preview with valid scheduler credentials",async()=>{
  vi.stubEnv("CRON_SECRET","test-secret");vi.stubEnv("REMINDERS_ENABLED","true");vi.stubEnv("VERCEL_ENV","preview");
  const response=await GET(new Request("https://example.com",{headers:{authorization:"Bearer test-secret"}}));
  expect(await response.json()).toEqual({status:"disabled"});
 });
 it("fails closed for incomplete production configuration",async()=>{
  vi.stubEnv("CRON_SECRET","test-secret");vi.stubEnv("REMINDERS_ENABLED","true");vi.stubEnv("VERCEL_ENV","production");vi.stubEnv("RESEND_API_KEY","");
  expect((await GET(new Request("https://example.com",{headers:{authorization:"Bearer test-secret"}}))).status).toBe(503);
 });
});
