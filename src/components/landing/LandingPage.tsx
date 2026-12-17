import { useState } from 'react';
import { ArrowRight, ChevronDown, FileText, QrCode, Upload } from 'lucide-react';
import { LandingNavbar } from './LandingNavbar';
import {
  FeatureVisualHistory,
  FeatureVisualImport,
  FeatureVisualReady,
  FeatureVisualWallet,
  HeroWalletMockup,
  ProductShowcaseMockup,
  ShowcaseTabId,
} from './LandingMockups';

interface LandingPageProps {
  onGetStarted: () => void;
  onSignIn: () => void;
  onNavigateRoute: (path: '/' | '/privacy' | '/terms' | '/admin') => void;
}

const FAQ_ITEMS = [
  {
    q: 'What is tocket?',
    a: 'tocket is your personal space for tickets, passes and event memories—helping you store, organize and retrieve event tickets in one pocket.',
  },
  {
    q: 'How do I add tickets?',
    a: 'You can upload ticket screenshots, images and PDF documents to your tocket wallet.',
  },
  {
    q: 'Can I store tickets from different ticketing platforms?',
    a: 'Yes. tocket is designed to organize tickets regardless of the platform where they were purchased.',
  },
  {
    q: 'Can I access my original ticket?',
    a: 'Yes. tocket is designed to preserve the original uploaded ticket so you can retrieve it later.',
  },
  {
    q: 'Does tocket sell event tickets?',
    a: 'No. tocket is a personal ticket wallet, not a ticket marketplace.',
  },
  {
    q: 'Does tocket verify whether a ticket is valid?',
    a: 'No. tocket stores and displays your ticket but does not independently validate admission. Ticket validity remains with the original event organizer or ticketing provider.',
  },
  {
    q: 'Can I use tocket on my phone?',
    a: 'tocket is designed to work across desktop, tablet and mobile browsers.',
  },
];

const SHOWCASE_TABS: { id: ShowcaseTabId; label: string }[] = [
  { id: 'upcoming', label: 'Upcoming tickets' },
  { id: 'details', label: 'Ticket details' },
  { id: 'original', label: 'Original preview' },
  { id: 'history', label: 'Event history' },
];

