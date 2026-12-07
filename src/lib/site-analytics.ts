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

let firstView = true;
let lastPath = "";

/** Called on every page change. Never throws; never blocks the page. */
export function trackPageView(pathname: string, search = "") {
  if (typeof window === "undefined" || !isCountedHost(location.hostname)) return;
  if (navigator.webdriver || BOT_UA.test(navigator.userAgent)) return;
  if (pathname === lastPath) return;
  lastPath = pathname;
  const { visitor, visit } = visitorIds();
  const referrer = firstView ? document.referrer || null : null;
  const utm = firstView ? utmSource(search) : null;
  firstView = false;
  void supabase.rpc("track_page_view", {
    _visitor: visitor, _session: visit, _path: pathname, _referrer: referrer ?? undefined, _utm: utm ?? undefined,
    _device: deviceFor(window.innerWidth, navigator.userAgent),
  }).then(() => undefined, () => undefined);
  if (GA_MEASUREMENT_ID && typeof window.gtag === "function" && !pathname.startsWith("/admin")) {
    window.gtag("event", "page_view", { page_path: pathname, page_location: location.href, page_title: document.title });
  }
}

declare global {
  interface Window { dataLayer?: unknown[]; gtag?: (...args: unknown[]) => void }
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
  if (POSTHOG_KEY) loadPostHog();
  if (LUCKY_ORANGE_SITE_ID) addScript(`https://tools.luckyorange.com/core/lo.js?site-id=${encodeURIComponent(LUCKY_ORANGE_SITE_ID)}`);
}
/**
 * PostHog: the official setup snippet (queues calls until array.js loads), then init.
 * Page views on every page change, no profiles for anonymous visitors, admin pages excluded,
 * inputs masked in recordings. Key and host come from config/analytics.ts (JSON-encoded).
 */
const POSTHOG_SNIPPET = `!function(t,e){var o,n,p,r;e.__SV||(window.posthog=e,e._i=[],e.init=function(i,s,a){function g(t,e){var o=e.split(".");2==o.length&&(t=t[o[0]],e=o[1]),t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}}(p=t.createElement("script")).type="text/javascript",p.crossOrigin="anonymous",p.async=!0,p.src=s.api_host.replace(".i.posthog.com","-assets.i.posthog.com")+"/static/array.js",(r=t.getElementsByTagName("script")[0]).parentNode.insertBefore(p,r);var u=e;for(void 0!==a?u=e[a]=[]:a="posthog",u.people=u.people||[],u.toString=function(t){var e="posthog";return"posthog"!==a&&(e+="."+a),t||(e+=" (stub)"),e},u.people.toString=function(){return u.toString(1)+".people (stub)"},o="init capture register register_once register_for_session unregister unregister_for_session getFeatureFlag getFeatureFlagPayload isFeatureEnabled reloadFeatureFlags updateEarlyAccessFeatureEnrollment getEarlyAccessFeatures on onFeatureFlags onSessionId getSurveys getActiveMatchingSurveys renderSurvey canRenderSurvey getNextSurveyStep identify setPersonProperties group resetGroups setPersonPropertiesForFlags resetPersonPropertiesForFlags setGroupPropertiesForFlags resetGroupPropertiesForFlags reset get_distinct_id getGroups get_session_id get_session_replay_url alias set_config startSessionRecording stopSessionRecording sessionRecordingStarted captureException loadToolbar get_property getSessionProperty createPersonProfile opt_in_capturing opt_out_capturing has_opted_in_capturing has_opted_out_capturing clear_opt_in_out_capturing debug".split(" "),n=0;n<o.length;n++)g(u,o[n]);e._i.push([i,s,a])},e.__SV=1)}(document,window.posthog||[]);`;
function loadPostHog() {
  const init = `posthog.init(${JSON.stringify(POSTHOG_KEY)},{api_host:${JSON.stringify(POSTHOG_HOST)},person_profiles:"identified_only",capture_pageview:"history_change",session_recording:{maskAllInputs:true},before_send:function(e){return e&&e.properties&&String(e.properties.$pathname||"").indexOf("/admin")===0?null:e}});`;
  const s = document.createElement("script");
  s.textContent = POSTHOG_SNIPPET + init;
  document.head.appendChild(s);
}

function addScript(src: string) {
  const s = document.createElement("script");
  s.async = true; s.defer = true; s.src = src;
  document.head.appendChild(s);
}
