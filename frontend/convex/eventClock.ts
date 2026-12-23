export function localParts(now:number, zone:string) {
  const parts=new Intl.DateTimeFormat("en-CA",{timeZone:zone,year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).formatToParts(new Date(now));
  const get=(key:string)=>parts.find(p=>p.type===key)?.value ?? "";
  return {date:get("year")+"-"+get("month")+"-"+get("day"),time:get("hour")+":"+get("minute")};
}
export function previousDate(date:string) {
  const d=new Date(date+"T12:00:00Z"); d.setUTCDate(d.getUTCDate()-1); return d.toISOString().slice(0,10);
}

// Convert a venue's wall clock time into an instant before applying the reader's time zone.
export function eventInstant(date:string,time:string,zone:string):number|null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) return null;
  const wall=Date.parse(date+"T"+time+":00Z");
  if (!Number.isFinite(wall)) return null;
  try {
    let instant=wall;
    for(let i=0;i<4;i++) {
      const local=localParts(instant,zone);
      const projected=Date.parse(local.date+"T"+local.time+":00Z");
      const delta=wall-projected;
      if(!delta) return instant;
      instant+=delta;
    }
  } catch { /* Invalid time zone. */ }
  return null;
}

export function localReminderDue(date:string,time:string,eventZone:string,readerZone:string,now:number,kind:"dayBefore"|"eventDay") {
  try {
    const instant=eventInstant(date,time || "23:59",eventZone);
    if(instant===null || now>instant) return false;
    const eventLocal=localParts(instant,readerZone);
    return reminderDue(eventLocal.date,eventLocal.time,readerZone,now,kind);
  } catch { return false; }
}
export function reminderDue(date:string, time:string, zone:string, now:number, kind:"dayBefore"|"eventDay") {
  try {
    const local=localParts(now,zone);
    const target=kind==="dayBefore" ? previousDate(date) : date;
    if (local.date!==target || (local.time<"09:00" && !(kind==="eventDay" && time<"09:00"))) return false;
    if (kind==="eventDay" && /^\d{2}:\d{2}$/.test(time) && local.time>time) return false;
    return true;
  } catch { return false; }
}

