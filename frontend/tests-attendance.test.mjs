import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
registerHooks({resolve(specifier,context,next){
  if(specifier.startsWith("./")){for(const ext of [".ts",".js"]){try{return next(specifier+ext,context)}catch{}}}
  return next(specifier,context);
}});
const experience=await import("./convex/eventExperience.ts");

function setup({openAt=Date.now()-60_000,closeAt=Date.now()+60*60_000}={}){
  const tables=new Map();let patches=0;
  const table=name=>{if(!tables.has(name))tables.set(name,new Map());return tables.get(name)};
  const db={
    async get(id){for(const rows of tables.values())if(rows.has(id))return rows.get(id);return null},
    async patch(id,values){const row=await db.get(id);if(!row)throw Error("Missing row");Object.assign(row,values);patches++},
    query(name){const filters=[];const rows=()=>[...table(name).values()].filter(r=>filters.every(([key,value])=>r[key]===value));const q={withIndex(_name,fn){const range={eq(key,value){filters.push([key,value]);return range}};fn(range);return q},async first(){return rows()[0]??null}};return q;}
  };
  const today=new Date().toISOString().slice(0,10),eventId="event:1",ticketId="ticket-a",owner="qa:owner";
  table("experienceEvents").set(eventId,{_id:eventId,name:"Test Event",date:today,time:"12:00",zone:"UTC",venue:"Test Venue",organizer:"qa:organizer",endAt:closeAt,checkInOpensAt:openAt,checkInClosesAt:closeAt,status:"scheduled"});
  table("walletTickets").set("wallet:1",{_id:"wallet:1",owner,ticketId,deleted:false,details:{eventName:"Test Event"}});
  table("eventPasses").set("pass:1",{_id:"pass:1",eventId,owner,ticketId,scanCode:"code",admitted:false,shared:false,visible:false,completed:[],dismissed:[]});
  const context=who=>({db,auth:{getUserIdentity:async()=>({tokenIdentifier:who,name:who})}});
  const run=(fn,who,args)=>fn._handler(context(who),args);
  return {db,run,eventId,ticketId,owner,patches:()=>patches,pass:()=>table("eventPasses").get("pass:1"),seedAttendee(who,id){table("walletTickets").set("wallet:"+id,{_id:"wallet:"+id,owner:who,ticketId:id,deleted:false,details:{eventName:"Test Event"}});const pass={_id:"pass:"+id,eventId,owner:who,ticketId:id,scanCode:"code-"+id,admitted:false,shared:false,visible:false,completed:[],dismissed:[]};table("eventPasses").set("pass:"+id,pass);return pass;}};
}

test("a linked ticket stays inactive until its configured check-in window",async()=>{
  const s=setup({openAt:Date.now()+60*60_000,closeAt:Date.now()+2*60*60_000});
  const status=await s.run(experience.forTicket,s.owner,{ticketId:s.ticketId});
  assert.equal(status.checkInEligible,false);
  assert.equal(status.pass.attendanceStatus,undefined);
  await assert.rejects(()=>s.run(experience.confirmAttendance,s.owner,{ticketId:s.ticketId}),/Check-in is not open/);
});

test("attendance check-in records user confirmation once and starts Play for that account",async()=>{
  const s=setup();
  const confirmation=await s.run(experience.confirmAttendance,s.owner,{ticketId:s.ticketId});
  assert.equal(confirmation.verificationStatus,"user_confirmed");
  assert.equal(s.pass().attendanceMethod,"user_confirmed");
  assert.equal(s.pass().verificationStatus,"user_confirmed");
  assert.equal(s.pass().admitted,false);
  assert.equal(s.patches(),1);
  const repeated=await s.run(experience.confirmAttendance,s.owner,{ticketId:s.ticketId});
  assert.equal(repeated.alreadyConfirmed,true);
  assert.equal(s.patches(),1);
  await s.run(experience.startPlay,s.owner,{ticketId:s.ticketId,mode:"solo"});
  assert.equal(s.pass().playMode,"solo");
  assert.ok(s.pass().playStartedAt);
  await s.run(experience.startPlay,s.owner,{ticketId:s.ticketId,mode:"friends"});
  assert.equal(s.pass().playMode,"friends");
});

test("another account cannot confirm or start Play with the owner's ticket",async()=>{
  const s=setup();
  await assert.rejects(()=>s.run(experience.confirmAttendance,"qa:other",{ticketId:s.ticketId}),/not linked/);
  await assert.rejects(()=>s.run(experience.startPlay,"qa:other",{ticketId:s.ticketId,mode:"friends"}),/not linked/);
  assert.equal(s.pass().attendanceStatus,undefined);
});

test("check-in closes at the configured deadline",async()=>{
  const s=setup({openAt:Date.now()-120_000,closeAt:Date.now()-1});
  await assert.rejects(()=>s.run(experience.confirmAttendance,s.owner,{ticketId:s.ticketId}),/Check-in is not open/);
  assert.equal(s.pass().attendanceStatus,undefined);
});

test("an invited friend with their own ticket still needs to check in",async()=>{
  const s=setup(),friendPass=s.seedAttendee("qa:friend","ticket-friend");
  await assert.rejects(()=>s.run(experience.startPlay,"qa:friend",{ticketId:"ticket-friend",mode:"friends"}),/Confirm your attendance/);
  await s.run(experience.confirmAttendance,s.owner,{ticketId:s.ticketId});
  assert.equal(s.pass().owner,s.owner);
  assert.equal(friendPass.attendanceStatus,undefined);
});
