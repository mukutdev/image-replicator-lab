import { jobLocationName } from "@/lib/public-jobs";
import { formatSalary, salaryVisible } from "@/lib/public-jobs";
import type { PostType, SalaryPeriod } from "@/lib/db/types";
import { SITE_URL } from "@/config/site";

/** A job row reduced to what a share message needs (public and employer rows both fit). */
export type ShareableJob = {
  title: string;
  slug: string;
  city: string;
  state: string;
  salary_min: number | null;
  salary_max: number | null;
  salary_period: SalaryPeriod | null;
  hide_salary: boolean;
  post_type: PostType;
};

/** Everything a share surface needs, already resolved to text. */
export type SharePayload = {
  title: string;
  company: string;
  city: string;
  state: string;
  /** Pre-formatted salary line, or null when the salary is hidden (then the line is skipped). */
  salary: string | null;
  url: string;
};

export const WHATSAPP_SHARE_BASE = "https://wa.me/?text=";
export const APPLY_LINE = "Apply on JobsAnytime:";

/** "*Title*\nCompany · City, ST\nSalary\n\nApply on JobsAnytime: https://…" — the salary line is skipped when hidden. */
export function jobShareText(j: SharePayload): string {
  const lines = [`*${j.title}*`, `${j.company} · ${jobLocationName({ city: j.city, state: j.state })}`];
  if (j.salary) lines.push(j.salary);
  lines.push("", `${APPLY_LINE} ${j.url}`);
  return lines.join("\n");
}

/** Plain text for the native share sheet — no WhatsApp asterisks, the link travels in its own field. */
export function sheetShareText(j: SharePayload): string {
  const lines = [j.title, `${j.company} · ${jobLocationName({ city: j.city, state: j.state })}`];
  if (j.salary) lines.push(j.salary);
  return lines.join("\n");
}

export function whatsappShareUrl(text: string) {
  return `${WHATSAPP_SHARE_BASE}${encodeURIComponent(text)}`;
}

export function jobUrl(slug: string, origin: string = SITE_URL) {
  return `${origin.replace(/\/$/, "")}/jobs/${slug}`;
}

/** Turn a job row plus the company name into a share payload. origin comes from the caller (window.location.origin). */
export function sharePayload(job: ShareableJob, company: string, origin: string): SharePayload {
  return {
    title: job.title,
    company,
    city: job.city,
    state: job.state,
    salary: salaryVisible(job) ? formatSalary(job) : null,
    url: jobUrl(job.slug, origin),
  };
}

/** The site's own origin, or "" while rendering on the server. */
export function currentOrigin() {
  return SITE_URL;
}

/** Copy text, falling back for browsers without the async clipboard (http, older Safari). */
export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* fall through to the legacy path */
  }
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.top = "-1000px";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

/** Open WhatsApp with the job message pre-filled. */
export function openWhatsApp(text: string) {
  window.open(whatsappShareUrl(text), "_blank", "noopener,noreferrer");
}

/** One-liner for list rows: builds the message from the row and opens WhatsApp. */
export function shareJobOnWhatsApp(job: ShareableJob, company: string) {
  openWhatsApp(jobShareText(sharePayload(job, company, currentOrigin())));
}

export function canNativeShare() {
  return typeof navigator !== "undefined" && typeof navigator.share === "function";
}

/** Native share sheet (phones). Resolves quietly when the user dismisses it. */
export async function nativeShare(j: SharePayload) {
  if (!canNativeShare()) return false;
  try {
    await navigator.share({ title: j.title, text: sheetShareText(j), url: j.url });
    return true;
  } catch {
    return false;
  }
}
