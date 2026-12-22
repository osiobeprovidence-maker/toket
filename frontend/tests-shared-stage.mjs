import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";
import { randomBytes } from "node:crypto";
const exec=promisify(execFile);
const cwd=fileURLToPath(new URL(".",import.meta.url));
const cli=fileURLToPath(new URL("./node_modules/convex/bin/main.js",import.meta.url));
const suffix=randomBytes(4).toString("hex");
const identities=Object.fromEntries(["A","B","C"].map(n=>[n,{subject:"shared-qa-"+n+"-"+suffix,issuer:"https://tocket-qa.invalid",name:"QA "+n,email:"shared-qa-"+n+"-"+suffix+"@example.invalid",emailVerified:true}]));
async function call(name,args={},who="A"){
  for(let attempt=0;;attempt++){
    try{
      const {stdout}=await exec(process.execPath,[cli,"run",name,JSON.stringify(args),"--deployment","kindhearted-setter-792","--identity",JSON.stringify(identities[who]),"--codegen","disable","--typecheck","disable"],{cwd,timeout:60000,maxBuffer:4*1024*1024});
      const out=stdout.trim();console.log("Checked",name,who);return out?JSON.parse(out):null;
    }catch(e){
      if(attempt>=2 || !/fetch failed|ECONN|ETIMEDOUT|network/i.test(e.stderr||String(e)))throw e;
      await new Promise(r=>setTimeout(r,1000*(attempt+1)));
    }
  }
}
async function upload(who){
  const url=await call("avatars:generateUploadUrl",{},who);
  const bytes=Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jR9sAAAAASUVORK5CYII=","base64");
  const res=await fetch(url,{method:"POST",headers:{"Content-Type":"image/png"},body:bytes});
  if(!res.ok)throw Error("Fixture upload failed: "+res.status);return (await res.json()).storageId;
}
console.log("Checking RAVE staging identities…");
const demo=await call("sharedExperience:demo");assert.ok(demo?.id,"RAVE staging seed must be enabled");
const group=await call("sharedExperience:create",{eventId:demo.id},"A");
const bGroup=await call("sharedExperience:create",{eventId:demo.id},"B");
const bView=await call("sharedExperience:view",{id:bGroup},"B");
const bOwner=bView.members[0].owner;
await call("admin:trackAccount",{},"B");
const token=randomBytes(16).toString("hex");
await call("sharedExperience:invite",{id:group,target:bOwner,token},"A");
await assert.rejects(()=>call("sharedExperience:accept",{token},"C"));
try{assert.equal(await call("sharedExperience:view",{id:group},"C"),null);}catch(e){assert.match(String(e),/Experience unavailable/); }
assert.equal(await call("sharedExperience:accept",{token},"B"),group);
await assert.rejects(()=>call("sharedExperience:accept",{token},"B"));
const challenge=await call("sharedExperience:reveal",{id:group,number:1},"A");
let b=await call("sharedExperience:view",{id:group},"B");
assert.ok(b.board.find(c=>c.id===challenge&&c.revealed&&c.prompt));
await call("sharedExperience:progress",{id:group,challengeId:challenge,complete:true},"B");
let a=await call("sharedExperience:view",{id:group},"A");
assert.ok(a.progress.some(p=>p.challengeId===challenge&&p.owner===bOwner&&p.completedAt));
for(const who of ["A","B"]){
  const storageId=await upload(who);
  await call("sharedExperience:registerMedia",{id:group,storageId,visibility:"group",caption:"QA shared "+who,mime:"image/png"},who);
}
const privateStorage=await upload("A");
await call("sharedExperience:registerMedia",{id:group,storageId:privateStorage,visibility:"private",caption:"QA private",mime:"image/png"},"A");
a=await call("sharedExperience:view",{id:group},"A");b=await call("sharedExperience:view",{id:group},"B");
assert.equal(a.media.length,3);assert.equal(b.media.length,2);
assert.equal(await call("sharedExperience:readable",{storageId:privateStorage},"B"),false);
assert.equal(await call("sharedExperience:readable",{storageId:privateStorage},"A"),true);
assert.equal(await call("sharedExperience:readable",{storageId:privateStorage},"C"),false);
assert.equal((await call("sharedExperience:view",{id:group},"A")).board.length,50);
console.log("PASS RAVE staging: invitations, three identities, shared reveal/progress, private/group media, recap data and reload.");
