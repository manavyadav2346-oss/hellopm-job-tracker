import { describe, expect, it } from "vitest";
import { applicationSuggestions, isPossibleJobAlert } from "../src/lib/gmail-review";
const apps = [
  { id: "pm", company: "Acme Private Limited", role: "Product Manager", contact_channel: "Recruiter <hiring@acme.example>" },
  { id: "ba", company: "Acme", role: "Business Analyst" },
  { id: "next", company: "Next", role: "Product Manager" },
  { id: "hp", company: "HP", role: "Data Analyst" },
  { id: "unicode", company: "Café Labs", role: "Product Intern" },
];
const fixtures = [
  { name: "direct interview", subject: "Acme: Product Manager interview invitation", snippet: "Please choose a time.", expected: ["pm", "ba"] },
  { name: "same company different role", subject: "Acme — Business Analyst assessment", snippet: "Complete your exercise.", expected: ["ba", "pm"] },
  { name: "sender contact without company text", subject: "Next steps for your application", snippet: "Can we speak tomorrow?", from: "Hiring <hiring@acme.example>", expected: ["pm"] },
  { name: "newsletter", subject: "Top jobs for you", snippet: "Acme is hiring.", expected: [] },
  { name: "generic next word", subject: "Your next interview steps", snippet: "Thank you for applying.", expected: [] },
  { name: "substring collision", subject: "Macme Product Manager", snippet: "We received your application.", expected: [] },
  { name: "short employer with role", subject: "HP Data Analyst interview", snippet: "Join us on Friday.", expected: ["hp"] },
  { name: "short employer without role", subject: "HP newsletter", snippet: "New products this week.", expected: [] },
  { name: "unicode employer", subject: "Café Labs — Product Intern", snippet: "Your application was received.", expected: ["unicode"] },
  { name: "explicit outcome is still a hint only", subject: "Acme application update", snippet: "We will not move forward.", expected: ["pm", "ba"] },
];
describe("Realistic synthetic Gmail matching cases", () => {
  for (const fixture of fixtures) it(fixture.name, () => {
    const result = applicationSuggestions(fixture, apps);
    expect(result.map(item => item.application.id)).toEqual(fixture.expected);
    expect(result.every(item => item.reasons.length > 0)).toBe(true);
    expect(result.every(item => !('stage' in item))).toBe(true);
  });
  it("does not match a lookalike sender by substring", () => {
    expect(applicationSuggestions({ subject: "Hello", snippet: "", from: "hiring@acme.example.attacker.com" }, apps)).toEqual([]);
  });
  it("labels recommendations even when a role and company match", () => {
    const mail = { subject: "Recommended jobs: Acme Product Manager", snippet: "" };
    expect(isPossibleJobAlert(mail)).toBe(true);
    expect(applicationSuggestions(mail, apps).map(item => item.application.id)).toEqual(["pm"]);
  });
});
