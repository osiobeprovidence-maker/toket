import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
registerHooks({resolve(s,c,next){
  if(s.startsWith('./'))for(const ext of ['.ts','.js']){try{return next(s+ext,c)}catch{}}
  return next(s,c);
}});
const wrapped=await import('./convex/wrapped.ts');
const rules=await import('./convex/wrappedRules.ts');

function database(){
  const tables=new Map();let serial=0;
  const table=n=>{if(!tables.has(n))tables.set(n,new Map());return tables.get(n)};
  const db={
    async insert(n,v){const id=n+':'+(++serial);table(n).set(id,{...v,_id:id});return id},
    async get(id){for(const t of tables.values())if(t.has(id))return t.get(id);return null},
    async patch(id,v){Object.assign(await db.get(id),v)},
    normalizeId(n,id){return table(n).has(id)?id:null},
    system:{async get(){return null}},
    query(n){
      const filters=[];
      const rows=()=>[...table(n).values()].filter(r=>filters.every(([k,v])=>r[k]===v));
      const q={withIndex(_,fn){const range={eq(k,v){filters.push([k,v]);return range}};fn(range);return q},
        async first(){return rows()[0]??null},async take(n){return rows().slice(0,n)},async collect(){return rows()},
        async paginate({cursor,numItems}){const a=rows(),i=Number(cursor||0),end=i+numItems;return {page:a.slice(i,end),isDone:end>=a.length,continueCursor:String(end)}}};
      return q;
    }
  };return db;
}
const score=(owner,activities,groups=[])=>({owner,activities,memories:activities,groups});
test('rankings respect ties, minimums, event cohorts and crew contributions',()=>{
  assert.equal(rules.rank(4,[1,2,4],10),null);
  const r=rules.rank(4,[1,2,4,4,5],5);
  assert.equal(r.top,60);assert.equal(r.ahead,50);assert.equal(r.tied,2);
  const scores=Array.from({length:10},(_,i)=>score(String(i),i+1,[{id:'g'+Math.floor(i/2),activities:1,shared:1}]));
  const cmp=rules.compareScores(scores[0],scores);
  assert.equal(cmp.personal.participants,10);assert.equal(cmp.crew.members,2);
  assert.equal(cmp.crew.ranking.participants,5);assert.equal(cmp.crew.ownActivities,1);
  assert.equal(rules.compareScores(score('solo',1),[score('solo',1)]).crew,null);
  assert.equal(rules.compareScores(score('none',0),scores).personal,null);
  assert.equal(rules.personality(0,0,false,[]),'Your Story Is Yours');
  assert.ok(rules.achievements([{category:'a',at:1}],3,1,1000000,false).includes('Memory Collector'));
});

