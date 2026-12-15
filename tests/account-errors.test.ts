import { describe, expect, it } from "vitest";
import { accountErrorMessage } from "../src/lib/account-errors";

describe("Account recovery guidance", () => {
  it("does not describe a connection failure as a bad password or a confirmed pause", () => {
    const message = accountErrorMessage(new TypeError("Failed to fetch"));
    expect(message).toContain("Check your connection");
    expect(message).toContain("may be temporarily unavailable");
    expect(message).not.toMatch(/paused|wrong password/);
  });
  it("distinguishes wrong credentials from an unconfirmed email", () => {
    expect(accountErrorMessage({ code: "invalid_credentials", status: 400 })).toContain("Forgot password");
    expect(accountErrorMessage({ code: "email_not_confirmed", status: 400 })).toContain("Confirm your email");
  });
  it.each([{ status: 429 }, { code: "over_request_rate_limit" }, { code: "over_email_send_rate_limit" }])("asks users to wait when limited: %j", error => {
    expect(accountErrorMessage(error)).toContain("wait a few minutes");
  });
  it.each([{ status: 503 }, { code: "request_timeout" }, { name: "AbortError" }])("gives connection guidance for unavailable services: %j", error => {
    expect(accountErrorMessage(error)).toContain("account service");
  });
  it("never exposes unexpected provider internals", () => {
    const secretMessage = "Internal SQL error for private-account@example.test";
    expect(accountErrorMessage({ message: secretMessage })).not.toContain(secretMessage);
    expect(accountErrorMessage(undefined)).toContain("try again");
  });
});
