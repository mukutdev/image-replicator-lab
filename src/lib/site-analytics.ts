import { supabase } from "@/integrations/supabase/client";
import { ANALYTICS_HOSTS, GA_MEASUREMENT_ID, LUCKY_ORANGE_SITE_ID, POSTHOG_HOST, POSTHOG_KEY } from "@/config/analytics";

/** Visitor counter for Admin → Analytics, plus optional Google Analytics 4 / Lucky Orange tags. */
const VISITOR_KEY = "ja:visitor";
const SESSION_KEY = "ja:visit";
const SESSION_IDLE_MS = 30 * 60_000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const BOT_UA = /bot|crawl|spider|slurp|preview|lighthouse|headless|facebookexternalhit|whatsapp|bingpreview|pingdom/i;

export function isCountedHost(host: string) {
  return (ANALYTICS_HOSTS as readonly string[]).includes(host.toLowerCase());
}

export function deviceFor(width: number, ua: string): "mobile" | "tablet" | "desktop" {
  if (/ipad|tablet/i.test(ua) || (width >= 600 && width < 1024 && /android|mobile/i.test(ua))) return "tablet";
  if (/mobi|iphone|android/i.test(ua) || width < 600) return "mobile";
  return "desktop";
}

/** Where the visit came from: utm_source (e.g. a WhatsApp broadcast link) wins over the referring site. */
export function utmSource(search: string): string | null {
  try { return new URLSearchParams(search).get("utm_source")?.trim().slice(0, 60) || null; } catch { return null; }
}

function stored(store: Storage | undefined, key: string): string | null {
  try { return store?.getItem(key) ?? null; } catch { return null; }
}
function save(store: Storage | undefined, key: string, value: string) {
  try { store?.setItem(key, value); } catch { /* private mode: count as a new visitor */ }
}

/** Random id per browser (not tied to a person); a visit ends after 30 minutes without a page change. */
export function visitorIds(now = Date.now(), local = globalThis.localStorage, session = globalThis.sessionStorage) {
  let visitor = stored(local, VISITOR_KEY);
  if (!visitor || !UUID.test(visitor)) { visitor = crypto.randomUUID(); save(local, VISITOR_KEY, visitor); }
  const [sid, last] = (stored(session, SESSION_KEY) ?? "").split("|");
  const visit = sid && UUID.test(sid) && now - Number(last) < SESSION_IDLE_MS ? sid : crypto.randomUUID();
  save(session, SESSION_KEY, `${visit}|${now}`);
  return { visitor, visit };
}

/**
 * PostHog privacy (Aron Dec 9: resumes, personal details, passwords and payments must never be captured).
 * Public marketing/job pages are listed here; on every other page (dashboards, admin, account, sign-up steps, pop-up panels)
 * all text in recordings is masked and click text is dropped. Typed text is always masked; payments happen on Stripe's own page.
 */
const PUBLIC_PREFIXES = ["/jobs", "/employers", "/recruiters", "/job-seekers", "/help", "/whatsapp", "/locations", "/companies", "/categories", "/terms", "/privacy", "/post-a-job", "/pricing", "/resume", "/login", "/signup", "/referrals"];
export function isPublicPath(path: string) {
  return path === "/" || PUBLIC_PREFIXES.some((p) => path === p || path.startsWith(`${p}/`) || (p === "/resume" && path === "/resume-builder"));
}
/** Query keys that may be sent to analytics; everything else (sign-in codes, tokens, Stripe session ids, emails) is removed. */
const SAFE_PARAMS = new Set(["q", "loc", "category", "sub", "market", "sort", "page", "type", "as", "start", "utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"]);
export function safeUrl(url: unknown): unknown {
  if (typeof url !== "string" || !url.includes("?")) return url;
  try {
    const u = new URL(url);
    for (const k of [...u.searchParams.keys()]) if (!SAFE_PARAMS.has(k)) u.searchParams.delete(k);
    return u.toString();
  } catch { return url.split("?")[0]; }
}
type PhEvent = { event?: string; properties?: Record<string, unknown> } | null;
/**
 * Error noise that is not a site bug (PostHog check, Dec 16): the Outlook/Microsoft link scanner opening job links
 * from emails ("Object Not Found Matching Id"), the harmless browser "ResizeObserver loop" warning, and
 * "Script error." from other sites' scripts (in-app browsers, extensions) that has no details.
 */
