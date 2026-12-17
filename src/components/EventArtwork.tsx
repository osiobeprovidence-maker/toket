import { useState } from 'react';
import { Ticket as TicketIcon } from 'lucide-react';

interface EventArtworkProps {
  src?: string;
  alt: string;
  title: string;
  className?: string;
}

export function EventArtwork({ src, alt, title, className = '' }: EventArtworkProps) {
  const [hasError, setHasError] = useState(false);

  if (!src || hasError) {
    return (
      <div
        className={`relative flex flex-col justify-between overflow-hidden bg-gradient-to-br from-[#161B26] via-[#1C2538] to-[#0F172A] p-4 text-white select-none ${className}`}
        role="img"
        aria-label={alt}
      >
        <div className="flex items-center justify-between">
          <span className="font-display text-xs font-semibold tracking-tight text-white/70">
            tocket
          </span>
          <TicketIcon className="h-4 w-4 text-white/50" aria-hidden="true" />
        </div>
        <p className="font-display line-clamp-2 text-base font-semibold tracking-tight text-white">
          {title}
        </p>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setHasError(true)}
      className={`object-cover ${className}`}
    />
  );
}
