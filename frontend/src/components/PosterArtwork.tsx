import { useState } from 'react';
import { Film } from 'lucide-react';

interface PosterArtworkProps {
  title: string;
  showId: number;
  posterUrl?: string;
  subtitle?: string;
  className?: string;
  compact?: boolean;
}

const PLATE_PALETTES = [
  ['#1d222c', '#101318', '#e0a13a'],
  ['#221f1c', '#12110f', '#c9975b'],
  ['#1a2326', '#0e1316', '#9db3ba'],
  ['#231c1f', '#120f11', '#d68b65'],
];

export function PosterArtwork({
  title,
  showId,
  posterUrl,
  subtitle,
  className = '',
  compact = false,
}: PosterArtworkProps) {
  const [failed, setFailed] = useState(false);
  const [fromColor, toColor, accentColor] =
    PLATE_PALETTES[(Math.max(1, showId) - 1) % PLATE_PALETTES.length];

  if (posterUrl && !failed) {
    return (
      <div
        className={`relative overflow-hidden bg-[#121419] ring-1 ring-inset ring-white/10 ${className}`}
      >
        <img
          src={posterUrl}
          alt={`${title} screening poster`}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setFailed(true)}
          className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
        />
      </div>
    );
  }

  // Intentional arthouse typographic plate fallback for newly created shows or offline assets
  return (
    <div
      className={`relative flex flex-col justify-between overflow-hidden border border-white/[0.08] ${className}`}
      style={{
        background: `linear-gradient(155deg, ${fromColor} 0%, ${toColor} 100%)`,
      }}
      role="img"
      aria-label={`${title} poster artwork`}
    >
      <svg
        viewBox="0 0 240 320"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-25"
      >
        <circle
          cx="120"
          cy="132"
          r="76"
          fill="none"
          stroke={accentColor}
          strokeWidth="0.9"
        />
        <circle
          cx="120"
          cy="132"
          r="48"
          fill="none"
          stroke={accentColor}
          strokeWidth="0.6"
          strokeDasharray="3 5"
        />
        <line
          x1="24"
          y1="228"
          x2="216"
          y2="228"
          stroke={accentColor}
          strokeWidth="0.6"
        />
      </svg>

      <div className={`relative z-10 flex items-center justify-between ${compact ? 'p-2.5' : 'p-4'}`}>
        <span className="font-mono text-[11px] tabular-nums text-[#f2f0ec]/65">
          #{String(showId).padStart(2, '0')}
        </span>
        <Film className={`${compact ? 'h-3.5 w-3.5' : 'h-4 w-4'} text-[#e0a13a]/80`} />
      </div>

      <div className={`relative z-10 ${compact ? 'p-2.5' : 'p-4'}`}>
        <p
          className={`font-display font-semibold leading-tight text-[#f2f0ec] ${
            compact ? 'text-xs line-clamp-2' : 'text-lg line-clamp-3'
          }`}
        >
          {title}
        </p>
        {!compact && subtitle && (
          <p className="mt-1 text-xs text-[#9b9ea8] truncate">{subtitle}</p>
        )}
      </div>
    </div>
  );
}
