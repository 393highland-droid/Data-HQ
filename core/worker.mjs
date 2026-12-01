// DATA HQ Core — Phase 2.4B / 2.5A. AI defaults OFF.
import {enabled, page, ask, beamPage, beamRequest} from './assistant.mjs';
export {UsageGate} from './assistant.mjs';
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
        return json(200, {service:"DATA HQ Core",revision:"2.4B / 2.5A",beamEngine:"1.1",codeSourceGate:true,sourceSnapshot:"2026-12-01",authenticated:true,aiEnabled:enabled(env),
          activationChecks:{switchConfigured:env.AI_ENABLED==="free-only",switchPresent:typeof env.AI_ENABLED!=="undefined",aiBindingPresent:!!env.AI,aiRunType:typeof env.AI?.run,usageBindingPresent:!!env.USAGE},
          providerCallsEnabled:enabled(env),mode:enabled(env)?"free-plan-lab":"foundation",message:"AI activation requires confirmed Workers Free plan and usage controls."});
      }
      if (path === "/api/ask") {
        if (request.method !== "POST") return json(405, {error:"Method not allowed"}, {allow:"POST"});
        return await ask(request, env);
      }
      if (path === "/beam") {
        if (request.method === "GET") return beamPage();
        if (request.method === "POST") return await beamRequest(request);
        return json(405, {error:"Method not allowed"}, {allow:"GET, POST"});
      }
      if (path === "/assistant") {
        if (request.method === "GET") return page(env);
        if (request.method === "POST") return await ask(request, env, true);
        return json(405, {error:"Method not allowed"}, {allow:"GET, POST"});
      }
      return json(404, {error:"Not found"});
    } catch {
      // Do not log or expose credentials, request bodies or identity data.
      return json(503, {error:"Service unavailable"});
    }
  }
};
