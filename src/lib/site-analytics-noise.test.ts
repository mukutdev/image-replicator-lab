import { describe, expect, it } from "vitest";
import { isNoiseException, scrubEvent } from "./site-analytics";

describe("PostHog exception noise filter", () => {
  it("drops the Outlook link scanner rejection as the browser sends it ($exception_list only)", () => {
    const p = { $exception_list: [{ type: "UnhandledRejection", value: "Non-Error promise rejection captured with value: Object Not Found Matching Id:2, MethodName:update, ParamCount:4" }] };
    expect(isNoiseException(p)).toBe(true);
    expect(scrubEvent({ event: "$exception", properties: { ...p } })).toBeNull();
  });
  it("drops ResizeObserver loop warnings", () => {
    expect(isNoiseException({ $exception_list: [{ type: "Error", value: "ResizeObserver loop completed with undelivered notifications." }] })).toBe(true);
  });
  it("keeps real errors such as React #185", () => {
    const p = { $exception_list: [{ type: "Error", value: "Minified React error #185; visit https://react.dev/errors/185" }] };
    expect(isNoiseException(p)).toBe(false);
    expect(scrubEvent({ event: "$exception", properties: { ...p, $pathname: "/employer/jobs/new" } })).not.toBeNull();
  });
});
