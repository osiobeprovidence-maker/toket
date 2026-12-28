import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
registerHooks({resolve(specifier,context,next){
  if(specifier.startsWith('./'))for(const ext of ['.ts','.js']){try{return next(specifier+ext,context)}catch{}}
  return next(specifier,context);
}});
const beta=await import('./convex/playBeta.ts');
const shared=await import('./convex/sharedExperience.ts');
function setup(){
  const tables=new Map();let n=0;
  const table=name=>{if(!tables.has(name))tables.set(name,new Map());return tables.get(name)};
  const db={
    async insert(name,values){const id=name+':'+(++n);table(name).set(id,{...values,_id:id});return id},
    async get(id){for(const t of tables.values())if(t.has(id))return t.get(id);return null},
    async patch(id,values){Object.assign(await db.get(id),values)},
    query(name){const filters=[];const rows=()=>[...table(name).values()].filter(r=>filters.every(([k,v])=>r[k]===v));
      const q={withIndex(_index,fn){const range={eq(k,v){filters.push([k,v]);return range}};fn(range);return q},
        async collect(){return rows()},async first(){return rows()[0]??null},async take(n){return rows().slice(0,n)}};return q;}
  };
  const run=(fn,owner,args)=>fn._handler({db,auth:{getUserIdentity:async()=>owner?{tokenIdentifier:owner,name:owner}:null}},args);
  return {db,run,table};
}
const details={name:'Test event',date:'2027-01-20',time:'18:00',venue:'Hall',zone:'UTC',description:'',mode:'solo',fingerprint:'abc'};
test('beta creates a reusable board without a ticket or attendance record',async()=>{
  const {run,table}=setup();
  const id=await run(beta.create,'A',details);
  assert.equal(await run(beta.create,'A',details),id);
  assert.equal(table('eventPasses').size,0);
  assert.equal(table('experienceChallenges').size,50);
  const view=await run(shared.view,'A',{id});
  assert.equal(view.event.beta,true);assert.equal(view.confirmed,false);
  assert.ok(view.board.every(c=>!c.locked));
  assert.equal(await run(shared.view,'B',{id}),null);
  const challengeId=await run(shared.reveal,'A',{id,number:1});
  await run(shared.progress,'A',{id,challengeId,complete:true});
  const summary=await run(beta.summary,'A',{experienceId:id});
  assert.equal(summary.activities.length,1);
  const photoChallenge=await run(shared.reveal,'A',{id,number:3});
  await assert.rejects(()=>run(shared.progress,'A',{id,challengeId:photoChallenge,complete:true}),/Upload the required photo/);
  const mediaId=await run(shared.registerMedia,'A',{id,challengeId:photoChallenge,storageId:'storage:photo',visibility:'private',caption:'',mime:'image/png'});
  await run(shared.progress,'A',{id,challengeId:photoChallenge,complete:true,mediaId});
  assert.equal((await run(beta.summary,'A',{experienceId:id})).activities.length,2);
  const reopened=await run(shared.view,'A',{id});
  assert.ok(reopened.progress.some(p=>p.challengeId===photoChallenge&&p.mine&&p.completedAt));
  assert.equal(await run(beta.summary,'B',{experienceId:id}),null);
  const [row]=await run(beta.list,'A',{});
  await assert.rejects(()=>run(beta.remove,'B',{id:row.id}));
  await run(beta.remove,'A',{id:row.id});
  assert.equal((await run(beta.list,'A',{})).length,0);
  assert.equal(await run(shared.view,'A',{id}),null);
});
test('beta validates details and requires a signed-in account',async()=>{
  const {run}=setup();
  await assert.rejects(()=>run(beta.create,null,details));
  await assert.rejects(()=>run(beta.create,'A',{...details,date:'2027-02-31'}));
  await assert.rejects(()=>run(beta.create,'A',{...details,venue:'  '}));
});
