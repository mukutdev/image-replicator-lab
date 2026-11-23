/** Screening list rows for /employer/interviews (pure, testable). */
export type ScreeningJob = { id: string; title: string; post_type: string; interview_mode: "off" | "written" | "ai"; interviews_done: number };
export function screeningRow(j: ScreeningJob, postAllowance: number) {
  const on = j.interview_mode !== "off";
  const allowance = j.post_type === "free" ? null : j.post_type === "standard" || j.post_type === "featured" ? postAllowance : null;
  return {
    on,
    status: on ? "On" : "Off",
    usage: allowance != null ? `${j.interviews_done} of ${allowance} screened` : `${j.interviews_done} screened`,
    action: on ? "Open" : "Set up",
  };
}
