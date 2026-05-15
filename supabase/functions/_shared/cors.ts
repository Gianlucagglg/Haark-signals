// CORS helpers shared across Edge Functions.
//
// The extension calls these functions from `chrome-extension://<id>` and
// from `https://app.hubspot.com` (content scripts inherit the page's
// origin). We allow both, plus localhost for development. We rely on
// the Supabase Auth JWT for authentication, so opening CORS to these
// origins is safe.

const STATIC_ALLOWED_ORIGINS = new Set<string>([
  "http://localhost:3000",
  "http://localhost:1947", // Plasmo default dev port
  "http://localhost:54323", // Supabase Studio
  "https://app.hubspot.com",
  "https://app-eu1.hubspot.com",
  "https://app-na1.hubspot.com",
]);

export function resolveAllowedOrigin(req: Request): string {
  const origin = req.headers.get("origin") ?? "";
  if (!origin) return "*";
  if (STATIC_ALLOWED_ORIGINS.has(origin)) return origin;
  // chrome-extension://<id> — we accept any extension id because the
  // user can sideload during development, and the JWT check below
  // gates real access.
  if (origin.startsWith("chrome-extension://")) return origin;
  // Salesforce Lightning and Pipedrive web apps (prepared, not yet
  // fully implemented, but content scripts will live here).
  if (
    origin.endsWith(".lightning.force.com") ||
    origin.endsWith(".my.salesforce.com") ||
    origin === "https://app.pipedrive.com"
  ) {
    return origin;
  }
  return "*";
}

export function corsHeaders(req: Request): Record<string, string> {
  return {
    "Access-Control-Allow-Origin": resolveAllowedOrigin(req),
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers":
      "authorization, x-client-info, apikey, content-type",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
}

export function handlePreflight(req: Request): Response | null {
  if (req.method !== "OPTIONS") return null;
  return new Response(null, { status: 204, headers: corsHeaders(req) });
}

export function jsonResponse(
  req: Request,
  body: unknown,
  init: ResponseInit = {},
): Response {
  return new Response(JSON.stringify(body), {
    ...init,
    headers: {
      ...corsHeaders(req),
      "Content-Type": "application/json",
      ...(init.headers ?? {}),
    },
  });
}