test('lifecycle, retries, privacy and notification deduplication',async()=>{
  const db=database(),jobs=[];
  let now=100000000;const real=Date.now;Date.now=()=>now;
  try {
    const ctx=owner=>({db,auth:{getUserIdentity:async()=>owner?{tokenIdentifier:owner}:null},scheduler:{runAfter:async(_,fn,args)=>{jobs.push({fn,args})}}});
    const call=(fn,owner,args)=>fn._handler(ctx(owner),args);
    const event=await db.insert('experienceEvents',{name:'Live event',date:'1970-01-02',time:'12:00',zone:'UTC',venue:'Hall',endAt:now+1000});
    for(const owner of ['a','b']){
      await db.insert('walletTickets',{owner,ticketId:owner,details:{}});
      await db.insert('eventPasses',{eventId:event,owner,ticketId:owner,confirmedAt:now-1000,completed:['arrived'],activityTimes:{arrived:now-500}});
    }
    const group=await db.insert('sharedExperiences',{eventId:event});
    for(const owner of ['a','b']){
      await db.insert('experienceMembers',{experienceId:group,owner});
      const c=await db.insert('experienceChallenges',{experienceId:group,category:'social',prompt:'Meet'});
      await db.insert('challengeProgress',{experienceId:group,challengeId:c,owner,completedAt:now-100});
    }
    const privateId=await db.insert('experienceMedia',{experienceId:group,owner:'a',storageId:'storage:a',mime:'image/png',caption:'Private',visibility:'private',createdAt:now-100});
    assert.equal((await call(wrapped.forTicket,'a',{ticketId:'a'})).state,'upcoming');
    await call(wrapped.ensure,'a',{ticketId:'a'});assert.equal(jobs.length,0);
    now+=2000;
    await call(wrapped.sweep,null,{cursor:null});
    const run=await db.query('wrappedRuns').first();assert.ok(run);
    await call(wrapped.ensure,'a',{ticketId:'a'});
    await call(wrapped.sweep,null,{cursor:null});
    assert.equal((await db.query('wrappedRuns').take(10)).length,1);
    assert.equal((await call(wrapped.forTicket,'a',{ticketId:'a'})).state,'processing');
    for(let i=0;i<10 && (await db.get(run._id)).state!=='ready';i++)await call(wrapped.batch,null,{runId:run._id});
    await call(wrapped.batch,null,{runId:run._id});
    assert.equal((await db.query('wrappedStories').take(10)).length,2);
    assert.equal((await db.query('eventNotifications').take(10)).length,2);
    const notices=await db.query('eventNotifications').take(10);
    assert.equal(notices.find(n=>n.owner==='a').destination,'/wrapped?ticket=a');
    assert.match(notices[0].title,/Live event Wrapped is ready/);
    const a=await call(wrapped.forTicket,'a',{ticketId:'a'}),b=await call(wrapped.forTicket,'b',{ticketId:'b'});
    assert.equal(a.state,'ready');assert.equal(a.memories.length,1);assert.equal(b.memories.length,0);
    assert.equal(a.comparison.crew.members,2);
    assert.equal((await call(wrapped.forTicket,'b',{ticketId:'a'})).state,'unavailable');
    await assert.rejects(()=>call(wrapped.setHighlight,'b',{ticketId:'b',key:privateId}));
    await call(wrapped.setHighlight,'a',{ticketId:'a',key:privateId});
    assert.equal((await call(wrapped.forTicket,'a',{ticketId:'a'})).selectedHighlight,true);
    await db.patch(privateId,{owner:'removed'});
    const missing=await call(wrapped.forTicket,'a',{ticketId:'a'});
    assert.equal(missing.memories.length,0);assert.equal(missing.selectedHighlight,false);
    await assert.rejects(()=>call(wrapped.setHighlight,'a',{ticketId:'a',key:privateId}));
    await db.patch(event,{status:'cancelled',wrappedRevision:1});
    assert.equal((await call(wrapped.forTicket,'a',{ticketId:'a'})).state,'cancelled');
    await db.patch(event,{status:'scheduled',endAt:now+10000,wrappedRevision:2});
    assert.equal((await call(wrapped.forTicket,'a',{ticketId:'a'})).state,'upcoming');
    now+=11000;
    await call(wrapped.sweep,null,{cursor:null});
    const runs=await db.query('wrappedRuns').take(10);
    const revised=runs.find(r=>r.revision===2);assert.ok(revised);
    for(let i=0;i<10 && (await db.get(revised._id)).state!=='ready';i++)await call(wrapped.batch,null,{runId:revised._id});
    assert.equal((await call(wrapped.forTicket,'a',{ticketId:'a'})).revision,2);
    assert.equal((await db.query('eventNotifications').take(10)).length,2);
  }finally{Date.now=real;}
});