const NOISE = [/^Non-Error promise rejection captured with value: Object Not Found Matching Id:\d+/, /^ResizeObserver loop/, /^Script error\.?$/];
export function isNoiseException(p: Record<string, unknown>): boolean {
  // Dec 29: the browser sends $exception_list; $exception_values is only added by PostHog's servers, so read all three.
  const list = Array.isArray(p["$exception_list"]) ? (p["$exception_list"] as Record<string, unknown>[]).map((x) => x?.["value"]) : [];
  const values = [...list, ...(Array.isArray(p["$exception_values"]) ? p["$exception_values"] : []), p["$exception_message"]];
  return values.some((x) => { const v = String(x ?? ""); return !!v && NOISE.some((re) => re.test(v)); });
}
export function scrubEvent(e: PhEvent): PhEvent {
  if (!e?.properties) return e;
  const p = e.properties;
  if (e.event === "$exception" && isNoiseException(p)) return null;
  const path = String(p["$pathname"] ?? "");
  if (path.startsWith("/admin")) return null;
  // Aron #19: every exception carries its message and type (some arrived with only $exception_list).
  if (e.event === "$exception") {
    const first = Array.isArray(p["$exception_list"]) ? (p["$exception_list"] as Record<string, unknown>[])[0] : undefined;
    if (!p["$exception_message"] && first?.["value"]) p["$exception_message"] = String(first["value"]).slice(0, 300);
    if (!p["$exception_type"] && first?.["type"]) p["$exception_type"] = String(first["type"]).slice(0, 80);
    p["error_message"] = String(p["$exception_message"] ?? "Unknown error").slice(0, 300);
    p["error_type"] = String(p["$exception_type"] ?? "Error").slice(0, 80);
  }
  // Aron #20: name the element of a rage click (tag, label or tour target; text only on public pages).
  if (e.event === "$rageclick" && Array.isArray(p["$elements"]) && p["$elements"].length) {
    const el = (p["$elements"] as Record<string, unknown>[])[0]!;
    const label = el["attr__aria-label"] ?? el["attr__data-tour"] ?? el["attr__name"] ?? el["attr__id"] ?? (isPublicPath(path) ? el["$el_text"] : undefined);
    p["rage_element"] = [el["tag_name"], label ? `“${String(label).slice(0, 60)}”` : null].filter(Boolean).join(" ");
  }
  for (const k of ["$current_url", "$referrer", "$initial_current_url", "$initial_referrer", "$session_entry_url"]) if (k in p) p[k] = safeUrl(p[k]);
  if (!isPublicPath(path)) {
    delete p["$el_text"];
    if (Array.isArray(p["$elements"])) p["$elements"] = (p["$elements"] as Record<string, unknown>[]).map((el) => { const { $el_text: _t, ...rest } = el; return rest; });
    if (typeof p["$elements_chain"] === "string") p["$elements_chain"] = p["$elements_chain"].replace(/text="(?:[^"\\]|\\.)*"/g, "");
  }
  return e;
}
function markPrivacy(path: string) {
  try { if (isPublicPath(path)) delete document.body.dataset["phMask"]; else document.body.dataset["phMask"] = "1"; } catch { /* no body yet */ }
}

let firstView = true;
let lastPath = "";

/** Called on every page change. Never throws; never blocks the page. */
export function trackPageView(pathname: string, search = "") {
  if (typeof window === "undefined" || !isCountedHost(location.hostname)) return;
  if (navigator.webdriver || BOT_UA.test(navigator.userAgent)) return;
  markPrivacy(pathname);
  if (pathname === lastPath) return;
  lastPath = pathname;
  maybeRecord(pathname);
  const { visitor, visit } = visitorIds();
  const referrer = firstView ? document.referrer || null : null;
  const utm = firstView ? utmSource(search) : null;
  firstView = false;
  void supabase.rpc("track_page_view", {
    _visitor: visitor, _session: visit, _path: pathname, ...(referrer ? { _referrer: referrer } : {}), ...(utm ? { _utm: utm } : {}),
    _device: deviceFor(window.innerWidth, navigator.userAgent),
  }).then(() => undefined, () => undefined);
  if (GA_MEASUREMENT_ID && typeof window.gtag === "function" && !pathname.startsWith("/admin")) {
    window.gtag("event", "page_view", { page_path: pathname, page_location: location.href, page_title: document.title });
  }
}

