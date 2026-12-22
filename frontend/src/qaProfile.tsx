import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ConvexProviderWithAuth } from 'convex/react';
import { getFunctionName } from 'convex/server';
import { ProfileView } from './components/ProfileView';
import { HistoryView } from './components/HistoryView';
import { ThemeMode, TimeFormatPreference } from './types/ticket';
import avatar from './assets/images/profile_avatar_user_1797503799438.jpg';
import './index.css';
import momentImage from './assets/images/event_culture_party_1797503800217.jpg';
const originalFetch=window.fetch.bind(window);
window.fetch=(input,init)=>String(input).includes('/event-media?')?originalFetch(momentImage):originalFetch(input,init);

const profile={id:'qa',name:'Alex Morgan',email:'alex@example.com',avatarUrl:avatar};
const tickets=[{id:'qa-ticket',eventName:'Lagos Culture Party',eventDate:'2025-06-14',eventTime:'19:30',venue:'Federal Palace Ballroom',city:'Lagos',ticketType:'General admission',ticketHolder:'Alex Morgan',bookingReference:'QA',attended:true,createdAt:new Date().toISOString(),updatedAt:new Date().toISOString()}];
const data={events:[{ticketId:'qa-ticket',eventId:'qa-event',name:'Lagos Culture Party',date:'2025-06-14',venue:'Federal Palace Ballroom',admittedAt:Date.now()-86400000}],moments:[{id:'qa-moment',eventId:'qa-event',storageId:'qa-media',caption:'A memory from the evening',createdAt:Date.now()-86400000,eventName:'Lagos Culture Party'}],interactions:[]};
const client={
  setAuth:(_fetch:unknown,cb:(ok:boolean)=>void)=>cb(true),clearAuth:()=>{},
  watchQuery:(ref:any)=>({localQueryResult:()=>getFunctionName(ref)==='admin:access'?{isSuperAdmin:true,needsVerification:false}:getFunctionName(ref)==='activityCentre:centre'?data:getFunctionName(ref)==='eventExperience:privacy'?{visible:false,interests:[]}:getFunctionName(ref)==='eventReminders:getPreferences'?{dayBefore:true,eventDay:true}:[],onUpdate:()=>()=>{}}),
  mutation:async()=>{},action:async()=>{}
};
const useAuth=()=>({isLoading:false,isAuthenticated:true,fetchAccessToken:async()=> 'qa'});
function QA(){
  const [page,setPage]=useState('Profile'),[theme,setTheme]=useState(ThemeMode.Light);
  const props={profile,settingsPage:page==='Settings',onOpenSettings:()=>setPage('Settings'),onOpenProfile:()=>setPage('Profile'),onOpenActivity:()=>setPage('History'),theme,displayPreferences:{timeFormat:TimeFormatPreference.TwelveHour},totalTickets:1,upcomingTickets:0,attendedTickets:1,onChangeTheme:setTheme,onChangeDisplayPreferences:()=>{},onUpdateProfile:()=>({ok:true}),onLogout:()=>{},onDeleteAccount:()=>{},onRestoreSamples:()=>{},onOpenAdmin:()=>{},onAvatarChange:()=>{}};
  return <main className="max-w-4xl mx-auto p-4 sm:p-8">
    <nav aria-label="QA pages" className="mb-6 flex flex-wrap gap-2 border-b border-black/10 pb-3">{['Profile','Settings','History','Moments'].map(p=><button key={p} onClick={()=>setPage(p)} className="rounded-lg border border-black/15 px-3 py-2 text-sm">{p}</button>)}</nav>
    {page==='History'||page==='Moments'?<HistoryView key={page} tickets={tickets} initialTab={page} onSelectTicket={()=>{}} onToggleAttended={()=>{}}/>:<ProfileView {...props}/>}
  </main>
}
createRoot(document.getElementById('root')!).render(<ConvexProviderWithAuth client={client as any} useAuth={useAuth}><QA/></ConvexProviderWithAuth>);
