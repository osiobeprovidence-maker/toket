import { useState } from 'react';
import { Menu, X } from 'lucide-react';

interface LandingNavbarProps {
  onGetStarted: () => void;
  onSignIn: () => void;
  onNavigateHome: () => void;
}

export function LandingNavbar({
  onGetStarted,
  onSignIn,
  onNavigateHome,
}: LandingNavbarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleAnchorClick = () => {
    setMobileMenuOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-black/[0.06] dark:border-white/[0.08] bg-[#FCFCFB]/92 dark:bg-[#0A0B0E]/92 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
        {/* Zone 1: Brand Wordmark */}
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            setMobileMenuOpen(false);
            onNavigateHome();
          }}
          className="font-display text-xl font-bold tracking-tight text-[#0A0A0B] dark:text-[#F5F6F8] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1A56DB]"
        >
          tocket
        </a>

        {/* Zone 2: Center Navigation Links */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-[#646870] dark:text-[#9499A6]"
        >
          <a
            href="#how-it-works"
            className="hover:text-[#0A0A0B] dark:hover:text-[#F5F6F8] transition-colors whitespace-nowrap shrink-0"
          >
            How it works
          </a>
          <a
            href="#features"
            className="hover:text-[#0A0A0B] dark:hover:text-[#F5F6F8] transition-colors whitespace-nowrap shrink-0"
          >
            Features
          </a>
          <a
            href="#faq"
            className="hover:text-[#0A0A0B] dark:hover:text-[#F5F6F8] transition-colors whitespace-nowrap shrink-0"
          >
            FAQ
          </a>
        </nav>

        {/* Zone 3: Desktop Actions */}
        <div className="hidden md:flex items-center gap-4 shrink-0">
          <button
            type="button"
            onClick={onSignIn}
            className="min-h-[40px] px-3 py-2 text-sm font-medium text-[#0A0A0B] dark:text-[#F5F6F8] hover:text-[#1A56DB] dark:hover:text-[#60A5FA] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Sign in
          </button>
          <button
            type="button"
            onClick={onGetStarted}
            className="min-h-[40px] inline-flex items-center justify-center rounded-xl bg-[#1A56DB] hover:bg-[#1E40AF] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] px-4 py-2 text-sm font-semibold text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Get started
          </button>
        </div>

        {/* Mobile Menu Toggle */}
        <button
          type="button"
          onClick={() => setMobileMenuOpen((prev) => !prev)}
          aria-expanded={mobileMenuOpen}
          aria-controls="mobile-landing-nav"
          aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          className="md:hidden min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-xl text-[#0A0A0B] dark:text-[#F5F6F8] hover:bg-black/[0.04] dark:hover:bg-white/[0.06] cursor-pointer"
        >
          {mobileMenuOpen ? (
            <X className="h-5 w-5" aria-hidden="true" />
          ) : (
            <Menu className="h-5 w-5" aria-hidden="true" />
          )}
        </button>
      </div>

      {/* Mobile Collapsible Navigation */}
      {mobileMenuOpen && (
        <nav
          id="mobile-landing-nav"
          aria-label="Mobile navigation"
          className="md:hidden border-t border-black/[0.06] dark:border-white/[0.08] bg-[#FCFCFB] dark:bg-[#0A0B0E] px-4 py-4 space-y-1 animate-fade-in"
        >
          <a
            href="#how-it-works"
            onClick={handleAnchorClick}
            className="flex min-h-[44px] items-center rounded-xl px-3 text-sm font-medium text-[#0A0A0B] dark:text-[#F5F6F8] hover:bg-black/[0.04] dark:hover:bg-white/[0.05]"
          >
            How it works
          </a>
          <a
            href="#features"
            onClick={handleAnchorClick}
            className="flex min-h-[44px] items-center rounded-xl px-3 text-sm font-medium text-[#0A0A0B] dark:text-[#F5F6F8] hover:bg-black/[0.04] dark:hover:bg-white/[0.05]"
          >
            Features
          </a>
          <a
            href="#faq"
            onClick={handleAnchorClick}
            className="flex min-h-[44px] items-center rounded-xl px-3 text-sm font-medium text-[#0A0A0B] dark:text-[#F5F6F8] hover:bg-black/[0.04] dark:hover:bg-white/[0.05]"
          >
            FAQ
          </a>

          <div className="pt-3 mt-2 border-t border-black/[0.06] dark:border-white/[0.08] grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onSignIn();
              }}
              className="min-h-[44px] rounded-xl border border-black/[0.1] dark:border-white/[0.12] px-4 py-2 text-sm font-medium text-[#0A0A0B] dark:text-[#F5F6F8] cursor-pointer"
            >
              Sign in
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onGetStarted();
              }}
              className="min-h-[44px] rounded-xl bg-[#1A56DB] dark:bg-[#2563EB] px-4 py-2 text-sm font-semibold text-white cursor-pointer"
            >
              Get started
            </button>
          </div>
        </nav>
      )}
    </header>
  );
}
