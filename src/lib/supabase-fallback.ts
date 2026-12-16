/**
 * Network fallback (Aron, Dec 16: "TypeError: Failed to fetch" / "Load failed" on some networks).
 * Some office and filtered networks block the database's own address while jobsanytime.net works.
 * When a database request fails at the network level, it is sent again through this site's /sb/ path
 * (routes/sb.$.ts), and the rest of the visit uses that path.
 * Safety: reads (GET/HEAD) always retry; a write retries only when it failed fast (blocked before it was sent),
 * so a payment or job post is never sent twice.
 */
export const SUPABASE_ORIGIN = "https://gipkdgvikgcgrvajruoj.supabase.co";
const KEY = "ja-sb-proxy";
const FAST_FAIL_MS = 2500;

export function proxiedUrl(url: string, base = ""): string | null {
  if (!url.startsWith(SUPABASE_ORIGIN + "/")) return null;
  const path = url.slice(SUPABASE_ORIGIN.length);
  if (!/^\/(rest|auth|storage|functions)\/v1\//.test(path)) return null;
  return base + "/sb" + path;
}

export function shouldRetry(error: unknown, method: string, elapsedMs: number, aborted: boolean): boolean {
  if (aborted || !(error instanceof TypeError)) return false;
  const m = method.toUpperCase();
  return m === "GET" || m === "HEAD" || elapsedMs < FAST_FAIL_MS;
}

let installed = false;
export function installSupabaseFallback() {
  if (installed || typeof window === "undefined" || typeof window.fetch !== "function") return;
  if (!/^https?:$/.test(location.protocol)) return;
  installed = true;
  const original = window.fetch.bind(window);
  let viaProxy = false;
  try { viaProxy = sessionStorage.getItem(KEY) === "1"; } catch { /* private mode */ }

  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const isRequest = typeof Request !== "undefined" && input instanceof Request;
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : (input as Request).url;
    const target = proxiedUrl(url, location.origin);
    if (!target) return original(input, init);
    const method = init?.method ?? (isRequest ? (input as Request).method : "GET");
    const send = (to: string, req?: Request) => req ? original(new Request(to, req), init) : original(to, init);
    if (viaProxy) return send(target, isRequest ? (input as Request) : undefined);
    const spare = isRequest ? (input as Request).clone() : undefined;
    const started = Date.now();
    try {
      return await (isRequest ? original(input, init) : original(url, init));
    } catch (error) {
      const aborted = Boolean(init?.signal?.aborted || (isRequest && (input as Request).signal?.aborted));
      if (!shouldRetry(error, method, Date.now() - started, aborted)) throw error;
      const res = await send(target, spare);
      viaProxy = true;
      try { sessionStorage.setItem(KEY, "1"); } catch { /* ignore */ }
      return res;
    }
  };
}
