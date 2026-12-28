import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery } from 'convex/react';
import { makeFunctionReference } from 'convex/server';
import { ArrowLeft, Check, CheckCheck, Eye, ImagePlus, MessageCircle, Plus, Search, Send, UsersRound, UserRoundPlus, X, CalendarDays } from 'lucide-react';
import { CircleConversation } from './CirclesPage';
import { StatusComposer } from './StatusComposer';
import { StatusActions } from './StatusActions';
import { ContactDiscovery } from './ContactDiscovery';

const ref = (name: string) => makeFunctionReference(name) as any;
type Conversation = { _id: string; kind: 'direct' | 'event'; eventId?: string; title: string; avatarUrl?: string | null; otherOwner?: string; otherName?: string; preview: string; updatedAt: number; unread: number; lastMine?: boolean; lastRead?: boolean };
type Circle = { _id: string; name: string; avatarUrl?: string | null; memberCount: number; latestMessage: string; latestMessageAt: number; unreadCount: number };
type Person = { owner: string; name: string; interests?: string[]; avatarUrl?: string | null; connected: boolean; blocked?: boolean; outgoingPending?: boolean; incomingRequestId?: string };
type ConversationEntry = { id: string; kind: 'direct' | 'event' | 'group'; title: string; avatarUrl?: string | null; preview: string; updatedAt: number; unread: number; conversation?: Conversation; circle?: Circle; friend?: Person };
type ChatMessage = { _id: string; sender: string; mine: boolean; text: string; statusReference?:{id:string;preview:string}; mediaType?: 'image' | 'video'; mediaUrl?: string | null; createdAt: number; read?: boolean };
type Status = { _id: string; owner: string; mine: boolean; ownerName: string; avatarUrl?: string | null; text: string; mediaType?: 'image' | 'video'; mediaUrl?: string | null; background?: string; textColor?:string; alignment?:'left'|'center'|'right'; audience: 'connections' | 'selected' | 'exclude'; createdAt: number; expiresAt: number; viewed: boolean; viewCount?: number };

