import test from "node:test";
import assert from "node:assert/strict";
import {ask,page,enabled,UsageGate,MODEL} from "./assistant.mjs";
const origin="https://data-hq-core.393highland.workers.dev";
const request=(prompt="Explain shear.",o=origin)=>new Request(origin+"/api/ask",{method:"POST",headers:{origin:o,"content-type":"application/json"},body:JSON.stringify({prompt})});
function fixture(reservation=200){let calls=0, reserves=0;const env={AI_ENABLED:"free-only",AI:{run:async(model,params)=>{calls++;assert.equal(model,MODEL);assert.equal(params.max_tokens,512);return {response:"<script>example</script>"};}},USAGE:{idFromName:x=>x,get:()=>({fetch:async()=>{reserves++;return new Response(null,{status:reservation});}})}};return {env,calls:()=>calls,reserves:()=>reserves};}
test("off by default even with bindings",async()=>{const f=fixture();delete f.env.AI_ENABLED;assert.equal(enabled(f.env),false);assert.equal((await ask(request(),f.env)).status,503);assert.equal(f.calls(),0);});
test("missing usage binding fails closed",async()=>{const f=fixture();delete f.env.USAGE;assert.equal((await ask(request(),f.env)).status,503);assert.equal(f.calls(),0);});
test("cross origin rejected",async()=>{const f=fixture();assert.equal((await ask(request("hi","https://example.com"),f.env)).status,403);assert.equal(f.reserves(),0);});
test("oversized prompt rejected",async()=>{const f=fixture();assert.equal((await ask(request("x".repeat(3001)),f.env)).status,400);assert.equal(f.calls(),0);});
test("quota exhaustion stops inference",async()=>{const f=fixture(429);assert.equal((await ask(request(),f.env)).status,429);assert.equal(f.calls(),0);});
test("quota backend failure stops inference",async()=>{const f=fixture(503);assert.equal((await ask(request(),f.env)).status,503);assert.equal(f.calls(),0);});
test("valid request calls fixed model once",async()=>{const f=fixture();const r=await ask(request(),f.env);assert.equal(r.status,200);assert.equal(f.calls(),1);assert.equal(f.reserves(),1);});
test("HTML output escapes model content",async()=>{const f=fixture();assert.match(await page(f.env,"<script>alert(1)</script>").text(),/&lt;script&gt;/);});
test("durable gate enforces daily quota and cooldown",async()=>{let state;const storage={transaction:async fn=>fn({get:async()=>state,put:async(k,v)=>{state=v;}})};const gate=new UsageGate({storage});const call=()=>gate.fetch(new Request("https://usage.internal/reserve",{method:"POST"}));assert.equal((await call()).status,200);assert.equal((await call()).status,429);state={day:new Date().toISOString().slice(0,10),count:20,last:0};assert.equal((await call()).status,429);});
test("same-origin HTML form works and escapes response",async()=>{const f=fixture();const req=new Request(origin+"/assistant",{method:"POST",headers:{origin,"content-type":"application/x-www-form-urlencoded"},body:"prompt=Explain+shear"});const r=await ask(req,f.env,true);assert.equal(r.status,200);assert.equal(r.headers.get("referrer-policy"),"same-origin");assert.match(await r.text(),/&lt;script&gt;/);assert.equal(f.calls(),1);});

test("answer-first prompt and exact trimmed user question reach model; usage reported",async()=>{
 const f=fixture(); let seen;
 f.env.AI.run=async(model,params)=>{seen=params;return {response:"Bending is normal stress.",usage:{prompt_tokens:180,completion_tokens:6,total_tokens:186}}};
 const r=await ask(request("  Explain bending and shear.  "),f.env);
 const body=await r.json();
 assert.equal(r.status,200);assert.match(seen.messages[0].content,/Answer the user's actual question directly/);
 assert.deepEqual(seen.messages[1],{role:"user",content:"Explain bending and shear."});
 assert.equal(seen.max_tokens,512);assert.equal(body.diagnostics.inputTokens,180);assert.equal(body.diagnostics.outputTokens,6);
 assert.equal(body.diagnostics.possibleTruncation,false);assert.ok(body.diagnostics.elapsedMs>=0);
});
test("missing token usage is unknown rather than invented",async()=>{
 const f=fixture();const body=await (await ask(request(),f.env)).json();
 assert.equal(body.diagnostics.outputTokens,null);assert.equal(body.diagnostics.possibleTruncation,null);
});
test("output at cap raises possible truncation warning",async()=>{
 const f=fixture();f.env.AI.run=async()=>({response:"A response",usage:{completion_tokens:512}});
 const body=await (await ask(request(),f.env)).json();assert.equal(body.diagnostics.possibleTruncation,true);
});
test("limited Markdown rendering and question escaping",async()=>{
 const f=fixture();const t=await page(f.env,"## Explanation\n**Shear**\n- A bullet\n<script>bad</script>",200,"</textarea><script>bad</script>").text();
 assert.match(t,/<h3>Explanation<\/h3>/);assert.match(t,/<strong>Shear<\/strong>/);
 assert.match(t,/• A bullet/);assert.match(t,/&lt;\/textarea&gt;&lt;script&gt;/);assert.doesNotMatch(t,/<script>/);
});
test("form preserves submitted question and shows diagnostics",async()=>{
 const f=fixture();const req=new Request(origin+"/assistant",{method:"POST",headers:{origin,"content-type":"application/x-www-form-urlencoded"},body:"prompt=Explain+shear"});
 const t=await (await ask(req,f.env,true)).text();assert.match(t,/>Explain shear<\/textarea>/);assert.match(t,/Request diagnostics/);
});

test("original numerical test bypasses model and usage gate",async()=>{
 const f=fixture();const r=await ask(request("A simply supported beam has a span of 4 m and a central point load of 10 kN. Neglect self-weight. Calculate support reactions, maximum shear force and maximum bending moment."),f.env);
 const b=await r.json();assert.equal(b.verification,"deterministic");assert.equal(b.calculation.maxMoment,10);assert.equal(f.calls(),0);assert.equal(f.reserves(),0);
});
test("PEI code query bypasses inference and provides source links",async()=>{
 const f=fixture();const b=await (await ask(request("What exact code clauses govern stair tread dimensions in PEI?"),f.env)).json();
 assert.equal(b.verification,"source-backed-partial");assert.equal(b.sources.length,2);assert.match(b.answer,/22\.6\(f\)/);assert.equal(f.calls(),0);assert.equal(f.reserves(),0);
});
test("unsupported numerical responses explicitly unverified",async()=>{
 const f=fixture();const b=await (await ask(request("Find deflection of an arbitrary frame."),f.env)).json();
 assert.equal(b.verification,"ai-unverified");
});
test("escaped multiplication rendered as Unicode",async()=>{
 const f=fixture();assert.match(await page(f.env,"5 \\* 2 = 10").text(),/5 × 2 = 10/);
});

test("uncovered code question still fails closed without AI",async()=>{
 const f=fixture();const b=await (await ask(request("What welding code clauses govern this joint?"),f.env)).json();
 assert.equal(b.verification,"source-required");assert.equal(f.calls(),0);
});
