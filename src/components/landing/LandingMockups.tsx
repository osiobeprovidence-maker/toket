import { Calendar, Check, FileText, MapPin, Plus, Search, Upload } from 'lucide-react';

/**
 * Purely illustrative geometric matrix graphic for hero ticket mockup.
 * Explicitly labeled as mockup artwork, never a scannable or valid ticket code.
 */
function IllustrativeQrArtwork() {
  return (
    <svg
      viewBox="0 0 88 88"
      className="h-20 w-20 text-[#0A0A0B] dark:text-[#F5F6F8]"
      role="img"
      aria-label="Illustrative ticket pass graphic"
    >
      {/* Corner finder squares */}
      <rect x="4" y="4" width="22" height="22" rx="4" fill="none" stroke="currentColor" strokeWidth="4" />
      <rect x="10" y="10" width="10" height="10" rx="2" fill="currentColor" />
      <rect x="62" y="4" width="22" height="22" rx="4" fill="none" stroke="currentColor" strokeWidth="4" />
      <rect x="68" y="10" width="10" height="10" rx="2" fill="currentColor" />
      <rect x="4" y="62" width="22" height="22" rx="4" fill="none" stroke="currentColor" strokeWidth="4" />
      <rect x="10" y="68" width="10" height="10" rx="2" fill="currentColor" />

      {/* Minimal geometric pattern blocks */}
      <rect x="34" y="6" width="6" height="6" rx="1.5" fill="currentColor" />
      <rect x="46" y="6" width="8" height="6" rx="1.5" fill="currentColor" />
      <rect x="34" y="18" width="12" height="6" rx="1.5" fill="currentColor" />
      <rect x="52" y="18" width="4" height="10" rx="1.5" fill="currentColor" />
      <rect x="6" y="34" width="10" height="6" rx="1.5" fill="currentColor" />
      <rect x="22" y="34" width="14" height="6" rx="1.5" fill="currentColor" />
      <rect x="42" y="34" width="10" height="10" rx="2" fill="#1A56DB" />
      <rect x="58" y="34" width="10" height="6" rx="1.5" fill="currentColor" />
      <rect x="74" y="34" width="10" height="12" rx="1.5" fill="currentColor" />
      <rect x="8" y="46" width="6" height="10" rx="1.5" fill="currentColor" />
      <rect x="20" y="46" width="8" height="8" rx="1.5" fill="currentColor" />
      <rect x="34" y="50" width="10" height="6" rx="1.5" fill="currentColor" />
      <rect x="50" y="50" width="16" height="6" rx="1.5" fill="currentColor" />
      <rect x="72" y="52" width="12" height="6" rx="1.5" fill="currentColor" />
      <rect x="34" y="64" width="8" height="8" rx="1.5" fill="currentColor" />
      <rect x="48" y="64" width="10" height="18" rx="1.5" fill="currentColor" />
      <rect x="64" y="64" width="18" height="8" rx="1.5" fill="currentColor" />
      <rect x="34" y="76" width="8" height="8" rx="1.5" fill="currentColor" />
      <rect x="66" y="76" width="16" height="6" rx="1.5" fill="currentColor" />
    </svg>
  );
}

