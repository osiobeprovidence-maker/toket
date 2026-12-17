import { ArrowLeft } from 'lucide-react';
import { LandingNavbar } from './LandingNavbar';

interface LegalPlaceholderPageProps {
  type: 'privacy' | 'terms';
  onNavigateHome: () => void;
  onGetStarted: () => void;
  onSignIn: () => void;
  onNavigateRoute: (path: '/' | '/privacy' | '/terms') => void;
}

export function LegalPlaceholderPage({
  type,
  onNavigateHome,
  onGetStarted,
  onSignIn,
  onNavigateRoute,
}: LegalPlaceholderPageProps) {
  const isPrivacy = type === 'privacy';
  const title = isPrivacy ? 'Privacy Policy' : 'Terms of Service';
  const currentYear = new Date().getFullYear();

  return (
    <div className="min-h-screen flex flex-col bg-[#FCFCFB] dark:bg-[#0A0B0E] text-[#0A0A0B] dark:text-[#F5F6F8]">
      <LandingNavbar
        onGetStarted={onGetStarted}
        onSignIn={onSignIn}
        onNavigateHome={onNavigateHome}
      />

      <main className="flex-1 mx-auto w-full max-w-3xl px-4 sm:px-6 py-12 sm:py-20">
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            onNavigateHome();
          }}
          className="inline-flex min-h-[44px] items-center gap-2 text-sm font-medium text-[#646870] dark:text-[#9499A6] hover:text-[#0A0A0B] dark:hover:text-[#F5F6F8] transition-colors"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to home</span>
        </a>

        <h1 className="font-display mt-4 text-3xl sm:text-4xl font-bold tracking-tight">
          {title}
        </h1>
        <p className="mt-2 text-sm font-medium text-[#1A56DB] dark:text-[#60A5FA]">
          Draft placeholder — formal legal text pending publication
        </p>

        <div className="mt-8 rounded-2xl border border-black/[0.08] dark:border-white/[0.1] bg-white dark:bg-[#14171E] p-6 sm:p-8 space-y-4 text-sm leading-relaxed text-[#646870] dark:text-[#9499A6]">
          <p>
            This route is a placeholder for the official tocket {title.toLowerCase()}. Final
            legal terms have not yet been published for this prototype.
          </p>
          <p>
            {isPrivacy
              ? 'In the current prototype, ticket records, uploaded file previews, and profile preferences are stored for your personal wallet experience.'
              : 'tocket is a personal digital ticket wallet for organizing tickets, passes, and event memories. tocket does not sell tickets, validate admission, or replace the terms of your original ticketing provider or event organizer.'}
          </p>
        </div>
      </main>

      <footer className="border-t border-black/[0.07] dark:border-white/[0.08] bg-white dark:bg-[#0E1015] py-8">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs text-[#646870] dark:text-[#9499A6]">
          <p>&copy; {currentYear} tocket.</p>
          <div className="flex items-center gap-6">
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                onNavigateRoute('/');
              }}
              className="hover:text-[#0A0A0B] dark:hover:text-[#F5F6F8]"
            >
              Home
            </a>
            <a
              href="/privacy"
              onClick={(e) => {
                e.preventDefault();
                onNavigateRoute('/privacy');
              }}
              className="hover:text-[#0A0A0B] dark:hover:text-[#F5F6F8]"
            >
              Privacy Policy
            </a>
            <a
              href="/terms"
              onClick={(e) => {
                e.preventDefault();
                onNavigateRoute('/terms');
              }}
              className="hover:text-[#0A0A0B] dark:hover:text-[#F5F6F8]"
            >
              Terms of Service
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
