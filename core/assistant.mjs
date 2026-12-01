// Private, same-origin test interface; no paid API or external API keys.
export const MODEL="@cf/mistralai/mistral-small-3.1-24b-instruct";
export const DAILY_LIMIT=20, COOLDOWN_MS=15000, MAX_TOKENS=512, MAX_PROMPT=3000;
const ORIGIN="https://data-hq-core.393highland.workers.dev";
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
export function enabled(env){return env.AI_ENABLED==="free-only" && typeof env.AI?.run==="function" && !!env.USAGE;}
export function page(env, result="", status=200){
 const on=enabled(env);
 return new Response(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>DATA HQ Core | AI Lab</title><style>body{background:#101c2b;color:#dce8f3;font:16px system-ui;margin:0;padding:24px}main{max-width:720px;margin:auto}h1{color:#80cfff}textarea,button{font:inherit;box-sizing:border-box;width:100%;padding:12px;border-radius:8px;border:1px solid #55748b}textarea{background:#142538;color:white;min-height:150px}button{background:#80cfff;color:#102032;font-weight:bold;margin-top:12px}button:disabled{opacity:.45}pre{white-space:pre-wrap;overflow-wrap:anywhere;background:#192c40;padding:16px;border-radius:8px}a{color:#80cfff}</style><main><h1>DATA HQ Core · AI Lab</h1><p>Phase 2.2 · Private engineering research prototype</p><p>AI status: <strong>${on?"Enabled (free-plan configuration)":"Disabled — awaiting free-plan verification and activation"}</strong></p><p>Model: Mistral Small 3.1 24B · 20 requests per UTC day · 512 output tokens · No paid API keys.</p><p>Educational use only. AI can produce incorrect calculations and fabricated code references. Verify independently. Do not enter confidential project data.</p><form method="post" action="/assistant"><label for="prompt">Engineering question</label><textarea id="prompt" name="prompt" maxlength="3000" required placeholder="Explain the difference between bending stress and shear stress."></textarea><button type="submit" ${on?"":"disabled"}>Ask AI</button></form>${result?"<h2>Result</h2><pre>"+esc(result)+"</pre>":""}<p><a href="/api/status">Backend status</a> · <a href="https://data-hq.393highland.workers.dev/">Public engineering tools</a></p></main></html>`,{status,headers:{"content-type":"text/html; charset=utf-8","cache-control":"no-store","x-content-type-options":"nosniff","referrer-policy":"same-origin","content-security-policy":"default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'"}});
}
async function readBounded(request){
 if(!request.body) throw new Error("No body");
 const reader=request.body.getReader(), chunks=[]; let size=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>12000){void reader.cancel();throw new Error("Body too large");}chunks.push(value);}}
 finally{reader.releaseLock();}
 const bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength;}
 return new TextDecoder("utf-8",{fatal:true}).decode(bytes);
}
export async function ask(request,env,html=false){
 const reply=(status,message)=>html?page(env,message,status):new Response(JSON.stringify(status===200?{answer:message}:{error:message}),{status,headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store","x-content-type-options":"nosniff","content-security-policy":"default-src 'none'; frame-ancestors 'none'"}});
 if(!enabled(env))return reply(503,"AI disabled pending free-plan verification and activation");
 if(request.method!=="POST")return reply(405,"Method not allowed");
 if(request.headers.get("origin")!==ORIGIN || new URL(request.url).origin!==ORIGIN)return reply(403,"Same-origin request required");
 let prompt;
 try{
 const type=(request.headers.get("content-type")||"").split(";")[0].trim().toLowerCase();
 if(type!==(html?"application/x-www-form-urlencoded":"application/json"))return reply(415,"Unsupported request format");
 const body=await readBounded(request);
 prompt=html?new URLSearchParams(body).get("prompt"):JSON.parse(body)?.prompt;
 }catch{return reply(400,"Invalid or oversized request");}
 if(typeof prompt!=="string" || !prompt.trim() || prompt.length>MAX_PROMPT)return reply(400,"Enter a question of 1–3000 characters");
 try{
 const gate=env.USAGE.get(env.USAGE.idFromName("owner-global"));
 const reserved=await gate.fetch("https://usage.internal/reserve",{method:"POST"});
 if(reserved.status===429)return reply(429,"Daily request limit or cooldown reached. No AI call was made.");
 if(reserved.status!==200)return reply(503,"Usage control unavailable. No AI call was made.");
 // Count the attempt before inference. Never automatically retry failed requests.
 const answer=await env.AI.run(MODEL,{messages:[{role:"system",content:"You are an educational engineering assistant. State assumptions and uncertainty. Never invent standards or clause references. Do not certify designs. Show units and recommend independent verification."},{role:"user",content:prompt.trim()}],max_tokens:MAX_TOKENS,temperature:0.2});
 if(typeof answer?.response!=="string" || !answer.response.trim())return reply(502,"No usable model response. No automatic retry.");
 return reply(200,answer.response.slice(0,16000));
 }catch{return reply(503,"AI or usage control unavailable; free allocation may be exhausted. No automatic retry.");}
}
// Single durable namespace, one persistent counter for the entire owner interface.
export class UsageGate{
 constructor(ctx){this.storage=ctx.storage;}
 async fetch(request){
 if(request.method!=="POST"||new URL(request.url).pathname!=="/reserve")return new Response(null,{status:404});
 const now=Date.now(),day=new Date(now).toISOString().slice(0,10);
 const allowed=await this.storage.transaction(async tx=>{
 const prev=await tx.get("quota")||{day:"",count:0,last:0};
 const count=prev.day===day?prev.count:0;
 if(count>=DAILY_LIMIT||now-prev.last<COOLDOWN_MS)return false;
 await tx.put("quota",{day,count:count+1,last:now});return true;
 });
 return new Response(null,{status:allowed?200:429});
 }
}
