// Deterministic, dependency-free static beam calculations. No AI calls.
export const BEAM_REV="1.1";
export const SYSTEMS={SI:{force:"kN",length:"m",moment:"kN·m",distributed:"kN/m"},US:{force:"lbf",length:"ft",moment:"lbf·ft",distributed:"lbf/ft"}};
const bounded=(v,min,max)=>typeof v==="number"&&Number.isFinite(v)&&v>=min&&v<=max;
export function solveBeam({support,loadType,units,L,P,a}){
 if(!Object.hasOwn(SYSTEMS,units)||!["simple","cantilever"].includes(support)||!["point","udl"].includes(loadType))throw Error("Unsupported beam configuration");
 if(!bounded(L,0.001,1e6)||!bounded(P,0.001,1e9))throw Error("Enter positive finite span and load within the supported range");
 if(loadType==="point"&&!bounded(a,0,L))throw Error("Load position must be between zero and the span");
 // Exclude support-coincident point loads to avoid ambiguous internal shear jumps at supports.
 if(loadType==="point"&&((support==="simple"&&(a===0||a===L))||(support==="cantilever"&&a===0)))throw Error("Point load must be inside the simply supported span or beyond the cantilever root");
 const W=loadType==="point"?P:P*L, x=loadType==="point"?a:L/2;
 const RB=support==="simple"?W*x/L:0, RA=W-RB, reactionMoment=support==="cantilever"?W*x:0;
 const maxMoment=support==="simple"?(loadType==="point"?RA*a:P*L*L/8):-W*x;
 const maxShear=Math.max(Math.abs(RA),Math.abs(RB));
 const vLeft=RA,vRight=support==="simple"?-RB:(loadType==="point"&&a===L?RA:0);
 const forceResidual=RA+RB-W,momentResidual=RB*L+reactionMoment-W*x;
 const checks={forceResidual,momentResidual,passed:Math.abs(forceResidual)<=1e-9*Math.max(1,W)&&Math.abs(momentResidual)<=1e-9*Math.max(1,W*L)};
 const samples=[];
 function sample(z,after=false){
  const load=loadType==="udl"?P*z:((z>x||(z===x&&after))?P:0);
  const loadMoment=loadType==="udl"?P*z*z/2:P*Math.max(0,z-x);
  return {x:z,V:RA-load,M:-reactionMoment+RA*z-loadMoment};
 }
 const positions=Array.from({length:41},(_,i)=>L*i/40);
 if(loadType==="point")positions.push(a);
 for(const z of [...new Set(positions)].sort((a,b)=>a-b)){
  samples.push(sample(z));if(loadType==="point"&&z===a)samples.push(sample(z,true));
 }
 return {version:BEAM_REV,support,loadType,units,L,P,a:loadType==="point"?a:null,W,RA,RB,reactionMoment,maxShear,vLeft,vRight,maxMoment,maxMomentMagnitude:Math.abs(maxMoment),criticalX:support==="cantilever"?0:x,checks,samples};
}
const fmt=n=>Number(n.toPrecision(8)).toString();
export function beamText(r){
 const u=SYSTEMS[r.units], f=fmt;
 return ["## Deterministic beam calculation",
 "Independent mathematical result — no AI inference used.",
 "Assumptions: ideal static beam, vertical downward load, no self-weight except if included in the entered distributed load. Positive internal shear on the left segment is defined by upward external forces; sagging moment is positive.",
 "Configuration: "+(r.support==="simple"?"Simply supported":"Cantilever fixed at A")+"; "+(r.loadType==="point"?"single point load":"full-span uniform distributed load")+".",
 "• R_A = "+f(r.RA)+" "+u.force,"• R_B = "+f(r.RB)+" "+u.force+(r.support==="cantilever"?" (no support at B)":""),
 ...(r.support==="cantilever"?["• Fixed support reaction moment (counterclockwise) = "+f(r.reactionMoment)+" "+u.moment]:[]),
 "• Maximum shear magnitude = "+f(r.maxShear)+" "+u.force,
 "• Internal shear just inside A = "+f(r.vLeft)+" "+u.force,
 "• Internal shear just inside B = "+f(r.vRight)+" "+u.force,
 "• Extreme signed internal bending moment = "+f(r.maxMoment)+" "+u.moment+" at x = "+f(r.criticalX)+" "+u.length,
 "## Calculation method",
 "Total downward force W = "+f(r.W)+" "+u.force+".",
 ...(r.support==="simple"?["R_B = W × x̄ / L; R_A = W − R_B.",r.loadType==="point"?"M_max = R_A × a = "+f(r.RA)+" × "+f(r.a)+" = "+f(r.maxMoment)+" "+u.moment+".":"M_max = wL² / 8 = "+f(r.maxMoment)+" "+u.moment+"."]:["R_A = W; external fixed-end reaction moment = W × x̄.","M(0) = −W × x̄ = "+f(r.maxMoment)+" "+u.moment+"."]),
 "## Equilibrium checks",
 "ΣF_y residual = "+f(r.checks.forceResidual)+" "+u.force+".",
 "ΣM_A residual = "+f(r.checks.momentResidual)+" "+u.moment+".",
 "Status: "+(r.checks.passed?"Equilibrium checks passed":"Equilibrium checks failed")+".",
 "Scope: internal forces; optional rectangular-section elastic response reported separately when supplied. No strength, stability, load combinations or code compliance verification."].join("\n");
}
const num="(\\d+(?:\\.\\d+)?|\\.\\d+)";
const centerPattern=new RegExp("^a simply supported beam has a span of "+num+" (m|ft) and a central point load of "+num+" (kn|lbf)\\. neglect self[- ]weight\\. calculate support reactions, maximum shear force and maximum bending moment\\.?$","i");
export function routeQuestion(question){
 const q=question.trim();
 // A conservative, explicit supported sentence pattern; no guessed parameters.
 const m=q.match(centerPattern);
 if(m){
  const units=m[2].toLowerCase()==="m"?"SI":"US";
  if((units==="SI"&&m[4].toLowerCase()!=="kn")||(units==="US"&&m[4].toLowerCase()!=="lbf"))return {kind:"input-required",text:"Use consistent units: m and kN, or ft and lbf. Open the beam solver for structured inputs."};
  try{const L=Number(m[1]);const result=solveBeam({support:"simple",loadType:"point",units,L,P:Number(m[3]),a:L/2});return {kind:"deterministic",text:beamText(result),result};}
  catch(e){return {kind:"input-required",text:e.message};}
 }
 // Research gate: do not ask a model without source retrieval to invent legal or standards requirements.
 if(/\b(code|codes|clause|clauses|regulations?|standards?|compliance|compliant|jurisdiction|statutory|nbc|nbcc|nfpa|osha|ohs|csa|asme|ansi|astm|iso|iec|a\.?h\.?j\.?)\b/i.test(q)||/\b(stairs?|stairways?|treads?|risers?|guardrails?)\b/i.test(q)&&/\b(required|requirements?|minimum|maximum|legal|govern|dimensions?)\b/i.test(q)){
  const pei=/\b(pei|p\.e\.i\.|prince edward island)\b/i.test(q);
  return {kind:"source-required",text:["## Source verification required","No official clause text was retrieved for this question. Specific clauses, mandatory dimensions and compliance conclusions are withheld rather than guessed.","Confirm the jurisdiction, adopted edition, amendments, project classification and authority having jurisdiction.",...(pei?["For PEI, consult the provincial Building Codes Regulations and workplace safety legislation; distinguish building egress stairs from machinery/service access. Official source links are provided below."]:["Consult the applicable regulator and standards publisher; provide the exact source for review."]),"Status: unverified. This is a research starting point, not a compliance determination."].join("\n"),pei};
 }
 return null;
}
export const PEI_SOURCES=[
 {label:"PEI Building Codes Regulations",url:"https://www.princeedwardisland.ca/en/legislation/building-codes-act/building-codes-regulations"},
 {label:"PEI legislation directory",url:"https://www.princeedwardisland.ca/en/legislation"},
 {label:"WCB PEI workplace legislation",url:"https://www.wcb.pe.ca/legislation"}
];

