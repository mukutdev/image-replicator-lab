import { describe, expect, it } from "vitest";
import { hiringDestination } from "./hiring-path";
import { EMPLOYER_POINTS, EMPLOYER_SPECIAL, HERO_WORDS, HERO_WORD_SECONDS, matchLabel } from "./home-copy";
import { markWhoSeen, scrollRatio, shouldShowWho, whoSeen, WHO_CHOICES, WHO_KEY } from "./who-popup";
import { builderStartMode, parseResumeStart, RESUME_ACTIONS, resumeHubTarget } from "./resume-hub";

describe("homepage headline", () => {
  it("rotates the last word in the agreed order, starting with Easier.", () => {
    expect(HERO_WORDS).toEqual(["Easier.", "Faster.", "Smarter.", "Organized.", "Simpler.", "Better.", "Geshmak."]);
    expect(HERO_WORD_SECONDS).toBe(2.2);
  });
});

describe("hiring entry", () => {
  it("signed-in accounts open the employer form; visitors open the public form", () => {
    expect(hiringDestination(["employer"])).toBe("/employer/jobs/new");
    expect(hiringDestination(["candidate"])).toBe("/employer/jobs/new");
    expect(hiringDestination(undefined)).toBe("/post-a-job");
  });
});

describe("matches", () => {
  it("are shown as Strong / Good / Potential Match, never a percentage", () => {
    expect([matchLabel("strong"), matchLabel("good"), matchLabel("potential")]).toEqual(["Strong Match", "Good Match", "Potential Match"]);
  });
});

describe("employer list", () => {
  it("has the five agreed lines and the TorahAnytime note", () => {
    expect(EMPLOYER_POINTS.join(" ")).not.toMatch(/Active in NY/); // Dec 26: duplicate of the hero line, removed (audit #11)
    expect(EMPLOYER_POINTS).toHaveLength(5);
    expect(EMPLOYER_POINTS[1]).toBe("Matches ranked Strong / Good / Potential — with the reason why.");
    expect(EMPLOYER_SPECIAL).toBe("Something special: 10% of our profits go to TorahAnytime.");
  });
  it("promises the WhatsApp network and weekly email blast for paid jobs only", () => {
    expect(EMPLOYER_POINTS[4]).toBe("Every paid job featured in our WhatsApp network and weekly email blast.");
  });
});

describe("Who are you? popup", () => {
  const base = { known: true, signedIn: false, seen: false, ratio: 0.5 };
  it("opens at about halfway down for a new signed-out visitor", () => {
    expect(shouldShowWho(base)).toBe(true);
    expect(shouldShowWho({ ...base, ratio: 0.49 })).toBe(false);
  });
  it("never shows to signed-in users, before the session is known, or after it was closed/answered", () => {
    expect(shouldShowWho({ ...base, signedIn: true })).toBe(false);
    expect(shouldShowWho({ ...base, known: false })).toBe(false);
    expect(shouldShowWho({ ...base, seen: true })).toBe(false);
  });
  it("remembers the visitor under ja_who_v1", () => {
    const store = new Map<string, string>();
    const storage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) };
    expect(whoSeen(storage)).toBe(false);
    markWhoSeen(storage);
    expect(WHO_KEY).toBe("ja_who_v1");
    expect(whoSeen(storage)).toBe(true);
  });
  it("measures scroll progress between 0 and 1", () => {
    expect(scrollRatio(500, 2000, 1000)).toBe(0.5);
    expect(scrollRatio(0, 800, 1000)).toBe(0);
  });
  it("offers job seeker, hire and recruiter choices", () => {
    expect(WHO_CHOICES.map((c) => c.label)).toEqual(["Looking for a job", "Looking to hire", "A Recruiter"]);
  });
});

describe("Resume Hub", () => {
  it("has Upload, Build and Edit cards", () => {
    expect(RESUME_ACTIONS.map((a) => a.title)).toEqual(["Upload Resume", "Build My Resume — Free", "Edit My Resume"]);
  });
  it("signed-out visitors sign up as a job seeker and come back to the card's link", () => {
    expect(resumeHubTarget(undefined, "upload")).toEqual({ kind: "signup", returnTo: "/candidate/resume?start=upload" });
    expect(resumeHubTarget(undefined, "guided")).toEqual({ kind: "guest", to: "/resume-builder" });
    expect(resumeHubTarget(undefined, "edit")).toEqual({ kind: "signin", redirect: "/candidate/resume?start=edit" });
  });
  it("job seekers go straight there in one click", () => {
    expect(resumeHubTarget(["candidate"], "guided")).toEqual({ kind: "go", to: "/candidate/resume", search: { start: "guided" } });
    expect(resumeHubTarget(["employer", "candidate"], "edit")).toMatchObject({ kind: "go" });
  });
  it("employer-only accounts get the switch hint instead of an error", () => {
    expect(resumeHubTarget(["employer"], "upload")).toEqual({ kind: "switch" });
  });
  it("?start=guided skips the choose screen; edit with no resume keeps it; no ?start= works as before", () => {
    expect(builderStartMode("choose", "guided")).toBe("guided");
    expect(builderStartMode("editor", "guided")).toBe("guided");
    expect(builderStartMode("choose", "edit")).toBe("choose");
    expect(builderStartMode("editor", "edit")).toBe("editor");
    expect(builderStartMode("choose", undefined)).toBe("choose");
    expect(builderStartMode("upload", undefined)).toBe("editor");
    expect(parseResumeStart("upload")).toBe("upload");
    expect(parseResumeStart("delete")).toBeUndefined();
  });
});
