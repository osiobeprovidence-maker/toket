import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
registerHooks({resolve(specifier,context,next){
  if(specifier.startsWith("./")){
    for(const ext of [".ts",".js"]){try{return next(specifier+ext,context)}catch{}}
  }
  return next(specifier,context);
}});
const shared=await import("./convex/sharedExperience.ts");

function database(){
  const tables=new Map();let serial=0;
  const table=name=>{if(!tables.has(name))tables.set(name,new Map());return tables.get(name)};
  const db={
    async insert(name,values){const id=name+":"+(++serial);table(name).set(id,{...values,_id:id,_creationTime:Date.now()});return id},
    async get(id){for(const t of tables.values())if(t.has(id))return t.get(id);return null},
    async patch(id,values){const old=await db.get(id);if(!old)throw Error("Missing");Object.assign(old,values)},
    query(name){
      const filters=[];let reverse=false;
      const rows=()=>{let a=[...table(name).values()].filter(r=>filters.every(([k,v])=>r[k]===v));return reverse?a.reverse():a};
      const q={withIndex(_name,fn){const range={eq(k,v){filters.push([k,v]);return range}};fn(range);return q},
        order(d){reverse=d==="desc";return q},async collect(){return rows()},async first(){return rows()[0]??null},async take(n){return rows().slice(0,n)}};
      return q;
    }
  };return db;
}
test("RAVE shared workflow isolates members and private media",async()=>{
  process.env.TOCKET_DEMO_SEED="enabled";process.env.CONVEX_CLOUD_URL="https://kindhearted-setter-792.eu-west-1.convex.cloud";
  const db=database(),user=n=>({tokenIdentifier:"qa:"+n,name:"QA "+n});
  const ctx=n=>({db,auth:{getUserIdentity:async()=>user(n)},scheduler:{runAfter:async()=>{}}});
  const run=(fn,n,args)=>fn._handler(ctx(n),args);
  const event=await run(shared.seedRave,"A",{});
  const group=await run(shared.create,"A",{eventId:event});
  await db.insert("members",{subject:"qa:B",name:"QA B"});
  const token="a".repeat(32);
  await run(shared.invite,"A",{id:group,target:"qa:B",token});
  await assert.rejects(()=>run(shared.accept,"C",{token}));
  assert.equal(await run(shared.view,"C",{id:group}),null);
  assert.equal(await run(shared.accept,"B",{token}),group);
  await assert.rejects(()=>run(shared.accept,"B",{token}));
  const challenge=await run(shared.reveal,"A",{id:group,number:1});
  let b=await run(shared.view,"B",{id:group});
  assert.ok(b.board.find(c=>c.id===challenge&&c.revealed));
  await run(shared.progress,"B",{id:group,challengeId:challenge,complete:true});
  let a=await run(shared.view,"A",{id:group});
  assert.ok(a.progress.some(p=>p.owner==="qa:B"&&p.completedAt));
  await run(shared.registerMedia,"A",{id:group,storageId:"storage:a",visibility:"group",caption:"",mime:"image/png"});
  await run(shared.registerMedia,"B",{id:group,storageId:"storage:b",visibility:"group",caption:"",mime:"image/png"});
  await run(shared.registerMedia,"A",{id:group,storageId:"storage:private",visibility:"private",caption:"",mime:"image/png"});
  a=await run(shared.view,"A",{id:group});b=await run(shared.view,"B",{id:group});
  assert.equal(a.media.length,3);assert.equal(b.media.length,2);
  assert.equal(await run(shared.readable,"B",{storageId:"storage:private"}),false);
  assert.equal(await run(shared.readable,"C",{storageId:"storage:a"}),false);
  assert.equal(await run(shared.readable,"B",{storageId:"storage:a"}),true);
  assert.equal((await run(shared.view,"A",{id:group})).board.length,50);
  assert.equal(await run(shared.create,"B",{eventId:event}),group);
});



