import { useState } from 'react';
import {
  ArrowUpRight,
  Check,
  Copy,
  Loader2,
  RotateCcw,
  Wallet,
} from 'lucide-react';
import {
  formatEth,
  shortenAddress,
  type ActiveTicketRecord,
} from '../blockchain/contractEngine';
import { resolveMovieMeta } from '../blockchain/constants';
import { PosterArtwork } from './PosterArtwork';

interface MyTicketsViewProps {
  tickets: ActiveTicketRecord[];
  connectedAddress: string | null;
  onConnectWallet: () => void;
  onCancelTicket: (showId: number, seatNumber: number) => Promise<void>;
  onInspectSeatMap: (showId: number, seatNumber: number) => void;
  onBrowseShows: () => void;
  pendingAction: string | null;
  isWrongNetwork: boolean;
}

function TicketBarcode({ seed }: { seed: string }) {
  // Deterministic crisp vertical admittance bars derived from showId/seat/txHash
  const bars: { x: number; w: number; opacity: number }[] = [];
  let cursor = 0;
  for (let i = 0; i < 28; i++) {
    const code = seed.charCodeAt(i % seed.length) + i * 17;
    const width = code % 3 === 0 ? 2.6 : code % 2 === 0 ? 1.6 : 1;
    const gap = code % 4 === 0 ? 2.4 : 1.5;
    bars.push({
      x: cursor,
      w: width,
      opacity: code % 5 === 0 ? 0.45 : 0.78,
    });
    cursor += width + gap;
  }

  return (
    <svg
      viewBox={`0 0 ${Math.ceil(cursor)} 22`}
      aria-hidden="true"
      className="h-5 w-24 text-[#9A9DA8]"
    >
      {bars.map((b, idx) => (
        <rect
          key={idx}
          x={b.x}
          y={0}
          width={b.w}
          height={22}
          rx={0.4}
          fill="currentColor"
          fillOpacity={b.opacity}
        />
      ))}
    </svg>
  );
}

