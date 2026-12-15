import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
const { getUser, from } = vi.hoisted(() => ({ getUser: vi.fn(), from: vi.fn() }));
vi.mock("@supabase/supabase-js", () => ({ createClient: () => ({ auth: { getUser }, from }) }));
import { GET, POST } from "../src/app/api/integrations/gmail/route";
import { GET as callback } from "../src/app/api/integrations/gmail/callback/route";
import { GMAIL_COOKIE, STATE_COOKIE, newOAuthState, seal } from "../src/lib/gmail-security";
const base = "https://example.com";
function request(action?: string, cookie?: string, extra = {}) {
  return new NextRequest(base + "/api/integrations/gmail", { method: action ? "POST" : "GET", headers: { origin: base, authorization: "Bearer user-token", ...(cookie ? { cookie } : {}), ...extra }, ...(action ? { body: JSON.stringify({ action }) } : {}) });
}
beforeEach(() => {
  vi.stubEnv("VERCEL_ENV", "preview"); vi.stubEnv("GMAIL_PILOT_ENABLED", "true"); vi.stubEnv("GMAIL_BASE_URL", base);
  vi.stubEnv("GMAIL_CLIENT_ID", "public-client"); vi.stubEnv("GMAIL_CLIENT_SECRET", "private-secret"); vi.stubEnv("GMAIL_COOKIE_KEY", "ab".repeat(32)); vi.stubEnv("GMAIL_PILOT_EMAILS", "pilot@example.com");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co"); vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "public-key");
  getUser.mockResolvedValue({ data: { user: { id: "a", email: "pilot@example.com", email_confirmed_at: "confirmed" } }, error: null });
  vi.stubGlobal("fetch", vi.fn());
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.clearAllMocks(); });
describe("Gmail route access boundaries", () => {
  it("fails closed outside preview and when disabled", async () => {
    vi.stubEnv("VERCEL_ENV", "production"); expect((await GET(request())).status).toBe(503);
    vi.stubEnv("VERCEL_ENV", "preview"); vi.stubEnv("GMAIL_PILOT_ENABLED", "false"); expect((await GET(request())).status).toBe(503);
    expect(fetch).not.toHaveBeenCalled();
  });
  it("rejects cross-origin mutations, missing login and non-pilot accounts", async () => {
    expect((await POST(request("connect", undefined, { origin: "https://attacker.com" }))).status).toBe(403);
    expect((await GET(request(undefined, undefined, { authorization: "" }))).status).toBe(401);
    getUser.mockResolvedValueOnce({ data: { user: { id: "b", email: "other@example.com", email_confirmed_at: "yes" } } });
    expect((await GET(request())).status).toBe(403); expect(fetch).not.toHaveBeenCalled();
  });
  it("does not expose or use another Job Tracker user's mailbox cookie", async () => {
    const cookie = seal({ kind: "session", uid: "other-user", email: "private@example.com", token: "secret-token", exp: Date.now() + 10000 });
    const result = await GET(request(undefined, `${GMAIL_COOKIE}=${cookie}`));
    expect(await result.json()).toEqual({ connected: false });
    expect((await POST(request("check", `${GMAIL_COOKIE}=${cookie}`))).status).toBe(401);
    expect(fetch).not.toHaveBeenCalled();
  });
  it("issues a secure state cookie without exposing a secret to the browser", async () => {
    const response = await POST(request("connect")); const payload = JSON.stringify(await response.json());
    expect(response.status).toBe(200); expect(payload).not.toContain("private-secret");
    const cookie = response.cookies.get(STATE_COOKIE)!;
    expect(cookie.httpOnly).toBe(true); expect(cookie.secure).toBe(true); expect(cookie.sameSite).toBe("lax");
    expect(response.headers.get("cache-control")).toContain("no-store");
  });
  it("rejects callback with wrong state before any token exchange", async () => {
    const state = newOAuthState("a");
    const response = await callback(new NextRequest(base + "/api/integrations/gmail/callback?state=wrong&code=stolen", { headers: { cookie: `${STATE_COOKIE}=${seal(state)}` } }));
    expect(response.headers.get("location")).toContain("invalid_state"); expect(fetch).not.toHaveBeenCalled();
    expect(response.cookies.get(STATE_COOKIE)?.maxAge).toBe(0);
  });
  it("handles consent cancellation without importing anything", async () => {
    const state = newOAuthState("a");
    const response = await callback(new NextRequest(base + `/api/integrations/gmail/callback?state=${state.state}&error=access_denied`, { headers: { cookie: `${STATE_COOKIE}=${seal(state)}` } }));
    expect(response.headers.get("location")).toContain("cancelled"); expect(fetch).not.toHaveBeenCalled(); expect(from).not.toHaveBeenCalled();
  });
  it("requires a signed, current receipt owned by the logged-in user before saving", async () => {
    const cookie = seal({ kind: "session", uid: "a", email: "pilot@example.com", token: "secret", exp: Date.now() + 10000 });
    expect((await POST(request("save", `${GMAIL_COOKIE}=${cookie}`))).status).toBe(401);
    expect(from).not.toHaveBeenCalled();
  });

  it("saves only approved fields to an owned application, and treats duplicate retries as saved", async () => {
    const cookie = seal({ kind: "session", uid: "a", email: "pilot@example.com", token: "secret", exp: Date.now() + 10000 });
    const receipt = seal({ kind: "receipt", uid: "a", source: "gmail:" + "a".repeat(64), exp: Date.now() + 10000 });
    const single = vi.fn().mockResolvedValueOnce({ data: { id: "11111111-1111-1111-1111-111111111111" } }).mockResolvedValueOnce({ data: { id: "note" } });
    const chain = { select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(), insert: vi.fn().mockReturnThis(), single };
    from.mockReturnValue(chain);
    const make = () => new NextRequest(base + "/api/integrations/gmail", { method: "POST", headers: { origin: base, authorization: "Bearer user-token", cookie: `${GMAIL_COOKIE}=${cookie}` }, body: JSON.stringify({ action: "save", receipt, applicationId: "11111111-1111-1111-1111-111111111111", summary: " Reviewed note ", details: "", date: "2026-01-01" }) });
    expect(await (await POST(make())).json()).toEqual({ saved: true });
    expect(chain.eq).toHaveBeenCalledWith("user_id", "a");
    expect(chain.insert).toHaveBeenCalledWith(expect.objectContaining({ summary: "Reviewed note", details: null, user_id: "a", type: "Email Received" }));
    expect(Object.keys(chain.insert.mock.calls[0][0])).not.toContain("stage");
    single.mockResolvedValueOnce({ data: { id: "11111111-1111-1111-1111-111111111111" } }).mockResolvedValueOnce({ error: { code: "23505" } });
    expect(await (await POST(make())).json()).toEqual({ saved: true, alreadySaved: true });
  });
  it("refuses writes when selected application is unavailable to the user", async () => {
    const cookie = seal({ kind: "session", uid: "a", email: "pilot@example.com", token: "secret", exp: Date.now() + 10000 });
    const receipt = seal({ kind: "receipt", uid: "a", source: "gmail:" + "b".repeat(64), exp: Date.now() + 10000 });
    const chain = { select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(), single: vi.fn().mockResolvedValue({ data: null, error: { code: "not_found" } }), insert: vi.fn() };
    from.mockReturnValue(chain);
    const response = await POST(new NextRequest(base + "/api/integrations/gmail", { method: "POST", headers: { origin: base, authorization: "Bearer user-token", cookie: `${GMAIL_COOKIE}=${cookie}` }, body: JSON.stringify({ action: "save", receipt, applicationId: "11111111-1111-1111-1111-111111111111", summary: "note", details: "", date: "2026-01-01" }) }));
    expect(response.status).toBe(404); expect(chain.insert).not.toHaveBeenCalled();
  });
  it("clears credentials even when Google cannot confirm revocation", async () => {
    const cookie = seal({ kind: "session", uid: "a", email: "pilot@example.com", token: "secret", exp: Date.now() + 10000 });
    vi.mocked(fetch).mockRejectedValueOnce(new Error("offline"));
    const response = await POST(request("disconnect", `${GMAIL_COOKIE}=${cookie}`));
    expect(await response.json()).toMatchObject({ disconnected: true, revoked: false });
    expect(response.cookies.get(GMAIL_COOKIE)?.maxAge).toBe(0);
  });
});
