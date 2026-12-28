import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useConvexAuth, useMutation, useQuery } from 'convex/react';
import { makeFunctionReference } from 'convex/server';
import { getCloudTicketFile, migrationKey, removeCloudTicket, saveCloudTicket, walletListRef } from './services/cloudWallet';
import { createSampleTickets } from './data/sampleTickets';
import { X } from 'lucide-react';
import {
  DisplayPreferences,
  NavSection,
  ThemeMode,
  Ticket,
  TimeFormatPreference,
  UserProfile,
} from './types/ticket';
import {
  loadDisplayPreferences,
  loadTheme,
  loadTickets,
  restoreSampleTickets,
  saveDisplayPreferences,
  saveTheme,
  saveTickets,
} from './services/walletStorage';
import { userToProfile } from './firebase/authService';
import {
  AuthResult,
  clearActiveSession,
  changeAccountPassword,
  continueWithGooglePlaceholder,
  deleteAccountAndData,
  getActiveProfile,
  hasPasswordConfigured,
  isValidEmail,
  onAuthStateChange,
  registerAccount,
  signInDemoAccount,
  signInWithEmail,
  updateAccountProfile,
} from './services/authService';
import { isPastEvent, isUpcomingEvent } from './utils/dateUtils';
import { LandingPage } from './components/landing/LandingPage';
import { LegalPlaceholderPage } from './components/landing/LegalPlaceholderPage';
import { SignInPage } from './components/auth/SignInPage';
import { SignUpPage } from './components/auth/SignUpPage';
import { ForgotPasswordPage } from './components/auth/ForgotPasswordPage';
import { Navigation } from './components/Navigation';
import { ChatPage } from './components/ChatPage';
import { TicketsHome } from './components/TicketsHome';
import { TicketsPlay } from './components/events/TicketsPlay';
import { WalletHeaderActions } from './components/WalletHeaderActions';
import { NotificationInbox } from './components/NotificationInbox';
import { CirclesPage } from './components/CirclesPage';
import { ProfileView } from './components/ProfileView';
import { ImportTicketModal } from './components/ImportTicketModal';
import { TicketDetailsModal } from './components/TicketDetailsModal';
import { ShowTicketModal } from './components/ShowTicketModal';
import { OriginalFileModal } from './components/OriginalFileModal';
import { LogoutConfirmDialog } from './components/LogoutConfirmDialog';
import { SecureAdminConsole } from './components/admin/SecureAdminConsole';
import { WhatsNew } from './components/WhatsNew';
import { primaryDestinationForPath } from './utils/navigation';

type AppPath = '/' | '/signin' | '/signup' | '/forgot-password' | '/chat' | '/wallet' | '/wallet/play' | '/wallet/inbox' | '/circles' | '/profile' | '/activity' | '/settings' | '/admin' | '/privacy' | '/terms';

