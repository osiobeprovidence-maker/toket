export const MIN_CROWD=10;
export const MIN_CREWS=5;
export const WRAPPED_FORMAT=1;
export type Score={owner:string;activities:number;memories:number;groups:{id:string;activities:number;shared:number}[]};
export function rank(value:number,values:number[],minimum:number) {
  if(values.length<minimum || !values.includes(value))return null;
  const lower=values.filter(n=>n<value).length, tied=values.filter(n=>n===value).length;
  return {participants:values.length,average:Math.round(values.reduce((a,b)=>a+b,0)/values.length*10)/10,
    top:Math.ceil((values.length-lower)/values.length*100),
    ahead:Math.floor(lower/(values.length-1)*100),tied};
}
export function compareScores(me:Score,scores:Score[]) {
  const crowd=scores.filter(s=>s.activities>0);
  const personal=rank(me.activities,crowd.map(s=>s.activities),MIN_CROWD);
  const groups=new Map<string,{members:number;activities:number;shared:number}>();
  for(const s of scores)for(const g of s.groups)if(g.activities>0){
    const old=groups.get(g.id)||{members:0,activities:0,shared:0};
    groups.set(g.id,{members:old.members+1,activities:old.activities+g.activities,shared:old.shared+g.shared});
  }
  const eligible=[...groups.entries()].filter(([,g])=>g.members>=2);
  const mine=eligible.filter(([id])=>me.groups.some(g=>g.id===id)).sort((a,b)=>b[1].activities-a[1].activities||a[0].localeCompare(b[0]))[0];
  const contribution=mine?me.groups.find(g=>g.id===mine[0]):null;
  const crew=mine?{activities:mine[1].activities,shared:mine[1].shared,members:mine[1].members,
    ownActivities:contribution?.activities||0,ownShared:contribution?.shared||0,
    ranking:rank(mine[1].activities,eligible.map(([,g])=>g.activities),MIN_CREWS)}:null;
  return {personal,memory:me.activities>0?rank(me.memories,crowd.map(s=>s.memories),MIN_CROWD):null,crew};
}
export function personality(activities:number,memories:number,crew:boolean,categories:string[]) {
  if(crew && activities>0 && new Set(categories).has("social"))return "The Social Spark";
  if(memories>activities && memories>0)return "The Memory Collector";
  if(new Set(categories).size>=3)return "The All Round Explorer";
  if(activities>0)return "The Experience Hunter";
  if(memories>0)return "The Memory Collector";
  return "Your Story Is Yours";
}
export function achievements(activities:{category:string;at:number}[],memories:number,confirmedAt:number,start:number,crew:boolean) {
  const earned:string[]=[];
  if(activities.length>=5)earned.push("Experience Hunter");
  if(memories>=3)earned.push("Memory Collector");
  if(new Set(activities.map(a=>a.category)).size>=3)earned.push("All Round Explorer");
  if(confirmedAt<=start-15*60000)earned.push("Early Bird");
  if(crew)earned.push("Crew Contributor");
  return earned;
}