declare global {
  interface Window { dataLayer?: unknown[]; gtag?: (...args: unknown[]) => void; __jaPhBeforeSend?: (e: PhEvent) => PhEvent; posthog?: { capture?: (e: string, p?: Record<string, unknown>) => void; identify?: (id: string, p?: Record<string, unknown>) => void; reset?: () => void } }
}

let tagsLoaded = false;
/** Loads Google Analytics 4 and Lucky Orange once, only on the real site and only if their IDs are set. */
export function loadAnalyticsTags() {
  if (tagsLoaded || typeof window === "undefined" || !isCountedHost(location.hostname)) return;
  if (navigator.webdriver || BOT_UA.test(navigator.userAgent)) return;
  tagsLoaded = true;
  if (GA_MEASUREMENT_ID) {
    window.dataLayer = window.dataLayer || [];
    window.gtag = function gtag() { window.dataLayer!.push(arguments); }; // eslint-disable-line prefer-rest-params
    window.gtag("js", new Date());
    window.gtag("config", GA_MEASUREMENT_ID, { send_page_view: false, anonymize_ip: true });
    addScript(`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GA_MEASUREMENT_ID)}`);
  }
  // Aron #21: only the real site sends to PostHog (staging / test addresses keep our own page counts only).
  if (POSTHOG_KEY && location.hostname.toLowerCase().replace(/^www\./, "") === "jobsanytime.net") { loadPostHog(); if (pendingIdentity) { const p = pendingIdentity; pendingIdentity = null; identifyUser(p.id, p.role); } }
  if (LUCKY_ORANGE_SITE_ID) addScript(`https://tools.luckyorange.com/core/lo.js?site-id=${encodeURIComponent(LUCKY_ORANGE_SITE_ID)}`);
}
/**
 * PostHog: the official setup snippet (queues calls until array.js loads), then init.
 * Page views on every page change, no profiles for anonymous visitors, admin pages excluded,
 * inputs masked in recordings. Key and host come from config/analytics.ts (JSON-encoded).
 */
const POSTHOG_SNIPPET = `!function(t,e){var o,n,p,r;e.__SV||(window.posthog=e,e._i=[],e.init=function(i,s,a){function g(t,e){var o=e.split(".");2==o.length&&(t=t[o[0]],e=o[1]),t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}}(p=t.createElement("script")).type="text/javascript",p.crossOrigin="anonymous",p.async=!0,p.src=s.api_host.replace(".i.posthog.com","-assets.i.posthog.com")+"/static/array.js",(r=t.getElementsByTagName("script")[0]).parentNode.insertBefore(p,r);var u=e;for(void 0!==a?u=e[a]=[]:a="posthog",u.people=u.people||[],u.toString=function(t){var e="posthog";return"posthog"!==a&&(e+="."+a),t||(e+=" (stub)"),e},u.people.toString=function(){return u.toString(1)+".people (stub)"},o="init capture register register_once register_for_session unregister unregister_for_session getFeatureFlag getFeatureFlagPayload isFeatureEnabled reloadFeatureFlags updateEarlyAccessFeatureEnrollment getEarlyAccessFeatures on onFeatureFlags onSessionId getSurveys getActiveMatchingSurveys renderSurvey canRenderSurvey getNextSurveyStep identify setPersonProperties group resetGroups setPersonPropertiesForFlags resetPersonPropertiesForFlags setGroupPropertiesForFlags resetGroupPropertiesForFlags reset get_distinct_id getGroups get_session_id get_session_replay_url alias set_config startSessionRecording stopSessionRecording sessionRecordingStarted captureException loadToolbar get_property getSessionProperty createPersonProfile opt_in_capturing opt_out_capturing has_opted_in_capturing has_opted_out_capturing clear_opt_in_out_capturing debug".split(" "),n=0;n<o.length;n++)g(u,o[n]);e._i.push([i,s,a])},e.__SV=1)}(document,window.posthog||[]);`;
function loadPostHog() {
  window.__jaPhBeforeSend = scrubEvent;
  markPrivacy(location.pathname);
  // maskTextSelector: every page not in PUBLIC_PREFIXES sets body[data-ph-mask] (covers pop-up panels too); ph-no-capture blocks an element entirely.
  // Aron #21: autocapture only clicks, form submits and changes; recordings are started by us (see maybeRecord):
  // every employer / posting / checkout visit, and 10% of other visits.
  const init = `posthog.init(${JSON.stringify(POSTHOG_KEY)},{api_host:${JSON.stringify(POSTHOG_HOST)},person_profiles:"identified_only",capture_pageview:"history_change",capture_pageleave:true,capture_exceptions:true,autocapture:{dom_event_allowlist:["click","submit","change"]},disable_session_recording:true,session_recording:{maskAllInputs:true,maskTextSelector:"[data-ph-mask], [data-ph-mask] *, .ph-mask",blockClass:"ph-no-capture"},before_send:function(e){return window.__jaPhBeforeSend?window.__jaPhBeforeSend(e):e}});`;
  const s = document.createElement("script");
  s.textContent = POSTHOG_SNIPPET + init;
  document.head.appendChild(s);
}

