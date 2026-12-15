import { describe, expect, it } from "vitest";
import { reviewCsv, parseCsv } from "../src/lib/csv-import";
describe("CSV review", () => {
  it("reads quoted commas, escaped quotes and multiline notes", () => {
    expect(parseCsv('company,role,notes\r\n"Acme, Inc",PM,"He said ""yes""\nNext round"')[1]).toEqual(["Acme, Inc", "PM", 'He said "yes"\nNext round']);
  });
  it("flags file and account duplicates without treating them as rejection", () => {
    const rows = reviewCsv('company,role,application_date\n ACME ,PM,2026-01-01\nAcme,PM,2026-01-02', [{company:"acme",role:"pm"}], "2026-12-15");
    expect(rows.every(r => r.duplicate)).toBe(true);
    expect(rows[0].data.communication_state).toBe("No update received");
  });
  it("rejects impossible dates, missing fields and future applied dates", () => {
    const rows = reviewCsv('company,role,application_date\nAcme,PM,2026-02-30\nAcme,,2026-01-01\nAcme,PM,2027-01-01', [], "2026-12-15");
    expect(rows.every(r => r.error)).toBe(true);
  });
  it("rejects malformed quoting and duplicate headers", () => {
    expect(() => parseCsv('a,b\n"unfinished')).toThrow();
    expect(() => reviewCsv('company,role,role,application_date\na,b,c,d', [])).toThrow("duplicate");
  });
  it("does not reserve duplicate keys from invalid rows", () => {
    const rows=reviewCsv('company,role,application_date\nAcme,PM,invalid\nAcme,PM,2026-01-01', [], "2026-12-15");
    expect(rows[1].duplicate).toBe(false);
  });
});
