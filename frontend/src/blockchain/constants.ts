export const DEPLOYED_CONTRACT_ADDRESS =
  '0x6BC2A90ae28F4E217477f00Ff1a7dfA23e0f6233';

export const SEPOLIA_CHAIN_ID = 11155111;
export const SEPOLIA_CHAIN_ID_HEX = '0xaa36a7';
export const SEPOLIA_RPC_URL = 'https://ethereum-sepolia-rpc.publicnode.com';

export const LOCALHOST_CHAIN_ID = 31337;
export const LOCALHOST_CHAIN_ID_HEX = '0x7a69';
export const LOCALHOST_RPC_URL = 'http://127.0.0.1:8545';
export const ZERO_ADDRESS = '0x0000000000000000000000000000000000000000';

export const VERIFIED_ORGANIZERS: Record<string, string> = {
  '0x233f11fbcc073cfe4469b2d2cf18b8c4133eb545': 'Official Sepolia Organizer',
  '0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266': 'Primary Sandbox Organizer',
};

const VERIFIED_STORAGE_KEY = 'marquee_verified_organizers_v1';
const CUSTOM_META_STORAGE_KEY = 'marquee_show_meta_v1';

export const PRESET_POSTERS: { label: string; url: string }[] = [
  {
    label: 'Solaris',
    url: '/src/assets/images/poster_solaris_drift_1796399945230.jpg',
  },
  {
    label: 'Kyoto',
    url: '/src/assets/images/poster_midnight_kyoto_1796399945744.jpg',
  },
  {
    label: 'Amber',
    url: '/src/assets/images/poster_amber_glass_1796399945938.jpg',
  },
  {
    label: 'Meridian',
    url: '/src/assets/images/poster_northern_meridian_1796399946667.jpg',
  },
];

export function loadVerifiedOrganizers(): Record<string, string> {
  const merged = { ...VERIFIED_ORGANIZERS };
  if (typeof window === 'undefined') return merged;
  try {
    const raw = window.localStorage.getItem(VERIFIED_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Record<string, string>;
      for (const [addr, label] of Object.entries(parsed)) {
        merged[addr.toLowerCase()] = label;
      }
    }
  } catch {
    // Ignore invalid storage
  }
  return merged;
}

export function registerVerifiedOrganizer(
  address: string,
  label = 'Verified Organizer'
): void {
  if (typeof window === 'undefined' || !address) return;
  try {
    const raw = window.localStorage.getItem(VERIFIED_STORAGE_KEY);
    const current = raw ? (JSON.parse(raw) as Record<string, string>) : {};
    current[address.toLowerCase()] = label.trim() || 'Verified Organizer';
    window.localStorage.setItem(VERIFIED_STORAGE_KEY, JSON.stringify(current));
  } catch {
    // Ignore storage errors
  }
}

export function isVerifiedOrganizer(address: string | null | undefined): boolean {
  if (!address) return false;
  return Boolean(loadVerifiedOrganizers()[address.toLowerCase()]);
}

export function saveCustomMovieMeta(
  movieName: string,
  meta: Partial<ShowVisualMeta>
): void {
  if (typeof window === 'undefined' || !movieName.trim()) return;
  try {
    const raw = window.localStorage.getItem(CUSTOM_META_STORAGE_KEY);
    const current = raw
      ? (JSON.parse(raw) as Record<string, Partial<ShowVisualMeta>>)
      : {};
    current[movieName.trim().toLowerCase()] = meta;
    window.localStorage.setItem(CUSTOM_META_STORAGE_KEY, JSON.stringify(current));
  } catch {
    // Ignore storage errors
  }
}

export function loadCustomMovieMeta(
  movieName: string
): Partial<ShowVisualMeta> | undefined {
  if (typeof window === 'undefined' || !movieName.trim()) return undefined;
  try {
    const raw = window.localStorage.getItem(CUSTOM_META_STORAGE_KEY);
    if (!raw) return undefined;
    const parsed = JSON.parse(raw) as Record<string, Partial<ShowVisualMeta>>;
    return parsed[movieName.trim().toLowerCase()];
  } catch {
    return undefined;
  }
}

export interface SandboxAccount {
  index: number;
  label: string;
  role: string;
  address: string;
}

