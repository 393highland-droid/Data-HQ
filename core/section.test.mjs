import test from "node:test";
import assert from "node:assert/strict";
import {solveBeam} from "./beam.mjs";
import {rectangularResponse} from "./section.mjs";
import {stairResearch} from "./stair-evidence.mjs";
const b={support:"simple",loadType:"point",units:"SI",L:4,P:10,a:2};
const sec={width:100,depth:200,E:200};
const close=(a,b)=>assert.ok(Math.abs(a-b)<=1e-8*Math.max(1,Math.abs(b)),a+" != "+b);
test("central point load: section properties and exact deflection",()=>{
 const r=rectangularResponse(solveBeam(b),sec),I=100*200**3/12;
 close(r.I,I);close(r.A,20000);close(r.sigma,15);close(r.tau,.375);
 close(r.delta,-10000*4000**3/(48*200000*I));close(r.criticalX,2);
 close(r.deflectionSamples[0].y,0);close(r.deflectionSamples.at(-1).y,0);
});
test("simple UDL analytical deflection",()=>{
 const r=rectangularResponse(solveBeam({...b,loadType:"udl",P:5}),sec);
 close(r.delta,-5*5*4000**4/(384*200000*r.I));close(r.criticalX,2);
});
test("cantilever point at tip analytical deflection",()=>{
 const r=rectangularResponse(solveBeam({...b,support:"cantilever",a:4}),sec);
 close(r.delta,-10000*4000**3/(3*200000*r.I));close(r.criticalX,4);
});
test("cantilever UDL analytical deflection",()=>{
 const r=rectangularResponse(solveBeam({...b,support:"cantilever",loadType:"udl",P:5}),sec);
 close(r.delta,-5*4000**4/(8*200000*r.I));close(r.criticalX,4);
});
test("off-center point load interior extremum and boundary conditions",()=>{
 const r=rectangularResponse(solveBeam({...b,a:1}),sec);
 close(r.criticalX,4-Math.sqrt((16-1)/3));close(r.deflectionSamples.at(-1).y,0);
});
test("US conversion: ft to in, ksi to psi",()=>{
 const r=rectangularResponse(solveBeam({...b,units:"US",L:10,P:1000,a:5}),{width:2,depth:4,E:29000});
 close(r.delta,-1000*120**3/(48*29000000*r.I));close(r.sigma,30000/r.S);assert.equal(r.stressUnit,"psi");
});
test("invalid or partial section inputs rejected",()=>{assert.throws(()=>rectangularResponse(solveBeam(b),{width:0,depth:200,E:200}));assert.throws(()=>rectangularResponse(solveBeam(b),{width:100,depth:200}));});
test("PEI stairs evidence is scoped and dated",()=>{
 const r=stairResearch("What code governs industrial stairs in PEI?");
 assert.equal(r.kind,"source-backed-partial");assert.match(r.text,/22\.6\(f\)/);assert.match(r.text,/22\.6\(t\)/);
 assert.match(r.text,/NBC stair-dimension clauses are not verified/);assert.equal(r.sources.length,2);
 assert.equal(stairResearch("What code governs stairs in Ontario?"),null);
 assert.equal(stairResearch("PEI welding standards"),null);
});
