import { supabase } from "@/integrations/supabase/client";
import { ANALYTICS_HOSTS, GA_MEASUREMENT_ID, LUCKY_ORANGE_SITE_ID } from "@/config/analytics";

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
  if (LUCKY_ORANGE_SITE_ID) addScript(`https://tools.luckyorange.com/core/lo.js?site-id=${encodeURIComponent(LUCKY_ORANGE_SITE_ID)}`);
}
function addScript(src: string) {
  const s = document.createElement("script");
  s.async = true; s.defer = true; s.src = src;
  document.head.appendChild(s);
}
