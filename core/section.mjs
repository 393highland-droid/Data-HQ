// Rectangular solid, prismatic, homogeneous linear elastic beam.
// SI input: kN, m, mm, GPa; US input: lbf, ft, in, ksi.
export function rectangularResponse(r,{width,depth,E}){
 for(const v of [width,depth,E])if(!Number.isFinite(v)||v<=0||v>1e7)throw Error("Enter positive finite section width, depth and elastic modulus.");
 const si=r.units==="SI", scale=si?1000:12, force=si?1000:1;
 const L=r.L*scale,a=r.a===null?null:r.a*scale,P=r.P*force/(r.loadType==="udl"?scale:1);
 const RA=r.RA*force,M0=-r.reactionMoment*force*scale;
 const A=width*depth,I=width*depth**3/12,S=I/(depth/2),EI=E*1000*I;
 // Integrate EI y''=M(x), positive sagging; deflection positive upward.
 const bracket=(x,n)=>r.loadType==="point"?P*Math.max(0,x-a)**n:0;
 const primitive=x=>M0*x*x/2+RA*x**3/6-(r.loadType==="udl"?P*x**4/24:bracket(x,3)/6);
 const slopePrimitive=x=>M0*x+RA*x*x/2-(r.loadType==="udl"?P*x**3/6:bracket(x,2)/2);
 const C=r.support==="simple"?-primitive(L)/L:0;
 const y=x=>(primitive(x)+C*x)/EI, slope=x=>(slopePrimitive(x)+C)/EI;
 let xc=L;
 if(r.support==="simple"){
  let lo=0,hi=L;
  for(let j=0;j<80;j++){const mid=(lo+hi)/2;if(slope(mid)<0)lo=mid;else hi=mid;}
  xc=(lo+hi)/2;
 }
 const delta=y(xc),sigma=r.maxMomentMagnitude*force*scale/S,tau=1.5*r.maxShear*force/A;
 const out={width,depth,E,A,I,S,stressUnit:si?"MPa":"psi",lengthUnit:si?"mm":"in",sigma,tau,delta,criticalX:xc/scale,deflectionSamples:Array.from({length:81},(_,i)=>({x:r.L*i/80,y:y(L*i/80)}))};
 if(![A,I,S,EI,sigma,tau,delta,xc].every(Number.isFinite)||EI<=0||I<=0||S<=0)throw Error("Section calculation outside numeric range.");
 return out;
}
const f=x=>Number(x.toPrecision(6)).toString();
export function sectionText(s,r){
 const l=s.lengthUnit,u=s.stressUnit,span=r.units==="SI"?"m":"ft";
 return ["## Rectangular section — elastic response",
 "Section: "+f(s.width)+" × "+f(s.depth)+" "+l+"; E = "+f(s.E)+(r.units==="SI"?" GPa":" ksi"),
 "A = "+f(s.A)+" "+l+"²; I = "+f(s.I)+" "+l+"⁴; S = "+f(s.S)+" "+l+"³.",
 "Maximum absolute bending stress |σ| = |M|max / S = "+f(s.sigma)+" "+u+".",
 "Maximum transverse shear stress τ = 1.5 |V|max / A = "+f(s.tau)+" "+u+".",
 "Maximum downward deflection magnitude = "+f(Math.abs(s.delta))+" "+l+" at x = "+f(s.criticalX)+" "+span+".",
 "Deflection from EI y″ = M(x), with ideal support boundary conditions. Euler–Bernoulli bending only; excludes shear deformation, yielding, buckling, local instability, stress concentrations and capacity/compliance checks.",
 ...(r.L*(r.units==="SI"?1000:12)/s.depth<10?["Warning: span/depth below 10; shear deformation may be significant."]:[]),
 ...(Math.abs(s.delta)>r.L*(r.units==="SI"?1000:12)/100?["Warning: deflection exceeds 1% of span; check small-deflection assumptions."]:[])].join("\n");
}
