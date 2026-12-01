import test from "node:test";
import assert from "node:assert/strict";
import worker from "./worker.mjs";
const env={ACCESS_AUD:"test-audience",OWNER_EMAIL:"owner@example.test"};
const valid={access:{aud:"test-audience",getIdentity:async()=>({email:"owner@example.test"})}};
const call=(path="/api/status", method="GET", e=env, ctx=valid, headers={}) =>
  worker.fetch(new Request("https://core.example.test"+path,{method,headers}),e,ctx);
test("unconfigured worker fails closed",async()=>assert.equal((await call("/", "GET", {})).status,503));
test("anonymous denied",async()=>assert.equal((await call("/", "GET",env,{})).status,403));
test("spoofed identity header denied",async()=>assert.equal((await call("/", "GET",env,{},{"cf-access-authenticated-user-email":"owner@example.test","cf-access-jwt-assertion":"fake"})).status,403));
test("wrong audience denied",async()=>assert.equal((await call("/", "GET",env,{access:{...valid.access,aud:"wrong"}})).status,403));
test("wrong user denied",async()=>assert.equal((await call("/", "GET",env,{access:{...valid.access,getIdentity:async()=>({email:"other@example.test"})}})).status,403));
test("authenticated status is private and AI off",async()=>{const r=await call(); assert.equal(r.status,200);assert.equal(r.headers.get("cache-control"),"no-store");const body=await r.json();assert.equal(body.aiEnabled,false);assert.equal(body.authenticated,true);assert.equal(body.providerCallsEnabled,false);});
test("paid endpoint always disabled",async()=>assert.equal((await call("/api/ask","POST")).status,503));
test("wrong method rejected",async()=>assert.equal((await call("/api/status","POST")).status,405));
test("unknown endpoint rejected",async()=>assert.equal((await call("/api/unknown")).status,404));
test("identity lookup failure fails closed",async()=>assert.equal((await call("/", "GET",env,{access:{...valid.access,getIdentity:async()=>{throw Error("test");}}})).status,503));
