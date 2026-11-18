import { describe, it, expect } from "vitest";
import { captureApplicationText, parseExplicitDate, possibleDuplicate } from "../src/lib/paste-capture";

describe("Paste capture review drafts", () => {
  it("extracts a confirmation and retains the original evidence without fabricating dates", () => {
    const text = "Thanks for applying for the Product Analyst role at Acme. We will be in touch.";
    const result = captureApplicationText(text);
    expect(result.application.company).toBe("Acme");
    expect(result.application.role).toBe("Product Analyst");
    expect(result.application.stage).toBe("Applied");
    expect(result.application.application_date).toBeUndefined();
    expect(result.application.notes).toContain(text);
  });
  it("recognises labelled job posts but never treats a listing as an application", () => {
    const result = captureApplicationText("Company: Example Ltd\nRole: APM\nApply here: https://www.linkedin.com/jobs/view/123");
    expect(result.application.company).toBe("Example Ltd");
    expect(result.application.role).toBe("APM");
    expect(result.application.source).toBe("LinkedIn");
    expect(result.application.stage).toBe("Draft");
  });
  it("leaves unknown fields empty instead of inventing a company or a role", () => {
    const result = captureApplicationText("Hello, we will call you next week.");
    expect(result.application.company).toBeUndefined();
    expect(result.application.role).toBeUndefined();
    expect(result.suggestedAction).toBeUndefined();
  });
  it("only proposes an explicitly dated action, never enrolling it automatically", () => {
    const result = captureApplicationText("Please submit your assignment by 29 October 2026.");
    expect(result.suggestedAction?.dueDate).toBe("2026-10-29");
    expect(result.application.application_date).toBeUndefined();
    expect(result.application.include_next_action).toBeUndefined();
    expect(result.interactionType).toBe("Take-home Assessment");
  });
  it.each(["Please submit your assignment by Friday.", "Please submit your assignment by 29 October.", "Interview scheduled on 2026-10-29."])("does not fabricate an action deadline for %s", text => {
    expect(captureApplicationText(text).suggestedAction).toBeUndefined();
  });
  it("only takes the application date from an explicit label", () => {
    expect(captureApplicationText("Company: Acme\nRole: Analyst\nApplication date: 2026-10-20\nSubmit assignment by 2026-10-29.").application.application_date).toBe("2026-10-20");
  });
  it("does not infer rejection or screening from an arbitrary recruiter message", () => {
    expect(captureApplicationText("Unfortunately we will not proceed. Company: Acme").application.stage).toBe("Draft");
  });
  it("rejects empty and oversized input", () => {
    expect(() => captureApplicationText("   ")).toThrow();
    expect(() => captureApplicationText("x".repeat(12001))).toThrow();
  });
});

describe("Explicit dates and duplicate warnings", () => {
  it("accepts explicit date formats and rejects impossible or ambiguous dates", () => {
    expect(parseExplicitDate("29 October 2026")).toBe("2026-10-29");
    expect(parseExplicitDate("October 29, 2026")).toBe("2026-10-29");
    expect(parseExplicitDate("2026-10-29")).toBe("2026-10-29");
    expect(parseExplicitDate("2026-02-30")).toBeUndefined();
    expect(parseExplicitDate("29 October")).toBeUndefined();
    expect(parseExplicitDate("10/11/26")).toBeUndefined();
  });
  it("warns about a matching company and role or URL, but not blank fields", () => {
    const app = { company: "Acme", role: "Product Analyst", job_url: "https://example.com/jobs/1" };
    expect(possibleDuplicate(app, { company: " acme ", role: "Product  Analyst" })).toBe(true);
    expect(possibleDuplicate(app, { job_url: app.job_url })).toBe(true);
    expect(possibleDuplicate(app, {})).toBe(false);
    expect(possibleDuplicate(app, { company: "Acme", role: "Designer" })).toBe(false);
  });
});

