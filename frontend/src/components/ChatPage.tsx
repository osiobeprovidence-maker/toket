import { useEffect, useState } from 'react';
import { useMutation, useQuery } from 'convex/react';
import { makeFunctionReference } from 'convex/server';
import { ArrowLeft, Check, ImagePlus, MessageCircle, Search, Send, UsersRound, X } from 'lucide-react';
import type { ReactNode } from 'react';

const ref = (name: string) => makeFunctionReference(name) as any;
type Tab = 'Chats' | 'Groups' | 'Event Chats' | 'Requests';
type Conversation = { _id: string; kind: 'direct' | 'event'; eventId?: string; title: string; otherOwner?: string; otherName?: string; preview: string; updatedAt: number; unread: number };
type Circle = { _id: string; name: string; event?: { name: string } | null; memberCount: number; latestMessage: string; latestMessageAt: number; unreadCount: number };
type Person = { owner: string; name: string; connected: boolean };
type ChatMessage = { _id: string; sender: string; mine: boolean; text: string; mediaType?: 'image' | 'video'; mediaUrl?: string | null; createdAt: number };

export function ChatPage({ onOpenCircle }: { onOpenCircle: (circleId: string) => void }) {
  const [tab, setTab] = useState<Tab>('Chats');
  const [search, setSearch] = useState('');
  const [requesting, setRequesting] = useState<Person | null>(null);
  const [requestText, setRequestText] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [selected, setSelected] = useState<Conversation | null>(null);
  const [eventId, setEventId] = useState('');

  const conversations = useQuery(ref('chats:list'), {}) as Conversation[] | undefined;
  const circles = useQuery(ref('circles:myCircles')) as Circle[] | undefined;
  const requests = useQuery(ref('chats:requests')) as { _id: string; from: string; senderName: string; text: string; createdAt: number }[] | undefined;
  const events = useQuery(ref('chats:myEventEvents')) as { _id: string; name: string; date: string; venue: string }[] | undefined;
  const people = useQuery(ref('chats:searchPeople'), search.trim().length >= 2 ? { search } : 'skip') as Person[] | undefined;
  const start = useMutation(ref('chats:start'));
  const request = useMutation(ref('chats:request'));
  const respond = useMutation(ref('chats:respondToRequest'));
  const startEvent = useMutation(ref('chats:startEvent'));

  const direct = conversations?.filter(item => item.kind === 'direct') ?? [];
  const eventChats = conversations?.filter(item => item.kind === 'event') ?? [];

  async function run(action: () => Promise<unknown>) {
    setBusy(true); setNotice('');
    try { await action(); }
    catch (error) { setNotice(error instanceof Error ? error.message : 'Something went wrong. Try again.'); }
    finally { setBusy(false); }
  }

  async function openPerson(person: Person) {
    if (!person.connected) { setRequesting(person); return; }
    await run(async () => {
      const id = await start({ target: person.owner });
      const existing = direct.find(item => item._id === id);
      setSelected(existing || { _id: id, kind: 'direct', title: person.name, otherOwner: person.owner, preview: 'Start a conversation', unread: 0, updatedAt: Date.now() });
      setSearch('');
    });
  }

  async function sendRequest() {
    if (!requesting) return;
    await run(async () => {
      const result = await request({ target: requesting.owner, text: requestText }) as { kind: 'conversation' | 'request'; id: string };
      if (result.kind === 'conversation') setSelected({ _id: result.id, kind: 'direct', title: requesting.name, otherOwner: requesting.owner, preview: requestText, unread: 0, updatedAt: Date.now() });
      else setNotice('Message request sent. It will appear in their Requests inbox.');
      setRequesting(null); setRequestText(''); setSearch('');
    });
  }

  async function openEventChat(event: { _id: string; name: string }, person: Person) {
    await run(async () => {
      const id = await startEvent({ eventId: event._id, target: person.owner });
      const existing = eventChats.find(item => item._id === id);
      setSelected(existing || { _id: id, kind: 'event', eventId: event._id, title: event.name, otherOwner: person.owner, preview: 'Start an event chat', unread: 0, updatedAt: Date.now() });
    });
  }

  const tabs: Tab[] = ['Chats', 'Groups', 'Event Chats', 'Requests'];
  return <main className="mx-auto max-w-6xl space-y-5 pb-8">
    <header className="flex flex-wrap items-end justify-between gap-4 border-b border-black/10 pb-5 dark:border-white/10">
      <div><p className="text-xs font-bold uppercase tracking-[.18em] text-blue-600">Connect</p><h1 className="mt-1 text-3xl font-bold tracking-tight">Chat</h1><p className="mt-1 text-sm opacity-65">Messages, Circles, and event conversations in one place.</p></div>
      <div className="relative w-full sm:max-w-xs"><Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 opacity-50"/><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Find people or conversations" aria-label="Search chats" className="min-h-11 w-full rounded-xl border border-black/10 bg-white pl-10 pr-3 text-sm outline-none focus:border-blue-500 dark:border-white/10 dark:bg-[#15181e]"/></div>
    </header>

    <nav aria-label="Chat sections" className="flex max-w-full gap-1 overflow-x-auto rounded-2xl bg-black/[.04] p-1 dark:bg-white/[.05]">
      {tabs.map(item => <button key={item} type="button" onClick={() => { setTab(item); setSelected(null); }} aria-pressed={tab === item} className={`min-h-10 shrink-0 rounded-xl px-3.5 text-sm font-semibold transition ${tab === item ? 'bg-white text-blue-700 shadow-sm dark:bg-[#20242d] dark:text-blue-300' : 'opacity-65 hover:opacity-100'}`}>{item}{item === 'Requests' && !!requests?.length && <span className="ml-2 rounded-full bg-blue-600 px-1.5 py-0.5 text-[10px] text-white">{requests.length}</span>}</button>)}
    </nav>

    {notice && <p role="status" className="rounded-xl border border-blue-500/20 bg-blue-500/5 p-3 text-sm">{notice}</p>}
    {tab === 'Chats' && <section className="grid gap-4 lg:grid-cols-[minmax(260px,.85fr)_minmax(0,1.5fr)]">
      <div className={`space-y-2 ${selected ? 'hidden lg:block' : ''}`}>
        {search.trim().length >= 2 && <div className="rounded-2xl border border-black/10 bg-white p-3 dark:border-white/10 dark:bg-[#15181e]"><p className="px-2 pb-2 text-xs font-bold uppercase tracking-wide opacity-50">People</p>{people?.map(person => <button key={person.owner} type="button" disabled={busy} onClick={() => void openPerson(person)} className="flex min-h-12 w-full items-center gap-3 rounded-xl px-2 text-left hover:bg-black/[.04] dark:hover:bg-white/[.05]"><span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-blue-600/10 font-semibold text-blue-700 dark:text-blue-300">{person.name.slice(0, 1).toUpperCase()}</span><span className="min-w-0 flex-1 truncate text-sm font-semibold">{person.name}</span><span className="text-xs text-blue-600">{person.connected ? 'Message' : 'Request'}</span></button>)}{people?.length === 0 && <p className="px-2 py-3 text-sm opacity-60">No visible profiles match that search.</p>}</div>}
        {direct.filter(item => !search || item.title.toLowerCase().includes(search.toLowerCase())).map(item => <ConversationRow key={item._id} item={item} active={selected?._id === item._id} onClick={() => setSelected(item)}/>)}
        {!direct.length && search.length < 2 && <Empty title="Your chats will show here" text="Search for a connected friend to start a private conversation." icon="chat"/>}
      </div>
      {selected ? <ChatThread key={selected._id} item={selected} onBack={() => setSelected(null)}/> : <Empty title="Choose a conversation" text="Select a chat or search for someone to message." icon="chat" className="hidden lg:block"/>}
    </section>}

    {tab === 'Groups' && <section className="space-y-3"><div className="flex items-center justify-between"><div><h2 className="text-lg font-bold">Your Circles</h2><p className="text-sm opacity-60">Existing Circle memberships and messages appear here.</p></div><button type="button" onClick={() => onOpenCircle('')} className="rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white">Manage Circles</button></div>{circles?.length ? <div className="grid gap-3 sm:grid-cols-2">{circles.map(circle => <button key={circle._id} type="button" onClick={() => onOpenCircle(circle._id)} className="flex min-h-24 items-center gap-3 rounded-2xl border border-black/10 bg-white p-4 text-left transition hover:border-blue-500/40 dark:border-white/10 dark:bg-[#15181e]"><span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-blue-600/10 text-blue-600"><UsersRound className="h-5 w-5"/></span><span className="min-w-0 flex-1"><strong className="block truncate">{circle.name}</strong><span className="mt-1 block truncate text-xs opacity-60">{circle.latestMessage || circle.event?.name || `${circle.memberCount} members`}</span></span>{circle.unreadCount > 0 && <span className="grid min-h-6 min-w-6 place-items-center rounded-full bg-blue-600 px-1.5 text-xs font-bold text-white">{circle.unreadCount}</span>}</button>)}</div> : <Empty title="No Circle conversations yet" text="Create or join a Circle to coordinate with a group." icon="groups"><button type="button" onClick={() => onOpenCircle('')} className="rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white">Open Circles</button></Empty>}</section>}

    {tab === 'Event Chats' && <section className="space-y-4"><div className="rounded-2xl border border-black/10 bg-white p-4 dark:border-white/10 dark:bg-[#15181e]"><h2 className="font-bold">Start an event conversation</h2><p className="mt-1 text-sm opacity-60">Both people must have a ticket for the event and be connected. Event conversations stay private to the participants.</p><div className="mt-3 grid gap-2 sm:grid-cols-[1fr_1fr]"><select value={eventId} onChange={e => setEventId(e.target.value)} className="min-h-11 rounded-xl border border-black/10 bg-transparent px-3 text-sm dark:border-white/10"><option value="">Choose one of your ticketed events</option>{events?.map(event => <option key={event._id} value={event._id}>{event.name} · {event.date}</option>)}</select><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search a connected friend" className="min-h-11 rounded-xl border border-black/10 bg-transparent px-3 text-sm dark:border-white/10"/></div>{eventId && search.trim().length >= 2 && <div className="mt-2 divide-y divide-black/5 dark:divide-white/5">{people?.filter(person => person.connected).map(person => <button key={person.owner} type="button" disabled={busy} onClick={() => { const event = events?.find(item => item._id === eventId); if (event) void openEventChat(event, person); }} className="flex min-h-11 w-full items-center justify-between px-2 text-left text-sm hover:bg-black/[.03] dark:hover:bg-white/[.04]"><span>{person.name}</span><span className="text-blue-600">Open event chat</span></button>)}</div>}</div><div className="space-y-2">{eventChats.map(item => <ConversationRow key={item._id} item={item} active={selected?._id === item._id} onClick={() => setSelected(item)}/>)}{!eventChats.length && !eventId && <Empty title="No event chats yet" text="Start a private conversation with a connected friend who also holds a ticket." icon="chat"/>}</div>{selected && <ChatThread key={selected._id} item={selected} onBack={() => setSelected(null)}/>}</section>}

    {tab === 'Requests' && <section className="space-y-3">{requests?.map(item => <article key={item._id} className="rounded-2xl border border-black/10 bg-white p-4 dark:border-white/10 dark:bg-[#15181e]"><div className="flex items-start gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-blue-600/10 font-semibold text-blue-700 dark:text-blue-300">{item.senderName.slice(0, 1).toUpperCase()}</span><div className="min-w-0 flex-1"><h2 className="font-semibold">{item.senderName}</h2><p className="mt-1 whitespace-pre-wrap text-sm opacity-75">{item.text}</p><p className="mt-2 text-xs opacity-50">{timeLabel(item.createdAt)}</p></div></div><div className="mt-3 flex justify-end gap-2"><button type="button" disabled={busy} onClick={() => void run(() => respond({ requestId: item._id, accept: false }))} className="rounded-xl border border-black/10 px-3 py-2 text-sm font-semibold dark:border-white/10">Decline</button><button type="button" disabled={busy} onClick={() => void run(async () => { const id = await respond({ requestId: item._id, accept: true }); const person = { _id: id, kind: 'direct' as const, title: item.senderName, preview: item.text, updatedAt: item.createdAt, unread: 0 }; setTab('Chats'); setSelected(person); })} className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3 py-2 text-sm font-semibold text-white"><Check className="h-4 w-4"/>Accept</button></div></article>)}{requests?.length === 0 && <Empty title="No message requests" text="Requests from people you are not connected with will appear here." icon="chat"/>}</section>}

    {requesting && <div className="fixed inset-0 z-50 grid place-items-center bg-black/55 p-4" onClick={() => setRequesting(null)}><section role="dialog" aria-modal="true" aria-labelledby="chat-request-title" className="w-full max-w-md rounded-3xl bg-white p-5 shadow-xl dark:bg-[#15181e]" onClick={e => e.stopPropagation()}><div className="flex items-center justify-between"><h2 id="chat-request-title" className="text-lg font-bold">Send a message request</h2><button type="button" onClick={() => setRequesting(null)} aria-label="Close"><X className="h-5 w-5"/></button></div><p className="mt-2 text-sm opacity-65">{requesting.name} can accept or decline your request.</p><textarea autoFocus value={requestText} onChange={e => setRequestText(e.target.value)} maxLength={2000} rows={4} placeholder="Write a short introduction…" className="mt-4 w-full resize-y rounded-xl border border-black/10 bg-transparent p-3 text-sm dark:border-white/10"/><button type="button" disabled={busy || !requestText.trim()} onClick={() => void sendRequest()} className="mt-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 font-semibold text-white disabled:opacity-50"><Send className="h-4 w-4"/>{busy ? 'Sending…' : 'Send request'}</button></section></div>}
  </main>;
}

function ConversationRow({ item, active, onClick }: { item: Conversation; active: boolean; onClick: () => void }) {
  return <button type="button" onClick={onClick} className={`flex min-h-20 w-full items-center gap-3 rounded-2xl border p-3 text-left transition ${active ? 'border-blue-500/50 bg-blue-500/[.05]' : 'border-black/10 bg-white hover:border-blue-500/30 dark:border-white/10 dark:bg-[#15181e]'}`}><span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-blue-600/10 text-blue-700 dark:text-blue-300">{item.kind === 'event' ? <MessageCircle className="h-5 w-5"/> : item.title.slice(0, 1).toUpperCase()}</span><span className="min-w-0 flex-1"><span className="flex items-center justify-between gap-2"><strong className="truncate text-sm">{item.title}</strong><small className="shrink-0 text-[10px] opacity-50">{timeLabel(item.updatedAt)}</small></span><span className="mt-1 block truncate text-xs opacity-60">{item.kind === 'event' ? `${item.otherName || 'Friend'} · ` : ''}{item.preview}</span></span>{item.unread > 0 && <span className="grid min-h-5 min-w-5 place-items-center rounded-full bg-blue-600 px-1 text-[10px] font-bold text-white">{item.unread}</span>}</button>;
}

function ChatThread({ item, onBack }: { item: Conversation; onBack: () => void }) {
  const messages = useQuery(ref('chats:messages'), { conversationId: item._id }) as ChatMessage[] | undefined;
  const send = useMutation(ref('chats:send'));
  const markRead = useMutation(ref('chats:markRead'));
  const uploadUrl = useMutation(ref('chats:uploadUrl'));
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => { void markRead({ conversationId: item._id }).catch(() => {}); }, [item._id, markRead]);

  async function sendText() {
    if (!draft.trim()) return;
    setBusy(true); setError('');
    try { await send({ conversationId: item._id, text: draft }); setDraft(''); }
    catch (e) { setError(e instanceof Error ? e.message : 'Could not send your message.'); }
    finally { setBusy(false); }
  }

  async function sendFile(file?: File) {
    if (!file) return;
    if (!file.type.startsWith('image/') && !file.type.startsWith('video/')) { setError('Choose a photo or video file.'); return; }
    if (file.size > 20 * 1024 * 1024) { setError('Choose a file smaller than 20 MB.'); return; }
    setBusy(true); setError('');
    try {
      const url = await uploadUrl({});
      const response = await fetch(url, { method: 'POST', headers: { 'Content-Type': file.type }, body: file });
      if (!response.ok) throw new Error('Upload failed. Try another file.');
      const body = await response.json() as { storageId: string };
      await send({ conversationId: item._id, text: draft, storageId: body.storageId, mediaType: file.type.startsWith('video/') ? 'video' : 'image' });
      setDraft('');
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not share that file.'); }
    finally { setBusy(false); }
  }

  return <section className="flex min-h-[440px] flex-col overflow-hidden rounded-2xl border border-black/10 bg-white dark:border-white/10 dark:bg-[#15181e]"><header className="flex min-h-16 items-center gap-3 border-b border-black/[.06] px-3 dark:border-white/[.07]"><button type="button" onClick={onBack} aria-label="Back to conversations" className="grid h-10 w-10 place-items-center rounded-full hover:bg-black/[.04] lg:hidden"><ArrowLeft className="h-5 w-5"/></button><span className="grid h-10 w-10 place-items-center rounded-full bg-blue-600/10 font-semibold text-blue-700 dark:text-blue-300">{item.title.slice(0, 1).toUpperCase()}</span><div className="min-w-0"><h2 className="truncate font-bold">{item.title}</h2><p className="text-[11px] opacity-55">{item.kind === 'event' ? 'Private event conversation' : 'Private conversation'}</p></div></header><div className="flex-1 space-y-2 overflow-y-auto p-3 sm:p-4">{messages?.map(message => <div key={message._id} className={`flex ${message.mine ? 'justify-end' : ''}`}><article className={`max-w-[84%] rounded-2xl px-3 py-2 text-sm ${message.mine ? 'bg-blue-600 text-white' : 'bg-black/[.04] dark:bg-white/[.06]'}`}>{message.mediaUrl && (message.mediaType === 'video' ? <video controls preload="metadata" src={message.mediaUrl} className="mb-2 max-h-64 rounded-xl"/> : <img src={message.mediaUrl} alt="Shared in chat" className="mb-2 max-h-64 rounded-xl object-contain"/>)}{message.text && <p className="whitespace-pre-wrap break-words">{message.text}</p>}<time className="mt-1 block text-right text-[10px] opacity-55">{timeLabel(message.createdAt)}</time></article></div>)}{messages?.length === 0 && <p className="grid min-h-64 place-items-center text-sm opacity-55">No messages yet. Say hello.</p>}</div>{error && <p role="alert" className="px-3 pb-2 text-xs text-red-600">{error}</p>}<form className="flex items-center gap-2 border-t border-black/[.06] p-2 dark:border-white/[.07]" onSubmit={e => { e.preventDefault(); void sendText(); }}><label className="grid h-10 w-10 shrink-0 cursor-pointer place-items-center rounded-xl hover:bg-black/[.04]" title="Share photo or video"><input type="file" accept="image/*,video/*" className="sr-only" onChange={e => { void sendFile(e.target.files?.[0]); e.currentTarget.value = ''; }}/><ImagePlus className="h-5 w-5 text-blue-600"/><span className="sr-only">Share photo or video</span></label><input value={draft} onChange={e => setDraft(e.target.value)} placeholder="Write a message" aria-label="Message" className="min-w-0 min-h-10 flex-1 rounded-xl border border-black/10 bg-transparent px-3 text-sm outline-none focus:border-blue-500 dark:border-white/10"/><button type="submit" disabled={busy || !draft.trim()} aria-label="Send message" className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-blue-600 text-white disabled:opacity-50"><Send className="h-4 w-4"/></button></form></section>;
}

function Empty({ title, text, icon, children, className = '' }: { title: string; text: string; icon: 'chat' | 'groups'; children?: ReactNode; className?: string }) {
  const Icon = icon === 'groups' ? UsersRound : MessageCircle;
  return <div className={`rounded-2xl border border-dashed border-black/15 bg-white p-8 text-center dark:border-white/15 dark:bg-[#15181e] ${className}`}><Icon className="mx-auto h-7 w-7 text-blue-600"/><h2 className="mt-3 font-bold">{title}</h2><p className="mx-auto mt-1 max-w-sm text-sm opacity-60">{text}</p>{children && <div className="mt-4">{children}</div>}</div>;
}

function timeLabel(timestamp: number) {
  if (!timestamp) return '';
  const date = new Date(timestamp);
  const today = new Date();
  return date.toDateString() === today.toDateString() ? date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : date.toLocaleDateString([], { month: 'short', day: 'numeric' });
}
