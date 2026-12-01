// DATA HQ Core — Phase 2.1. No AI provider calls are implemented.
const headers = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "no-store",
  "x-content-type-options": "nosniff",
  "referrer-policy": "no-referrer",
  "content-security-policy": "default-src 'none'; frame-ancestors 'none'"
};
function json(status, body, extra = {}) {
  return new Response(JSON.stringify(body), {status, headers: {...headers, ...extra}});
}
export default {
  async fetch(request, env, ctx) {
    try {
      // This Worker intentionally has no Static Assets or service bindings.
      // Use Cloudflare's verified Access context, never client-supplied identity headers.
      const aud = env.ACCESS_AUD;
      const owner = env.OWNER_EMAIL?.trim().toLowerCase();
      if (!aud || !owner) return json(503, {error:"Access configuration required"});
      if (!ctx?.access || ctx.access.aud !== aud) return json(403, {error:"Access required"});
      const identity = await ctx.access.getIdentity();
      if (!identity?.email || identity.email.toLowerCase() !== owner)
        return json(403, {error:"Access denied"});
      const path = new URL(request.url).pathname;
      if (path === "/" || path === "/api/status") {
        if (request.method !== "GET") return json(405, {error:"Method not allowed"}, {allow:"GET"});
        return json(200, {service:"DATA HQ Core",revision:"2.1",authenticated:true,aiEnabled:false,
          providerCallsEnabled:false,mode:"foundation",message:"AI provider and spending controls are not connected."});
      }
      if (path === "/api/ask") {
        if (request.method !== "POST") return json(405, {error:"Method not allowed"}, {allow:"POST"});
        // Hard stop: no request body read, no provider key, no outbound call.
        return json(503, {error:"AI disabled pending verified spending controls"});
      }
      return json(404, {error:"Not found"});
    } catch {
      // Do not log or expose credentials, request bodies or identity data.
      return json(503, {error:"Service unavailable"});
    }
  }
};