describe("Email link and contact guardrails", () => {
  it.each([
    ["https://www.linkedin.com/jobs/view/123", "LinkedIn"],
    ["https://www.naukri.com/job-listings-product-analyst-acme-123", "Job Board"],
    ["https://www.instahyre.com/job-123-product-analyst-at-acme", "Job Board"],
  ])("prefers the job page over footer links and ignores unlabelled addresses: %s", (job, source) => {
    const result = captureApplicationText(`Subject: Product Analyst at Acme\nFrom: noreply@example.com\nPrivacy: https://example.com/privacy\nView job: ${job}`);
    expect(result.application).toMatchObject({ company: "Acme", role: "Product Analyst", job_url: job, source });
    expect(result.application.contact_channel).toBeUndefined();
  });
  it("leaves footer links and no-reply contacts blank when there is no usable evidence", () => {
    const result = captureApplicationText("Contact us at support@example.com\nReply-To: no-reply@example.com\nhttps://www.linkedin.com/help");
    expect(result.application.job_url).toBeUndefined();
    expect(result.application.contact_channel).toBeUndefined();
    expect(result.application.company).toBeUndefined();
  });
  it("accepts explicitly labelled job URLs and recruiter addresses", () => {
    const result = captureApplicationText("Job URL: https://example.com/openings/42\nRecruiter email: Hiring Team <hiring@example.com>");
    expect(result.application).toMatchObject({ job_url: "https://example.com/openings/42", contact_channel: "hiring@example.com" });
  });
});

describe("Real-email template regression coverage (fictionalised)", () => {
  it("reads the primary LinkedIn application and explicit date, ignoring recommendations", () => {
    const result = captureApplicationText("LinkedIn\nYour application was sent to\nExample Labs\nProduct Intern\nExample Labs · Delhi\nApplied on November 18, 2026\nView similar jobs you may be interested in\nDesigner at Another Co\nhttps://www.linkedin.com/jobs/view/999");
    expect(result.application).toMatchObject({ company: "Example Labs", role: "Product Intern", application_date: "2026-11-18", stage: "Applied", source: "LinkedIn" });
    expect(result.application.job_url).toBeUndefined();
  });
  it("reads an Indeed body without needing the email subject", () => {
    expect(captureApplicationText("Indeed\nApplication submitted\nJunior Product\nManager\nExample Ltd - Remote\nThe following items were sent to Example Ltd. Good luck!").application).toMatchObject({ company: "Example Ltd", role: "Junior Product Manager", stage: "Applied", source: "Job Board" });
  });
  it("reads Naukri's primary application without treating applicant contact as recruiter contact", () => {
    const result = captureApplicationText("Naukri\nYour application was sent, Good luck!\nApplied on November 17, 2026\nAnalyst\nExample Labs\nTrack application\nSimilar jobs for you\nRecruiter will contact you at\napplicant@example.com");
    expect(result.application).toMatchObject({ company: "Example Labs", role: "Analyst", application_date: "2026-11-17", source: "Job Board" });
    expect(result.application.contact_channel).toBeUndefined();
  });
  it("recognises an interview invitation without inventing its deadline or application date", () => {
    const result = captureApplicationText("Thank you for your interest in the Product Intern position at Example Labs\nWe invite you to complete a short AI interview. Minimum connection: 10 Mbps.");
    expect(result.application).toMatchObject({ company: "Example Labs", role: "Product Intern", stage: "Interviewing" });
    expect(result.application.application_date).toBeUndefined();
    expect(result.suggestedAction).toBeUndefined();
  });
  it("keeps a conditional rejection sentence in an acknowledgement separate from an actual rejection", () => {
    const result = captureApplicationText("Thank you for your interest in Example Labs!\nWe received your application for Product Intern, and we will review it. If you are not selected, see our other jobs.");
    expect(result.application).toMatchObject({ company: "Example Labs", role: "Product Intern", stage: "Applied" });
    expect(result.reviewNotice).toBeUndefined();
  });
  it("flags explicit rejection for review without closing the application or guessing a year", () => {
    const result = captureApplicationText("Subject: Your application to Product Manager at Example it!\nApplied on Nov 13\nUnfortunately, we will not be moving forward with your application.");
    expect(result.application).toMatchObject({ company: "Example it!", role: "Product Manager", stage: "Applied" });
    expect(result.application.application_date).toBeUndefined();
    expect(result.reviewNotice).toContain("rejection");
    expect(result.application.include_next_action).toBeUndefined();
  });
  it("leaves the role blank when a receipt only names the employer", () => {
    const result = captureApplicationText("Thanks for applying to Example Labs! Our team will contact you if your skills match the role.");
    expect(result.application.company).toBe("Example Labs");
    expect(result.application.role).toBeUndefined();
  });
  it("does not confuse a company's social footer with the application source", () => {
    const result = captureApplicationText("We are delighted to receive your application for the position Product Analyst and want to thank you for your interest in Example Labs.\nFollow us on LinkedIn.");
    expect(result.application.source).toBe("Other");
  });
  it("does not label job recommendations as submitted applications", () => {
    expect(captureApplicationText("Indeed\nJobs for you\nProduct Analyst at Example Labs").application.stage).toBe("Draft");
  });
});
