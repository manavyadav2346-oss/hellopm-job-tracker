import { afterEach, describe, expect, it, vi } from "vitest";
import { authorizationURL, GMAIL_SCOPE, matchesState, newOAuthState, seal, sourceKey, unseal, validReview } from "../src/lib/gmail-security";
import { suggestedApplications } from "../src/lib/gmail-review";
afterEach(() => { vi.unstubAllEnvs(); vi.useRealTimers(); });
describe("Gmail pilot security and review", () => {
  it("encrypts credentials, rejects tampering, wrong kind, expiry and key rotation", () => {
    vi.stubEnv("GMAIL_COOKIE_KEY", "ab".repeat(32));
    const data = { kind: "session" as const, uid: "user-a", email: "test@example.com", token: "private-access-token", exp: Date.now() + 10000 };
    const value = seal(data);
    expect(value).not.toContain(data.token); expect(unseal(value, "session")).toEqual(data);
    expect(unseal(value, "state")).toBeNull(); expect(unseal(value, "session", data.exp)).toBeNull();
    const bytes = Buffer.from(value, "base64url"); bytes[30] ^= 1;
    expect(unseal(bytes.toString("base64url"), "session")).toBeNull();
    vi.stubEnv("GMAIL_COOKIE_KEY", "cd".repeat(32)); expect(unseal(value, "session")).toBeNull();
  });
  it("creates independent state and PKCE, requests read-only online access", () => {
    const state = newOAuthState("a"), other = newOAuthState("a");
    expect(state.state).not.toBe(other.state); expect(state.verifier).not.toBe(state.state);
    const url = new URL(authorizationURL("client", "https://example.com/callback", state));
    expect(url.searchParams.get("scope")).toBe(GMAIL_SCOPE);
    expect(url.searchParams.get("access_type")).toBe("online");
    expect(url.searchParams.get("code_challenge_method")).toBe("S256");
    expect(url.searchParams.get("code_challenge")).not.toBe(state.verifier);
    expect(matchesState(state.state, other.state)).toBe(false);
    expect(matchesState("ab", "éé")).toBe(false);
  });
  it("separates message keys by mailbox without exposing the email address", () => {
    expect(sourceKey("A@example.com", "123")).toBe(sourceKey("a@example.com", "123"));
    expect(sourceKey("a@example.com", "123")).not.toBe(sourceKey("b@example.com", "123"));
    expect(sourceKey("a@example.com", "123")).toMatch(/^gmail:[a-f0-9]{64}$/);
  });
  it("blocks invalid dates and oversized or empty reviewed notes", () => {
    vi.useFakeTimers(); vi.setSystemTime(new Date("2026-12-15T12:00:00Z"));
    expect(validReview(" Recruiter called ", "", "2026-12-14")).toBe(true);
    for (const date of ["2026-02-30", "2027-01-01", "bad"]) expect(validReview("note", "", date)).toBe(false);
    expect(validReview(" ", "", "2026-12-14")).toBe(false);
    expect(validReview("x".repeat(501), "", "2026-12-14")).toBe(false);
  });
  it("offers company hints without choosing a job or matching substrings", () => {
    const apps = [{ id: "1", company: "Acme", role: "PM" }, { id: "2", company: "Acme", role: "BA" }, { id: "3", company: "Me", role: "PM" }];
    expect(suggestedApplications({ subject: "Interview at ACME", snippet: "" }, apps).map(a => a.id)).toEqual(["1", "2"]);
    expect(suggestedApplications({ subject: "Macme newsletter", snippet: "" }, apps)).toEqual([]);
  });
});
