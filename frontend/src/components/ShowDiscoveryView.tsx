import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  BadgeCheck,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Ticket,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  addressesEqual,
  formatEth,
  shortenAddress,
  type OnChainShow,
} from '../blockchain/contractEngine';
import { isVerifiedOrganizer, resolveMovieMeta } from '../blockchain/constants';
import { PosterArtwork } from './PosterArtwork';
import { SeatMapSection } from './SeatMapSection';

interface ShowDiscoveryViewProps {
  shows: OnChainShow[];
  activeShowId: number;
  onSelectShow: (showId: number) => void;
  selectedSeat: number | null;
  onSelectSeat: (seatNumber: number | null) => void;
  connectedAddress: string | null;
  onBookSeat: (showId: number, seatNumber: number) => Promise<void>;
  onCancelTicket: (showId: number, seatNumber: number) => Promise<void>;
  onWithdrawFunds: (showId: number) => Promise<void>;
  onOpenOrganizer: () => void;
  onConnectWallet: () => void;
  pendingAction: string | null;
  isWrongNetwork: boolean;
  onSwitchNetwork: () => void;
  mode?: 'sandbox' | 'metamask';
}

export function ShowDiscoveryView({
  shows,
  activeShowId,
  onSelectShow,
  selectedSeat,
  onSelectSeat,
  connectedAddress,
  onBookSeat,
  onCancelTicket,
  onWithdrawFunds,
  onOpenOrganizer,
  onConnectWallet,
  pendingAction,
  isWrongNetwork,
  onSwitchNetwork,
  mode = 'sandbox',
}: ShowDiscoveryViewProps) {
  const activeShow =
    shows.find((s) => s.id === activeShowId) ?? shows[0] ?? null;

  const [slideIndex, setSlideIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const seatMapRef = useRef<HTMLDivElement | null>(null);

  const safeSlideIndex = shows.length > 0 ? slideIndex % shows.length : 0;
  const slideShow = shows[safeSlideIndex] ?? activeShow;

  useEffect(() => {
    if (shows.length <= 1 || isPaused) return;
    const timer = window.setInterval(() => {
      setSlideIndex((prev) => (prev + 1) % shows.length);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [shows.length, isPaused]);

  if (!activeShow) {
    return (
      <div className="mx-auto max-w-[1280px] px-4 py-16 sm:px-6 lg:px-8">
        <div className="rounded-xl border border-white/[0.08] bg-[#121419] p-12 text-center">
          <h1 className="font-display text-2xl font-semibold text-[#F4F1EA]">
            No screenings published yet
          </h1>
          <p className="mx-auto mt-2 max-w-md text-sm text-[#9A9DA8]">
            Screenings published by organizers will appear here for seat
            selection and booking.
          </p>
          <button
            type="button"
            onClick={onOpenOrganizer}
            className="mt-6 inline-flex items-center gap-2 rounded-lg border border-white/15 bg-[#191C23] px-5 py-2.5 text-sm font-medium text-[#F4F1EA] hover:border-[#E2A43B]/70 transition-colors"
          >
            Go to Organizer Dashboard
          </button>
        </div>
      </div>
    );
  }

  const activeMeta = resolveMovieMeta(activeShow.movieName, activeShow.meta);
  const availableSeats = activeShow.totalSeats - activeShow.seatsBooked;
  const occupancyPct =
    activeShow.totalSeats > 0
      ? Math.round((activeShow.seatsBooked / activeShow.totalSeats) * 100)
      : 0;
  const mySeatCount = connectedAddress
    ? Object.values(activeShow.seats).filter((owner) =>
        addressesEqual(owner, connectedAddress)
      ).length
    : 0;
  const isOrganizer = addressesEqual(connectedAddress, activeShow.organizer);

  const slideMeta = slideShow
    ? resolveMovieMeta(slideShow.movieName, slideShow.meta)
    : null;
  const slideOpenSeats = slideShow
    ? slideShow.totalSeats - slideShow.seatsBooked
    : 0;
  const slideOrganizerVerified = slideShow
    ? isVerifiedOrganizer(slideShow.organizer)
    : false;
  const activeOrganizerVerified = isVerifiedOrganizer(activeShow.organizer);

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8 space-y-6">
      {/* Big Screen Sliding Show (Hero Carousel) */}
      {slideShow && slideMeta && (
        <section
          aria-label="Featured big screen slideshow"
          onMouseEnter={() => setIsPaused(true)}
          onMouseLeave={() => setIsPaused(false)}
          className="hero-cinema-slide relative overflow-hidden rounded-2xl border border-white/10 bg-[#0D0F14] shadow-2xl shadow-black/40"
        >
          <AnimatePresence mode="wait">
            <motion.div
              key={slideShow.id}
              initial={{ opacity: 0, x: 24 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -24 }}
              transition={{ duration: 0.35, ease: 'easeOut' }}
              className="relative min-h-[300px] sm:min-h-[360px] flex items-center"
            >
              {/* Ambient Cinema Backdrop */}
              {slideMeta.posterUrl && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 overflow-hidden"
                >
                  <img
                    src={slideMeta.posterUrl}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="h-full w-full scale-105 object-cover opacity-40 blur-md saturate-125"
                  />
                  <div className="hero-cinema-gradient absolute inset-0 bg-gradient-to-r from-[#090A0D]/95 via-[#090A0D]/80 to-[#090A0D]/40" />
                </div>
              )}

              <div className="relative z-10 grid w-full grid-cols-1 items-center gap-6 px-6 py-8 sm:px-12 sm:py-10 md:grid-cols-12">
                <div className="md:col-span-8 space-y-4">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E2A43B] px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#090A0D]">
                      Big Screen · Show #{slideShow.id}
                    </span>
                    <span className="rounded-full border border-white/15 bg-black/35 px-2.5 py-1 font-mono text-[11px] text-zinc-200">
                      {slideMeta.format}
                    </span>
                    <span className="text-zinc-300">
                      {slideMeta.genre} · {slideMeta.runtime} · {slideMeta.showtime}
                    </span>
                  </div>

                  <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-white">
                    {slideShow.movieName}
                  </h2>

                  <p className="max-w-xl text-sm sm:text-base leading-relaxed text-zinc-200 line-clamp-2">
                    {slideMeta.synopsis}
                  </p>

                  <div className="flex flex-wrap items-center gap-4 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        onSelectShow(slideShow.id);
                        onSelectSeat(null);
                        seatMapRef.current?.scrollIntoView({
                          behavior: 'smooth',
                          block: 'start',
                        });
                      }}
                      className="inline-flex items-center gap-2 rounded-lg bg-[#E2A43B] px-5 py-2.5 text-sm font-semibold text-[#090A0D] hover:bg-[#EDB75C] transition-colors"
                    >
                      <Ticket className="h-4 w-4" />
                      Book Seats · {formatEth(slideShow.ticketPrice)} ETH
                    </button>

                    <span className="font-mono text-xs tabular-nums text-zinc-200">
                      {slideOpenSeats} / {slideShow.totalSeats} seats open
                    </span>

                    {slideOrganizerVerified ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/40 bg-emerald-500/20 px-2.5 py-0.5 text-[11px] font-medium text-emerald-200">
                        <BadgeCheck className="h-3.5 w-3.5" />
                        Verified Organizer
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/40 bg-amber-500/20 px-2.5 py-0.5 text-[11px] font-medium text-amber-200">
                        <AlertTriangle className="h-3.5 w-3.5" />
                        Unverified Organizer
                      </span>
                    )}
                  </div>
                </div>

                <div className="hidden md:flex md:col-span-4 justify-end">
                  <PosterArtwork
                    title={slideShow.movieName}
                    showId={slideShow.id}
                    posterUrl={slideMeta.posterUrl}
                    subtitle={slideMeta.showtime}
                    className="w-44 aspect-[3/4] rounded-xl shadow-2xl shadow-black/70 ring-1 ring-white/15"
                  />
                </div>
              </div>
            </motion.div>
          </AnimatePresence>

          {shows.length > 1 && (
            <>
              <button
                type="button"
                aria-label="Previous featured show"
                onClick={() =>
                  setSlideIndex(
                    (prev) => (prev - 1 + shows.length) % shows.length
                  )
                }
                className="absolute left-3 top-1/2 z-20 -translate-y-1/2 inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-black/50 text-white hover:bg-black/75 transition-colors"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="Next featured show"
                onClick={() =>
                  setSlideIndex((prev) => (prev + 1) % shows.length)
                }
                className="absolute right-3 top-1/2 z-20 -translate-y-1/2 inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-black/50 text-white hover:bg-black/75 transition-colors"
              >
                <ChevronRight className="h-4 w-4" />
              </button>

              <div className="absolute bottom-3.5 left-1/2 z-20 flex -translate-x-1/2 items-center gap-2">
                {shows.map((s, idx) => {
                  const isCurrentSlide = idx === safeSlideIndex;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      aria-label={`Go to slide ${idx + 1}: ${s.movieName}`}
                      onClick={() => setSlideIndex(idx)}
                      className={`h-2 rounded-full transition-all duration-200 ${
                        isCurrentSlide
                          ? 'w-7 bg-[#E2A43B]'
                          : 'w-2 bg-white/40 hover:bg-white/70'
                      }`}
                    />
                  );
                })}
              </div>
            </>
          )}
        </section>
      )}

      {/* Customer Box-Office Toolbar: Program Heading + Show ID Selector */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium text-[#9A9DA8]">
            {mode === 'metamask'
              ? 'On-chain box office · Ethereum Sepolia (11155111)'
              : 'Local simulation mode · Deterministic EVM (31337)'}
          </p>
          <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#F4F1EA]">
            Now Showing
          </h1>
        </div>

        <div className="flex w-full items-center gap-2 sm:w-auto">
          <label
            htmlFor="show-id-selector"
            className="text-xs font-medium text-[#9A9DA8] whitespace-nowrap shrink-0"
          >
            Show ID
          </label>
          <div className="relative min-w-0 flex-1 sm:flex-initial">
            <select
              id="show-id-selector"
              value={activeShow.id}
              onChange={(e) => {
                onSelectShow(Number(e.target.value));
                onSelectSeat(null);
              }}
              className="h-10 w-full appearance-none truncate rounded-lg border border-white/12 bg-[#121419] pl-3.5 pr-9 text-sm text-[#F4F1EA] hover:border-white/25 focus:border-[#E2A43B] focus:outline-none transition-colors sm:w-auto sm:min-w-[280px]"
            >
              {shows.map((s) => (
                <option key={s.id} value={s.id}>
                  #{s.id} — {s.movieName} ({formatEth(s.ticketPrice)} ETH)
                </option>
              ))}
            </select>
            <ChevronDown
              aria-hidden="true"
              className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9A9DA8]"
            />
          </div>
        </div>
      </div>

      {/* Horizontal Screening Selector Strip: horizontal snap carousel on mobile, 4-col grid on desktop */}
      <div
        role="region"
        aria-label="Screening selector"
        className="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4 pb-1 snap-x snap-mandatory sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 sm:pb-0 lg:grid-cols-4"
      >
        {shows.map((show) => {
          const meta = resolveMovieMeta(show.movieName, show.meta);
          const isCurrent = show.id === activeShow.id;
          const openCount = show.totalSeats - show.seatsBooked;
          const fillPct =
            show.totalSeats > 0
              ? Math.round((show.seatsBooked / show.totalSeats) * 100)
              : 0;

          return (
            <button
              key={show.id}
              type="button"
              onClick={() => {
                onSelectShow(show.id);
                onSelectSeat(null);
              }}
              aria-pressed={isCurrent}
              className={`group relative flex w-[264px] shrink-0 snap-start items-stretch gap-3.5 overflow-hidden rounded-xl border p-2.5 text-left transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E2A43B] sm:w-auto sm:shrink ${
                isCurrent
                  ? 'border-[#E2A43B]/70 bg-[#191C23]'
                  : 'border-white/[0.08] bg-[#121419] hover:border-white/20 hover:bg-[#171A21]'
              }`}
            >
              <PosterArtwork
                title={show.movieName}
                showId={show.id}
                posterUrl={meta.posterUrl}
                compact
                className="w-16 aspect-[3/4] shrink-0 rounded-lg"
              />
              <div className="flex min-w-0 flex-1 flex-col justify-between py-0.5">
                <div>
                  <p className="font-mono text-[11px] tabular-nums text-[#9A9DA8]">
                    Show #{show.id}
                    <span aria-hidden="true"> · </span>
                    {meta.genre}
                  </p>
                  <p
                    className={`mt-0.5 font-display text-sm font-semibold leading-snug line-clamp-2 ${
                      isCurrent
                        ? 'text-[#F4F1EA]'
                        : 'text-[#E3E1DC] group-hover:text-white'
                    }`}
                  >
                    {show.movieName}
                  </p>
                </div>
                <div className="mt-2 flex items-baseline justify-between gap-2 text-xs">
                  <span className="font-mono font-medium tabular-nums text-[#E2A43B] whitespace-nowrap">
                    {formatEth(show.ticketPrice)} ETH
                  </span>
                  <span className="font-mono text-[11px] tabular-nums text-[#9A9DA8] whitespace-nowrap">
                    {openCount}/{show.totalSeats} open
                  </span>
                </div>
              </div>

              {/* Subtle bottom occupancy hairline */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] bg-white/[0.04]"
              >
                <span
                  className={`block h-full transition-all duration-300 ${
                    isCurrent ? 'bg-[#E2A43B]' : 'bg-white/20'
                  }`}
                  style={{ width: `${fillPct}%` }}
                />
              </span>
            </button>
          );
        })}
      </div>

      {/* Featured Active Screening Showcase with restrained atmospheric backdrop */}
      <section
        aria-label="Selected screening details"
        className="relative overflow-hidden rounded-xl border border-white/[0.08] bg-[#121419]"
      >
        {activeMeta.posterUrl && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 overflow-hidden"
          >
            <img
              src={activeMeta.posterUrl}
              alt=""
              referrerPolicy="no-referrer"
              className="h-full w-full scale-110 object-cover opacity-[0.11] blur-3xl saturate-125"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#121419]/85 via-[#121419]/75 to-[#121419]/95" />
          </div>
        )}

        <div className="relative z-10 p-5 sm:p-7">
          {/* Compact top row on mobile (poster + title side by side), full cinema split on sm+ */}
          <div className="flex flex-col gap-5 sm:flex-row sm:items-stretch sm:gap-7">
            <div className="flex items-start gap-4 sm:block sm:shrink-0">
              <PosterArtwork
                title={activeShow.movieName}
                showId={activeShow.id}
                posterUrl={activeMeta.posterUrl}
                subtitle={activeMeta.showtime}
                className="w-24 sm:w-40 aspect-[3/4] shrink-0 rounded-lg shadow-xl shadow-black/40"
              />

              {/* Mobile-only title lockup next to poster to keep above-the-fold tight */}
              <div className="min-w-0 flex-1 sm:hidden">
                <p className="font-mono text-xs tabular-nums text-[#E2A43B]">
                  Show #{activeShow.id}
                  <span className="text-[#9A9DA8]"> · {activeMeta.genre}</span>
                </p>
                <h2 className="mt-1 font-display text-xl font-bold leading-tight tracking-tight text-[#F4F1EA]">
                  {activeShow.movieName}
                </h2>
                <p className="mt-1.5 text-xs text-[#9A9DA8]">
                  {activeMeta.runtime} · {activeMeta.format}
                </p>
                <p className="mt-0.5 text-xs text-[#9A9DA8]">
                  {activeMeta.auditorium} · {activeMeta.showtime}
                </p>
              </div>
            </div>

            <div className="flex min-w-0 flex-1 flex-col justify-between gap-5">
              <div>
                <div className="hidden sm:flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#9A9DA8]">
                  <span className="font-mono tabular-nums text-[#E2A43B]">
                    Show #{activeShow.id}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{activeMeta.genre}</span>
                  <span aria-hidden="true">·</span>
                  <span>{activeMeta.runtime}</span>
                  <span aria-hidden="true">·</span>
                  <span>{activeMeta.format}</span>
                  <span aria-hidden="true">·</span>
                  <span>{activeMeta.auditorium}</span>
                  <span aria-hidden="true">·</span>
                  <span>{activeMeta.showtime}</span>
                </div>

                <h2 className="hidden sm:block mt-2 font-display text-3xl font-bold tracking-tight text-[#F4F1EA]">
                  {activeShow.movieName}
                </h2>

                <p className="sm:mt-2 max-w-2xl text-sm leading-relaxed text-[#B2B5C0]">
                  {activeMeta.synopsis}
                </p>

                <p className="mt-3 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs text-[#808491]">
                  <span>
                    Directed by{' '}
                    <span className="text-[#E3E1DC]">{activeMeta.director}</span>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    Organizer{' '}
                    <span className="font-mono tabular-nums text-[#E3E1DC]">
                      {shortenAddress(activeShow.organizer)}
                    </span>
                    {isOrganizer && (
                      <span className="ml-1 text-[#E2A43B]">(You)</span>
                    )}
                  </span>
                  {activeOrganizerVerified ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/35 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-400">
                      <BadgeCheck className="h-3 w-3" />
                      Verified Organizer
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/35 bg-amber-500/10 px-2 py-0.5 text-[11px] font-medium text-amber-400">
                      <AlertTriangle className="h-3 w-3" />
                      Unverified Organizer
                    </span>
                  )}
                </p>
              </div>

              {/* 4-column tabular hairline KPI strip */}
              <dl className="grid grid-cols-2 gap-y-4 border-t border-white/[0.08] pt-4 sm:grid-cols-4 sm:divide-x sm:divide-white/[0.08]">
                <div className="sm:pr-4">
                  <dt className="text-xs text-[#9A9DA8]">Ticket Price</dt>
                  <dd className="mt-1 font-mono text-lg font-semibold tabular-nums text-[#F4F1EA]">
                    {formatEth(activeShow.ticketPrice)}{' '}
                    <span className="text-xs font-normal text-[#9A9DA8]">
                      ETH
                    </span>
                  </dd>
                </div>
                <div className="sm:px-4">
                  <dt className="text-xs text-[#9A9DA8]">Seats Open</dt>
                  <dd className="mt-1 font-mono text-lg font-semibold tabular-nums text-[#F4F1EA]">
                    {availableSeats}
                    <span className="text-xs font-normal text-[#696E7A]">
                      {' '}
                      / {activeShow.totalSeats} ({100 - occupancyPct}%)
                    </span>
                  </dd>
                </div>
                <div className="sm:px-4">
                  <dt className="text-xs text-[#9A9DA8]">Escrow Collected</dt>
                  <dd className="mt-1 font-mono text-lg font-semibold tabular-nums text-[#E2A43B]">
                    {formatEth(activeShow.fundsCollected)}{' '}
                    <span className="text-xs font-normal text-[#9A9DA8]">
                      ETH
                    </span>
                  </dd>
                </div>
                <div className="sm:pl-4">
                  <dt className="text-xs text-[#9A9DA8]">Your Tickets</dt>
                  <dd className="mt-1 font-mono text-lg font-semibold tabular-nums text-emerald-400">
                    {mySeatCount}
                  </dd>
                </div>
              </dl>
            </div>
          </div>
        </div>
      </section>

      {/* Primary Interactive Focus: Auditorium Seat Map */}
      <div ref={seatMapRef}>
        <SeatMapSection
        show={activeShow}
        connectedAddress={connectedAddress}
        selectedSeat={selectedSeat}
        onSelectSeat={onSelectSeat}
        onBookSeat={onBookSeat}
        onCancelTicket={onCancelTicket}
        onWithdrawFunds={onWithdrawFunds}
        onConnectWallet={onConnectWallet}
        pendingAction={pendingAction}
        isWrongNetwork={isWrongNetwork}
        onSwitchNetwork={onSwitchNetwork}
      />
      </div>
    </div>
  );
}