export function ChatPage({ onConversationStateChange }: { onConversationStateChange?: (open: boolean) => void }) {
  const [search, setSearch] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [discoveryOpen, setDiscoveryOpen] = useState(false);
  const [discoverySearch, setDiscoverySearch] = useState('');
  const [discoveryQuery, setDiscoveryQuery] = useState('');
  const [eventChatOpen, setEventChatOpen] = useState(false);
  const [groupCreateOpen, setGroupCreateOpen] = useState(false);
  const [actionsOpen, setActionsOpen] = useState(false);
  const [groupName, setGroupName] = useState('');
  const [groupMembers, setGroupMembers] = useState<string[]>([]);
  const [groupSearch, setGroupSearch] = useState('');
  const [groupFile, setGroupFile] = useState<File | null>(null);
  const [groupPicturePreview, setGroupPicturePreview] = useState('');
  const [eventFriendSearch, setEventFriendSearch] = useState('');
  const [eventFriendQuery, setEventFriendQuery] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [selected, setSelected] = useState<Conversation | null>(null);
  const [openCircleId, setOpenCircleId] = useState<string | null>(() => new URLSearchParams(location.search).get('group') || new URLSearchParams(location.search).get('open'));
  const [eventId, setEventId] = useState('');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [statusOpen, setStatusOpen] = useState(false);
  const [statusText, setStatusText] = useState('');
  const [statusFile, setStatusFile] = useState<File | null>(null);
  const [statusAudience, setStatusAudience] = useState<'connections' | 'selected' | 'exclude'>('connections');
  const [statusPeople, setStatusPeople] = useState<string[]>([]);
  const [statusBackground, setStatusBackground] = useState('#2459e8');
  const [viewer, setViewer] = useState<{ owner: string; index: number } | null>(null);
  const [paused, setPaused] = useState(false);
  const [statusProgress, setStatusProgress] = useState(0);
  const [reply, setReply] = useState('');
  const [prefDraft, setPrefDraft] = useState<{ whoCanMessage: 'connections' | 'everyone' | 'nobody'; readReceipts: boolean; messageNotifications: boolean; groupNotifications: boolean }>({ whoCanMessage: 'everyone', readReceipts: true, messageNotifications: true, groupNotifications: true });

  const conversations = useQuery(ref('chats:list'), {}) as Conversation[] | undefined;
  const events = useQuery(ref('chats:myEventEvents')) as { _id: string; name: string; date: string; venue: string }[] | undefined;
  const people = useQuery(ref('chats:searchPeople'), searchQuery.trim().length >= 2 ? { search: searchQuery } : 'skip') as Person[] | undefined;
  const discoveryPeople = useQuery(ref('chats:searchPeople'), discoveryQuery.trim().length >= 2 ? { search: discoveryQuery } : 'skip') as Person[] | undefined;
  const eventPeople = useQuery(ref('chats:searchPeople'), eventFriendQuery.trim().length >= 2 ? { search: eventFriendQuery } : 'skip') as Person[] | undefined;
  const messageMatches = useQuery(ref('chats:searchMessages'), searchQuery.trim().length >= 2 ? { search: searchQuery } : 'skip') as { conversationId: string; title: string; text: string; createdAt: number; kind: 'direct' | 'event' | 'circle' }[] | undefined;
  const circles = useQuery(ref('circles:myCircles')) as Circle[] | undefined;
  const groupInvitations = useQuery(ref('circles:targetedInvitations')) as {code:string;name:string;ownerName:string}[] | undefined;
  const joinGroup = useMutation(ref('circles:join'));
  const statuses = useQuery(ref('chats:statuses')) as Status[] | undefined;
  const friends = useQuery(ref('contacts:friends')) as Person[] | undefined;
  const prefs = useQuery(ref('chats:myPreferences')) as { whoCanMessage: 'connections' | 'everyone' | 'nobody'; readReceipts: boolean; messageNotifications: boolean; groupNotifications: boolean } | undefined;
  const blocked = useQuery(ref('chats:blockedPeople')) as Person[] | undefined;
  const start = useMutation(ref('chats:start'));
  const send = useMutation(ref('chats:send'));
  const startEvent = useMutation(ref('chats:startEvent'));
  const createGroup = useMutation(ref('circles:create'));
  const createStatus = useMutation(ref('chats:createStatus'));
  const uploadUrl = useMutation(ref('chats:uploadUrl'));
  const markStatusViewed = useMutation(ref('chats:markStatusViewed'));
  const savePreferences = useMutation(ref('chats:savePreferences'));
  const blockPerson = useMutation(ref('chats:blockPerson'));
  const requestConnection = useMutation(ref('eventSocial:requestConnection'));
  const acceptConnection = useMutation(ref('eventSocial:accept'));

  const eventChats = conversations?.filter(item => item.kind === 'event') ?? [];
  const activeCircle = circles?.find(item => item._id === openCircleId);
  const initialConversationId = new URLSearchParams(location.search).get('conversation');
  const conversationEntries = useMemo<ConversationEntry[]>(() => [
    ...(conversations ?? []).map(item => ({ id: item._id, kind: item.kind, title: item.title, avatarUrl: item.avatarUrl, preview: item.preview, updatedAt: item.updatedAt, unread: item.unread, conversation: item })),
    ...(circles ?? []).map(circle => ({ id: circle._id, kind: 'group' as const, title: circle.name, avatarUrl: circle.avatarUrl, preview: circle.latestMessage || `${circle.memberCount} members`, updatedAt: circle.latestMessageAt || 0, unread: circle.unreadCount, circle })),
    ...(friends ?? []).filter(friend => !(conversations ?? []).some(item => item.kind === 'direct' && item.otherOwner === friend.owner)).map(friend => ({ id: `friend:${friend.owner}`, kind: 'direct' as const, title: friend.name, avatarUrl: friend.avatarUrl, preview: 'Start a conversation', updatedAt: 0, unread: 0, friend: { ...friend, connected: true } })),
  ].sort((a, b) => b.updatedAt - a.updatedAt), [conversations, circles, friends]);
  const visibleConversationEntries = conversationEntries.filter(item => !search.trim() || `${item.title} ${item.preview}`.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()));
  const byOwner = useMemo(() => {
    const result = new Map<string, Status[]>();
    for (const item of statuses ?? []) result.set(item.mine ? '__self__' : item.owner, [...(result.get(item.mine ? '__self__' : item.owner) ?? []), item]);
    return result;
  }, [statuses]);
  const ownStatuses = (statuses ?? []).filter(item => item.mine);
  const statusOwners = [...byOwner.entries()].filter(([, rows]) => !rows[0]?.mine);
  const openedStatuses = viewer ? byOwner.get(viewer.owner) ?? [] : [];
  const currentStatus = viewer ? openedStatuses[viewer.index] : undefined;

  useEffect(() => { if (prefs) setPrefDraft(prefs); }, [prefs]);
  useEffect(() => { if (!selected && initialConversationId && conversations) { const initial = conversations.find(item => item._id === initialConversationId); if (initial) setSelected(initial); } }, [conversations, initialConversationId, selected]);
  useEffect(() => { const timer = window.setTimeout(() => setSearchQuery(search), 250); return () => window.clearTimeout(timer); }, [search]);
  useEffect(() => { const timer = window.setTimeout(() => setDiscoveryQuery(discoverySearch), 200); return () => window.clearTimeout(timer); }, [discoverySearch]);
  useEffect(() => { const timer = window.setTimeout(() => setEventFriendQuery(eventFriendSearch), 200); return () => window.clearTimeout(timer); }, [eventFriendSearch]);
  useEffect(() => () => { if (groupPicturePreview) URL.revokeObjectURL(groupPicturePreview); }, [groupPicturePreview]);
  useEffect(() => {
    if (!viewer || paused || !currentStatus) return;
    const duration = currentStatus.mediaType === 'video' ? 8000 : 5000;
    const startedAt = Date.now();
    const update = () => {
      const elapsed = Date.now() - startedAt;
      setStatusProgress(Math.min(1, elapsed / duration));
      if (elapsed >= duration) setViewer(prev => prev ? (prev.index + 1 < openedStatuses.length ? { ...prev, index: prev.index + 1 } : null) : null);
    };
    const timer = window.setInterval(update, 50);
    return () => window.clearInterval(timer);
  }, [viewer, paused, currentStatus, openedStatuses.length]);
  useEffect(() => setStatusProgress(0), [currentStatus?._id]);
  useEffect(() => { if (currentStatus && !paused) void markStatusViewed({ statusId: currentStatus._id }).catch(() => {}); }, [currentStatus?._id, paused, markStatusViewed]);

  async function run(action: () => Promise<unknown>) {
    setBusy(true); setNotice('');
    try { await action(); }
    catch (error) { setNotice(error instanceof Error ? error.message : 'Something went wrong. Try again.'); }
    finally { setBusy(false); }
  }
  async function openPerson(person: Person) {
    if (person.blocked) { setNotice('Messaging is unavailable for this account.'); return; }
    if (!person.connected) { setDiscoverySearch(person.name); setDiscoveryOpen(true); return; }
    await run(async () => { const id = await start({ target: person.owner }); const existing = conversations?.find(item => item._id === id); openConversation(existing || { _id: id, kind: 'direct', title: person.name, otherOwner: person.owner, preview: 'Start a conversation', unread: 0, updatedAt: Date.now() }); setDiscoveryOpen(false); });
  }
  function openConversation(item: Conversation) {
    setOpenCircleId(null); setSelected(item);
    onConversationStateChange?.(true);
    history.replaceState({}, '', `/chat?conversation=${encodeURIComponent(item._id)}`);
  }
  function closeConversation() {
    setSelected(null); setOpenCircleId(null); history.replaceState({}, '', '/chat');
    onConversationStateChange?.(false);
  }
  function openGroup(circleId: string) {
    setSelected(null); setOpenCircleId(circleId); setActionsOpen(false);
    onConversationStateChange?.(true);
    history.replaceState({}, '', `/chat?group=${encodeURIComponent(circleId)}`);
  }
  async function findPersonAction(person: Person) {
    if (person.blocked) { setNotice('Messaging is unavailable for this account.'); return; }
    if (person.connected) { await openPerson(person); return; }
    if (person.incomingRequestId) {
      await run(async () => {
        const id = await acceptConnection({ id: person.incomingRequestId });
        openConversation({ _id: id, kind: 'direct', title: person.name, avatarUrl: person.avatarUrl, otherOwner: person.owner, preview: 'You are now connected', unread: 0, updatedAt: Date.now() });
        setDiscoveryOpen(false);
      });
      return;
    }
    if (person.outgoingPending) { setNotice(`Your connection request to ${person.name} is waiting for a reply.`); return; }
    await run(async () => { await requestConnection({ target: person.owner }); setNotice(`Friend request sent to ${person.name}.`); setDiscoveryOpen(false); });
  }
  async function openEventChat(event: { _id: string; name: string }, person: Person) {
    await run(async () => { const id = await startEvent({ eventId: event._id, target: person.owner }); const existing = eventChats.find(item => item._id === id); openConversation(existing || { _id: id, kind: 'event', eventId: event._id, title: event.name, otherOwner: person.owner, preview: 'Start an event chat', unread: 0, updatedAt: Date.now() }); setEventChatOpen(false); });
  }
  async function publishStatus() {
    await run(async () => {
      let storageId: string | undefined;
      let mediaType: 'image' | 'video' | undefined;
      if (statusFile) {
        if (statusFile.size > 20 * 1024 * 1024) throw new Error('Choose a photo or video smaller than 20 MB.');
        if (!statusFile.type.startsWith('image/') && !statusFile.type.startsWith('video/')) throw new Error('Choose a photo or video file.');
        const url = await uploadUrl({});
        const response = await fetch(url, { method: 'POST', headers: { 'Content-Type': statusFile.type }, body: statusFile });
        if (!response.ok) throw new Error('Upload failed. Please try again.');
        storageId = (await response.json() as { storageId: string }).storageId;
        mediaType = statusFile.type.startsWith('video/') ? 'video' : 'image';
      }
      await createStatus({ text: statusText, storageId, mediaType, background: statusBackground, audience: statusAudience, people: statusPeople });
      setStatusOpen(false); setStatusText(''); setStatusFile(null); setStatusPeople([]); setNotice('Status shared. It will expire after 24 hours.');
    });
  }
  async function sendStatusReply() {
    if (!currentStatus || !reply.trim() || currentStatus.mine) return;
    const text = reply.trim();
    await run(async () => {
      const id = await start({ target: currentStatus.owner });
      await send({ conversationId: id, text, statusId: currentStatus._id });
      const existing = conversations?.find(item => item._id === id);
      openConversation(existing || { _id: id, kind: 'direct', title: currentStatus.ownerName, otherOwner: currentStatus.owner, preview: text, unread: 0, updatedAt: Date.now() });
      setViewer(null); setReply('');
    });
  }
  async function createGroupConversation() {
    if (groupName.trim().length < 2) { setNotice('Enter a group name with at least 2 characters.'); return; }
    await run(async () => {
      let avatarStorageId: string | undefined;
      if (groupFile) {
        if (groupFile.size > 5 * 1024 * 1024 || !['image/jpeg', 'image/png', 'image/webp'].includes(groupFile.type)) throw new Error('Choose a JPEG, PNG or WebP group image smaller than 5 MB.');
        const url = await uploadUrl({});
        const response = await fetch(url, { method: 'POST', headers: { 'Content-Type': groupFile.type }, body: groupFile });
        if (!response.ok) throw new Error('Group image upload failed. Please try again.');
        avatarStorageId = (await response.json() as { storageId: string }).storageId;
      }
      const id = await createGroup({ name: groupName.trim(), description: '', type: 'friends', discoverable: false, allowInvites: true, coordinationEnabled: false, avatarStorageId, members: groupMembers });
      setGroupCreateOpen(false); setGroupName(''); setGroupMembers([]); setGroupSearch(''); setGroupFile(null); setGroupPicturePreview(''); openGroup(id);
    });
  }
  const hasOpenConversation = Boolean(selected || openCircleId);
  useEffect(() => { onConversationStateChange?.(hasOpenConversation); }, [hasOpenConversation, onConversationStateChange]);
  return <main className="relative flex h-full min-h-0 w-full overflow-hidden bg-white dark:bg-[#0A0B0E]">
    <aside className={`relative flex h-full min-h-0 w-full flex-col border-r border-black/[.08] bg-white dark:border-white/[.08] dark:bg-[#0D0F13] md:w-[360px] md:shrink-0 lg:w-[400px] ${hasOpenConversation ? 'hidden md:flex' : ''}`}>
      <header className="flex shrink-0 items-center justify-between gap-3 border-b border-black/[.07] px-4 py-3 dark:border-white/[.07] sm:px-5">
        <div className="min-w-0"><h1 className="text-2xl font-bold tracking-tight">Messages</h1></div>
        <div className="flex shrink-0 items-center gap-2">
          <IconButton label="Find People" onClick={() => { setNotice(''); setDiscoverySearch(''); setDiscoveryOpen(true); }}><UserRoundPlus/></IconButton>
          <IconButton label="Create group conversation" onClick={() => setGroupCreateOpen(true)}><UsersRound/></IconButton>
        </div>
      </header>
      <div className="relative shrink-0 px-4 pt-3 sm:px-5"><Search className="pointer-events-none absolute left-7 top-1/2 h-4 w-4 -translate-y-1/2 opacity-50 sm:left-8"/><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search messages & contacts..." aria-label="Search messages and contacts" className="min-h-10 w-full rounded-xl border border-black/10 bg-black/[.025] pl-9 pr-3 text-sm outline-none focus:border-blue-500 dark:border-white/10 dark:bg-white/[.03]"/></div>
      {notice && <p role="status" className="mx-4 mt-2 shrink-0 rounded-xl border border-blue-500/20 bg-blue-500/5 p-2.5 text-xs sm:mx-5">{notice}</p>}
      <section aria-labelledby="chat-status-title" className="shrink-0 border-b border-black/[.07] px-4 pb-3 pt-3 dark:border-white/[.07] sm:px-5"><div className="mb-2 flex items-center justify-between"><h2 id="chat-status-title" className="text-xs font-bold uppercase tracking-wide opacity-60">Status</h2><span className="text-[10px] opacity-45">24 hours</span></div><div className="flex gap-3 overflow-x-auto pb-1">
        <button type="button" onClick={() => { setStatusText(''); setStatusFile(null); setStatusOpen(true); }} className="flex w-14 shrink-0 flex-col items-center gap-1 text-center"><span className="relative grid h-12 w-12 place-items-center rounded-full border-2 border-dashed border-blue-500 bg-blue-500/5 text-blue-600">{ownStatuses[0]?.mediaUrl ? <img src={ownStatuses[0].mediaUrl} alt="Your latest status" className="h-full w-full rounded-full object-cover"/> : <Plus className="h-5 w-5"/>}<span className="absolute -bottom-1 -right-1 grid h-5 w-5 place-items-center rounded-full bg-blue-600 text-white"><Plus className="h-3.5 w-3.5"/></span></span><span className="w-full truncate text-[10px] font-semibold">Add Status</span></button>
        {ownStatuses.length > 0 && <button type="button" onClick={() => setViewer({ owner: ownStatuses[0].owner, index: 0 })} className="flex w-14 shrink-0 flex-col items-center gap-1 text-center"><StatusAvatar item={ownStatuses.at(-1)!} own/><span className="w-full truncate text-[10px]">Your status</span></button>}
        {statusOwners.map(([owner, rows]) => <button key={owner} type="button" onClick={() => setViewer({ owner, index: 0 })} className="flex w-14 shrink-0 flex-col items-center gap-1 text-center"><StatusAvatar item={rows.at(-1)!}/><span className="w-full truncate text-[10px]">{rows.at(-1)?.ownerName}</span></button>)}
        {statuses && statusOwners.length === 0 && ownStatuses.length === 0 && <p className="self-center py-2 text-xs opacity-55">Your connections’ updates appear here.</p>}
      </div></section>
      {search.trim().length >= 2 && <section className="max-h-48 shrink-0 space-y-2 overflow-y-auto border-b border-black/[.07] px-4 py-3 dark:border-white/[.07] sm:px-5"><h2 className="text-[10px] font-bold uppercase tracking-wide opacity-55">Search results</h2>{(people ?? []).map(person => <button key={person.owner} type="button" onClick={() => person.connected ? void openPerson(person) : (setDiscoverySearch(search), setDiscoveryOpen(true))} className="flex min-h-11 w-full items-center gap-2 rounded-xl px-1 text-left hover:bg-black/[.04] dark:hover:bg-white/[.04]"><Avatar name={person.name} src={person.avatarUrl}/><span className="min-w-0 flex-1 truncate text-sm font-semibold">{person.name}</span><span className="text-[10px] text-blue-600">{person.connected ? 'Message' : person.incomingRequestId ? 'Accept' : 'Add friend'}</span></button>)}{(messageMatches ?? []).map((match,index)=><button key={`${match.conversationId}-${index}`} type="button" onClick={()=>{if(match.kind==='circle')openGroup(match.conversationId);else{const found=conversations?.find(item=>item._id===match.conversationId);if(found)openConversation(found)}}} className="flex min-h-10 w-full items-center gap-2 rounded-xl px-1 text-left text-xs hover:bg-black/[.04] dark:hover:bg-white/[.04]"><MessageCircle className="h-4 w-4 shrink-0 text-blue-600"/><span className="min-w-0 flex-1 truncate"><strong>{match.title}</strong> · {match.text}</span></button>)}{people?.length===0&&messageMatches?.length===0&&<p className="py-2 text-xs opacity-55">No matching people or messages.</p>}</section>}
      {!!groupInvitations?.length&&<section className="max-h-40 shrink-0 space-y-2 overflow-y-auto border-b border-black/10 px-4 py-3 dark:border-white/10">
        <h2 className="text-xs font-bold uppercase tracking-wide opacity-60">Group invitations</h2>
        {groupInvitations.map(invite=><div key={invite.code} className="flex items-center gap-2 rounded-xl bg-blue-500/10 p-2">
          <span className="min-w-0 flex-1"><strong className="block truncate text-sm">{invite.name}</strong><small className="opacity-65">From {invite.ownerName}</small></span>
          <button disabled={busy} className="rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white" onClick={()=>void run(async()=>{const id=await joinGroup({code:invite.code});openGroup(id)})}>Join</button>
        </div>)}
      </section>}
      <section className="flex min-h-0 flex-1 flex-col" aria-labelledby="conversation-list-title"><header className="flex shrink-0 items-center justify-between gap-2 border-b border-black/[.07] px-4 py-2.5 dark:border-white/[.07] sm:px-5"><h2 id="conversation-list-title" className="text-xs font-bold uppercase tracking-wide opacity-60">CHATS</h2></header>
        <div className="min-h-0 flex-1 space-y-1 overflow-y-auto p-2 pb-24 sm:p-3 sm:pb-24 md:pb-20">{!conversations || !circles || !friends ? <p className="py-6 text-center text-sm opacity-60">Loading conversations…</p> : visibleConversationEntries.length===0 ? <Empty title={search.trim()?'No matching conversations':'Your conversations start here.'} text={search.trim()?'Try another name or message.':'Find people on Tocket, or start a group conversation.'}><button type="button" onClick={()=>{setDiscoverySearch('');setDiscoveryOpen(true)}} className="rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white">Add people</button></Empty> : visibleConversationEntries.map(entry=>entry.kind==='group'?<button key={entry.id} type="button" onClick={()=>entry.circle&&openGroup(entry.circle._id)} className={`flex min-h-[68px] w-full items-center gap-3 rounded-xl px-2.5 text-left transition hover:bg-black/[.04] dark:hover:bg-white/[.045] ${openCircleId===entry.id?'bg-blue-500/[.08]':''}`}><span className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-full bg-blue-600/10 text-blue-600">{entry.avatarUrl?<img src={entry.avatarUrl} alt="" className="h-full w-full object-cover"/>:<UsersRound className="h-5 w-5"/>}</span><span className="min-w-0 flex-1"><span className="flex items-center justify-between gap-2"><strong className="truncate text-sm">{entry.title}</strong><small className="shrink-0 text-[10px] opacity-50">{entry.updatedAt?timeLabel(entry.updatedAt):''}</small></span><span className="mt-1 block truncate text-xs opacity-60">Group · {entry.preview}</span></span>{entry.unread>0&&<span className="grid min-h-5 min-w-5 place-items-center rounded-full bg-blue-600 px-1 text-[10px] font-bold text-white">{entry.unread}</span>}</button>:entry.conversation?<ConversationRow key={entry.id} item={entry.conversation} active={selected?._id===entry.id} onClick={()=>openConversation(entry.conversation!) }/>:entry.friend?<ConversationRow key={entry.id} item={{_id:entry.id,kind:'direct',title:entry.friend.name,avatarUrl:entry.friend.avatarUrl,otherOwner:entry.friend.owner,preview:entry.preview,updatedAt:0,unread:0}} active={false} onClick={()=>void openPerson(entry.friend!)}/>:null)}</div>
      </section>
    </aside>
    {actionsOpen&&<><button type="button" aria-label="Close new conversation menu" onClick={()=>setActionsOpen(false)} className="fixed inset-0 z-30 cursor-default"/><div className="fixed bottom-[calc(8rem+env(safe-area-inset-bottom))] left-1/2 z-40 w-48 -translate-x-1/2 overflow-hidden rounded-2xl border border-black/10 bg-white p-1.5 shadow-xl dark:border-white/10 dark:bg-[#17191f] md:absolute md:bottom-20 md:left-auto md:right-5 md:translate-x-0"><button type="button" onClick={()=>{setActionsOpen(false);setNotice('');setDiscoverySearch('');setDiscoveryOpen(true)}} className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-sm font-semibold hover:bg-black/[.04] dark:hover:bg-white/[.05]"><UserRoundPlus className="h-4 w-4 text-blue-600"/>New Message</button><button type="button" onClick={()=>{setActionsOpen(false);setGroupCreateOpen(true)}} className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-sm font-semibold hover:bg-black/[.04] dark:hover:bg-white/[.05]"><UsersRound className="h-4 w-4 text-blue-600"/>New Group</button><button type="button" onClick={()=>{setActionsOpen(false);setNotice('');setEventId('');setEventFriendSearch('');setEventChatOpen(true)}} className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-sm font-semibold hover:bg-black/[.04] dark:hover:bg-white/[.05]"><CalendarDays className="h-4 w-4 text-blue-600"/>New Event Chat</button></div></>}
    {!hasOpenConversation&&<button type="button" aria-label={actionsOpen?'Close new chat menu':'Create a conversation'} aria-expanded={actionsOpen} onClick={()=>setActionsOpen(value=>!value)} className="fixed bottom-[calc(4.5rem+env(safe-area-inset-bottom))] left-1/2 z-40 grid h-14 w-14 -translate-x-1/2 place-items-center rounded-full bg-blue-600 text-white shadow-lg shadow-blue-600/25 transition hover:scale-105 md:absolute md:bottom-5 md:left-auto md:right-5 md:h-12 md:w-12 md:translate-x-0"><Plus className={`h-6 w-6 transition-transform ${actionsOpen?'rotate-45':''}`}/></button>}
    <section className={`min-h-0 min-w-0 flex-1 ${hasOpenConversation?'flex':'hidden md:flex'}`}>
      {openCircleId ? activeCircle ? <CircleConversation key={openCircleId} circle={activeCircle as any} onBack={closeConversation}/> : <div className="grid h-full w-full place-items-center text-sm opacity-60">{circles?'This group is unavailable or you are no longer a member.':'Loading group conversation…'}</div> : selected ? <ChatThread key={selected._id} item={selected} onBack={closeConversation}/> : <div className="m-auto hidden max-w-sm px-8 text-center md:block"><span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-blue-600/10 text-blue-600"><MessageCircle className="h-7 w-7"/></span><h2 className="mt-4 text-lg font-bold">Your messages</h2><p className="mt-1 text-sm opacity-55">Choose a conversation to continue chatting.</p></div>}
    </section>    {groupCreateOpen&&<Modal title="Create Group" onClose={()=>setGroupCreateOpen(false)}><p className="mt-1 text-sm opacity-65">Choose a name and the connections to invite. Circle location tools stay off until enabled by a group admin.</p>{notice&&<p role="alert" className="mt-3 rounded-xl bg-red-500/10 p-3 text-sm text-red-600">{notice}</p>}<label className="mt-4 block text-sm font-semibold">Group name<input value={groupName} onChange={e=>setGroupName(e.target.value)} maxLength={60} placeholder="Weekend plans" className="mt-1 min-h-11 w-full rounded-xl border border-black/10 bg-transparent px-3 text-sm dark:border-white/10"/></label><label className="mt-3 flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-black/10 px-3 text-sm font-semibold dark:border-white/10"><ImagePlus className="h-4 w-4 text-blue-600"/>{groupFile?'Change group image':'Add group image'}<input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={e=>{const file=e.target.files?.[0]||null;setGroupFile(file);setGroupPicturePreview(file?URL.createObjectURL(file):'');e.currentTarget.value='';}}/></label>{groupPicturePreview&&<img src={groupPicturePreview} alt="Group image preview" className="mt-3 h-20 w-20 rounded-2xl object-cover"/>}<label className="mt-4 block text-sm font-semibold">Invite connections <span className="ml-1 text-xs font-normal opacity-55">{groupMembers.length} selected</span></label><div className="relative mt-2"><Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 opacity-50"/><input value={groupSearch} onChange={e=>setGroupSearch(e.target.value)} placeholder="Search connections" className="min-h-10 w-full rounded-xl border border-black/10 bg-transparent pl-9 pr-3 text-sm dark:border-white/10"/></div><div className="mt-2 max-h-52 space-y-1 overflow-y-auto rounded-xl border border-black/10 p-2 dark:border-white/10">{(friends??[]).filter(friend=>friend.name.toLocaleLowerCase().includes(groupSearch.trim().toLocaleLowerCase())).map(friend=><label key={friend.owner} className="flex min-h-11 items-center gap-3 rounded-lg px-2 text-sm hover:bg-black/[.04] dark:hover:bg-white/[.04]"><input type="checkbox" checked={groupMembers.includes(friend.owner)} onChange={e=>setGroupMembers(current=>e.target.checked?[...current,friend.owner]:current.filter(owner=>owner!==friend.owner))} className="accent-blue-600"/><Avatar name={friend.name} src={friend.avatarUrl}/><span className="min-w-0 flex-1 truncate">{friend.name}</span></label>)}{!friends?.length&&<p className="p-3 text-sm opacity-55">Add connections before creating a group.</p>}</div>{groupMembers.length>0&&<div className="mt-3 flex flex-wrap gap-1.5">{(friends??[]).filter(friend=>groupMembers.includes(friend.owner)).map(friend=><span key={friend.owner} className="rounded-full bg-blue-500/10 px-2.5 py-1 text-xs font-medium text-blue-700 dark:text-blue-300">{friend.name}</span>)}</div>}<button disabled={busy||!groupName.trim()} onClick={()=>void createGroupConversation()} className="mt-4 min-h-11 w-full rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white disabled:opacity-50">{busy?'Creating…':'Create group'}</button></Modal>}
    {discoveryOpen && <div className="fixed inset-0 z-50 bg-black/45 md:flex md:justify-end" onClick={() => setDiscoveryOpen(false)}><section role="dialog" aria-modal="true" aria-labelledby="people-discovery-title" onClick={e => e.stopPropagation()} className="absolute inset-x-0 bottom-0 top-0 flex h-full flex-col overflow-hidden bg-white p-4 dark:bg-[#111318] sm:p-5 md:static md:w-[min(100%,440px)] md:border-l md:border-black/10 md:p-6 md:shadow-2xl md:dark:border-white/10"><header className="flex items-center gap-3 border-b border-black/10 pb-4 dark:border-white/10"><span className="grid h-10 w-10 place-items-center rounded-xl bg-blue-600/10 text-blue-600"><UserRoundPlus className="h-5 w-5"/></span><div className="min-w-0 flex-1"><h2 id="people-discovery-title" className="font-bold">Add people</h2><p className="text-xs opacity-60">Find Tocket members and send friend requests.</p></div><button type="button" onClick={() => setDiscoveryOpen(false)} aria-label="Close people discovery" className="grid h-10 w-10 place-items-center rounded-xl hover:bg-black/5 dark:hover:bg-white/5"><X className="h-5 w-5"/></button></header><ContactDiscovery onPerson={p=>void findPersonAction({...p,connected:!!p.connected})}/>{notice&&<p role="status" className="mt-3 rounded-xl bg-blue-500/10 p-3 text-sm">{notice}</p>}<div className="relative mt-4"><Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 opacity-50"/><input autoFocus value={discoverySearch} onChange={e => setDiscoverySearch(e.target.value)} placeholder="Search Tocket members" aria-label="Search Tocket members" className="min-h-11 w-full rounded-xl border border-black/10 bg-transparent pl-10 pr-3 text-sm outline-none focus:border-blue-500 dark:border-white/10"/></div><div className="mt-4 min-h-0 flex-1 space-y-2 overflow-y-auto">{discoveryQuery.trim().length < 2 ? <p className="rounded-xl border border-dashed border-black/10 p-5 text-sm opacity-60 dark:border-white/10">Search by a member’s name to discover and connect with them.</p> : !discoveryPeople ? <p className="py-5 text-center text-sm opacity-60">Searching Tocket…</p> : discoveryPeople.length === 0 ? <p className="rounded-xl border border-dashed border-black/10 p-5 text-sm opacity-60 dark:border-white/10">No members found for that name.</p> : discoveryPeople.map(person => <article key={person.owner} className="flex items-center gap-3 rounded-2xl border border-black/10 bg-white p-3 dark:border-white/10 dark:bg-[#15181e]"><Avatar name={person.name} src={person.avatarUrl}/><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{person.name}</p>{person.interests?.length ? <p className="mt-0.5 truncate text-xs opacity-60">{person.interests.join(' · ')}</p> : <p className="mt-0.5 text-xs opacity-50">Tocket member</p>}</div><button type="button" disabled={busy || person.blocked || (person.outgoingPending && !person.incomingRequestId)} onClick={() => void findPersonAction(person)} className={`min-h-9 shrink-0 rounded-xl px-3 text-xs font-semibold ${person.connected ? 'border border-black/10 dark:border-white/10' : 'bg-blue-600 text-white'} disabled:opacity-50`}>{person.blocked ? 'Unavailable' : person.connected ? 'Message' : person.incomingRequestId ? 'Accept' : person.outgoingPending ? 'Pending' : 'Add friend'}</button></article>)}</div></section></div>}

    {eventChatOpen && <Modal title="Start an event chat" onClose={() => setEventChatOpen(false)}><p className="mt-2 text-sm opacity-65">Choose a ticketed event, then select a connected friend who also has a ticket.</p>{notice&&<p role="alert" className="mt-3 rounded-xl bg-blue-500/10 p-3 text-sm">{notice}</p>}{events?.length===0&&<p className="mt-4 rounded-xl border border-dashed border-black/10 p-4 text-sm opacity-60 dark:border-white/10">Add a ticketed event before starting an event chat.</p>}<label className="mt-4 block text-sm font-semibold">Your event<select value={eventId} onChange={e => setEventId(e.target.value)} className="mt-1 min-h-11 w-full rounded-xl border border-black/10 bg-transparent px-3 text-sm dark:border-white/10"><option value="">Choose an event</option>{events?.map(event => <option key={event._id} value={event._id}>{event.name} · {event.date}</option>)}</select></label>{eventId && <><label className="mt-3 block text-sm font-semibold">Connected friend<input value={eventFriendSearch} onChange={e => setEventFriendSearch(e.target.value)} placeholder="Search friends by name" className="mt-1 min-h-11 w-full rounded-xl border border-black/10 bg-transparent px-3 text-sm font-normal dark:border-white/10"/></label>{eventFriendQuery.trim().length >= 2 && <div className="mt-2 max-h-56 space-y-1 overflow-y-auto">{(eventPeople ?? []).filter(person => person.connected).map(person => <button key={person.owner} type="button" disabled={busy} onClick={() => { const event = events?.find(item => item._id === eventId); if (event) void openEventChat(event, person); }} className="flex min-h-12 w-full items-center gap-3 rounded-xl px-2 text-left text-sm hover:bg-black/[.04] disabled:opacity-50 dark:hover:bg-white/[.05]"><Avatar name={person.name} src={person.avatarUrl}/><span className="min-w-0 flex-1 truncate">{person.name}</span><span className="text-xs font-semibold text-blue-600">Start chat</span></button>)}{eventPeople?.every(person => !person.connected) && <p className="p-3 text-sm opacity-60">No connected friends found. Both people need a ticket for the event.</p>}</div>}</>}</Modal>}

    {statusOpen && <StatusComposer friends={friends||[]} onClose={()=>setStatusOpen(false)} onPublished={()=>{setStatusOpen(false);setNotice('Status shared. It will expire after 24 hours.')}}/>}

    {settingsOpen && <Modal title="Messaging Settings" onClose={() => setSettingsOpen(false)}><div className="mt-4 space-y-4"><section><h3 className="font-semibold">Privacy</h3><label className="mt-2 block text-sm">Who can message me<select value={prefDraft.whoCanMessage} onChange={e => setPrefDraft(p => ({ ...p, whoCanMessage: e.target.value as typeof p.whoCanMessage }))} className="mt-1 min-h-11 w-full rounded-xl border border-black/10 bg-transparent px-3 dark:border-white/10"><option value="everyone">Everyone can send a request</option><option value="connections">Connections only</option><option value="nobody">No new message requests</option></select></label><label className="mt-3 flex items-center justify-between gap-3 rounded-xl border border-black/10 p-3 text-sm dark:border-white/10"><span><strong className="block">Read receipts</strong><small className="opacity-60">Let people see when you have read their messages.</small></span><input type="checkbox" checked={prefDraft.readReceipts} onChange={e => setPrefDraft(p => ({ ...p, readReceipts: e.target.checked }))} className="h-5 w-5 accent-blue-600"/></label></section><section><h3 className="font-semibold">Push notifications</h3><label className="mt-2 flex items-center justify-between gap-3 rounded-xl border border-black/10 p-3 text-sm dark:border-white/10"><span><strong className="block">Private messages</strong><small className="opacity-60">Push alerts for one-to-one and event chats.</small></span><input type="checkbox" checked={prefDraft.messageNotifications} onChange={e => setPrefDraft(p => ({ ...p, messageNotifications: e.target.checked }))} className="h-5 w-5 accent-blue-600"/></label><label className="mt-2 flex items-center justify-between gap-3 rounded-xl border border-black/10 p-3 text-sm dark:border-white/10"><span><strong className="block">Group messages</strong><small className="opacity-60">Push alerts from your private Circles.</small></span><input type="checkbox" checked={prefDraft.groupNotifications} onChange={e => setPrefDraft(p => ({ ...p, groupNotifications: e.target.checked }))} className="h-5 w-5 accent-blue-600"/></label></section><section><h3 className="font-semibold">Blocked users</h3><div className="mt-2 max-h-32 space-y-1 overflow-y-auto">{blocked?.map(person => <div key={person.owner} className="flex items-center justify-between rounded-xl border border-black/10 px-3 py-2 text-sm dark:border-white/10"><span>{person.name}</span><button type="button" onClick={() => void run(() => blockPerson({ target: person.owner, blocked: false }))} className="text-blue-600">Unblock</button></div>)}{blocked?.length === 0 && <p className="text-sm opacity-55">No blocked users.</p>}</div></section><section className="rounded-xl bg-black/[.03] p-3 text-xs opacity-65 dark:bg-white/[.04]"><strong className="block text-sm opacity-100">Storage and Nearby</strong>Photo/video sharing is available in private and group chats. Media auto-download and offline Bluetooth relaying are not available in the web browser.</section><button type="button" disabled={busy} onClick={() => void run(async () => { await savePreferences(prefDraft); setSettingsOpen(false); setNotice('Messaging preferences saved.'); })} className="min-h-11 w-full rounded-xl bg-blue-600 px-4 font-semibold text-white disabled:opacity-50">Save settings</button></div></Modal>}

    {viewer && currentStatus && <div className="fixed inset-0 z-[60] grid place-items-center bg-black sm:p-6" onClick={() => setViewer(null)}><section role="dialog" aria-modal="true" aria-label={`${currentStatus.ownerName}'s status`} onClick={e => e.stopPropagation()} className="relative flex h-full w-full max-w-md flex-col overflow-hidden bg-[#111318] text-white shadow-2xl sm:h-[min(88vh,760px)] sm:rounded-3xl"><div className="absolute inset-x-3 top-3 z-10 flex gap-1">{openedStatuses.map((item, i) => <span key={item._id} className="h-1 flex-1 overflow-hidden rounded-full bg-white/25"><span style={{ width: i < viewer.index ? '100%' : i === viewer.index ? `${statusProgress * 100}%` : '0%' }} className="block h-full bg-white"/></span>)}</div><header className="z-10 mt-5 flex items-center gap-2 px-4 py-3"><Avatar name={currentStatus.ownerName} src={currentStatus.avatarUrl}/><strong className="min-w-0 flex-1 truncate text-sm">{currentStatus.mine ? 'Your status' : currentStatus.ownerName}</strong><time className="text-xs opacity-60">{timeLabel(currentStatus.createdAt)}</time><button type="button" onClick={() => setPaused(value => !value)} className="rounded-lg bg-white/10 px-2 py-1 text-xs">{paused ? 'Resume' : 'Pause'}</button><button type="button" onClick={() => setViewer(null)} aria-label="Close status" className="grid h-8 w-8 place-items-center"><X className="h-5 w-5"/></button></header><button type="button" onClick={() => setViewer(prev => prev ? (prev.index > 0 ? { ...prev, index: prev.index - 1 } : prev) : null)} className="absolute left-0 top-16 z-10 h-[70%] w-1/3" aria-label="Previous status"/><button type="button" onClick={() => setViewer(prev => prev ? (prev.index + 1 < openedStatuses.length ? { ...prev, index: prev.index + 1 } : null) : null)} className="absolute right-0 top-16 z-10 h-[70%] w-1/3" aria-label="Next status"/>{currentStatus.mediaUrl ? currentStatus.mediaType === 'video' ? <video src={currentStatus.mediaUrl} autoPlay={!paused} muted={!paused} controls playsInline className="min-h-0 flex-1 object-contain"/> : <img src={currentStatus.mediaUrl} alt="Status update" className="min-h-0 flex-1 object-contain"/> : <div style={{ backgroundColor: currentStatus.background || '#2459e8', color: currentStatus.textColor || 'white', textAlign: currentStatus.alignment || 'center' }} className="grid min-h-0 flex-1 place-items-center p-8 text-center text-xl font-semibold"><p>{currentStatus.text}</p></div>}{currentStatus.mediaUrl && currentStatus.text && <p className="px-5 py-3 text-center text-sm">{currentStatus.text}</p>}<footer className="flex min-h-14 flex-wrap items-center gap-2 border-t border-white/10 px-3"><StatusActions id={currentStatus._id} mine={currentStatus.mine} count={currentStatus.viewCount||0} onError={setNotice}/>{currentStatus.mine ? <span className="flex items-center gap-1.5 text-xs opacity-70"><Eye className="h-4 w-4"/>{currentStatus.viewCount ?? 0} views</span> : <><input value={reply} onChange={e => setReply(e.target.value)} placeholder="Reply privately…" className="min-w-0 flex-1 rounded-full border border-white/20 bg-white/10 px-4 py-2 text-sm text-white placeholder:text-white/50"/><button type="button" disabled={busy || !reply.trim()} onClick={() => void sendStatusReply()} className="grid h-9 w-9 place-items-center rounded-full bg-blue-600 disabled:opacity-50"><Send className="h-4 w-4"/></button></>}</footer></section></div>}
  </main>;
}

function IconButton({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) { return <button type="button" onClick={onClick} aria-label={label} title={label} className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-black/10 bg-white transition hover:border-blue-500 hover:text-blue-600 dark:border-white/10 dark:bg-[#15181e] sm:h-10 sm:w-10">{children}</button>; }
function Avatar({ name, src }: { name: string; src?: string | null }) { return <span className="grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-full bg-blue-600/10 font-semibold text-blue-700 dark:text-blue-300">{src ? <img src={src} alt="" className="h-full w-full object-cover"/> : name.slice(0, 1).toUpperCase()}</span>; }
function StatusAvatar({ item, own = false }: { item: Status; own?: boolean }) { return <span className={`grid h-14 w-14 shrink-0 place-items-center rounded-full p-[2px] ${own || item.viewed ? 'bg-black/15 dark:bg-white/20' : 'bg-gradient-to-tr from-blue-500 to-cyan-400'}`}><span className="grid h-full w-full place-items-center overflow-hidden rounded-full border-2 border-white bg-blue-600/10 dark:border-[#0A0B0E]">{item.avatarUrl ? <img src={item.avatarUrl} alt="" className="h-full w-full object-cover"/> : <span className="text-sm font-semibold text-blue-700 dark:text-blue-300">{item.ownerName.slice(0, 1).toUpperCase()}</span>}</span></span>; }
function ConversationRow({ item, active, onClick }: { item: Conversation; active: boolean; onClick: () => void }) { return <button type="button" onClick={onClick} className={`flex min-h-[76px] w-full items-center gap-3 border-b border-black/[.06] px-2.5 py-3 text-left transition dark:border-white/[.06] ${active ? 'bg-blue-500/[.07]' : 'hover:bg-black/[.035] dark:hover:bg-white/[.035]'}`}><Avatar name={item.title} src={item.avatarUrl}/><span className="min-w-0 flex-1"><span className="flex items-center justify-between gap-2"><strong className="truncate text-sm font-semibold">{item.title}</strong><small className="shrink-0 text-[10px] opacity-50">{timeLabel(item.updatedAt)}</small></span><span className="mt-1 flex min-w-0 items-center gap-1 text-xs opacity-60">{item.lastMine&&<>{item.lastRead?<CheckCheck className="h-3 w-3 shrink-0 text-blue-500"/>:<Check className="h-3 w-3 shrink-0"/>}</>}<span className="truncate">{item.kind === 'event' ? 'Event · ' : ''}{item.preview}</span></span></span>{item.unread > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-blue-600 px-1 text-[10px] font-bold text-white">{item.unread}</span>}</button>; }
function ChatThread({ item, onBack }: { item: Conversation; onBack: () => void }) {
  const messages = useQuery(ref('chats:messages'), { conversationId: item._id }) as ChatMessage[] | undefined;
  const send = useMutation(ref('chats:send')); const markRead = useMutation(ref('chats:markRead')); const uploadUrl = useMutation(ref('chats:uploadUrl'));
  const [draft, setDraft] = useState(''); const [busy, setBusy] = useState(false); const [error, setError] = useState('');
  useEffect(() => { void markRead({ conversationId: item._id }).catch(() => {}); }, [item._id, markRead]);
  async function sendText() { if (!draft.trim()) return; setBusy(true); setError(''); try { await send({ conversationId: item._id, text: draft }); setDraft(''); } catch (e) { setError(e instanceof Error ? e.message : 'Could not send your message.'); } finally { setBusy(false); } }
  async function sendFile(file?: File) { if (!file) return; if (!file.type.startsWith('image/') && !file.type.startsWith('video/')) { setError('Choose a photo or video file.'); return; } if (file.size > 20 * 1024 * 1024) { setError('Choose a file smaller than 20 MB.'); return; } setBusy(true); setError(''); try { const url = await uploadUrl({}); const response = await fetch(url, { method: 'POST', headers: { 'Content-Type': file.type }, body: file }); if (!response.ok) throw new Error('Upload failed. Try another file.'); const body = await response.json() as { storageId: string }; await send({ conversationId: item._id, text: draft, storageId: body.storageId, mediaType: file.type.startsWith('video/') ? 'video' : 'image' }); setDraft(''); } catch (e) { setError(e instanceof Error ? e.message : 'Could not share that file.'); } finally { setBusy(false); } }
  return <section className="flex h-full min-h-0 w-full flex-1 flex-col overflow-hidden border-l border-black/[.07] bg-white dark:border-white/[.07] dark:bg-[#0A0B0E]"><header className="flex min-h-16 items-center gap-3 border-b border-black/[.06] px-3 dark:border-white/[.07]"><button type="button" onClick={onBack} aria-label="Back to conversations" className="grid h-10 w-10 place-items-center rounded-full hover:bg-black/[.04]"><ArrowLeft className="h-5 w-5"/></button><Avatar name={item.title} src={item.avatarUrl}/><div className="min-w-0"><h2 className="truncate font-bold">{item.title}</h2><p className="text-[11px] opacity-55">{item.kind === 'event' ? 'Private event conversation' : 'Private conversation'}</p></div></header><div className="flex-1 space-y-2 overflow-y-auto p-3 sm:p-4">{messages?.map(message => <div key={message._id} className={`flex ${message.mine ? 'justify-end' : ''}`}><article className={`max-w-[84%] rounded-2xl px-3 py-2 text-sm ${message.mine ? 'bg-blue-600 text-white' : 'bg-black/[.04] dark:bg-white/[.06]'}`}>{message.mediaUrl && (message.mediaType === 'video' ? <video controls preload="metadata" src={message.mediaUrl} className="mb-2 max-h-64 rounded-xl"/> : <img src={message.mediaUrl} alt="Shared in chat" className="mb-2 max-h-64 rounded-xl object-contain"/>)}{message.statusReference&&<p className="mb-2 rounded-lg border-l-2 border-blue-400 bg-black/10 px-2 py-1 text-xs">Status · {message.statusReference.preview}</p>}{message.text && <p className="whitespace-pre-wrap break-words">{message.text}</p>}<span className="mt-1 flex items-center justify-end gap-1 text-[10px] opacity-60"><time>{timeLabel(message.createdAt)}</time>{message.mine && (message.read ? <CheckCheck className="h-3 w-3" aria-label="Read"/> : <Check className="h-3 w-3" aria-label="Sent"/>)}</span></article></div>)}{messages?.length === 0 && <p className="grid min-h-48 place-items-center text-sm opacity-55">No messages yet. Say hello.</p>}</div>{error && <p role="alert" className="px-3 pb-2 text-xs text-red-600">{error}</p>}<form className="flex items-center gap-2 border-t border-black/[.06] p-2 pb-[calc(.5rem+env(safe-area-inset-bottom))] dark:border-white/[.07] md:pb-2" onSubmit={e => { e.preventDefault(); void sendText(); }}><label className="grid h-10 w-10 shrink-0 cursor-pointer place-items-center rounded-xl hover:bg-black/[.04]" title="Share photo or video"><input type="file" accept="image/*,video/*" className="sr-only" onChange={e => { void sendFile(e.target.files?.[0]); e.currentTarget.value = ''; }}/><ImagePlus className="h-5 w-5 text-blue-600"/><span className="sr-only">Share photo or video</span></label><input value={draft} onChange={e => setDraft(e.target.value)} placeholder="Write a message" aria-label="Message" className="min-w-0 min-h-10 flex-1 rounded-xl border border-black/10 bg-transparent px-3 text-sm outline-none focus:border-blue-500 dark:border-white/10"/><button type="submit" disabled={busy || !draft.trim()} aria-label="Send message" className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-blue-600 text-white disabled:opacity-50"><Send className="h-4 w-4"/></button></form></section>;
}
function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) { return <div className="fixed inset-0 z-50 grid place-items-center bg-black/55 p-4" onClick={onClose}><section role="dialog" aria-modal="true" aria-labelledby="chat-modal-title" className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-3xl bg-white p-5 shadow-xl dark:bg-[#15181e]" onClick={e => e.stopPropagation()}><div className="flex items-center justify-between"><h2 id="chat-modal-title" className="text-lg font-bold">{title}</h2><button type="button" onClick={onClose} aria-label="Close" className="grid h-9 w-9 place-items-center rounded-full hover:bg-black/5 dark:hover:bg-white/5"><X className="h-5 w-5"/></button></div>{children}</section></div>; }
function Empty({ title, text, children }: { title: string; text: string; children?: React.ReactNode }) { return <div className="rounded-2xl border border-dashed border-black/15 bg-white p-8 text-center dark:border-white/15 dark:bg-[#15181e]"><MessageCircle className="mx-auto h-7 w-7 text-blue-600"/><h2 className="mt-3 font-bold">{title}</h2><p className="mx-auto mt-1 max-w-sm text-sm opacity-60">{text}</p>{children && <div className="mt-4">{children}</div>}</div>; }
function timeLabel(timestamp: number) { if (!timestamp) return ''; const date = new Date(timestamp); const today = new Date(); return date.toDateString() === today.toDateString() ? date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : date.toLocaleDateString([], { month: 'short', day: 'numeric' }); }
