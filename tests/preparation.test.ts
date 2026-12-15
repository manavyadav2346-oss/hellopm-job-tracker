import { describe, it, expect, vi, afterEach } from "vitest";
import { emptyPreparation, validatePreparation } from "../src/lib/preparation";
import { DataService } from "../src/lib/data-service";
import { previewStore } from "../src/lib/preview-store";
afterEach(() => vi.restoreAllMocks());
describe("Application preparation", () => {
  it("rejects unsafe resource URLs and impossible dates", () => {
    for (const url of ["javascript:alert(1)", "data:text/html,test", "https://user:password@example.com"]) {
      expect(validatePreparation({ ...emptyPreparation(), resources: [{ title: "Resource", url }] })).not.toBeNull();
    }
    expect(validatePreparation({ ...emptyPreparation(), interviewDate: "2026-02-30" })).not.toBeNull();
    expect(validatePreparation({ ...emptyPreparation(), interviewDate: "2026-02-28" })).toBeNull();
  });
  it("keeps preparation isolated to its application without creating a task or update", async () => {
    vi.spyOn(DataService, "isPreviewMode").mockReturnValue(true);
    previewStore.reset();
    const before = await DataService.getApplicationById("sample-app-1");
    const other = await DataService.getApplicationById("sample-app-2");
    const preparation = { ...emptyPreparation(), jobDescription: "Product discovery", completed: ["company"], notes: "Practise project examples" };
    await DataService.updateApplication("sample-app-1", { preparation }, "");
    const saved = await DataService.getApplicationById("sample-app-1");
    expect(saved?.preparation).toEqual(preparation);
    expect(saved?.stage).toBe(before?.stage);
    expect(saved?.active_action).toEqual(before?.active_action);
    expect(saved?.interactions).toEqual(before?.interactions);
    expect((await DataService.getApplicationById("sample-app-2"))?.preparation).toEqual(other?.preparation);
  });
});
