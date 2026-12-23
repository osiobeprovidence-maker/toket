import { useQuery } from 'convex/react';
import { Gamepad2 } from 'lucide-react';
import { eventEnabled, eventRef } from './EventExperience';
import { SharedSpaces } from './SharedExperience';

type PlayEvent={eventId:string;name:string;date:string;venue:string};

export function TicketsPlay() {
  const data=useQuery(eventRef('activityCentre:centre'),eventEnabled?{}:'skip') as {events:PlayEvent[]}|undefined;
  return <div className="mx-auto max-w-3xl space-y-6">
    <header className="flex items-start gap-4 border-b border-black/10 pb-6 dark:border-white/10">
      <span className="rounded-2xl bg-blue-500/10 p-3 text-blue-600 dark:text-blue-400"><Gamepad2 className="h-6 w-6"/></span>
      <div><p className="text-xs font-semibold uppercase tracking-widest text-blue-600 dark:text-blue-400">Your experiences</p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight sm:text-4xl">Tickets Play</h1>
        <p className="mt-2 text-sm opacity-70">Choose an event to complete challenges, play with friends and capture moments.</p>
      </div>
    </header>
    {!eventEnabled?<p className="rounded-2xl border border-black/10 p-5 dark:border-white/10">Tickets Play is currently unavailable.</p>:
      data===undefined?<p role="status" className="text-sm opacity-70">Loading your events…</p>:<SharedSpaces events={data.events} playMode/>}
  </div>;
}
