import { useCallback, useEffect, useMemo, useState } from 'react';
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
  syncCreateTicketToServer,
  syncDeleteTicketOnServer,
  syncFetchTicketsFromServer,
  syncUpdateTicketToServer,
} from './services/walletStorage';
import {
  AuthResult,
  clearActiveSession,
  deleteAccountAndData,
  getActiveProfile,
  refreshDemoSessionIfNeeded,
  updateAccountProfile,
} from './services/authService';
import { isPastEvent, isUpcomingEvent } from './utils/dateUtils';
import { AppRoute, applyRouteSeo, resolveRouteFromPathname } from './utils/seo';
import { LandingPage } from './components/landing/LandingPage';
import { LegalPlaceholderPage } from './components/landing/LegalPlaceholderPage';
import { SignInPage } from './components/auth/SignInPage';
import { SignUpPage } from './components/auth/SignUpPage';
import { ForgotPasswordPage } from './components/auth/ForgotPasswordPage';
import { Navigation } from './components/Navigation';
import { TicketsHome } from './components/TicketsHome';
import { HistoryView } from './components/HistoryView';
import { ProfileView } from './components/ProfileView';
import { ImportTicketModal } from './components/ImportTicketModal';
import { TicketDetailsModal } from './components/TicketDetailsModal';
import { ShowTicketModal } from './components/ShowTicketModal';
import { OriginalFileModal } from './components/OriginalFileModal';
import { LogoutConfirmDialog } from './components/LogoutConfirmDialog';
import { AdminConsole } from './components/admin/AdminShell';

type AppPath =
  | '/'
  | '/signin'
  | '/signup'
  | '/forgot-password'
  | '/wallet'
  | '/profile'
  | '/admin'
  | '/privacy'
  | '/terms';

