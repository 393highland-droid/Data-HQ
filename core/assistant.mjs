import {rectangularResponse, sectionText} from "./section.mjs";
import {stairResearch} from "./stair-evidence.mjs";
import {solveBeam, beamText, beamDiagram, routeQuestion, PEI_SOURCES} from "./beam.mjs";
// Private, same-origin test interface; no paid API or external API keys.
export const MODEL="@cf/mistralai/mistral-small-3.1-24b-instruct";
export const DAILY_LIMIT=20, COOLDOWN_MS=15000, MAX_TOKENS=512, MAX_PROMPT=3000;
export const SYSTEM_PROMPT="You are DATA HQ, an educational mechanical engineering assistant. Answer the user's actual question directly in the first paragraph. For conceptual questions, define and contrast the requested concepts, give relevant formulas and define symbols; do not invent a load case, dimensions, reactions, or unrelated assumptions. For numerical problems, state necessary assumptions, show equations, units and a concise calculation; ask for missing inputs rather than inventing them. For code questions, distinguish verified facts from unverified requirements; never invent clauses, editions, or citations. Do not certify designs. Keep responses concise (about 150–220 words maximum), prioritize the answer over caveats, and use simple Markdown headings, bullets, and plain-text or Unicode equations. Distinguish cross-section-dependent behavior: transverse shear is parabolic for a rectangular section, not universally. Use Unicode × instead of escaped asterisks. Outside the curated source-backed research route, no source retrieval is available: never assert specific legal clauses, mandatory dimensions, or adopted editions as verified. Mention uncertainty when relevant. Recommend independent verification for design decisions.";
const ORIGIN="https://data-hq-core.393highland.workers.dev";
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
export function enabled(env){return env.AI_ENABLED==="free-only" && typeof env.AI?.run==="function" && !!env.USAGE;}
// Render only a restricted Markdown subset after escaping all untrusted text.
export function formatAnswer(value){
 return esc(value.replace(/\\\*/g,"×")).split(/\r?\n/).map(line=>{
  const styled=line.replace(/\*\*([^*\n]+)\*\*/g,"<strong>$1</strong>");
  const heading=styled.match(/^#{1,6}\s+(.+)$/);
  if(heading)return "<h3>"+heading[1]+"</h3>";
  const bullet=styled.match(/^[-*]\s+(.+)$/);
  if(bullet)return "<div class=\"bullet\">• "+bullet[1]+"</div>";
  return styled?"<div>"+styled+"</div>":"<div class=\"space\"></div>";
 }).join("");
}
function diagnostics(answer, elapsedMs, question){
 const u=answer?.usage;
 const count=k=>Number.isSafeInteger(u?.[k])&&u[k]>=0?u[k]:null;
 const outputTokens=count("completion_tokens");
 return {model:MODEL,elapsedMs,questionCharacters:question.length,inputTokens:count("prompt_tokens"),outputTokens,totalTokens:count("total_tokens"),maxOutputTokens:MAX_TOKENS,possibleTruncation:outputTokens===null?null:outputTokens>=MAX_TOKENS};
}
function diagnosticHtml(d){
 if(!d)return "";
 const show=n=>n===null?"Not reported":String(n);
 return '<details><summary>Request diagnostics</summary><div class="diag">Model: '+esc(d.model)+'<br>Response time: '+esc((d.elapsedMs/1000).toFixed(2))+' s<br>Question length: '+esc(d.questionCharacters)+' characters<br>Input tokens: '+esc(show(d.inputTokens))+'<br>Output tokens: '+esc(show(d.outputTokens))+' / '+esc(d.maxOutputTokens)+'<br>Total tokens: '+esc(show(d.totalTokens))+'<br>Output limit: '+(d.possibleTruncation===true?'Reached; answer may be incomplete':d.possibleTruncation===false?'Below configured limit':'Token usage unavailable; completeness unknown')+'</div></details>';
}
export function page(env, result="", status=200, question="", diagnostic=null, routed=null){
 const on=enabled(env);
 return new Response(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>DATA HQ Core | AI Lab</title><style>body{background:#101c2b;color:#dce8f3;font:16px system-ui;margin:0;padding:24px}main{max-width:720px;margin:auto}h1{color:#80cfff}textarea,button{font:inherit;box-sizing:border-box;width:100%;padding:12px;border-radius:8px;border:1px solid #55748b}textarea{background:#142538;color:white;min-height:150px}button{background:#80cfff;color:#102032;font-weight:bold;margin-top:12px}button:disabled{opacity:.45}.answer{white-space:pre-wrap;overflow-wrap:anywhere;background:#192c40;padding:16px;border-radius:8px;line-height:1.55}.answer h3{color:#80cfff;margin:.55em 0 .25em}.answer .space{height:.65em}.bullet{padding-left:1em;text-indent:-.8em}details{margin:16px 0;background:#142538;padding:12px;border-radius:8px}summary{cursor:pointer;color:#80cfff}.diag{margin-top:10px;overflow-wrap:anywhere}textarea::placeholder{color:#a3b4c2}a{color:#80cfff}</style><main><h1>DATA HQ Core · AI Lab</h1><p><a href="/beam">Open independent beam solver</a> · No AI requests used</p><p>Phase 2.4B / 2.5A · Private engineering research prototype</p><p>AI status: <strong>${on?"Enabled (free-plan configuration)":"Disabled — awaiting free-plan verification and activation"}</strong></p><p>Model: Mistral Small 3.1 24B · 20 requests per UTC day · 512 output tokens · No paid API keys.</p><p>Educational use only. AI can produce incorrect calculations and fabricated code references. Verify independently. Do not enter confidential project data.</p><form method="post" action="/assistant"><label for="prompt">Engineering question</label><textarea id="prompt" name="prompt" maxlength="3000" required placeholder="Enter your engineering question">${esc(question)}</textarea><button type="submit" ${on?"":"disabled"}>Ask AI</button></form>${result?"<h2>"+(status===200?"Result":"Request status")+"</h2><div class=\"answer\">"+formatAnswer(result)+"</div>":""}${routed?.kind==="deterministic"?beamDiagram(routed.result):""}${(routed?.sources??(routed?.pei?PEI_SOURCES:[])).map(s=>'<p><a href="'+esc(s.url)+'">'+esc(s.label)+'</a></p>').join("")}${result&&status===200?'<p><strong>Verification: </strong>'+(routed?.kind==="deterministic"?"Deterministic calculation; limited scope":routed?.kind==="source-backed-partial"?"Dated clause evidence — applicability unresolved":routed?.kind==="source-required"?"Source required — no compliance verification":routed?.kind==="input-required"?"Input clarification required":"AI explanation — not independently verified")+"</p>":""}${diagnosticHtml(diagnostic)}${diagnostic?.possibleTruncation===true?"<p>Output limit reached; ask a shorter follow-up if necessary.</p>":""}<p><a href="/api/status">Backend status</a> · <a href="https://data-hq.393highland.workers.dev/">Public engineering tools</a></p></main></html>`,{status,headers:{"content-type":"text/html; charset=utf-8","cache-control":"no-store","x-content-type-options":"nosniff","referrer-policy":"same-origin","content-security-policy":"default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'"}});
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
 let prompt;
 const reply=(status,message,diagnostic=null,routed=null)=>html?page(env,message,status,typeof prompt==="string"&&prompt.length<=MAX_PROMPT?prompt:"",diagnostic,routed):new Response(JSON.stringify(status===200?{answer:message,diagnostics:diagnostic,verification:routed?.kind??"ai-unverified",...(routed?.result?{calculation:routed.result}:{}),...(routed?.sources?{sources:routed.sources,evidence:routed.evidence}:routed?.pei?{sources:PEI_SOURCES}:{})}:{error:message}),{status,headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store","x-content-type-options":"nosniff","content-security-policy":"default-src 'none'; frame-ancestors 'none'"}});
 if(!enabled(env))return reply(503,"AI disabled pending free-plan verification and activation");
 if(request.method!=="POST")return reply(405,"Method not allowed");
 if(request.headers.get("origin")!==ORIGIN || new URL(request.url).origin!==ORIGIN)return reply(403,"Same-origin request required");
 try{
 const type=(request.headers.get("content-type")||"").split(";")[0].trim().toLowerCase();
 if(type!==(html?"application/x-www-form-urlencoded":"application/json"))return reply(415,"Unsupported request format");
 const body=await readBounded(request);
 prompt=html?new URLSearchParams(body).get("prompt"):JSON.parse(body)?.prompt;
 }catch{return reply(400,"Invalid or oversized request");}
 if(typeof prompt!=="string" || !prompt.trim() || prompt.length>MAX_PROMPT)return reply(400,"Enter a question of 1–3000 characters");
 const candidate=routeQuestion(prompt.trim());
 const routed=candidate?.kind==="source-required"?(stairResearch(prompt.trim())??candidate):candidate;
 if(routed)return reply(200,routed.text,null,routed);
 try{
 const gate=env.USAGE.get(env.USAGE.idFromName("owner-global"));
 const reserved=await gate.fetch("https://usage.internal/reserve",{method:"POST"});
 if(reserved.status===429)return reply(429,"Daily request limit or cooldown reached. No AI call was made.");
 if(reserved.status!==200)return reply(503,"Usage control unavailable. No AI call was made.");
 // Count the attempt before inference. Never automatically retry failed requests.
 const question=prompt.trim(), started=Date.now();
 const answer=await env.AI.run(MODEL,{messages:[{role:"system",content:SYSTEM_PROMPT},{role:"user",content:question}],max_tokens:MAX_TOKENS,temperature:0.2});
 const diagnostic=diagnostics(answer,Date.now()-started,question);
 if(typeof answer?.response!=="string" || !answer.response.trim())return reply(502,"No usable model response. No automatic retry.");
 return reply(200,answer.response.slice(0,16000),diagnostic);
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

// Structured calculator: accessible even with AI disabled; still protected by Worker Access.
export function beamPage(fields={}, result=null, error="", status=200){
 const val=(k,d)=>esc(fields[k]??d), opt=(k,v,label,d)=>'<option value="'+v+'"'+((fields[k]??d)===v?' selected':'')+'>'+label+'</option>';
 return new Response('<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>DATA HQ Beam Solver</title><style>body{background:#101c2b;color:#dce8f3;font:16px system-ui;padding:20px;margin:0}main{max-width:700px;margin:auto}h1,h2,h3,a{color:#80cfff}label{display:block;margin-top:14px}input,select,button{box-sizing:border-box;width:100%;padding:12px;background:#142538;color:#fff;border:1px solid #55748b;border-radius:8px;font:inherit}button{background:#80cfff;color:#102032;font-weight:bold;margin:16px 0}.answer{background:#192c40;padding:16px;border-radius:8px;line-height:1.5;overflow-wrap:anywhere}.space{height:.6em}.error{color:#ffb5a4}</style><main><h1>DATA HQ · Beam Solver</h1><p><a href="/assistant">Return to AI Lab</a></p><p>Phase 2.4B · Deterministic mathematics · No AI requests used.</p><form method="post" action="/beam"><label for="support">Support type</label><select id="support" name="support">'+opt("support","simple","Simply supported","simple")+opt("support","cantilever","Cantilever fixed at A","simple")+'</select><label for="loadType">Load type</label><select id="loadType" name="loadType">'+opt("loadType","point","Single downward point load","point")+opt("loadType","udl","Full-span uniform downward load","point")+'</select><label for="units">Unit system</label><select id="units" name="units">'+opt("units","SI","SI: kN, m, kN/m","SI")+opt("units","US","US: lbf, ft, lbf/ft","SI")+'</select><label for="L">Span L (m or ft)</label><input id="L" name="L" type="number" step="any" min="0.001" required value="'+val("L","4")+'"><label for="P">Point load P (kN or lbf), or UDL w (kN/m or lbf/ft)</label><input id="P" name="P" type="number" step="any" min="0.001" required value="'+val("P","10")+'"><label for="a">Point-load position a measured from A (m or ft; ignored for UDL)</label><input id="a" name="a" type="number" step="any" min="0" value="'+val("a","2")+'"><h2>Optional rectangular section</h2><p>For SI use mm and GPa; for US use inches and ksi. Leave all three empty for internal forces only.</p><label for="width">Section width (mm or in)</label><input id="width" name="width" type="number" step="any" min="0.000001" value="'+val("width","")+'"><label for="depth">Section depth (mm or in)</label><input id="depth" name="depth" type="number" step="any" min="0.000001" value="'+val("depth","")+'"><label for="E">Elastic modulus (GPa or ksi)</label><input id="E" name="E" type="number" step="any" min="0.000001" value="'+val("E","")+'"><button>Calculate independently</button></form>'+(error?'<p class="error">'+esc(error)+'</p>':'')+(result?'<div class="answer">'+formatAnswer(beamText(result)+(result.section?"\n"+sectionText(result.section,result):""))+'</div>'+beamDiagram(result):'')+'<p>Educational static analysis only. No design certification or capacity checks.</p></main></html>',{status,headers:{"content-type":"text/html; charset=utf-8","cache-control":"no-store","x-content-type-options":"nosniff","referrer-policy":"same-origin","content-security-policy":"default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'"}});
}
export async function beamRequest(request){
 if(request.headers.get("origin")!==ORIGIN||new URL(request.url).origin!==ORIGIN)return beamPage({},null,"Same-origin request required",403);
 if((request.headers.get("content-type")||"").split(";")[0].trim().toLowerCase()!=="application/x-www-form-urlencoded")return beamPage({},null,"Unsupported request format",415);
 let fields={};
 try{
  const data=new URLSearchParams(await readBounded(request));
  for(const k of ["support","loadType","units","L","P","a","width","depth","E"])fields[k]=data.get(k)??"";
  const number=k=>fields[k].trim()===""?NaN:Number(fields[k]);
  const result=solveBeam({...fields,L:number("L"),P:number("P"),a:number("a")});
  if(["width","depth","E"].some(k=>fields[k].trim()!==""))result.section=rectangularResponse(result,{width:number("width"),depth:number("depth"),E:number("E")});
  return beamPage(fields,result);
 }catch(e){return beamPage(fields,null,e instanceof Error?e.message:"Invalid input",400);}
}