function addScript(src: string) {
  const s = document.createElement("script");
  s.async = true; s.defer = true; s.src = src;
  document.head.appendChild(s);
}

/**
 * Named funnel events (PostHog + GA4). Only on the real site (tags load there only); never names, emails, phones
 * or free text — ids, slugs, counts, steps and product keys only. Event names: see TRACK_EVENTS.
 */
export const TRACK_EVENTS = [
  "job_search", "job_viewed", "apply_started", "application_submitted", "job_alert_created",
  "resume_started", "resume_step_completed", "resume_completed", "resume_uploaded",
  "signup_completed", "login_completed",
  "job_post_started", "job_post_preview", "job_post_submitted", "checkout_started", "payment_completed", "payment_confirmed_page",
  "assistant_question", "whatsapp_clicked",
] as const;
export type TrackEvent = (typeof TRACK_EVENTS)[number];
const SAFE_PROP = /^(slug|job_id|category|sub|q|loc|results|step|step_name|source|role|product|kind|cents|featured|method|mode|page|has_resume|tier|guest|location)$/;
export function trackProps(props: Record<string, unknown> = {}): Record<string, string | number | boolean> {
  const out: Record<string, string | number | boolean> = {};
  for (const [k, v] of Object.entries(props)) {
    if (!SAFE_PROP.test(k) || v === undefined || v === null || v === "") continue;
    if (typeof v === "number" || typeof v === "boolean") out[k] = v;
    else if (typeof v === "string" && !/@|\d{7,}/.test(v)) out[k] = v.slice(0, 80);
  }
  return out;
}
export function track(event: TrackEvent, props?: Record<string, unknown>) {
  if (typeof window === "undefined" || !tagsLoaded) return;
  const p = trackProps(props);
  try { window.posthog?.capture?.(event, p); } catch { /* analytics must never break the page */ }
  try { window.gtag?.("event", event, p); } catch { /* ignore */ }
}
const RECORD_ALWAYS = /^\/(employer|post-a-job|pricing)(\/|$)/;
/** Starts a session recording for employer / posting / checkout pages, and for 10% of other visits (chosen once per visit). */
export function maybeRecord(pathname: string) {
  if (typeof window === "undefined" || !tagsLoaded) return;
  const ph = window.posthog as unknown as { startSessionRecording?: () => void; sessionRecordingStarted?: () => boolean } | undefined;
  if (!ph?.startSessionRecording || ph.sessionRecordingStarted?.()) return;
  let sampled = false;
  try {
    const v = window.sessionStorage.getItem("ja:rec");
    sampled = v ? v === "1" : Math.random() < 0.1;
    if (!v) window.sessionStorage.setItem("ja:rec", sampled ? "1" : "0");
  } catch { sampled = false; }
  if (sampled || RECORD_ALWAYS.test(pathname)) { try { ph.startSessionRecording(); } catch { /* ignore */ } }
}
/** Links a signed-in user's events by their account id and role only (no email or name). */
let pendingIdentity: { id: string; role?: string | null } | null = null;
export function identifyUser(id: string | null, role?: string | null, extra?: Record<string, unknown>) {
  if (typeof window === "undefined") return;
  if (!tagsLoaded) { pendingIdentity = id ? { id, ...(role !== undefined ? { role } : {}) } : null; return; }
  // Aron #18: person properties = role (+ company / plan when known); never names or emails.
  try { if (id) window.posthog?.identify?.(id, { ...(role ? { role } : {}), ...trackProps(extra) }); else window.posthog?.reset?.(); } catch { /* ignore */ }
}
