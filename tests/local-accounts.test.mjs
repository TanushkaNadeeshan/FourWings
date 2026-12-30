import test from "node:test";
import assert from "node:assert/strict";
import {hashPassword,verifyPassword,validPassword,validEmail,isLoopback,canSignIn} from "../lib/local-accounts.ts";
test("account password is salted and only the correct password matches",async()=>{
 const password="only-a-test-password";
 const one=await hashPassword(password),two=await hashPassword(password);
 assert.notEqual(one,two);
 assert(!one.includes(password));
 assert.equal(await verifyPassword(password,one),true);
 assert.equal(await verifyPassword("incorrect-password",one),false);
 assert.equal(await verifyPassword(password,"invalid-hash"),false);
});
test("account input requires a valid email and strong-length password",()=>{
 assert.equal(validEmail("owner@example.test"),true);
 assert.equal(validEmail("not-an-email"),false);
 assert.equal(validPassword("short"),false);
 assert.equal(validPassword("a".repeat(129)),false);
 assert.equal(validPassword("long-enough-123"),true);
});
test("HTTP sign-in is allowed on loopback, but not ordinary network addresses",()=>{
 assert.equal(isLoopback(new Request("http://127.0.0.1:5173")),true);
 assert.equal(canSignIn(new Request("http://192.168.1.1:5173")),false);
 assert.equal(canSignIn(new Request("https://four-wings.example")),true);
});

test("first owner requires the configured private setup key",async()=>{
 const {setupAvailable,verifySetupToken}=await import("../lib/local-accounts.ts");
 const old=process.env.OWNER_SETUP_TOKEN;
 try{
  delete process.env.OWNER_SETUP_TOKEN;
  assert.equal(setupAvailable(),false);
  assert.equal(verifySetupToken(""),false);
  process.env.OWNER_SETUP_TOKEN="x".repeat(64);
  assert.equal(setupAvailable(),true);
  assert.equal(verifySetupToken("wrong"),false);
  assert.equal(verifySetupToken("x".repeat(64)),true);
 }finally{if(old===undefined)delete process.env.OWNER_SETUP_TOKEN;else process.env.OWNER_SETUP_TOKEN=old}
});