test('public links are opt-in, contain no media, and can be revoked',async()=>{
  const db=database(),ctx=owner=>({db,auth:{getUserIdentity:async()=>owner?{tokenIdentifier:owner}:null},scheduler:{runAfter:async()=>{}}});
  const call=(fn,owner,args)=>fn._handler(ctx(owner),args);
  const event=await db.insert('experienceEvents',{name:'Public event',date:'2020-01-01',time:'12:00',zone:'UTC',venue:'Hall',endAt:100});
  await db.insert('walletTickets',{owner:'a',ticketId:'a',details:{}});
  await db.insert('eventPasses',{eventId:event,owner:'a',ticketId:'a',confirmedAt:50,completed:[]});
  await db.insert('wrappedRuns',{eventId:event,revision:0,state:'ready',cursor:null,updatedAt:100});
  await db.insert('wrappedStories',{eventId:event,owner:'a',ticketId:'a',revision:0,state:'ready',data:{activities:[{}],memories:[{caption:'Private'}]}});
  const token='a'.repeat(64);
  assert.equal(await call(wrapped.publicStory,null,{token}),null);
  await assert.rejects(()=>call(wrapped.setLink,'b',{ticketId:'a',enabled:true,token}));
  await call(wrapped.setLink,'a',{ticketId:'a',enabled:true,token});
  assert.deepEqual(await call(wrapped.publicStory,null,{token}),{name:'Public event',date:'2020-01-01',activities:1});
  await call(wrapped.setLink,'a',{ticketId:'a',enabled:false});
  assert.equal(await call(wrapped.publicStory,null,{token}),null);
});

test('failed runs can be retried without creating a second run',async()=>{
  const db=database(),jobs=[],ctx={db,auth:{getUserIdentity:async()=>({tokenIdentifier:'a'})},scheduler:{runAfter:async(_,fn,args)=>jobs.push(args)}};
  const event=await db.insert('experienceEvents',{name:'Event',date:'2020-01-01',endAt:100});
  await db.insert('walletTickets',{owner:'a',ticketId:'a',details:{}});
  await db.insert('eventPasses',{eventId:event,owner:'a',ticketId:'a',confirmedAt:50});
  const id=await db.insert('wrappedRuns',{eventId:event,revision:0,state:'failed',cursor:null,updatedAt:100});
  assert.equal((await wrapped.forTicket._handler(ctx,{ticketId:'a'})).state,'failed');
  await wrapped.ensure._handler(ctx,{ticketId:'a'});
  assert.equal((await db.get(id)).state,'building');assert.equal(jobs.length,1);
  assert.equal((await db.query('wrappedRuns').take(10)).length,1);
});

test('beta generates individual unverified stories and never exposes private media to another member',async()=>{
  const db=database(),ctx=owner=>({db,auth:{getUserIdentity:async()=>owner?{tokenIdentifier:owner}:null},scheduler:{runAfter:async()=>{}}});
  const call=(fn,owner,args)=>fn._handler(ctx(owner),args);
  const event=await db.insert('experienceEvents',{name:'Beta',date:'2020-01-01',time:'12:00',zone:'UTC',venue:'Hall',endAt:100,beta:true});
  const group=await db.insert('sharedExperiences',{eventId:event});
  for(const owner of ['a','b'])await db.insert('experienceMembers',{experienceId:group,owner});
  await db.insert('experienceMedia',{experienceId:group,owner:'a',storageId:'s',mime:'image/png',caption:'Private',visibility:'private',createdAt:50});
  await call(wrapped.sweep,null,{cursor:null});
  const run=await db.query('wrappedRuns').first();
  for(let i=0;i<10&&(await db.get(run._id)).state!=='ready';i++)await call(wrapped.batch,null,{runId:run._id});
  const a=await call(wrapped.forTicket,'a',{ticketId:'beta:'+group}),b=await call(wrapped.forTicket,'b',{ticketId:'beta:'+group});
  assert.equal(a.beta,true);assert.equal(a.memories.length,1);assert.equal(b.memories.length,0);
  assert.ok(!a.achievements.includes('Early Bird'));
  assert.equal((await call(wrapped.forTicket,'c',{ticketId:'beta:'+group})).state,'unavailable');
  const notices=await db.query('eventNotifications').take(10);
  assert.equal(notices.length,2);assert.equal(notices[0].destination,'/experience/'+group+'/results?wrapped=1');
});