export function beamDiagram(r){
 const u=SYSTEMS[r.units], X=x=>48+260*x/r.L, n=v=>Number(v.toPrecision(4)).toString();
 function panel({top,title,samples,key,unit,max,critical,criticalX,color}){
  const cy=top+84,Y=v=>cy-44*v/max;
  const path=samples.map((p,i)=>(i?"L":"M")+X(p.x).toFixed(2)+" "+Y(p[key]).toFixed(2)).join(" ");
  const shade=path+" L308 "+cy+" L48 "+cy+" Z";
  const ticks=[max,0,-max].map(v=>'<path d="M48 '+Y(v)+' H308" stroke="#55748b" stroke-dasharray="3 4"/><text x="43" y="'+(Y(v)+4)+'" text-anchor="end">'+n(v)+'</text>').join("");
  const xticks=[0,.25,.5,.75,1].map(t=>'<text x="'+X(t*r.L)+'" y="'+(top+151)+'" text-anchor="middle">'+n(t*r.L)+'</text>').join("");
  return '<g><text x="178" y="'+(top+13)+'" font-size="12" font-weight="bold" text-anchor="middle">'+title+' ('+unit+')</text>'+ticks+'<path d="M48 '+(top+35)+' V'+(top+133)+'" stroke="#55748b"/><path d="'+shade+'" fill="'+color+'" opacity=".15"/><path d="'+path+'" stroke="'+color+'" stroke-width="2" fill="none"/>'+((critical===undefined)?"":'<circle cx="'+X(criticalX)+'" cy="'+Y(critical)+'" r="3" fill="'+color+'"/><text x="178" y="'+(top+28)+'" text-anchor="middle" fill="'+color+'">Extreme: '+n(critical)+' '+unit+' at '+n(criticalX)+' '+u.length+'</text>')+xticks+'<text x="178" y="'+(top+165)+'" text-anchor="middle">Distance ('+u.length+')</text></g>';
 }
 let panels=panel({top:0,title:"Shear force",samples:r.samples,key:"V",unit:u.force,max:r.maxShear,color:"#80cfff"})+panel({top:181,title:"Bending moment",samples:r.samples,key:"M",unit:u.moment,max:r.maxMomentMagnitude,critical:r.maxMoment,criticalX:r.criticalX,color:"#64c49d"});
 if(r.section)panels+=panel({top:362,title:"Elastic deflection",samples:r.section.deflectionSamples,key:"y",unit:r.section.lengthUnit,max:Math.abs(r.section.delta)||1,critical:r.section.delta,criticalX:r.section.criticalX,color:"#e5b575"});
 return '<svg viewBox="0 0 340 '+(r.section?543:362)+'" width="100%" role="img" aria-label="Normalized engineering diagrams"><g font-size="10" fill="#dce8f3">'+panels+'</g></svg><p>Diagram heights normalized separately. Positive values plotted upward.</p>';
}