export function LandingPage({
  onGetStarted,
  onSignIn,
  onNavigateRoute,
}: LandingPageProps) {
  const [activeShowcase, setActiveShowcase] = useState<ShowcaseTabId>('upcoming');
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);
  const currentYear = new Date().getFullYear();

  return (
    <div className="min-h-screen bg-[#FCFCFB] dark:bg-[#0A0B0E] text-[#0A0A0B] dark:text-[#F5F6F8]">
      <LandingNavbar
        onGetStarted={onGetStarted}
        onSignIn={onSignIn}
        onNavigateHome={() => onNavigateRoute('/')}
      />

      <main>
        {/* 1. Hero Section */}
        <section className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 pt-12 pb-16 sm:pt-20 sm:pb-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-10 items-center">
            <div className="lg:col-span-5">
              <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.5rem] font-bold tracking-tight leading-[1.06] text-[#0A0A0B] dark:text-[#F5F6F8] text-balance">
                Every ticket.
                <br />
                One pocket.
              </h1>

              <p className="mt-5 text-base sm:text-lg leading-relaxed text-[#646870] dark:text-[#9499A6] max-w-lg">
                Your personal space for tickets, passes and event memories. Bring together your
                tickets, screenshots and PDFs in one simple digital wallet.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3.5">
                <button
                  type="button"
                  onClick={onGetStarted}
                  className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#1A56DB] hover:bg-[#1E40AF] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] px-6 py-3 text-sm font-semibold text-white transition-colors cursor-pointer"
                >
                  <span>Get started</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>

                <a
                  href="#how-it-works"
                  className="min-h-[48px] inline-flex items-center justify-center rounded-xl border border-black/[0.1] dark:border-white/[0.12] bg-white dark:bg-[#14171E] hover:bg-black/[0.03] dark:hover:bg-white/[0.05] px-5 py-3 text-sm font-medium text-[#0A0A0B] dark:text-[#F5F6F8] transition-colors"
                >
                  See how it works
                </a>
              </div>

              <p className="mt-5 text-xs font-medium text-[#646870] dark:text-[#9499A6]">
                Your personal space for tickets, passes and event memories.
              </p>
            </div>

            <div className="lg:col-span-7">
              <HeroWalletMockup />
            </div>
          </div>
        </section>

        {/* 2. Problem Section */}
        <section
          aria-labelledby="problem-heading"
          className="border-t border-black/[0.06] dark:border-white/[0.07] bg-white dark:bg-[#0E1015] py-16 sm:py-24"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <h2
                id="problem-heading"
                className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#0A0A0B] dark:text-[#F5F6F8] text-balance"
              >
                Where did I save that ticket?
              </h2>
              <p className="mt-4 text-base sm:text-lg leading-relaxed text-[#646870] dark:text-[#9499A6]">
                Your inbox is full. Your downloads folder is a mess. And when it&apos;s time to
                attend an event, finding your ticket shouldn&apos;t be another event.
              </p>
            </div>

            <div className="mt-12 grid grid-cols-1 md:grid-cols-3 gap-6 sm:gap-8">
              <div className="rounded-2xl border border-black/[0.07] dark:border-white/[0.08] bg-[#FCFCFB] dark:bg-[#14171E] p-6">
                <p className="font-mono text-xs font-medium text-[#1A56DB] dark:text-[#60A5FA] tabular-nums">
                  01
                </p>
                <h3 className="font-display mt-3 text-lg font-semibold tracking-tight text-[#0A0A0B] dark:text-[#F5F6F8]">
                  Lost in your inbox.
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#646870] dark:text-[#9499A6]">
                  Ticket confirmations get buried beneath hundreds of emails.
                </p>
              </div>

              <div className="rounded-2xl border border-black/[0.07] dark:border-white/[0.08] bg-[#FCFCFB] dark:bg-[#14171E] p-6">
                <p className="font-mono text-xs font-medium text-[#1A56DB] dark:text-[#60A5FA] tabular-nums">
                  02
                </p>
                <h3 className="font-display mt-3 text-lg font-semibold tracking-tight text-[#0A0A0B] dark:text-[#F5F6F8]">
                  Scattered everywhere.
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#646870] dark:text-[#9499A6]">
                  Screenshots, PDFs and images end up in different places.
                </p>
              </div>

              <div className="rounded-2xl border border-black/[0.07] dark:border-white/[0.08] bg-[#FCFCFB] dark:bg-[#14171E] p-6">
                <p className="font-mono text-xs font-medium text-[#1A56DB] dark:text-[#60A5FA] tabular-nums">
                  03
                </p>
                <h3 className="font-display mt-3 text-lg font-semibold tracking-tight text-[#0A0A0B] dark:text-[#F5F6F8]">
                  Difficult to retrieve.
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#646870] dark:text-[#9499A6]">
                  Finding the right ticket when you arrive at an event shouldn&apos;t be stressful.
                </p>
              </div>
            </div>

            <p className="mt-10 font-display text-lg font-semibold text-[#0A0A0B] dark:text-[#F5F6F8]">
              There&apos;s a better way.
            </p>
          </div>
        </section>

        {/* 3. Features Section */}
        <section
          id="features"
          aria-labelledby="features-heading"
          className="border-t border-black/[0.06] dark:border-white/[0.07] py-16 sm:py-24 scroll-mt-20"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <h2
                id="features-heading"
                className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#0A0A0B] dark:text-[#F5F6F8] text-balance"
              >
                Everything your tickets need. Nothing they don&apos;t.
              </h2>
              <p className="mt-3 text-base text-[#646870] dark:text-[#9499A6]">
                Designed as a calm personal ticket wallet to store event tickets, manage PDFs, and
                organize upcoming shows.
              </p>
            </div>

            <div className="mt-12 grid grid-cols-1 md:grid-cols-12 gap-6">
              {/* Feature 1 */}
              <div className="md:col-span-7 flex flex-col justify-between rounded-3xl border border-black/[0.07] dark:border-white/[0.08] bg-white dark:bg-[#14171E] p-6 sm:p-7 gap-6">
                <div>
                  <h3 className="font-display text-xl font-semibold tracking-tight text-[#0A0A0B] dark:text-[#F5F6F8]">
                    One ticket wallet
                  </h3>
                  <p className="mt-2 text-sm sm:text-base leading-relaxed text-[#646870] dark:text-[#9499A6] max-w-md">
                    Keep your event tickets together, regardless of where you purchased them.
                  </p>
                </div>
                <FeatureVisualWallet />
              </div>

              {/* Feature 2 */}
              <div className="md:col-span-5 flex flex-col justify-between rounded-3xl border border-black/[0.07] dark:border-white/[0.08] bg-white dark:bg-[#14171E] p-6 sm:p-7 gap-6">
                <div>
                  <h3 className="font-display text-xl font-semibold tracking-tight text-[#0A0A0B] dark:text-[#F5F6F8]">
                    Easy importing
                  </h3>
                  <p className="mt-2 text-sm sm:text-base leading-relaxed text-[#646870] dark:text-[#9499A6]">
                    Upload your ticket screenshots, images and PDFs and organize them in one pocket.
                  </p>
                </div>
                <FeatureVisualImport />
              </div>

              {/* Feature 3 */}
              <div className="md:col-span-5 flex flex-col justify-between rounded-3xl border border-black/[0.07] dark:border-white/[0.08] bg-white dark:bg-[#14171E] p-6 sm:p-7 gap-6">
                <div>
                  <h3 className="font-display text-xl font-semibold tracking-tight text-[#0A0A0B] dark:text-[#F5F6F8]">
                    Ready when you are
                  </h3>
                  <p className="mt-2 text-sm sm:text-base leading-relaxed text-[#646870] dark:text-[#9499A6]">
                    Open your saved ticket and access the original document whenever you need it.
                  </p>
                </div>
                <FeatureVisualReady />
              </div>

              {/* Feature 4 */}
              <div className="md:col-span-7 flex flex-col justify-between rounded-3xl border border-black/[0.07] dark:border-white/[0.08] bg-white dark:bg-[#14171E] p-6 sm:p-7 gap-6">
                <div>
                  <h3 className="font-display text-xl font-semibold tracking-tight text-[#0A0A0B] dark:text-[#F5F6F8]">
                    Your event history
                  </h3>
                  <p className="mt-2 text-sm sm:text-base leading-relaxed text-[#646870] dark:text-[#9499A6] max-w-md">
                    Keep a record of the events you&apos;ve attended and the tickets you&apos;ve
                    collected.
                  </p>
                </div>
                <FeatureVisualHistory />
              </div>
            </div>
          </div>
        </section>

        {/* 4. How It Works Section */}
        <section
          id="how-it-works"
          aria-labelledby="how-heading"
          className="border-t border-black/[0.06] dark:border-white/[0.07] bg-white dark:bg-[#0E1015] py-16 sm:py-24 scroll-mt-20"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-xl">
              <h2
                id="how-heading"
                className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#0A0A0B] dark:text-[#F5F6F8]"
              >
                Three steps. That&apos;s it.
              </h2>
              <p className="mt-3 text-base text-[#646870] dark:text-[#9499A6]">
                Simple event ticket storage designed to take seconds from upload to gate.
              </p>
            </div>

            <div className="mt-12 grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* Step 01 */}
              <div className="flex flex-col justify-between rounded-2xl border border-black/[0.07] dark:border-white/[0.08] bg-[#FCFCFB] dark:bg-[#14171E] p-6">
                <div>
                  <span className="font-mono text-xs font-medium text-[#1A56DB] dark:text-[#60A5FA]">
                    STEP 01
                  </span>
                  <h3 className="font-display mt-2 text-lg font-semibold text-[#0A0A0B] dark:text-[#F5F6F8]">
                    Bring your ticket
                  </h3>
                  <p className="mt-2 text-sm text-[#646870] dark:text-[#9499A6]">
                    Upload an image, screenshot or PDF of your ticket.
                  </p>
                </div>

                <div className="mt-6 rounded-xl border border-black/[0.06] dark:border-white/[0.07] bg-white dark:bg-[#101319] p-3.5 flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#1A56DB]/10 dark:bg-[#3B82F6]/15 text-[#1A56DB] dark:text-[#60A5FA] shrink-0">
                    <Upload className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-[#0A0A0B] dark:text-[#F5F6F8] truncate">
                      concert-ticket.png
                    </p>
                    <p className="text-[11px] text-[#646870] dark:text-[#9499A6]">
                      Drag and drop or select
                    </p>
                  </div>
                </div>
              </div>

              {/* Step 02 */}
              <div className="flex flex-col justify-between rounded-2xl border border-black/[0.07] dark:border-white/[0.08] bg-[#FCFCFB] dark:bg-[#14171E] p-6">
                <div>
                  <span className="font-mono text-xs font-medium text-[#1A56DB] dark:text-[#60A5FA]">
                    STEP 02
                  </span>
                  <h3 className="font-display mt-2 text-lg font-semibold text-[#0A0A0B] dark:text-[#F5F6F8]">
                    Organize it
                  </h3>
                  <p className="mt-2 text-sm text-[#646870] dark:text-[#9499A6]">
                    Review the details and save your ticket to your personal wallet.
                  </p>
                </div>

                <div className="mt-6 rounded-xl border border-black/[0.06] dark:border-white/[0.07] bg-white dark:bg-[#101319] p-3.5 space-y-1.5 text-xs">
                  <div className="flex justify-between">
                    <span className="text-[#646870] dark:text-[#9499A6]">Event</span>
                    <span className="font-medium text-[#0A0A0B] dark:text-[#F5F6F8]">
                      Afrobeats Live
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#646870] dark:text-[#9499A6]">Date</span>
                    <span className="font-medium text-[#0A0A0B] dark:text-[#F5F6F8]">
                      Dec 31, 2026
                    </span>
                  </div>
                </div>
              </div>

              {/* Step 03 */}
              <div className="flex flex-col justify-between rounded-2xl border border-black/[0.07] dark:border-white/[0.08] bg-[#FCFCFB] dark:bg-[#14171E] p-6">
                <div>
                  <span className="font-mono text-xs font-medium text-[#1A56DB] dark:text-[#60A5FA]">
                    STEP 03
                  </span>
                  <h3 className="font-display mt-2 text-lg font-semibold text-[#0A0A0B] dark:text-[#F5F6F8]">
                    Take it anywhere
                  </h3>
                  <p className="mt-2 text-sm text-[#646870] dark:text-[#9499A6]">
                    Open tocket whenever you need to retrieve your ticket.
                  </p>
                </div>

                <div className="mt-6 rounded-xl border border-black/[0.06] dark:border-white/[0.07] bg-white dark:bg-[#101319] p-3.5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <QrCode className="h-4 w-4 text-[#1A56DB] dark:text-[#60A5FA]" aria-hidden="true" />
                    <span className="text-xs font-medium text-[#0A0A0B] dark:text-[#F5F6F8]">
                      Show Ticket
                    </span>
                  </div>
                  <FileText className="h-4 w-4 text-[#646870] dark:text-[#9499A6]" aria-hidden="true" />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 5. Product Showcase */}
        <section
          aria-labelledby="showcase-heading"
          className="border-t border-black/[0.06] dark:border-white/[0.07] py-16 sm:py-24"
        >
          <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
            <div className="text-center max-w-2xl mx-auto">
              <h2
                id="showcase-heading"
                className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#0A0A0B] dark:text-[#F5F6F8]"
              >
                Meet your new ticket wallet.
              </h2>
              <p className="mt-3 text-base text-[#646870] dark:text-[#9499A6]">
                A consistent, distraction-free experience for saving concert tickets, festival
                passes, and PDFs.
              </p>
            </div>

            {/* Interactive Showcase Tabs */}
            <div className="mt-8 flex justify-center">
              <div
                role="tablist"
                aria-label="Product showcase views"
                className="inline-flex flex-wrap justify-center gap-1 rounded-2xl bg-black/[0.04] dark:bg-white/[0.06] p-1"
              >
                {SHOWCASE_TABS.map((tab) => {
                  const isActive = activeShowcase === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => setActiveShowcase(tab.id)}
                      className={`min-h-[40px] rounded-xl px-4 py-2 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                        isActive
                          ? 'bg-white dark:bg-[#1E222D] text-[#0A0A0B] dark:text-[#F5F6F8] shadow-xs'
                          : 'text-[#646870] dark:text-[#9499A6] hover:text-[#0A0A0B] dark:hover:text-[#F5F6F8]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-8">
              <ProductShowcaseMockup activeTab={activeShowcase} />
            </div>
          </div>
        </section>

        {/* 6. FAQ Section */}
        <section
          id="faq"
          aria-labelledby="faq-heading"
          className="border-t border-black/[0.06] dark:border-white/[0.07] bg-white dark:bg-[#0E1015] py-16 sm:py-24 scroll-mt-20"
        >
          <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
            <h2
              id="faq-heading"
              className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#0A0A0B] dark:text-[#F5F6F8]"
            >
              Frequently asked questions.
            </h2>

            <div className="mt-10 divide-y divide-black/[0.07] dark:divide-white/[0.08] border-y border-black/[0.07] dark:border-white/[0.08]">
              {FAQ_ITEMS.map((item, idx) => {
                const isOpen = openFaqIndex === idx;
                return (
                  <div key={item.q}>
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      aria-controls={`faq-panel-${idx}`}
                      onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                      className="w-full min-h-[56px] py-5 flex items-center justify-between gap-4 text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A56DB]"
                    >
                      <span className="font-display text-base font-semibold text-[#0A0A0B] dark:text-[#F5F6F8]">
                        {item.q}
                      </span>
                      <ChevronDown
                        className={`h-4 w-4 text-[#646870] dark:text-[#9499A6] shrink-0 transition-transform duration-150 ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                    {isOpen && (
                      <div
                        id={`faq-panel-${idx}`}
                        className="pb-5 text-sm leading-relaxed text-[#646870] dark:text-[#9499A6] animate-fade-in"
                      >
                        {item.a}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* 7. Final CTA */}
        <section
          aria-labelledby="final-cta-heading"
          className="border-t border-black/[0.06] dark:border-white/[0.07] py-20 sm:py-28"
        >
          <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8 text-center">
            <h2
              id="final-cta-heading"
              className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-[#0A0A0B] dark:text-[#F5F6F8] text-balance"
            >
              Your next event is waiting.
            </h2>
            <p className="mt-4 text-base sm:text-lg text-[#646870] dark:text-[#9499A6]">
              Keep your tickets close. Leave the searching behind.
            </p>
            <div className="mt-8">
              <button
                type="button"
                onClick={onGetStarted}
                className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#1A56DB] hover:bg-[#1E40AF] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] px-7 py-3.5 text-sm font-semibold text-white transition-colors cursor-pointer"
              >
                <span>Get started with tocket</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </section>
      </main>

      {/* 8. Footer */}
      <footer className="border-t border-black/[0.07] dark:border-white/[0.08] bg-white dark:bg-[#0E1015] py-12">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-start justify-between gap-8">
            <div>
              <p className="font-display text-xl font-bold tracking-tight text-[#0A0A0B] dark:text-[#F5F6F8]">
                tocket
              </p>
              <p className="mt-1.5 text-sm text-[#646870] dark:text-[#9499A6]">
                Every ticket. One pocket.
              </p>
            </div>

            <nav
              aria-label="Footer navigation"
              className="grid grid-cols-2 sm:grid-cols-4 gap-x-8 gap-y-3 text-sm text-[#646870] dark:text-[#9499A6]"
            >
              <a
                href="/"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigateRoute('/');
                }}
                className="hover:text-[#0A0A0B] dark:hover:text-[#F5F6F8] transition-colors"
              >
                Home
              </a>
              <a
                href="#features"
                className="hover:text-[#0A0A0B] dark:hover:text-[#F5F6F8] transition-colors"
              >
                Features
              </a>
              <a
                href="#how-it-works"
                className="hover:text-[#0A0A0B] dark:hover:text-[#F5F6F8] transition-colors"
              >
                How it works
              </a>
              <a
                href="#faq"
                className="hover:text-[#0A0A0B] dark:hover:text-[#F5F6F8] transition-colors"
              >
                FAQ
              </a>
              <button
                type="button"
                onClick={onSignIn}
                className="text-left hover:text-[#0A0A0B] dark:hover:text-[#F5F6F8] transition-colors cursor-pointer"
              >
                Sign in
              </button>
              <button
                type="button"
                onClick={onGetStarted}
                className="text-left hover:text-[#0A0A0B] dark:hover:text-[#F5F6F8] transition-colors cursor-pointer"
              >
                Get started
              </button>
              <a
                href="/privacy"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigateRoute('/privacy');
                }}
                className="hover:text-[#0A0A0B] dark:hover:text-[#F5F6F8] transition-colors"
              >
                Privacy Policy
              </a>
              <a
                href="/terms"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigateRoute('/terms');
                }}
                className="hover:text-[#0A0A0B] dark:hover:text-[#F5F6F8] transition-colors"
              >
                Terms of Service
              </a>
            </nav>
          </div>

          <div className="mt-10 pt-6 border-t border-black/[0.06] dark:border-white/[0.07] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[#646870] dark:text-[#9499A6]">
            <p>&copy; {currentYear} tocket. All rights reserved.</p>
            <div className="flex flex-wrap items-center gap-4">
              <span>Your personal space for tickets, passes and event memories.</span>
              <a
                href="/admin"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigateRoute('/admin');
                }}
                className="text-[#646870] dark:text-[#9499A6] hover:text-[#0A0A0B] dark:hover:text-[#F5F6F8] underline underline-offset-4 transition-colors"
              >
                Admin Console
              </a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