export const SANDBOX_ACCOUNTS: SandboxAccount[] = [
  {
    index: 0,
    label: 'Account #0',
    role: 'Primary Organizer',
    address: '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266',
  },
  {
    index: 1,
    label: 'Account #1',
    role: 'Patron — Maya Lin',
    address: '0x70997970C51812dc3A010C7d01b50e0d17dc79C8',
  },
  {
    index: 2,
    label: 'Account #2',
    role: 'Patron — David Park',
    address: '0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC',
  },
  {
    index: 3,
    label: 'Account #3',
    role: 'Guest Organizer',
    address: '0x90F79bf6EB2c4f870365E785982E1f101E93b906',
  },
];

export interface ShowVisualMeta {
  director: string;
  genre: string;
  runtime: string;
  auditorium: string;
  showtime: string;
  format: string;
  synopsis: string;
  posterUrl?: string;
}

export const DEFAULT_MOVIE_META: Record<string, ShowVisualMeta> = {
  'solaris drift': {
    director: 'Elena Rostova',
    genre: 'Sci-Fi',
    runtime: '142 min',
    auditorium: 'Auditorium 1',
    showtime: 'Tonight, 19:30',
    format: '70mm DCP',
    synopsis:
      'An orbital cartographer stationed above a luminous ocean world records an acoustic signal that mirrors memories from her final winter on Earth.',
    posterUrl: '/src/assets/images/poster_solaris_drift_1796399945230.jpg',
  },
  'rain over pontocho': {
    director: 'Kenji Takahashi',
    genre: 'Neo-Noir',
    runtime: '118 min',
    auditorium: 'Auditorium 2',
    showtime: 'Tonight, 21:00',
    format: '35mm Print',
    synopsis:
      'During a relentless autumn monsoon in Kyoto, a retired watchmaker retraces a single evening along lantern-lit alleys to return an unclaimed heirloom.',
    posterUrl: '/src/assets/images/poster_midnight_kyoto_1796399945744.jpg',
  },
  'sonata in amber': {
    director: 'Claire Beaulieu',
    genre: 'Drama',
    runtime: '129 min',
    auditorium: 'Chamber Hall',
    showtime: 'Tomorrow, 18:15',
    format: '4K Laser',
    synopsis:
      'Over forty-eight hours before a brutalist conservatory closes for restoration, an acoustic architect and a pianist record a lost chamber score.',
    posterUrl: '/src/assets/images/poster_amber_glass_1796399945938.jpg',
  },
  'northern meridian': {
    director: 'Henrik Solberg',
    genre: 'Thriller',
    runtime: '134 min',
    auditorium: 'Auditorium 1',
    showtime: 'Tomorrow, 22:15',
    format: '70mm DCP',
    synopsis:
      'Tasked with opening a late-season passage across the Barents pack ice, an icebreaker crew intercepts an unscheduled distress beacon from a decommissioned buoy.',
    posterUrl: '/src/assets/images/poster_northern_meridian_1796399946667.jpg',
  },
};

export function resolveMovieMeta(
  movieName: string,
  customMeta?: Partial<ShowVisualMeta>
): ShowVisualMeta {
  const key = movieName.trim().toLowerCase();
  const base = DEFAULT_MOVIE_META[key];
  const stored = loadCustomMovieMeta(movieName);
  return {
    director:
      customMeta?.director ||
      stored?.director ||
      base?.director ||
      'Independent Screening',
    genre:
      customMeta?.genre || stored?.genre || base?.genre || 'Feature Film',
    runtime:
      customMeta?.runtime || stored?.runtime || base?.runtime || '115 min',
    auditorium:
      customMeta?.auditorium ||
      stored?.auditorium ||
      base?.auditorium ||
      'Main Hall',
    showtime:
      customMeta?.showtime ||
      stored?.showtime ||
      base?.showtime ||
      'Scheduled Screening',
    format:
      customMeta?.format || stored?.format || base?.format || '4K Digital',
    synopsis:
      customMeta?.synopsis ||
      stored?.synopsis ||
      base?.synopsis ||
      'On-chain ticketed screening backed by deterministic smart-contract escrow with instant self-service cancellation refunds.',
    posterUrl: customMeta?.posterUrl ?? stored?.posterUrl ?? base?.posterUrl,
  };
}