export function MyTicketsView({
  tickets,
  connectedAddress,
  onConnectWallet,
  onCancelTicket,
  onInspectSeatMap,
  onBrowseShows,
  pendingAction,
  isWrongNetwork,
}: MyTicketsViewProps) {
  const [filterShowId, setFilterShowId] = useState<number | 'all'>('all');
  const [copiedTx, setCopiedTx] = useState<string | null>(null);

  const uniqueShows = Array.from(
    new Map(tickets.map((t) => [t.showId, t.movieName])).entries()
  );

  const visibleTickets =
    filterShowId === 'all'
      ? tickets
      : tickets.filter((t) => t.showId === filterShowId);

  const totalEscrowed = tickets.reduce((acc, t) => acc + t.ticketPrice, 0n);
  const refundableValue = tickets.reduce(
    (acc, t) => (t.canRefund ? acc + t.ticketPrice : acc),
    0n
  );
  const refundableCount = tickets.filter((t) => t.canRefund).length;

  const handleCopyHash = async (hash: string) => {
    try {
      await navigator.clipboard.writeText(hash);
      setCopiedTx(hash);
      setTimeout(() => setCopiedTx(null), 1600);
    } catch {
      // Clipboard may be unavailable in restricted contexts
    }
  };

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8 space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium text-[#9A9DA8]">
            {connectedAddress
              ? `Wallet ${shortenAddress(connectedAddress)}`
              : 'Ticket ledger'}
          </p>
          <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#F4F1EA]">
            My Tickets
          </h1>
        </div>

        <button
          type="button"
          onClick={onBrowseShows}
          className="self-start sm:self-auto rounded-lg border border-white/15 bg-[#191C23] px-4 py-2 text-sm font-medium text-[#F4F1EA] hover:border-[#E2A43B]/60 hover:bg-[#20242E] transition-colors whitespace-nowrap"
        >
          Book Another Seat
        </button>
      </div>

      {/* Summary KPI Hairline Strip */}
      <dl className="grid grid-cols-1 gap-4 rounded-xl border border-white/[0.08] bg-[#121419] p-5 sm:grid-cols-3 sm:divide-x sm:divide-white/[0.08]">
        <div className="sm:pr-5">
          <dt className="text-xs text-[#9A9DA8]">Active Bookings</dt>
          <dd className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#F4F1EA]">
            {tickets.length}
          </dd>
        </div>
        <div className="border-t border-white/[0.06] pt-4 sm:border-t-0 sm:px-5 sm:pt-0">
          <dt className="text-xs text-[#9A9DA8]">Total Ticket Value</dt>
          <dd className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#E2A43B]">
            {formatEth(totalEscrowed)}{' '}
            <span className="text-sm font-normal text-[#9A9DA8]">ETH</span>
          </dd>
        </div>
        <div className="border-t border-white/[0.06] pt-4 sm:border-t-0 sm:pl-5 sm:pt-0">
          <dt className="text-xs text-[#9A9DA8]">
            Refundable Now ({refundableCount})
          </dt>
          <dd className="mt-1 font-mono text-2xl font-semibold tabular-nums text-emerald-400">
            {formatEth(refundableValue)}{' '}
            <span className="text-sm font-normal text-[#9A9DA8]">ETH</span>
          </dd>
        </div>
      </dl>

      {!connectedAddress ? (
        <div className="rounded-xl border border-white/[0.08] bg-[#121419] p-12 text-center">
          <h2 className="font-display text-xl font-semibold text-[#F4F1EA]">
            Connect your wallet to view active tickets
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-[#9A9DA8]">
            Seat ownership is recorded directly on-chain under your wallet
            address. Connect to inspect bookings or claim cancellation refunds.
          </p>
          <button
            type="button"
            onClick={onConnectWallet}
            className="mt-6 inline-flex items-center gap-2 rounded-lg bg-[#E2A43B] px-5 py-2.5 text-sm font-semibold text-[#090A0D] hover:bg-[#EDB75C] transition-colors"
          >
            <Wallet className="h-4 w-4" />
            Connect Wallet
          </button>
        </div>
      ) : tickets.length === 0 ? (
        <div className="rounded-xl border border-white/[0.08] bg-[#121419] p-12 text-center">
          <h2 className="font-display text-xl font-semibold text-[#F4F1EA]">
            No active tickets for {shortenAddress(connectedAddress)}
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-[#9A9DA8]">
            Select any screening to reserve seats on the auditorium map. Every
            ticket can be refunded prior to organizer payout.
          </p>
          <button
            type="button"
            onClick={onBrowseShows}
            className="mt-6 rounded-lg bg-[#E2A43B] px-5 py-2.5 text-sm font-semibold text-[#090A0D] hover:bg-[#EDB75C] transition-colors"
          >
            Browse Screenings
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Interactive Show Filter Bar (segmented buttons) */}
          {uniqueShows.length > 1 && (
            <div
              role="group"
              aria-label="Filter tickets by screening"
              className="flex flex-wrap items-center gap-1 rounded-lg border border-white/[0.08] bg-[#121419] p-1 w-fit"
            >
              <button
                type="button"
                onClick={() => setFilterShowId('all')}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  filterShowId === 'all'
                    ? 'bg-[#232731] text-[#F4F1EA]'
                    : 'text-[#9A9DA8] hover:text-[#F4F1EA]'
                }`}
              >
                All Shows ({tickets.length})
              </button>
              {uniqueShows.map(([showId, name]) => (
                <button
                  key={showId}
                  type="button"
                  onClick={() => setFilterShowId(showId)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    filterShowId === showId
                      ? 'bg-[#232731] text-[#F4F1EA]'
                      : 'text-[#9A9DA8] hover:text-[#F4F1EA]'
                  }`}
                >
                  #{showId} {name}
                </button>
              ))}
            </div>
          )}

          {/* Authentic Perforated Cinema Ticket Stub List */}
          <div className="space-y-3.5">
            {visibleTickets.map((ticket) => {
              const meta = resolveMovieMeta(ticket.movieName, ticket.meta);
              const isCancelling =
                pendingAction === `cancel-${ticket.showId}-${ticket.seatNumber}`;
              const anyPending = pendingAction !== null;

              return (
                <article
                  key={`${ticket.showId}-${ticket.seatNumber}`}
                  className="group relative flex flex-col justify-between overflow-hidden rounded-xl border border-white/[0.09] bg-[#121419] transition-colors hover:border-white/[0.16] md:flex-row"
                >
                  <div className="flex flex-1 items-start gap-4 p-5">
                    <PosterArtwork
                      title={ticket.movieName}
                      showId={ticket.showId}
                      posterUrl={meta.posterUrl}
                      compact
                      className="w-16 aspect-[3/4] shrink-0 rounded-lg"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#9A9DA8]">
                        <span className="font-mono tabular-nums text-[#E2A43B]">
                          Show #{ticket.showId}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{meta.showtime}</span>
                        <span aria-hidden="true">·</span>
                        <span>{meta.auditorium}</span>
                        <span aria-hidden="true">·</span>
                        <span>{meta.format}</span>
                      </div>

                      <h2 className="mt-1 font-display text-lg font-semibold text-[#F4F1EA] truncate">
                        {ticket.movieName}
                      </h2>

                      <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[#9A9DA8]">
                        <span>
                          Escrow:{' '}
                          <span
                            className={
                              ticket.canRefund
                                ? 'text-emerald-400'
                                : 'text-amber-300'
                            }
                          >
                            {ticket.canRefund
                              ? 'Held in escrow (refundable)'
                              : 'Settled to organizer'}
                          </span>
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopyHash(ticket.txHash)}
                          className="inline-flex items-center gap-1 font-mono text-[11px] text-[#787C88] hover:text-[#F4F1EA] transition-colors"
                          aria-label={`Copy transaction hash for seat ${ticket.seatLabel}`}
                        >
                          <span>Tx {shortenAddress(ticket.txHash, 6)}</span>
                          {copiedTx === ticket.txHash ? (
                            <Check className="h-3 w-3 text-emerald-400" />
                          ) : (
                            <Copy className="h-3 w-3" />
                          )}
                        </button>
                      </div>

                      <div className="mt-3 hidden sm:flex items-center gap-3 pt-2.5 border-t border-white/[0.05]">
                        <TicketBarcode
                          seed={`${ticket.showId}-${ticket.seatNumber}-${ticket.txHash}`}
                        />
                        <span className="font-mono text-[10px] tracking-wider text-[#696E7A] tabular-nums">
                          ADMIT ONE · SEAT #{ticket.seatNumber}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Perforated Ticket Stub Tear Line with Top & Bottom Semicircular Cutouts */}
                  <div className="relative flex flex-row items-center justify-between gap-5 border-t border-dashed border-white/15 bg-[#161921] px-5 py-4 md:w-80 md:border-t-0 md:border-l">
                    <span
                      aria-hidden="true"
                      className="hidden md:block absolute -left-2.5 -top-2.5 h-5 w-5 rounded-full border border-white/[0.09] bg-[#090A0D]"
                    />
                    <span
                      aria-hidden="true"
                      className="hidden md:block absolute -left-2.5 -bottom-2.5 h-5 w-5 rounded-full border border-white/[0.09] bg-[#090A0D]"
                    />

                    <div>
                      <p className="text-[11px] text-[#9A9DA8]">Seat</p>
                      <p className="font-mono text-2xl font-semibold tabular-nums text-[#F4F1EA]">
                        {ticket.seatLabel}
                      </p>
                      <p className="font-mono text-xs tabular-nums text-[#E2A43B]">
                        {formatEth(ticket.ticketPrice)} ETH
                      </p>
                    </div>

                    <div className="flex flex-col items-end gap-2">
                      <button
                        type="button"
                        disabled={
                          anyPending || !ticket.canRefund || isWrongNetwork
                        }
                        onClick={() =>
                          onCancelTicket(ticket.showId, ticket.seatNumber)
                        }
                        aria-label={`Cancel and refund seat ${ticket.seatLabel} for ${ticket.movieName}`}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/50 bg-emerald-600/90 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
                      >
                        {isCancelling ? (
                          <>
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            Refunding…
                          </>
                        ) : (
                          <>
                            <RotateCcw className="h-3.5 w-3.5" />
                            Cancel &amp; Refund
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          onInspectSeatMap(ticket.showId, ticket.seatNumber)
                        }
                        className="inline-flex items-center gap-1 text-xs text-[#9A9DA8] hover:text-[#F4F1EA] transition-colors whitespace-nowrap"
                      >
                        <span>View seat map</span>
                        <ArrowUpRight className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
