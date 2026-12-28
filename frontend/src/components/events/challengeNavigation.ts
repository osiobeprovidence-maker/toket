export type ChallengeCard={id:string;number:number;locked:boolean;revealed:boolean};
export function challengeNeighbors(board:ChallengeCard[],id:string|null){
  const available=board.filter(c=>!c.locked||c.revealed).sort((a,b)=>a.number-b.number);
  const current=board.find(c=>c.id===id);
  return {
    previous:current?available.filter(c=>c.number<current.number).at(-1):undefined,
    next:current?available.find(c=>c.number>current.number):undefined,
  };
}
export function surpriseChallenge(board:ChallengeCard[],completed:Set<string>,current:string|null,random=Math.random){
  const eligible=board.filter(c=>!c.locked&&!completed.has(c.id));
  const others=eligible.filter(c=>c.id!==current);
  const pool=others.length?others:eligible;
  return pool.length?pool[Math.min(pool.length-1,Math.floor(random()*pool.length))]:undefined;
}