export function HeroWalletMockup() {
  return (
    <div className="relative mx-auto w-full max-w-2xl">
      {/* Main Wallet Desktop Frame */}
      <div className="overflow-hidden rounded-3xl border border-black/[0.08] dark:border-white/[0.1] bg-white dark:bg-[#14171E] shadow-xl shadow-black/[0.04] dark:shadow-black/30">
        {/* Mockup Top Bar */}
        <div className="flex items-center justify-between gap-4 border-b border-black/[0.06] dark:border-white/[0.08] px-5 py-3.5">
          <div className="flex items-center gap-4">
            <span className="font-display text-base font-bold tracking-tight text-[#0A0A0B] dark:text-[#F5F6F8]">
              tocket
            </span>
            <span className="hidden sm:inline text-xs text-[#646870] dark:text-[#9499A6] tabular-nums">
              4 saved · 2 upcoming
            </span>
          </div>
          <div className="flex items-center gap-2.5">
            <span className="inline-flex items-center gap-1 rounded-lg bg-[#1A56DB] px-2.5 py-1.5 text-[11px] font-semibold text-white">
              <Plus className="h-3 w-3" aria-hidden="true" />
              Add Ticket
            </span>
            <img
              src="/src/assets/images/profile_avatar_user_1797503799438.jpg"
              alt="Account owner avatar"
              referrerPolicy="no-referrer"
              className="h-7 w-7 rounded-full object-cover border border-black/10 dark:border-white/15"
            />
          </div>
        </div>

        {/* Mockup Body */}
        <div className="p-5 sm:p-6 bg-[#FAFAFA] dark:bg-[#0E1015]">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-4 border-b border-black/[0.06] dark:border-white/[0.07]">
            <div>
              <p className="font-display text-lg font-bold tracking-tight text-[#0A0A0B] dark:text-[#F5F6F8]">
                Your tickets.
              </p>
              <p className="text-xs text-[#646870] dark:text-[#9499A6]">
                Everything you&apos;ve saved, all in one pocket.
              </p>
            </div>
            <div className="inline-flex items-center gap-2 rounded-lg border border-black/[0.08] dark:border-white/[0.1] bg-white dark:bg-[#14171E] px-2.5 py-1.5 text-[11px] text-[#646870] dark:text-[#9499A6]">
              <Search className="h-3 w-3" aria-hidden="true" />
              <span>Search events</span>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 sm:grid-cols-12 gap-4 items-stretch">
            {/* Left: Upcoming Cards */}
            <div className="sm:col-span-7 space-y-3">
              <p className="text-xs font-semibold text-[#0A0A0B] dark:text-[#F5F6F8]">
                Upcoming
              </p>

              {/* Event Card 1 */}
              <div className="overflow-hidden rounded-2xl border border-black/[0.07] dark:border-white/[0.08] bg-white dark:bg-[#14171E]">
                <img
                  src="/src/assets/images/event_afrobeats_live_1797503800488.jpg"
                  alt="Afrobeats Live stage performance cover artwork"
                  referrerPolicy="no-referrer"
                  className="h-28 w-full object-cover"
                />
                <div className="p-3.5">
                  <div className="flex items-center justify-between text-[11px] text-[#646870] dark:text-[#9499A6]">
                    <span>Dec 31 · 8:00 PM</span>
                    <span className="font-medium text-[#1A56DB] dark:text-[#60A5FA]">
                      In 14 days
                    </span>
                  </div>
                  <p className="font-display mt-1 text-sm font-semibold text-[#0A0A0B] dark:text-[#F5F6F8]">
                    Afrobeats Live
                  </p>
                  <p className="text-xs text-[#646870] dark:text-[#9499A6]">
                    Eko Convention Centre, Lagos · VIP Access
                  </p>
                </div>
              </div>

              {/* Event Card 2 */}
              <div className="flex items-center gap-3 rounded-2xl border border-black/[0.07] dark:border-white/[0.08] bg-white dark:bg-[#14171E] p-2.5">
                <img
                  src="/src/assets/images/event_lagos_festival_1797503800768.jpg"
                  alt="Lagos Music Festival sunset stage cover artwork"
                  referrerPolicy="no-referrer"
                  className="h-14 w-16 rounded-xl object-cover shrink-0"
                />
                <div className="min-w-0">
                  <p className="font-display text-xs font-semibold text-[#0A0A0B] dark:text-[#F5F6F8] truncate">
                    Lagos Music Festival
                  </p>
                  <p className="text-[11px] text-[#646870] dark:text-[#9499A6] truncate">
                    Jan 22 · Landmark Beachfront
                  </p>
                  <p className="text-[11px] font-medium text-[#1A56DB] dark:text-[#60A5FA]">
                    General Admission
                  </p>
                </div>
              </div>
            </div>

            {/* Right: Digital Ticket Pass Mockup */}
            <div className="sm:col-span-5 flex flex-col justify-between overflow-hidden rounded-2xl border border-black/[0.09] dark:border-white/[0.12] bg-white dark:bg-[#161A22]">
              <div className="p-4 space-y-2.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-medium text-[#1A56DB] dark:text-[#60A5FA]">
                    VIP Access
                  </span>
                  <span className="font-display font-bold text-[#0A0A0B] dark:text-[#F5F6F8]">
                    tocket
                  </span>
                </div>
                <p className="font-display text-base font-bold tracking-tight text-[#0A0A0B] dark:text-[#F5F6F8]">
                  Afrobeats Live
                </p>
                <div className="space-y-1 text-[11px] text-[#646870] dark:text-[#9499A6]">
                  <p>Dec 31, 2026 · 8:00 PM</p>
                  <p>Eko Convention Centre</p>
                  <p className="font-mono tabular-nums text-[#0A0A0B] dark:text-[#E2E5EC]">
                    ENT-ABL-8492
                  </p>
                </div>
              </div>

              <div className="border-t border-dashed border-black/[0.12] dark:border-white/[0.14] px-4 py-4 flex flex-col items-center text-center bg-[#FAFAFA] dark:bg-[#101319]">
                <IllustrativeQrArtwork />
                <p className="mt-2 text-[10px] text-[#646870] dark:text-[#9499A6]">
                  Illustrative pass artwork
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function FeatureVisualWallet() {
  return (
    <div className="rounded-2xl border border-black/[0.07] dark:border-white/[0.08] bg-[#FAFAFA] dark:bg-[#101319] p-4 space-y-2.5">
      {[
        { title: 'Afrobeats Live', meta: 'Dec 31 · Eko Convention Centre', type: 'VIP Access' },
        { title: 'Lagos Music Festival', meta: 'Jan 22 · Landmark Beachfront', type: 'General Admission' },
        { title: 'The Culture Party', meta: 'Oct 10 · Skyline Terrace', type: 'Early Bird' },
      ].map((row) => (
        <div
          key={row.title}
          className="flex items-center justify-between gap-3 rounded-xl border border-black/[0.06] dark:border-white/[0.07] bg-white dark:bg-[#151922] px-3.5 py-2.5"
        >
          <div className="min-w-0">
            <p className="font-display text-xs font-semibold text-[#0A0A0B] dark:text-[#F5F6F8] truncate">
              {row.title}
            </p>
            <p className="text-[11px] text-[#646870] dark:text-[#9499A6] truncate">
              {row.meta}
            </p>
          </div>
          <span className="text-[11px] font-medium text-[#1A56DB] dark:text-[#60A5FA] shrink-0">
            {row.type}
          </span>
        </div>
      ))}
    </div>
  );
}

export function FeatureVisualImport() {
  return (
    <div className="rounded-2xl border border-black/[0.07] dark:border-white/[0.08] bg-[#FAFAFA] dark:bg-[#101319] p-4 space-y-3">
      <div className="flex items-center justify-between gap-3 rounded-xl border border-dashed border-[#1A56DB]/35 dark:border-[#3B82F6]/40 bg-white dark:bg-[#151922] px-3.5 py-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#1A56DB]/10 dark:bg-[#3B82F6]/15 text-[#1A56DB] dark:text-[#60A5FA] shrink-0">
            <Upload className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#0A0A0B] dark:text-[#F5F6F8] truncate">
              lagos-festival-pass.pdf
            </p>
            <p className="text-[11px] text-[#646870] dark:text-[#9499A6]">
              JPG · PNG · WEBP · PDF
            </p>
          </div>
        </div>
        <span className="text-[11px] font-semibold text-[#1A56DB] dark:text-[#60A5FA] shrink-0">
          Ready
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2 text-[11px]">
        <div className="rounded-lg border border-black/[0.06] dark:border-white/[0.07] bg-white dark:bg-[#151922] px-3 py-2">
          <span className="text-[#646870] dark:text-[#9499A6]">Venue</span>
          <p className="font-medium text-[#0A0A0B] dark:text-[#F5F6F8] truncate">
            Landmark Beachfront
          </p>
        </div>
        <div className="rounded-lg border border-black/[0.06] dark:border-white/[0.07] bg-white dark:bg-[#151922] px-3 py-2">
          <span className="text-[#646870] dark:text-[#9499A6]">Reference</span>
          <p className="font-mono font-medium text-[#0A0A0B] dark:text-[#F5F6F8] truncate">
            ENT-LMF-3019
          </p>
        </div>
      </div>
    </div>
  );
}

export function FeatureVisualReady() {
  return (
    <div className="rounded-2xl border border-black/[0.07] dark:border-white/[0.08] bg-[#FAFAFA] dark:bg-[#101319] p-4 space-y-2.5">
      <div className="flex items-center justify-between rounded-xl border border-black/[0.06] dark:border-white/[0.07] bg-white dark:bg-[#151922] px-3.5 py-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#1A56DB]/10 dark:bg-[#3B82F6]/15 text-[#1A56DB] dark:text-[#60A5FA] shrink-0">
            <FileText className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[#0A0A0B] dark:text-[#F5F6F8] truncate">
              Original ticket file
            </p>
            <p className="text-[11px] text-[#646870] dark:text-[#9499A6] truncate">
              Preserved in full quality
            </p>
          </div>
        </div>
        <span className="text-[11px] font-medium text-[#1A56DB] dark:text-[#60A5FA] shrink-0">
          View
        </span>
      </div>

      <div className="flex items-center justify-between px-1 text-[11px] text-[#646870] dark:text-[#9499A6]">
        <span>Show Ticket</span>
        <span aria-hidden="true">·</span>
        <span>View Original</span>
        <span aria-hidden="true">·</span>
        <span>Edit Details</span>
      </div>
    </div>
  );
}

export function FeatureVisualHistory() {
  return (
    <div className="rounded-2xl border border-black/[0.07] dark:border-white/[0.08] bg-[#FAFAFA] dark:bg-[#101319] p-4 space-y-2.5">
      <div className="flex items-center gap-1.5 text-[11px]">
        <span className="rounded-lg bg-white dark:bg-[#1B202C] px-2.5 py-1 font-medium text-[#0A0A0B] dark:text-[#F5F6F8] shadow-2xs">
          All years
        </span>
        <span className="px-2.5 py-1 text-[#646870] dark:text-[#9499A6] tabular-nums">
          2026
        </span>
        <span className="px-2.5 py-1 text-[#646870] dark:text-[#9499A6] tabular-nums">
          2025
        </span>
      </div>

      <div className="flex items-center justify-between rounded-xl border border-black/[0.06] dark:border-white/[0.07] bg-white dark:bg-[#151922] px-3.5 py-2.5">
        <div className="min-w-0">
          <p className="font-display text-xs font-semibold text-[#0A0A0B] dark:text-[#F5F6F8] truncate">
            December Experience
          </p>
          <p className="text-[11px] text-[#646870] dark:text-[#9499A6]">
            Warehouse Nine · 2025
          </p>
        </div>
        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#1A56DB] dark:text-[#60A5FA] shrink-0">
          <Check className="h-3 w-3" aria-hidden="true" />
          Attended
        </span>
      </div>
    </div>
  );
}

export type ShowcaseTabId = 'upcoming' | 'details' | 'original' | 'history';

export function ProductShowcaseMockup({ activeTab }: { activeTab: ShowcaseTabId }) {
  if (activeTab === 'upcoming') {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 animate-fade-in">
        <div className="overflow-hidden rounded-2xl border border-black/[0.07] dark:border-white/[0.08] bg-white dark:bg-[#14171E]">
          <img
            src="/src/assets/images/event_afrobeats_live_1797503800488.jpg"
            alt="Afrobeats Live upcoming event ticket card"
            referrerPolicy="no-referrer"
            className="h-44 w-full object-cover"
          />
          <div className="p-4">
            <div className="flex items-center justify-between text-xs text-[#646870] dark:text-[#9499A6]">
              <span>Dec 31, 2026 · 8:00 PM</span>
              <span className="font-medium text-[#1A56DB] dark:text-[#60A5FA]">Upcoming</span>
            </div>
            <p className="font-display mt-1.5 text-lg font-semibold text-[#0A0A0B] dark:text-[#F5F6F8]">
              Afrobeats Live
            </p>
            <p className="text-sm text-[#646870] dark:text-[#9499A6]">
              Eko Convention Centre, Lagos
            </p>
            <div className="mt-3 pt-3 border-t border-black/[0.06] dark:border-white/[0.06] flex justify-between text-xs">
              <span className="font-medium text-[#0A0A0B] dark:text-[#E2E5EC]">VIP Access</span>
              <span className="font-mono tabular-nums text-[#646870] dark:text-[#9499A6]">
                ENT-ABL-8492
              </span>
            </div>
          </div>
        </div>

        <div className="overflow-hidden rounded-2xl border border-black/[0.07] dark:border-white/[0.08] bg-white dark:bg-[#14171E]">
          <img
            src="/src/assets/images/event_lagos_festival_1797503800768.jpg"
            alt="Lagos Music Festival upcoming event ticket card"
            referrerPolicy="no-referrer"
            className="h-44 w-full object-cover"
          />
          <div className="p-4">
            <div className="flex items-center justify-between text-xs text-[#646870] dark:text-[#9499A6]">
              <span>Jan 22, 2027 · 4:30 PM</span>
              <span className="font-medium text-[#1A56DB] dark:text-[#60A5FA]">Upcoming</span>
            </div>
            <p className="font-display mt-1.5 text-lg font-semibold text-[#0A0A0B] dark:text-[#F5F6F8]">
              Lagos Music Festival
            </p>
            <p className="text-sm text-[#646870] dark:text-[#9499A6]">
              Landmark Beachfront, Lagos
            </p>
            <div className="mt-3 pt-3 border-t border-black/[0.06] dark:border-white/[0.06] flex justify-between text-xs">
              <span className="font-medium text-[#0A0A0B] dark:text-[#E2E5EC]">
                General Admission
              </span>
              <span className="font-mono tabular-nums text-[#646870] dark:text-[#9499A6]">
                ENT-LMF-3019
              </span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (activeTab === 'details') {
    return (
      <div className="rounded-2xl border border-black/[0.08] dark:border-white/[0.09] bg-white dark:bg-[#14171E] p-5 sm:p-6 space-y-5 animate-fade-in">
        <div className="flex flex-col sm:flex-row gap-5">
          <img
            src="/src/assets/images/event_afrobeats_live_1797503800488.jpg"
            alt="Afrobeats Live ticket detail artwork"
            referrerPolicy="no-referrer"
            className="aspect-[4/3] w-full sm:w-48 rounded-2xl object-cover shrink-0"
          />
          <div className="space-y-2.5 flex-1">
            <p className="text-xs font-medium text-[#1A56DB] dark:text-[#60A5FA]">VIP Access</p>
            <p className="font-display text-2xl font-bold text-[#0A0A0B] dark:text-[#F5F6F8]">
              Afrobeats Live
            </p>
            <div className="space-y-1.5 text-sm text-[#646870] dark:text-[#9499A6]">
              <p className="flex items-center gap-2">
                <Calendar className="h-4 w-4" aria-hidden="true" />
                <span>Thu, Dec 31, 2026 · 8:00 PM</span>
              </p>
              <p className="flex items-center gap-2">
                <MapPin className="h-4 w-4" aria-hidden="true" />
                <span>Eko Convention Centre, Lagos</span>
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 rounded-xl border border-black/[0.06] dark:border-white/[0.07] bg-[#FAFAFA] dark:bg-[#101319] p-4 text-sm">
          <div>
            <p className="text-xs text-[#646870] dark:text-[#9499A6]">Ticket holder</p>
            <p className="mt-0.5 font-semibold text-[#0A0A0B] dark:text-[#F5F6F8]">
              Amara Okafor
            </p>
          </div>
          <div>
            <p className="text-xs text-[#646870] dark:text-[#9499A6]">Booking reference</p>
            <p className="mt-0.5 font-mono font-semibold tabular-nums text-[#0A0A0B] dark:text-[#F5F6F8]">
              ENT-ABL-8492
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs font-medium">
          <div className="rounded-xl bg-[#1A56DB] text-white py-2.5 text-center font-semibold">
            Show Ticket
          </div>
          <div className="rounded-xl border border-black/[0.1] dark:border-white/[0.12] py-2.5 text-center text-[#0A0A0B] dark:text-[#F5F6F8]">
            View Original
          </div>
          <div className="rounded-xl border border-black/[0.1] dark:border-white/[0.12] py-2.5 text-center text-[#0A0A0B] dark:text-[#F5F6F8]">
            Edit Details
          </div>
          <div className="rounded-xl border border-red-200 dark:border-red-500/25 py-2.5 text-center text-red-600 dark:text-red-400">
            Delete Ticket
          </div>
        </div>
      </div>
    );
  }

  if (activeTab === 'original') {
    return (
      <div className="rounded-2xl border border-black/[0.08] dark:border-white/[0.09] bg-white dark:bg-[#14171E] overflow-hidden animate-fade-in">
        <div className="flex items-center justify-between border-b border-black/[0.06] dark:border-white/[0.08] px-5 py-3.5">
          <div>
            <p className="font-display text-sm font-semibold text-[#0A0A0B] dark:text-[#F5F6F8]">
              afrobeats-live-vip-pass.pdf
            </p>
            <p className="text-xs text-[#646870] dark:text-[#9499A6] tabular-nums">
              application/pdf · 420 KB
            </p>
          </div>
          <span className="rounded-lg border border-black/[0.1] dark:border-white/[0.12] px-3 py-1.5 text-xs font-medium text-[#0A0A0B] dark:text-[#F5F6F8]">
            Download
          </span>
        </div>

        <div className="p-6 bg-[#FAFAFA] dark:bg-[#101319] flex flex-col sm:flex-row items-center gap-6">
          <div className="w-full sm:w-56 rounded-xl border border-black/[0.08] dark:border-white/[0.1] bg-white dark:bg-[#161A22] p-5 text-center space-y-3">
            <IllustrativeQrArtwork />
            <p className="font-mono text-xs text-[#646870] dark:text-[#9499A6]">
              ENT-ABL-8492
            </p>
            <p className="text-[11px] text-[#646870] dark:text-[#9499A6]">
              Illustrative document preview
            </p>
          </div>
          <div className="space-y-2 text-sm text-[#646870] dark:text-[#9499A6] flex-1">
            <p className="font-display text-base font-semibold text-[#0A0A0B] dark:text-[#F5F6F8]">
              Original document preserved
            </p>
            <p>
              tocket keeps your uploaded screenshot, image, or PDF document attached to the event
              record so you can open it anytime without hunting through email attachments.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-black/[0.08] dark:border-white/[0.09] bg-white dark:bg-[#14171E] divide-y divide-black/[0.06] dark:divide-white/[0.07] animate-fade-in">
      {[
        {
          title: 'The Culture Party',
          date: 'Oct 10, 2026',
          venue: 'Skyline Terrace, Lagos',
          type: 'Early Bird',
          img: '/src/assets/images/event_culture_party_1797503800217.jpg',
          attended: true,
        },
        {
          title: 'December Experience',
          date: 'Dec 22, 2025',
          venue: 'Warehouse Nine, Victoria Island',
          type: 'Standard Entry',
          img: '/src/assets/images/event_december_experience_1797503799710.jpg',
          attended: false,
        },
      ].map((item) => (
        <div
          key={item.title}
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 sm:px-5"
        >
          <div className="flex items-center gap-4">
            <img
              src={item.img}
              alt={`${item.title} past event artwork`}
              referrerPolicy="no-referrer"
              className="h-14 w-18 rounded-xl object-cover shrink-0"
            />
            <div>
              <p className="text-xs text-[#646870] dark:text-[#9499A6]">
                {item.date} · {item.type}
              </p>
              <p className="font-display text-base font-semibold text-[#0A0A0B] dark:text-[#F5F6F8]">
                {item.title}
              </p>
              <p className="text-xs text-[#646870] dark:text-[#9499A6]">{item.venue}</p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 self-end sm:self-center">
            <span
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium ${
                item.attended
                  ? 'bg-[#1A56DB]/10 dark:bg-[#3B82F6]/15 text-[#1A56DB] dark:text-[#60A5FA]'
                  : 'border border-black/[0.1] dark:border-white/[0.12] text-[#646870] dark:text-[#9499A6]'
              }`}
            >
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              {item.attended ? 'Attended' : 'Mark attended'}
            </span>
          </div>
        </div>
      ))}
    </div>
  );
}