export default function App() {
  const { isAuthenticated } = useConvexAuth();
  useEffect(() => {
    document.documentElement.dataset.textSize = localStorage.getItem("tocket_text_size") || "normal";
    document.documentElement.dataset.reducedMotion = localStorage.getItem("tocket_reduced_motion") || "false";
  }, []);
  const storedAvatar = useQuery(makeFunctionReference<"query">("avatars:get"), isAuthenticated ? {} : 'skip') as string | null | undefined;
  const [route, setRoute] = useState<AppRoute>(() => resolveRouteFromPathname(window.location.pathname));
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const trackAccount = useMutation(makeFunctionReference<"mutation">("admin:trackAccount"));
  const configureNotifications = useMutation(makeFunctionReference<"mutation">("notifications:configure"));
  useEffect(() => {
    if (isAuthenticated) void configureNotifications({zone:Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'}).catch(() => {});
  }, [isAuthenticated, configureNotifications]);
  useEffect(() => {
    if (isAuthenticated && profile?.id) void trackAccount({}).catch(() => {});
  }, [isAuthenticated, profile?.id, trackAccount]);
  useEffect(() => {
    if (storedAvatar) setProfile(current => current && current.avatarUrl !== storedAvatar ? { ...current, avatarUrl: storedAvatar } : current);
  }, [storedAvatar, profile?.id]);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const cloudWallet = useQuery(walletListRef, isAuthenticated && profile?.id ? {} : 'skip') as { subject: string; tickets: Ticket[] } | null | undefined;
  const [readyOwner, setReadyOwner] = useState<string | null>(null);
  const [syncError, setSyncError] = useState('');
  const [migrationAttempt, setMigrationAttempt] = useState(0);
  const migrating = useRef<string | null>(null);
  const [filePreview, setFilePreview] = useState<{ ticketId: string; storageId: string; url: string } | null>(null);
  useEffect(() => {
    if (!profile?.id) {
      migrating.current = null;
      setReadyOwner(null);
      setSyncError('');
      return;
    }
    const owner = profile.id;
    if (!isAuthenticated || cloudWallet?.subject !== owner || migrating.current === owner) return;
    migrating.current = owner;
    const migrate = async () => {
      if (!localStorage.getItem(migrationKey(owner))) {
        const local = loadTickets(owner, false);
        for (const ticket of local) await saveCloudTicket(owner, ticket, true);
        localStorage.setItem(migrationKey(owner), 'true');
      }
    };
    void migrate().then(() => {
      if (migrating.current === owner) { setReadyOwner(owner); setSyncError(''); }
    }).catch(() => {
      if (migrating.current === owner) {
        migrating.current = null;
        setSyncError('Some tickets could not be synced. Your original browser copies are still here.');
      }
    });
  }, [profile?.id, isAuthenticated, cloudWallet, migrationAttempt]);
  useEffect(() => {
    if (profile?.id && readyOwner === profile.id && cloudWallet?.subject === profile.id) {
      setTickets(cloudWallet.tickets);
    }
  }, [cloudWallet, readyOwner, profile?.id]);
  const [authInitialized, setAuthInitialized] = useState(false);
  const [theme, setTheme] = useState<ThemeMode>(() => loadTheme());
  const [displayPreferences, setDisplayPreferences] = useState<DisplayPreferences>(() => loadDisplayPreferences());
  const [activeSection, setActiveSection] = useState<NavSection>(() => sectionFromPath(window.location.pathname));
  const [navDrawerOpen, setNavDrawerOpen] = useState(false);
  const [chatConversationOpen, setChatConversationOpen] = useState(false);
  const [signInPrefillEmail, setSignInPrefillEmail] = useState('');

  const [isImportOpen, setIsImportOpen] = useState(false);
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);
  const [detailsInitialMode, setDetailsInitialMode] = useState<'view' | 'edit'>('view');
  const [isShowTicketOpen, setIsShowTicketOpen] = useState(false);
  const [isOriginalFileOpen, setIsOriginalFileOpen] = useState(false);
  const [isLogoutDialogOpen, setIsLogoutDialogOpen] = useState(false);

  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const navigateTo = useCallback((path: AppPath, replace = false) => {
    const nextRoute = resolveRouteFromPathname(path);
    if (window.location.pathname !== path) {
      if (replace) window.history.replaceState({}, '', path);
      else window.history.pushState({}, '', path);
    }
    setRoute(nextRoute);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  useEffect(() => {
    const handlePopState = () => {
      const nextRoute = resolveRouteFromPathname(window.location.pathname);
      setRoute(nextRoute);
      if (nextRoute === 'wallet') setActiveSection(sectionFromPath(window.location.pathname));
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    if (profile && authInitialized) {
      const pending=sessionStorage.getItem('tocket_return_path');
      if(pending && (/^\/(i|experience)\/[a-z0-9]+$/.test(pending) || /^\/wrapped\?ticket=[a-zA-Z0-9%_.~:-]+$/.test(pending) || /^\/experience\/[a-z0-9]+\/results\?wrapped=1$/.test(pending))){sessionStorage.removeItem('tocket_return_path');window.location.replace(pending);return;}
    }
    if (authInitialized && !profile && (route === 'wallet' || route === 'activity' || route === 'profile' || route === 'settings')) navigateTo('/signin', true);
    if (authInitialized && profile && route === 'landing') navigateTo('/chat', true);
  }, [profile, route, navigateTo, authInitialized]);

  useEffect(() => {
    applyRouteSeo(route);
  }, [route]);

  useEffect(() => {
    const root = document.documentElement;
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => root.classList.toggle('dark', theme === ThemeMode.Dark || (theme === ThemeMode.System && media.matches));
    apply();
    if (theme === ThemeMode.System) media.addEventListener('change', apply);
    saveTheme(theme);
    return () => media.removeEventListener('change', apply);
  }, [theme]);

  useEffect(() => {
    saveDisplayPreferences(displayPreferences);
  }, [displayPreferences]);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 4500);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  // Keep user signed in across page reloads via Firebase Auth persistence
  useEffect(() => {
    const unsubscribe = onAuthStateChange((user) => {
      if (user) {
        const profile = userToProfile(user);
        setProfile(profile);
        const tickets = loadTickets(profile.id, Boolean(profile.isDemoAccount));
        setTickets(tickets);
      } else {
        setProfile(null);
        setTickets([]);
      }
      setAuthInitialized(true);
    });
    return () => unsubscribe();
  }, []);

  const use24HourTime = displayPreferences.timeFormat === TimeFormatPreference.TwentyFourHour;

  const selectedBase = useMemo(() => tickets.find((t) => t.id === selectedTicketId) ?? null, [tickets, selectedTicketId]);
  useEffect(() => {
    const storageId = selectedBase?.originalFile?.storageId;
    if (!profile?.id || !selectedBase || !storageId || selectedBase.originalFile?.dataUrl) return;
    const controller = new AbortController();
    let url: string | undefined;
    void getCloudTicketFile(profile.id, storageId, controller.signal).then(blob => {
      if (controller.signal.aborted) return;
      url = URL.createObjectURL(blob);
      setFilePreview({ ticketId: selectedBase.id, storageId, url });
    }).catch(() => {
      if (!controller.signal.aborted) setToastMessage('Could not load the ticket file. Please reopen it to retry.');
    });
    return () => { controller.abort(); if (url) URL.revokeObjectURL(url); };
  }, [profile?.id, selectedBase?.id, selectedBase?.originalFile?.storageId, selectedBase?.originalFile?.dataUrl]);
  const selectedTicket = useMemo(() => {
    if (!selectedBase?.originalFile || filePreview?.ticketId !== selectedBase.id ||
      filePreview.storageId !== selectedBase.originalFile.storageId) return selectedBase;
    return { ...selectedBase, originalFile: { ...selectedBase.originalFile, dataUrl: filePreview.url } };
  }, [selectedBase, filePreview]);

  const upcomingCount = useMemo(() => tickets.filter((t) => isUpcomingEvent(t.eventDate)).length, [tickets]);
  const attendedCount = useMemo(() => tickets.filter((t) => t.attended).length, [tickets]);

  const persistTickets = (nextTickets: Ticket[], successToast?: string) => {
    if (!profile) return;
    if (readyOwner !== profile.id) {
      setToastMessage('Your wallet is still syncing. Please try again shortly.');
      return;
    }
    const owner = profile.id;
    const previous = tickets;
    const changed = nextTickets.filter(t => JSON.stringify(t) !== JSON.stringify(previous.find(p => p.id === t.id)));
    const removed = previous.filter(t => !nextTickets.some(n => n.id === t.id));
    setTickets(nextTickets);
    void (async () => {
      for (const ticket of changed) await saveCloudTicket(owner, ticket);
      for (const ticket of removed) await removeCloudTicket(owner, ticket.id);
    })().then(() => {
      if (successToast) setToastMessage(successToast);
    }).catch(() => {
      if (changed.some(t => !previous.some(p => p.id === t.id))) {
        const backup = saveTickets(owner, nextTickets);
        if (backup.ok) {
          localStorage.removeItem(migrationKey(owner));
          setToastMessage('Sync failed. A browser copy is saved; reload to retry importing it.');
          return;
        }
      }
      setTickets(previous);
      setToastMessage('Could not sync your ticket. Please try again.');
    });
  };

  const handleSaveNewTicket = (newTicket: Ticket) => {
    if (!profile || readyOwner !== profile.id) {
      setToastMessage('Your wallet is still syncing. Please try again shortly.');
      return;
    }
    const nextTickets = [newTicket, ...tickets];
    persistTickets(nextTickets, `"${newTicket.eventName}" saved to your pocket.`);
    setIsImportOpen(false);
    const nextSection = isPastEvent(newTicket.eventDate) ? NavSection.Inbox : NavSection.Tickets;
    setActiveSection(nextSection);
    if (nextSection === NavSection.Inbox) navigateTo('/wallet/inbox');
    else navigateTo('/wallet');
  };

  const handleUpdateTicket = (updated: Ticket) => {
    const nextTickets = tickets.map((t) => (t.id === updated.id ? updated : t));
    persistTickets(nextTickets, 'Ticket details updated.');
  };

  const handleDeleteTicket = (ticketId: string) => {
    const target = tickets.find((t) => t.id === ticketId);
    const nextTickets = tickets.filter((t) => t.id !== ticketId);
    persistTickets(nextTickets, target ? `"${target.eventName}" removed from wallet.` : 'Ticket removed.');
    setSelectedTicketId(null);
    setIsShowTicketOpen(false);
    setIsOriginalFileOpen(false);
  };

  const handleUpdateProfile = async (updates: { name: string; email: string }): Promise<AuthResult> => {
    if (!profile) return { ok: false, error: 'No active account.' };
    const result = await updateAccountProfile(profile.id, updates);
    if (result.ok && result.profile) { setProfile(result.profile); setToastMessage('Profile updated.'); }
    return result;
  };

  const handleAuthSuccess = useCallback((nextProfile: UserProfile) => {
    setProfile(nextProfile);
    setTickets(loadTickets(nextProfile.id, Boolean(nextProfile.isDemoAccount)));
    setSelectedTicketId(null);
    setIsImportOpen(false);
    setIsShowTicketOpen(false);
    setIsOriginalFileOpen(false);
    setSignInPrefillEmail('');
    setActiveSection(NavSection.Chat);
    navigateTo('/chat');
  }, [navigateTo]);

  const handleLogout = useCallback(() => {
    clearActiveSession();
    setProfile(null);
    setTickets([]);
    setSelectedTicketId(null);
    setIsImportOpen(false);
    setIsShowTicketOpen(false);
    setIsOriginalFileOpen(false);
    setActiveSection(NavSection.Tickets);
    navigateTo('/');
    setToastMessage('You have been signed out.');
  }, [navigateTo]);

  const handleDeleteAccount = useCallback(async () => {
    if (!profile) return;
    await deleteAccountAndData(profile.id);
    setProfile(null);
    setTickets([]);
    setSelectedTicketId(null);
    setIsImportOpen(false);
    setIsShowTicketOpen(false);
    setIsOriginalFileOpen(false);
    setActiveSection(NavSection.Tickets);
    navigateTo('/');
    setToastMessage('Account and tickets deleted.');
  }, [profile, navigateTo]);

  const handleRestoreSamples = () => {
    if (!profile) return;
    const samples = createSampleTickets().filter(sample => !tickets.some(t => t.id === sample.id));
    persistTickets([...tickets, ...samples], 'Sample events loaded into your wallet.');
  };

  const handleOpenTicketDetails = (ticket: Ticket) => {
    setSelectedTicketId(ticket.id);
    setDetailsInitialMode('view');
    setIsShowTicketOpen(false);
    setIsOriginalFileOpen(false);
  };

  const handleAttachFileFromViewer = () => {
    setIsShowTicketOpen(false);
    setIsOriginalFileOpen(false);
    setDetailsInitialMode('edit');
  };

  const handleWalletNav = (section: NavSection) => {
    setActiveSection(section);
    if (section === NavSection.Chat) { setChatConversationOpen(false); navigateTo('/chat'); }
    else if (section === NavSection.Profile) navigateTo('/profile');
    else if (section === NavSection.Play) navigateTo('/wallet/play');
    else if (section === NavSection.Circles) navigateTo('/circles');
    else if (section === NavSection.Activity) { setActiveSection(NavSection.Inbox); navigateTo('/wallet/inbox'); }
    else if (section === NavSection.Inbox) navigateTo('/wallet/inbox');
    else navigateTo('/wallet');
  };

  const toastBanner = toastMessage ? (
    <div role="status" aria-live="polite" className="fixed bottom-20 md:bottom-6 right-4 left-4 sm:left-auto sm:max-w-sm z-50 flex items-center justify-between gap-3 rounded-2xl border border-black/[0.08] dark:border-white/[0.12] bg-[#0A0A0B] dark:bg-[#1E222D] px-4 py-3 text-xs font-medium text-white shadow-lg animate-fade-slide-up">
      <span>{toastMessage}</span>
      <button type="button" onClick={() => setToastMessage(null)} aria-label="Dismiss notification" className="min-h-[32px] min-w-[32px] flex items-center justify-center rounded-lg text-white/70 hover:text-white cursor-pointer"><X className="h-3.5 w-3.5" aria-hidden="true" /></button>
    </div>
  ) : null;

  if (route === 'admin') {
    return <SecureAdminConsole onNavigateHome={() => navigateTo('/profile')} />;
  }

  if (route === 'landing') {
    return (
      <>
        <LandingPage
          onGetStarted={() => navigateTo('/signup')}
          onSignIn={() => navigateTo('/signin')}
          onNavigateRoute={navigateTo}
        />
        {toastBanner}
      </>
    );
  }

  if (route === 'privacy' || route === 'terms') {
    return (
      <>
        <LegalPlaceholderPage
          type={route}
          onNavigateHome={() => navigateTo('/')}
          onGetStarted={() => navigateTo('/signup')}
          onSignIn={() => navigateTo('/signin')}
          onNavigateRoute={navigateTo}
        />
        {toastBanner}
      </>
    );
  }

  if (route === 'signin' || (!profile && (route === 'wallet' || route === 'activity' || route === 'profile' || route === 'settings'))) {
    return (
      <>
        <SignInPage
          key={signInPrefillEmail || 'signin-default'}
          activeProfile={profile}
          initialEmail={signInPrefillEmail}
          onSuccess={handleAuthSuccess}
          onNavigateHome={() => navigateTo('/')}
          onNavigateSignUp={() => navigateTo('/signup')}
          onNavigateForgotPassword={() => navigateTo('/forgot-password')}
          onOpenWallet={() => { setActiveSection(NavSection.Tickets); navigateTo('/wallet'); }}
        />
        {toastBanner}
      </>
    );
  }

  if (route === 'signup') {
    return (
      <>
        <SignUpPage
          onSuccess={handleAuthSuccess}
          onNavigateHome={() => navigateTo('/')}
          onNavigateSignIn={() => navigateTo('/signin')}
          onNavigateRoute={navigateTo}
        />
        {toastBanner}
      </>
    );
  }

  if (route === 'forgot-password') {
    return (
      <>
        <ForgotPasswordPage
          onNavigateHome={() => navigateTo('/')}
          onNavigateSignIn={(prefill) => { setSignInPrefillEmail(prefill ?? ''); navigateTo('/signin'); }}
          onNavigateSignUp={() => navigateTo('/signup')}
        />
        {toastBanner}
      </>
    );
  }

  if (!profile) return null;

  const path = window.location.pathname.replace(/\/+$/, '') || '/';
  const effectiveSection = route === 'activity' ? NavSection.Inbox : (path === '/wallet/inbox' || path === '/history') ? NavSection.Inbox : path === '/circles' ? NavSection.Chat : (route === 'profile' || route === 'settings') ? activeSection : activeSection;
  const isChatPage = effectiveSection === NavSection.Chat && path !== '/circles';
  const isMobileChatConversation = isChatPage && chatConversationOpen;

  return (
    <div className="min-h-screen overflow-x-clip bg-[#FAFAFA] dark:bg-[#0A0B0E] text-[#0A0A0B] dark:text-[#F5F6F8] flex flex-col md:flex-row">
      <WhatsNew accountId={profile.id}/>
      <Navigation
        activeSection={effectiveSection}
        onNavigate={handleWalletNav}
        onOpenAddTicket={() => setIsImportOpen(true)}
        onRequestLogout={() => setIsLogoutDialogOpen(true)}
        profile={profile}
        upcomingCount={upcomingCount}
        drawerOpen={navDrawerOpen}
        hideMobileNavigation={isMobileChatConversation}
        onCloseDrawer={() => setNavDrawerOpen(false)}
      />

      <main className={isChatPage ? (isMobileChatConversation ? 'h-dvh min-w-0 flex-1 overflow-hidden p-0' : 'h-[calc(100dvh-4rem-env(safe-area-inset-bottom))] min-w-0 flex-1 overflow-hidden p-0 md:h-dvh') : 'flex-1 min-w-0 px-4 pt-5 pb-[calc(6rem+env(safe-area-inset-bottom))] sm:px-8 sm:pt-8 md:px-10 md:py-10'}>
        <div className={isChatPage ? 'h-full min-h-0 w-full' : 'mx-auto max-w-5xl'}>
          {!isChatPage && <WalletHeaderActions hideInbox={effectiveSection===NavSection.Inbox} sidebarAccount={effectiveSection===NavSection.Tickets||effectiveSection===NavSection.Play||effectiveSection===NavSection.Inbox} profile={profile} onInbox={()=>handleWalletNav(NavSection.Inbox)} onProfile={()=>handleWalletNav(NavSection.Profile)} onSettings={section=>{navigateTo('/settings');if(section)window.location.hash=section;}} onLogout={()=>setIsLogoutDialogOpen(true)}/>}
          {syncError && <div role="alert" className="mb-4 rounded-xl bg-amber-100 p-4 text-sm text-amber-900">
            {syncError} <button className="ml-2 font-semibold underline" onClick={() => setMigrationAttempt(n => n + 1)}>Retry sync</button>
          </div>}
          {effectiveSection === NavSection.Tickets && (
            <TicketsHome
              tickets={tickets}
              use24HourTime={use24HourTime}
              onSelectTicket={handleOpenTicketDetails}
              onOpenAddTicket={() => setIsImportOpen(true)}
            />
          )}

          {effectiveSection === NavSection.Inbox && <NotificationInbox onOpenTicket={id=>{const ticket=tickets.find(t=>t.id===id);if(!ticket)return false;handleOpenTicketDetails(ticket);return true;}} />}
          {effectiveSection === NavSection.Chat && path === '/circles' && <CirclesPage/>}
            {effectiveSection === NavSection.Chat && path !== '/circles' && <ChatPage onConversationStateChange={setChatConversationOpen}/>}
          {effectiveSection === NavSection.Play && <TicketsPlay onOpenTicket={id=>{const ticket=tickets.find(t=>t.id===id);if(ticket)handleOpenTicketDetails(ticket)}}/>}
          {effectiveSection === NavSection.Profile && (
            <ProfileView
              profile={profile}
              settingsPage={route === 'settings'}
              onOpenSettings={() => navigateTo('/settings')}
              onOpenProfile={() => navigateTo('/profile')}
              onOpenActivity={() => { setActiveSection(NavSection.Inbox); navigateTo('/wallet/inbox'); }}
              theme={theme}
              displayPreferences={displayPreferences}
              totalTickets={tickets.length}
              upcomingTickets={upcomingCount}
              attendedTickets={attendedCount}
              onChangeTheme={setTheme}
              onChangeDisplayPreferences={setDisplayPreferences}
              onUpdateProfile={handleUpdateProfile}
              onLogout={handleLogout}
              onDeleteAccount={() => void handleDeleteAccount()}
              onRestoreSamples={handleRestoreSamples}
                onOpenAdmin={() => navigateTo('/admin')}
                onAvatarChange={avatarUrl => setProfile(current => current ? { ...current, avatarUrl } : current)}
              onReturnHome={() => navigateTo('/')}
            />
          )}
        </div>
      </main>

      {isImportOpen && (
        <ImportTicketModal defaultHolderName={profile.name} onClose={() => setIsImportOpen(false)} onSaveTicket={handleSaveNewTicket} />
      )}

      {selectedTicket && !isShowTicketOpen && !isOriginalFileOpen && (
        <TicketDetailsModal
          key={`${selectedTicket.id}-${detailsInitialMode}`}
          ticket={selectedTicket}
          initialMode={detailsInitialMode}
          use24HourTime={use24HourTime}
          onClose={() => { setSelectedTicketId(null); setDetailsInitialMode('view'); }}
          onShowTicket={() => setIsShowTicketOpen(true)}
          onViewOriginal={() => setIsOriginalFileOpen(true)}
          onUpdateTicket={handleUpdateTicket}
          onDeleteTicket={handleDeleteTicket}
        />
      )}

      {selectedTicket && isShowTicketOpen && (
        <ShowTicketModal
          ticket={selectedTicket}
          use24HourTime={use24HourTime}
          onClose={() => setIsShowTicketOpen(false)}
          onViewOriginal={() => { setIsShowTicketOpen(false); setIsOriginalFileOpen(true); }}
          onAttachFile={handleAttachFileFromViewer}
        />
      )}

      {selectedTicket && isOriginalFileOpen && (
        <OriginalFileModal ticket={selectedTicket} onClose={() => setIsOriginalFileOpen(false)} onAttachFile={handleAttachFileFromViewer} />
      )}

      {isLogoutDialogOpen && (
        <LogoutConfirmDialog profileName={profile.name} onCancel={() => setIsLogoutDialogOpen(false)} onConfirm={() => { setIsLogoutDialogOpen(false); handleLogout(); }} />
      )}

      {toastBanner}
    </div>
  );
}

type AppRoute = 'landing' | 'signin' | 'signup' | 'forgot-password' | 'wallet' | 'profile' | 'activity' | 'settings' | 'admin' | 'privacy' | 'terms';

function sectionFromPath(pathname: string): NavSection {
  const path = pathname.replace(/\/+$/, '') || '/';
  if (path === '/wallet/inbox' || path === '/activity' || path === '/history') return NavSection.Inbox;
  const destination = primaryDestinationForPath(path);
  return destination === 'chat' ? NavSection.Chat : destination === 'play' ? NavSection.Play : NavSection.Tickets;
}

function resolveRouteFromPathname(pathname: string): AppRoute {
  const clean = pathname.replace(/\/+$/, '') || '/';
  if (clean === '/signin') return 'signin';
  if (clean === '/signup') return 'signup';
  if (clean === '/forgot-password') return 'forgot-password';
  if (clean === '/chat' || clean === '/wallet' || clean === '/wallet/play' || clean === '/wallet/inbox' || clean === '/circles' || clean === '/activity' || clean === '/history' || clean === '/app') return 'wallet';
  if (clean === '/profile') return 'profile';
  if (clean === '/settings') return 'settings';
  if (clean === '/admin' || clean.startsWith('/admin/')) return 'admin';
  if (clean === '/privacy') return 'privacy';
  if (clean === '/terms') return 'terms';
  return 'landing';
}

function applyRouteSeo(route: AppRoute): void {
  const meta: Record<AppRoute, { title: string; description: string; robots: string }> = {
    landing: { title: 'tocket — Every ticket. One pocket.', description: 'Your personal space for tickets, passes and event memories.', robots: 'index, follow' },
    signin: { title: 'Sign In — tocket', description: 'Sign in to access your tocket digital ticket wallet.', robots: 'index, follow' },
    signup: { title: 'Create Account — tocket', description: 'Create your personal tocket account.', robots: 'index, follow' },
    'forgot-password': { title: 'Forgot Password — tocket', description: 'Reset your tocket account password.', robots: 'noindex, follow' },
    wallet: { title: 'Your Pocket — tocket', description: 'Manage your saved event tickets.', robots: 'noindex, nofollow' },
    activity: { title: 'Activity — tocket', description: 'Your event history and shared memories.', robots: 'noindex, nofollow' },
    settings: { title: 'Settings — tocket', description: 'Manage account settings.', robots: 'noindex, nofollow' },
    profile: { title: 'Profile & Settings — tocket', description: 'Manage your tocket profile.', robots: 'noindex, nofollow' },
    admin: { title: 'Admin Console — tocket Admin', description: 'tocket platform administration console.', robots: 'noindex, nofollow' },
    privacy: { title: 'Privacy Policy — tocket', description: 'tocket privacy policy.', robots: 'index, follow' },
    terms: { title: 'Terms of Service — tocket', description: 'tocket terms of service.', robots: 'index, follow' },
  };

  const m = meta[route];
  document.title = m.title;
  const descEl = document.querySelector('meta[name="description"]');
  if (descEl) descEl.setAttribute('content', m.description);
  const robotsEl = document.querySelector('meta[name="robots"]');
  if (robotsEl) robotsEl.setAttribute('content', m.robots);
}
