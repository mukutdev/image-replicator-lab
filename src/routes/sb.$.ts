import { createFileRoute } from "@tanstack/react-router";

/**
 * /sb/* — same-site path to the database, used only as a fallback (see lib/supabase-fallback.ts).
 * Some office and filtered networks block the database's own address, so the site showed
 * "TypeError: Failed to fetch" / "Load failed". Requests go only to this project's Supabase host.
 */
const UPSTREAM = "https://gipkdgvikgcgrvajruoj.supabase.co";
const PASS_REQ = ["apikey", "authorization", "content-type", "prefer", "range", "range-unit", "accept", "accept-profile", "content-profile", "x-client-info", "x-upsert", "cache-control", "x-supabase-api-version"];
const DROP_RES = new Set(["content-encoding", "content-length", "transfer-encoding", "connection", "set-cookie", "access-control-allow-origin", "access-control-allow-credentials", "access-control-expose-headers"]);

export async function proxySupabase(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const rest = url.pathname.replace(/^\/sb/, "");
  if (!/^\/(rest|auth|storage|functions)\/v1\//.test(rest)) return new Response("Not found", { status: 404 });
  const headers = new Headers();
  for (const k of PASS_REQ) { const v = request.headers.get(k); if (v) headers.set(k, v); }
  const ip = request.headers.get("cf-connecting-ip") ?? request.headers.get("x-forwarded-for");
  if (ip) headers.set("x-forwarded-for", ip);
  const method = request.method.toUpperCase();
  const hasBody = method !== "GET" && method !== "HEAD";
  const res = await fetch(UPSTREAM + rest + url.search, {
    method,
    headers,
    ...(hasBody ? { body: await request.arrayBuffer() } : {}),
    redirect: "manual",
  });
  const out = new Headers();
  res.headers.forEach((v, k) => { if (!DROP_RES.has(k.toLowerCase())) out.set(k, v); });
  out.set("cache-control", "no-store");
  return new Response(method === "HEAD" ? null : res.body, { status: res.status, statusText: res.statusText, headers: out });
}

const handle = ({ request }: { request: Request }) => proxySupabase(request);

export const Route = createFileRoute("/sb/$")({
  server: { handlers: { GET: handle, POST: handle, PATCH: handle, PUT: handle, DELETE: handle, HEAD: handle } },
});
