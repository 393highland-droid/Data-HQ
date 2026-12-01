import test from "node:test";
import assert from "node:assert/strict";
import {solveBeam,beamText,beamDiagram,routeQuestion} from "./beam.mjs";
const base={support:"simple",loadType:"point",units:"SI",L:4,P:10,a:2};
const near=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-8,actual+" != "+expected);
test("original AI failure: exact derivation and signed shear",()=>{
 const r=solveBeam(base);near(r.RA,5);near(r.RB,5);near(r.maxMoment,10);near(r.vLeft,5);near(r.vRight,-5);assert.equal(r.checks.passed,true);
 assert.match(beamText(r),/5 × 2 = 10 kN·m/);assert.match(beamDiagram(r),/<svg/);
});
test("off-center point load",()=>{const r=solveBeam({...base,L:6,P:12,a:2});near(r.RA,8);near(r.RB,4);near(r.maxMoment,16);near(r.maxShear,8);assert.equal(r.checks.passed,true);});
test("simple beam full UDL",()=>{const r=solveBeam({...base,loadType:"udl",L:6,P:4});near(r.RA,12);near(r.RB,12);near(r.maxMoment,18);assert.equal(r.checks.passed,true);});
test("cantilever tip load: signed moment and interior tip shear",()=>{const r=solveBeam({...base,support:"cantilever",a:4});near(r.RA,10);near(r.reactionMoment,40);near(r.maxMoment,-40);near(r.vRight,10);near(r.samples.at(-1).M,0);assert.equal(r.checks.passed,true);});
test("cantilever internal point load",()=>{const r=solveBeam({...base,support:"cantilever"});near(r.maxMoment,-20);near(r.vRight,0);near(r.samples.at(-1).M,0);});
test("cantilever full UDL",()=>{const r=solveBeam({...base,support:"cantilever",loadType:"udl",P:3});near(r.RA,12);near(r.maxMoment,-24);near(r.vRight,0);near(r.samples.at(-1).M,0);});
test("US units use consistent lbf and ft",()=>{const r=solveBeam({...base,units:"US",L:12,P:1000,a:6});near(r.maxMoment,3000);assert.match(beamText(r),/3000 lbf·ft/);});
test("invalid and unsupported inputs rejected",()=>{for(const patch of [{L:0},{P:Infinity},{a:5},{a:0},{a:4},{units:"mixed"},{support:"fixed-fixed"},{loadType:"triangular"}])assert.throws(()=>solveBeam({...base,...patch}));});
test("supported sentence routed to math, no ambiguous free-text extraction",()=>{
 const q="A simply supported beam has a span of 4 m and a central point load of 10 kN. Neglect self-weight. Calculate support reactions, maximum shear force and maximum bending moment.";
 const r=routeQuestion(q);assert.equal(r.kind,"deterministic");near(r.result.maxMoment,10);
 assert.equal(routeQuestion(q+" Include another 5 kN load."),null);
 assert.equal(routeQuestion(q.replace("10 kN","10 lbf")).kind,"input-required");
});
test("original code failure: refuse unsupported specific clauses",()=>{
 const r=routeQuestion("What exact engineering code clauses govern industrial stair tread and riser dimensions in Prince Edward Island? Identify any requirements you cannot independently verify.");
 assert.equal(r.kind,"source-required");assert.equal(r.pei,true);assert.match(r.text,/withheld rather than guessed/);assert.doesNotMatch(r.text,/250 mm|200 mm|3\.4\.6\.4/);
});
test("conceptual question still reaches AI",()=>{assert.equal(routeQuestion("Explain the difference between bending stress and transverse shear stress."),null);});
