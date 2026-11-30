(function vibrationLab(){
"use strict";
const $=id=>document.getElementById(id);
const graph=$("graph"),tool=$("tool");if(!graph||!tool)return;
const root=document.createElement("div");root.id="vibration-lab";root.hidden=true;
root.innerHTML=`<div style="margin:12px 0"><button id="vib-open" class="primary" aria-expanded="false">▶ Animate simulation</button></div>
<div id="vib-body" hidden style="border:1px solid var(--line);border-radius:12px;padding:12px">
<h3 style="margin-top:0">Animated mass–spring–damper</h3>
<p class="muted">The mass follows the calculated RK4 trajectory. Motion is visually scaled; positive displacement is to the right. Force arrows share a common scale and show forces on the mass.</p>
<svg id="vib-system" viewBox="0 0 360 238" role="img" aria-label="Mass spring damper animated schematic" style="display:block;width:100%;background:#0b1727;border-radius:8px">
<defs><marker id="vib-sarrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 Z" fill="#69d1ff"/></marker><marker id="vib-darrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 Z" fill="#ffbc75"/></marker></defs>
<path d="M24 42 V145 M24 45 l-10 8 M24 64 l-10 8 M24 83 l-10 8 M24 102 l-10 8 M24 121 l-10 8 M24 140 l-10 8 M25 147 H347" fill="none" stroke="#a5bbcf" stroke-width="1.5"/>
<path d="M224 22 V222" stroke="#587086" stroke-dasharray="4 5"/><text x="224" y="13" fill="#a5bbcf" font-size="10" text-anchor="middle">x = 0</text>
<text x="90" y="35" fill="#69d1ff" font-size="12">Spring k</text><path id="vib-spring" fill="none" stroke="#69d1ff" stroke-width="2"/>
<text x="70" y="139" fill="#ffbc75" font-size="12">Damper c</text><path id="vib-damper" fill="none" stroke="#ffbc75" stroke-width="2"/>
<g id="vib-mass"><rect x="-29" y="50" width="58" height="88" rx="5" fill="#284862" stroke="#a5dfff" stroke-width="2"/><text x="0" y="99" font-size="24" fill="#fff" text-anchor="middle">m</text><circle cx="-17" cy="142" r="5" fill="#a5bbcf"/><circle cx="17" cy="142" r="5" fill="#a5bbcf"/></g>
<text x="10" y="176" fill="#69d1ff" font-size="10">Spring force</text><line id="vib-fs" y1="173" y2="173" stroke="#69d1ff" stroke-width="3" marker-end="url(#vib-sarrow)"/>
<text x="10" y="201" fill="#ffbc75" font-size="10">Damping force</text><line id="vib-fd" y1="198" y2="198" stroke="#ffbc75" stroke-width="3" marker-end="url(#vib-darrow)"/>
<text x="347" y="231" fill="#a5bbcf" text-anchor="end" font-size="10">+x →</text></svg>
<svg id="vib-plot" viewBox="0 0 360 172" role="img" aria-label="Displacement graph and moving time marker" style="display:block;width:100%;margin-top:10px;background:#0b1727;border-radius:8px"></svg>
<label for="vib-time">Simulation time</label><input id="vib-time" type="range" min="0" max="1" step="any" value="0" style="padding:0;accent-color:var(--accent)">
<div class="actions"><button id="vib-play" class="primary">Play</button><button id="vib-reset">Reset</button><button id="vib-step">Step +</button><button id="vib-back">Step −</button></div>
<label for="vib-speed">Playback speed</label><select id="vib-speed"><option value=".1">0.1× · slow motion</option><option value=".25">0.25×</option><option value=".5">0.5×</option><option value="1" selected>1× · real time</option><option value="2">2×</option></select>
<div id="vib-values" style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;font-variant-numeric:tabular-nums"></div>
<p id="vib-status" class="notice" role="status"></p>
<h3>Compare damping regimes</h3><p class="muted">These presets change only c, using your current mass and stiffness. The solver recalculates with the same initial conditions and duration.</p>
<div class="actions"><button data-vib-z=".05">Under · ζ=0.05</button><button data-vib-z="1">Critical · ζ=1</button><button data-vib-z="2">Over · ζ=2</button></div>
<p class="muted" style="font-size:12px">Linear viscous damping, no external force. Step moves by one stored RK4 integration interval. The diagram and force arrows are schematic, not physical dimensions.</p></div>`;
graph.after(root);
const e=k=>$("vib-"+k);let sim=null,time=0,playing=false,raf=0,prev=null,opened=false,dirty=false,plot=null;
const f=n=>Number.isFinite(n)?Number(n.toPrecision(5)).toString():"—";
function stop(){playing=false;cancelAnimationFrame(raf);raf=0;prev=null;e("play").textContent="Play";}
function show(open){opened=open;e("body").hidden=!open;e("open").textContent=open?"Hide simulation":"▶ Animate simulation";e("open").setAttribute("aria-expanded",String(open));if(!open)stop();else if(sim)render();}
function enabled(ok){for(const k of ["play","step","back","reset","time"])e(k).disabled=!ok;}
function stateAt(t){const u=Math.max(0,Math.min(sim.x.length-1,t/sim.dt)),i=Math.floor(u),j=Math.min(i+1,sim.x.length-1),a=u-i;return [sim.x[i]+a*(sim.x[j]-sim.x[i]),sim.v[i]+a*(sim.v[j]-sim.v[i])];}
function setLine(id,a,b){const l=e(id);l.setAttribute("x1",a);l.setAttribute("x2",b);l.style.visibility=Math.abs(a-b)<.1?"hidden":"visible";}
function buildPlot(g){let lo=0,hi=0;for(const x of sim.x){lo=Math.min(lo,x);hi=Math.max(hi,x);}if(lo===hi){lo=-1;hi=1}let p=(hi-lo)*.08;lo-=p;hi+=p;const X=t=>43+300*t/sim.T,Y=x=>14+119*(hi-x)/(hi-lo);plot={X,Y};let grid="";for(let i=0;i<5;i++){let t=sim.T*i/4,x=hi-(hi-lo)*i/4;grid+=`<path d="M${X(t)} 14 V133 M43 ${Y(x)} H343" stroke="#2c4057" fill="none"/><text x="${X(t)}" y="147" text-anchor="middle" fill="#a5bbcf" font-size="9">${f(t)}</text><text x="39" y="${Y(x)+3}" text-anchor="end" fill="#a5bbcf" font-size="9">${f(x)}</text>`;}let pts=g.x.map((t,i)=>`${X(t).toFixed(2)},${Y(g.y[i]).toFixed(2)}`).join(" ");e("plot").innerHTML=grid+`<text x="43" y="10" fill="#a5bbcf" font-size="10">Displacement (m)</text><text x="193" y="166" fill="#a5bbcf" text-anchor="middle" font-size="10">Time (s)</text><path d="M43 ${Y(0)} H343" stroke="#7890a4" stroke-dasharray="3 3"/><polyline points="${pts}" fill="none" stroke="#69d1ff" stroke-width="1.8"/><line id="vib-marker" y1="14" y2="133" stroke="#77e1ac" stroke-width="1.5"/><circle id="vib-dot" r="4" fill="#77e1ac" stroke="#0b1727"/>`;}
function render(){if(!sim||!plot)return;const [x,v]=stateAt(time),fs=-sim.k*x,fd=-sim.c*v,a=(fs+fd)/sim.m;const center=224+48*x/sim.xscale,left=center-29;
e("mass").setAttribute("transform",`translate(${center} 0)`);
let start=45,end=left-12,pts=[`M24 68 H${start}`];for(let i=1;i<=12;i++)pts.push(`L${start+(end-start)*i/13} ${i%2?58:78}`);pts.push(`L${end} 68 H${left}`);e("spring").setAttribute("d",pts.join(" "));
const piston=86+15*x/sim.xscale;e("damper").setAttribute("d",`M24 112 H66 M66 98 H111 M66 98 V126 H111 M${piston} 99 V125 M${piston} 112 H${left}`);
setLine("fs",center,center+48*fs/sim.fscale);setLine("fd",center,center+48*fd/sim.fscale);
let px=plot.X(time),py=plot.Y(x);e("marker").setAttribute("x1",px);e("marker").setAttribute("x2",px);e("dot").setAttribute("cx",px);e("dot").setAttribute("cy",py);e("time").value=time;
const z=sim.c/(2*Math.sqrt(sim.k*sim.m));const entries=[["Time",f(time)+" s"],["Displacement",f(x)+" m"],["Velocity",f(v)+" m/s"],["Acceleration",f(a)+" m/s²"],["Spring force",f(fs)+" N"],["Damping force",f(fd)+" N"],["Net force",f(fs+fd)+" N"],["Damping ratio",f(z)]];e("values").replaceChildren();for(const [k,val] of entries){let d=document.createElement("div");d.style.cssText="background:#0b1727;border-radius:6px;padding:7px;overflow-wrap:anywhere";let label=document.createElement("small");label.textContent=k;let value=document.createElement("div");value.textContent=val;d.append(label,value);e("values").append(d);}}
function refresh(){stop();dirty=false;const g=typeof lastGraph!=="undefined"?lastGraph:null;sim=g&&g.vibration||null;root.hidden=tool.value!=="oscillator"||!sim;if(!sim){enabled(false);return;}let mx=0,mf=0;for(let i=0;i<sim.x.length;i++){mx=Math.max(mx,Math.abs(sim.x[i]));mf=Math.max(mf,Math.abs(sim.k*sim.x[i]),Math.abs(sim.c*sim.v[i]));}sim.xscale=mx||1;sim.fscale=mf||1;time=0;e("time").max=sim.T;e("time").value=0;buildPlot(g);enabled(true);e("status").textContent="Ready. Press Play or scrub through time.";if(opened)render();}
function invalidate(){if(tool.value!=="oscillator"||!sim)return;dirty=true;stop();enabled(false);e("status").textContent="Inputs changed. Press Calculate to update the simulation.";}
function tick(now){if(!playing||dirty)return;if(prev!==null)time=Math.min(sim.T,time+(now-prev)/1000*Number(e("speed").value));prev=now;render();if(time>=sim.T){stop();e("status").textContent="Simulation complete.";return;}raf=requestAnimationFrame(tick);}
e("open").onclick=()=>show(!opened);e("play").onclick=()=>{if(!sim||dirty)return;if(playing){stop();return;}if(time>=sim.T)time=0;playing=true;prev=null;e("play").textContent="Pause";e("status").textContent="Playing calculated motion.";raf=requestAnimationFrame(tick);};e("reset").onclick=()=>{stop();time=0;render();};e("time").oninput=()=>{stop();time=Number(e("time").value);render();};e("step").onclick=()=>{stop();time=Math.min(sim.T,time+sim.dt);render();};e("back").onclick=()=>{stop();time=Math.max(0,time-sim.dt);render();};
root.querySelectorAll("[data-vib-z]").forEach(b=>b.onclick=()=>{let m=Number($("m").value),k=Number($("k").value);if(!Number.isFinite(m)||!Number.isFinite(k)||m<=0||k<=0){e("status").textContent="Enter positive mass and stiffness first.";return;}$("d").value=2*Number(b.dataset.vibZ)*Math.sqrt(m*k);$("calc").click();});
$("toolpanel").addEventListener("input",invalidate);document.addEventListener("datahq:math-calculated",refresh);document.addEventListener("visibilitychange",()=>{if(document.hidden)stop();});document.querySelectorAll("[data-tab],[data-go],#math .tutorial-switch button").forEach(b=>b.addEventListener("click",stop));refresh();
})();
