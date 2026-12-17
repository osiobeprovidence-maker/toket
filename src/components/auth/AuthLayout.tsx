import { ReactNode } from 'react';
import { ArrowLeft } from 'lucide-react';

interface AuthLayoutProps {
  children: ReactNode;
  onNavigateHome: () => void;
}

export function AuthLayout({ children, onNavigateHome }: AuthLayoutProps) {
  return (
    <div className="min-h-screen flex flex-col bg-[#FCFCFB] dark:bg-[#0A0B0E] text-[#0A0A0B] dark:text-[#F5F6F8]">
      {/* Minimal Header */}
      <header className="w-full border-b border-black/[0.06] dark:border-white/[0.07] bg-white/85 dark:bg-[#0E1015]/85 backdrop-blur-md">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              onNavigateHome();
            }}
            className="flex items-baseline gap-2.5 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1A56DB]"
          >
            <span className="font-display text-2xl font-bold tracking-tight text-[#0A0A0B] dark:text-[#F5F6F8]">
              tocket
            </span>
            <span className="hidden sm:inline text-xs text-[#646870] dark:text-[#9499A6]">
              Every ticket. One pocket.
            </span>
          </a>

          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              onNavigateHome();
            }}
            className="min-h-[44px] inline-flex items-center gap-1.5 text-sm font-medium text-[#646870] hover:text-[#0A0A0B] dark:text-[#9499A6] dark:hover:text-[#F5F6F8] transition-colors whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to home</span>
          </a>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex items-center justify-center px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
        <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Auth Form Column */}
          <div className="lg:col-span-6 w-full max-w-md mx-auto">
            {children}

            <p className="mt-6 text-center text-xs text-[#646870] dark:text-[#9499A6]">
              Frontend-only local browser prototype. Accounts and tickets remain in this browser.
            </p>
          </div>

          {/* Quiet Editorial Wallet Preview Column (Desktop) */}
          <div className="hidden lg:block lg:col-span-6">
            <div className="rounded-3xl border border-black/[0.07] dark:border-white/[0.08] bg-white dark:bg-[#14171E] p-7 space-y-6">
              <div>
                <p className="font-display text-xl font-semibold tracking-tight text-[#0A0A0B] dark:text-[#F5F6F8]">
                  Every ticket. One pocket.
                </p>
                <p className="mt-1.5 text-sm leading-relaxed text-[#646870] dark:text-[#9499A6]">
                  Keep your screenshots, PDFs, and event details organized together so they are
                  ready whenever you arrive at the venue.
                </p>
              </div>

              <div className="overflow-hidden rounded-2xl border border-black/[0.07] dark:border-white/[0.08] bg-[#FAFAFA] dark:bg-[#101319]">
                <img
                  src="/src/assets/images/event_afrobeats_live_1797503800488.jpg"
                  alt="Afrobeats Live digital ticket preview"
                  referrerPolicy="no-referrer"
                  className="h-44 w-full object-cover"
                />
                <div className="p-4">
                  <div className="flex items-center justify-between text-xs text-[#646870] dark:text-[#9499A6]">
                    <span>Dec 31, 2026 · 8:00 PM</span>
                    <span className="font-medium text-[#1A56DB] dark:text-[#60A5FA]">
                      VIP Access
                    </span>
                  </div>
                  <p className="font-display mt-1 text-base font-semibold text-[#0A0A0B] dark:text-[#F5F6F8]">
                    Afrobeats Live
                  </p>
                  <div className="mt-2 pt-2.5 border-t border-black/[0.06] dark:border-white/[0.07] flex items-center justify-between text-xs text-[#646870] dark:text-[#9499A6]">
                    <span>Eko Convention Centre, Lagos</span>
                    <span className="font-mono tabular-nums text-[#0A0A0B] dark:text-[#E2E5EC]">
                      ENT-ABL-8492
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
