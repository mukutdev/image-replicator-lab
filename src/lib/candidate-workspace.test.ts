import { describe, expect, it } from "vitest";
import { applicationStep, hasDecision, matchReasons, profileProgress, replyConversation } from "./candidate-workspace";
import { seekerChecklist } from "./get-started";

describe("candidate workspace rules", () => {
  const d = { name: "Sarah", counts: { alerts: 0 }, profile: { has_resume: true, preferred_categories: [], visible_to_employers: false } };
  it("counts the same five checklist steps and returns only open steps", () => {
    const result = profileProgress(seekerChecklist(d));
    expect(result.percent).toBe(40);
    expect(result.open.map(i => i.id)).toEqual(["fields", "visibility", "alert"]);
    expect(profileProgress(seekerChecklist({ ...d, counts: { alerts: 1 }, profile: { ...d.profile, preferred_categories: ["accounting"], visible_to_employers: true } })).percent).toBe(100);
  });
  it("keeps at most two real match reasons", () => { expect(matchReasons(["Skills", "Location", "Experience"])).toEqual(["Skills", "Location"]); expect(matchReasons([])).toEqual([]); });
  it("hides withdrawal after either decision", () => { expect(hasDecision("hired")).toBe(true); expect(hasDecision("not_a_fit")).toBe(true); expect(hasDecision("interview")).toBe(false); });
  it("represents the four current stages without inventing timestamps", () => { expect(applicationStep("reviewed")).toBe(1); expect(applicationStep("not_a_fit")).toBe(3); });
  it("offers messaging only for an existing reply-enabled open chat", () => {
    const c = { job_id: "job", application_id: "app", can_reply: false, closed: false, blocked: false };
    expect(replyConversation([c], "job", "app")).toBeUndefined();
    expect(replyConversation([{ ...c, can_reply: true }], "job", "app")).toBeDefined();
    expect(replyConversation([{ ...c, can_reply: true, closed: true }], "job", "app")).toBeUndefined();
  });
});