export default function App() {
  const [route, setRoute] = useState<AppRoute>(() =>
    resolveRouteFromPathname(window.location.pathname)
  );
  const [profile, setProfile] = useState<UserProfile | null>(() => getActiveProfile());
  const [tickets, setTickets] = useState<Ticket[]>(() => {
    const active = getActiveProfile();
    return active ? loadTickets(active.id, Boolean(active.isDemoAccount)) : [];
  });
  const [theme, setTheme] = useState<ThemeMode>(() => loadTheme());
  const [displayPreferences, setDisplayPreferences] = useState<DisplayPreferences>(() =>
    loadDisplayPreferences()
  );
  const [activeSection, setActiveSection] = useState<NavSection>(() =>
    resolveRouteFromPathname(window.location.pathname) === 'profile'
      ? NavSection.Profile
      : NavSection.Tickets
  );
  const [signInPrefillEmail, setSignInPrefillEmail] = useState('');

  // Modal & detail sheet state
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);
  const [detailsInitialMode, setDetailsInitialMode] = useState<'view' | 'edit'>('view');
  const [isShowTicketOpen, setIsShowTicketOpen] = useState(false);
  const [isOriginalFileOpen, setIsOriginalFileOpen] = useState(false);
  const [isLogoutDialogOpen, setIsLogoutDialogOpen] = useState(false);

  // Subtle status banner / toast
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const navigateTo = useCallback((path: AppPath, replace = false) => {
    const nextRoute = resolveRouteFromPathname(path);
    if (window.location.pathname !== path) {
      if (replace) {
        window.history.replaceState({}, '', path);
      } else {
        window.history.pushState({}, '', path);
      }
    }
    setRoute(nextRoute);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  useEffect(() => {
    const handlePopState = () => {
      const nextRoute = resolveRouteFromPathname(window.location.pathname);
      setRoute(nextRoute);
      if (nextRoute === 'profile') {
        setActiveSection(NavSection.Profile);
      } else if (nextRoute === 'wallet') {
        setActiveSection((prev) =>
          prev === NavSection.Profile ? NavSection.Tickets : prev
        );
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Guard /wallet and /profile routes when signed out
  useEffect(() => {
    if (!profile && (route === 'wallet' || route === 'profile')) {
      navigateTo('/signin', true);
    }
  }, [profile, route, navigateTo]);

  // Sync tickets with backend when an authenticated session is active
  useEffect(() => {
    if (!profile || route === 'admin') return;
    let active = true;
    void (async () => {
      const demoCheck = await refreshDemoSessionIfNeeded(profile);
      if (!active) return;
      if (!demoCheck.ok) {
        setProfile(null);
        setTickets([]);
        setToastMessage(demoCheck.suspendedError ?? 'This account has been suspended.');
        navigateTo('/signin', true);
        return;
      }

      const syncRes = await syncFetchTicketsFromServer(profile.id);
      if (!active) return;
      if (syncRes.suspendedError) {
        clearActiveSession();
        setProfile(null);
        setTickets([]);
        setToastMessage(syncRes.suspendedError);
        navigateTo('/signin', true);
        return;
      }
      if (syncRes.tickets) {
        setTickets(syncRes.tickets);
      }
    })();
    return () => {
      active = false;
    };
  }, [profile, route, navigateTo]);

  useEffect(() => {
    applyRouteSeo(route);
  }, [route]);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === ThemeMode.Dark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    saveTheme(theme);
  }, [theme]);

  useEffect(() => {
    saveDisplayPreferences(displayPreferences);
  }, [displayPreferences]);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => {
      setToastMessage(null);
    }, 4500);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  const use24HourTime =
    displayPreferences.timeFormat === TimeFormatPreference.TwentyFourHour;

  const selectedTicket = useMemo(
    () => tickets.find((t) => t.id === selectedTicketId) ?? null,
    [tickets, selectedTicketId]
  );

  const upcomingCount = useMemo(
    () => tickets.filter((t) => isUpcomingEvent(t.eventDate)).length,
    [tickets]
  );

  const pastCount = useMemo(
    () => tickets.filter((t) => isPastEvent(t.eventDate)).length,
    [tickets]
  );

  const attendedCount = useMemo(
    () => tickets.filter((t) => t.attended).length,
    [tickets]
  );

  const persistTickets = (nextTickets: Ticket[], successToast?: string) => {
    if (!profile) return;
    setTickets(nextTickets);
    const result = saveTickets(profile.id, nextTickets);
    if (result.quotaWarning) {
      setToastMessage(result.quotaWarning);
    } else if (successToast) {
      setToastMessage(successToast);
    }
  };

  const handleSaveNewTicket = (newTicket: Ticket) => {
    const nextTickets = [newTicket, ...tickets];
    persistTickets(nextTickets, `"${newTicket.eventName}" saved to your pocket.`);
    void syncCreateTicketToServer(newTicket);
    setIsImportOpen(false);
    const nextSection = isPastEvent(newTicket.eventDate)
      ? NavSection.History
      : NavSection.Tickets;
    setActiveSection(nextSection);
    if (route !== 'wallet') {
      navigateTo('/wallet');
    }
  };

  const handleUpdateTicket = (updated: Ticket) => {
    const nextTickets = tickets.map((t) => (t.id === updated.id ? updated : t));
    persistTickets(nextTickets, 'Ticket details updated.');
    void syncUpdateTicketToServer(updated);
  };

  const handleDeleteTicket = (ticketId: string) => {
    const target = tickets.find((t) => t.id === ticketId);
    const nextTickets = tickets.filter((t) => t.id !== ticketId);
    persistTickets(
      nextTickets,
      target ? `"${target.eventName}" removed from wallet.` : 'Ticket removed.'
    );
    void syncDeleteTicketOnServer(ticketId);
    setSelectedTicketId(null);
    setIsShowTicketOpen(false);
    setIsOriginalFileOpen(false);
  };

  const handleToggleAttended = (ticketId: string) => {
    let updatedTicket: Ticket | undefined;
    const nextTickets = tickets.map((t) => {
      if (t.id !== ticketId) return t;
      updatedTicket = { ...t, attended: !t.attended, updatedAt: new Date().toISOString() };
      return updatedTicket;
    });
    persistTickets(nextTickets);
    if (updatedTicket) {
      void syncUpdateTicketToServer(updatedTicket);
    }
  };

  const handleUpdateProfile = async (updates: {
    name: string;
    email: string;
  }): Promise<AuthResult> => {
    if (!profile) return { ok: false, error: 'No active account.' };
    const result = await updateAccountProfile(profile.id, updates);
    if (result.ok && result.profile) {
      setProfile(result.profile);
      setToastMessage('Profile updated.');
    }
    return result;
  };

  const handleAuthSuccess = useCallback(
    (nextProfile: UserProfile) => {
      setProfile(nextProfile);
      setTickets(loadTickets(nextProfile.id, Boolean(nextProfile.isDemoAccount)));
      void syncFetchTicketsFromServer(nextProfile.id).then((res) => {
        if (res.tickets) setTickets(res.tickets);
      });
      setSelectedTicketId(null);
      setIsImportOpen(false);
      setIsShowTicketOpen(false);
      setIsOriginalFileOpen(false);
      setSignInPrefillEmail('');
      setActiveSection(NavSection.Tickets);
      navigateTo('/wallet');
    },
    [navigateTo]
  );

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
    const samples = restoreSampleTickets(profile.id);
    setTickets(samples);
    setToastMessage('Sample events loaded into your wallet.');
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
    if (section === NavSection.Profile) {
      navigateTo('/profile');
    } else if (route !== 'wallet') {
      navigateTo('/wallet');
    }
  };

  const toastBanner = toastMessage ? (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-20 md:bottom-6 right-4 left-4 sm:left-auto sm:max-w-sm z-50 flex items-center justify-between gap-3 rounded-2xl border border-black/[0.08] dark:border-white/[0.12] bg-[#0A0A0B] dark:bg-[#1E222D] px-4 py-3 text-xs font-medium text-white shadow-lg animate-fade-slide-up"
    >
      <span>{toastMessage}</span>
      <button
        type="button"
        onClick={() => setToastMessage(null)}
        aria-label="Dismiss notification"
        className="min-h-[32px] min-w-[32px] flex items-center justify-center rounded-lg text-white/70 hover:text-white cursor-pointer"
      >
        <X className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    </div>
  ) : null;

  // Separate Protected Admin Area (/admin)
  if (route === 'admin') {
    return <AdminConsole onNavigateHome={() => navigateTo('/')} />;
  }

  // Public Homepage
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

  // Draft Legal Pages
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

  // Sign In Page (and fallback when unauthenticated on guarded routes)
  if (route === 'signin' || (!profile && (route === 'wallet' || route === 'profile'))) {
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
          onOpenWallet={() => {
            setActiveSection(NavSection.Tickets);
            navigateTo('/wallet');
          }}
        />
        {toastBanner}
      </>
    );
  }

  // Create Account Page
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

  // Forgot Password Page
  if (route === 'forgot-password') {
    return (
      <>
        <ForgotPasswordPage
          onNavigateHome={() => navigateTo('/')}
          onNavigateSignIn={(prefill) => {
            setSignInPrefillEmail(prefill ?? '');
            navigateTo('/signin');
          }}
          onNavigateSignUp={() => navigateTo('/signup')}
        />
        {toastBanner}
      </>
    );
  }

  // Authenticated Wallet & Profile Experience
  if (!profile) {
    return null;
  }

  const effectiveSection =
    route === 'profile' ? NavSection.Profile : activeSection;

  return (
    <div className="min-h-screen overflow-x-hidden bg-[#FAFAFA] dark:bg-[#0A0B0E] text-[#0A0A0B] dark:text-[#F5F6F8] flex flex-col md:flex-row">
      <Navigation
        activeSection={effectiveSection}
        onNavigate={handleWalletNav}
        onOpenAddTicket={() => setIsImportOpen(true)}
        onRequestLogout={() => setIsLogoutDialogOpen(true)}
        profile={profile}
        upcomingCount={upcomingCount}
        pastCount={pastCount}
      />

      {/* Main Content Canvas */}
      <main className="flex-1 min-w-0 px-4 pt-5 pb-24 sm:px-8 sm:pt-8 md:px-10 md:py-10">
        <div className="mx-auto max-w-5xl">
          {effectiveSection === NavSection.Tickets && (
            <TicketsHome
              tickets={tickets}
              profile={profile}
              use24HourTime={use24HourTime}
              onSelectTicket={handleOpenTicketDetails}
              onOpenAddTicket={() => setIsImportOpen(true)}
              onOpenProfile={() => handleWalletNav(NavSection.Profile)}
            />
          )}

          {effectiveSection === NavSection.History && (
            <HistoryView
              tickets={tickets}
              onSelectTicket={handleOpenTicketDetails}
              onToggleAttended={handleToggleAttended}
            />
          )}

          {effectiveSection === NavSection.Profile && (
            <ProfileView
              profile={profile}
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
              onReturnHome={() => navigateTo('/')}
            />
          )}
        </div>
      </main>

      {/* Modals */}
      {isImportOpen && (
        <ImportTicketModal
          defaultHolderName={profile.name}
          onClose={() => setIsImportOpen(false)}
          onSaveTicket={handleSaveNewTicket}
        />
      )}

      {selectedTicket && !isShowTicketOpen && !isOriginalFileOpen && (
        <TicketDetailsModal
          key={`${selectedTicket.id}-${detailsInitialMode}`}
          ticket={selectedTicket}
          initialMode={detailsInitialMode}
          use24HourTime={use24HourTime}
          onClose={() => {
            setSelectedTicketId(null);
            setDetailsInitialMode('view');
          }}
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
          onViewOriginal={() => {
            setIsShowTicketOpen(false);
            setIsOriginalFileOpen(true);
          }}
          onAttachFile={handleAttachFileFromViewer}
        />
      )}

      {selectedTicket && isOriginalFileOpen && (
        <OriginalFileModal
          ticket={selectedTicket}
          onClose={() => setIsOriginalFileOpen(false)}
          onAttachFile={handleAttachFileFromViewer}
        />
      )}

      {isLogoutDialogOpen && (
        <LogoutConfirmDialog
          profileName={profile.name}
          onCancel={() => setIsLogoutDialogOpen(false)}
          onConfirm={() => {
            setIsLogoutDialogOpen(false);
            handleLogout();
          }}
        />
      )}

      {toastBanner}
    </div>
  );
}
