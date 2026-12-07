/** Resume Hub (/resume and /job-seekers): one-click resume actions and where each click goes. */
export type ResumeStart = "upload" | "guided" | "edit";
export const RESUME_STARTS: readonly ResumeStart[] = ["upload", "guided", "edit"];

export const RESUME_ACTIONS: ReadonlyArray<{ start: ResumeStart; title: string; text: string }> = [
  { start: "upload", title: "Upload Resume", text: "Upload a PDF or Word file" },
  { start: "guided", title: "Build My Resume — Free", text: "Answer a few questions, we write it for you" },
  { start: "edit", title: "Edit My Resume", text: "Change your resume and profile" },
];

export const RESUME_PRIVACY = "Only job seekers who turn on \u201cLet employers find me\u201d appear in employer search.";

export function parseResumeStart(value: unknown): ResumeStart | undefined {
  return typeof value === "string" && (RESUME_STARTS as readonly string[]).includes(value) ? (value as ResumeStart) : undefined;
}

/** The workspace link for a card (also the return link after sign-up). */
export function resumeStartPath(start: ResumeStart) {
  return `/candidate/resume?start=${start}`;
}

export type ResumeHubTarget =
  | { kind: "go"; to: "/candidate/resume"; search: { start: ResumeStart } }
  | { kind: "signup"; returnTo: string }
  | { kind: "signin"; redirect: string }
  | { kind: "guest"; to: "/resume-builder" }
  | { kind: "switch" };

/** Signed out -> "Build" opens the questions right away (sign-up comes at the end, C3), Upload/Edit sign up first and come back;
 *  job seeker -> straight there; other roles -> switch hint. */
export function resumeHubTarget(roles: readonly string[] | undefined, start: ResumeStart): ResumeHubTarget {
  if (!roles && start === "guided") return { kind: "guest", to: "/resume-builder" };
  // Edit is for people who already have a resume, so signed-out visitors sign in (not sign up) and come back to it.
  if (!roles && start === "edit") return { kind: "signin", redirect: resumeStartPath(start) };
  if (!roles) return { kind: "signup", returnTo: resumeStartPath(start) };
  if (roles.includes("candidate")) return { kind: "go", to: "/candidate/resume", search: { start } };
  return { kind: "switch" };
}

/** First screen of the builder for a ?start= value. Without one the page behaves as before. */
export function builderStartMode(first: "choose" | "upload" | "editor" | string, start: ResumeStart | undefined): "choose" | "guided" | "editor" {
  if (start === "guided") return "guided";
  return first === "choose" ? "choose" : "editor";
}
