import { useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  BadgeCheck,
  Loader2,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { isVerifiedOrganizer } from '../blockchain/constants';
import {
  addressesEqual,
  formatEth,
  shortenAddress,
  type OnChainShow,
} from '../blockchain/contractEngine';

interface OrganizerDashboardViewProps {
  shows: OnChainShow[];
  connectedAddress: string | null;
  onWithdrawFunds: (showId: number) => Promise<void>;
  onRemoveShow: (showId: number) => Promise<void>;
  onVerifyOrganizer: (label: string) => Promise<void>;
  onOpenCreateShow: () => void;
  onInspectShow: (showId: number) => void;
  onOpenWalletTab: () => void;
  pendingAction: string | null;
  isWrongNetwork: boolean;
}

export function OrganizerDashboardView({
  shows,
  connectedAddress,
  onWithdrawFunds,
  onRemoveShow,
  onVerifyOrganizer,
  onOpenCreateShow,
  onInspectShow,
  onOpenWalletTab,
  pendingAction,
  isWrongNetwork,
}: OrganizerDashboardViewProps) {
  const [scope, setScope] = useState<'mine' | 'all'>('mine');
  const [searchQuery, setSearchQuery] = useState('');
  const [organizerLabel, setOrganizerLabel] = useState('');
  const connectedIsVerified = isVerifiedOrganizer(connectedAddress);

  const myShows = connectedAddress
    ? shows.filter((s) => addressesEqual(s.organizer, connectedAddress))
    : [];
  const scopedShows = scope === 'mine' ? myShows : shows;

  const trimmedQuery = searchQuery.trim().toLowerCase();
  const displayedShows = trimmedQuery
    ? scopedShows.filter(
        (s) =>
          s.movieName.toLowerCase().includes(trimmedQuery) ||
          String(s.id) === trimmedQuery.replace(/^#/, '') ||
          s.organizer.toLowerCase().includes(trimmedQuery)
      )
    : scopedShows;

  const totalEscrowAvailable = myShows.reduce(
    (sum, s) => sum + s.fundsCollected,
    0n
  );
  const totalWithdrawn = myShows.reduce((sum, s) => sum + s.totalWithdrawn, 0n);
  const totalTicketsSold = myShows.reduce((sum, s) => sum + s.seatsBooked, 0);
  const totalCapacity = myShows.reduce((sum, s) => sum + s.totalSeats, 0);

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8 space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium text-[#9A9DA8]">
            Escrow &amp; revenue settlement
          </p>
          <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#F4F1EA]">
            Organizer Dashboard
          </h1>
        </div>

        <button
          type="button"
          onClick={onOpenCreateShow}
          className="inline-flex h-10 self-start sm:self-auto items-center gap-1.5 rounded-lg bg-[#E2A43B] px-4 text-sm font-semibold text-[#090A0D] hover:bg-[#EDB75C] transition-colors whitespace-nowrap"
        >
          <Plus className="h-4 w-4" />
          Create Show
        </button>
      </div>

      {/* 4-column tabular KPI hairline strip */}
      <dl className="grid grid-cols-2 gap-4 rounded-xl border border-white/[0.08] bg-[#121419] p-5 lg:grid-cols-4 lg:divide-x lg:divide-white/[0.08]">
        <div className="lg:pr-5">
          <dt className="text-xs text-[#9A9DA8]">Your Organized Shows</dt>
          <dd className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#F4F1EA]">
            {myShows.length}
          </dd>
        </div>
        <div className="lg:px-5">
          <dt className="text-xs text-[#9A9DA8]">Withdrawable Escrow</dt>
          <dd className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#E2A43B]">
            {formatEth(totalEscrowAvailable)}{' '}
            <span className="text-sm font-normal text-[#9A9DA8]">ETH</span>
          </dd>
        </div>
        <div className="border-t border-white/[0.06] pt-4 lg:border-t-0 lg:px-5 lg:pt-0">
          <dt className="text-xs text-[#9A9DA8]">Total Withdrawn</dt>
          <dd className="mt-1 font-mono text-2xl font-semibold tabular-nums text-emerald-400">
            {formatEth(totalWithdrawn)}{' '}
            <span className="text-sm font-normal text-[#9A9DA8]">ETH</span>
          </dd>
        </div>
        <div className="border-t border-white/[0.06] pt-4 lg:border-t-0 lg:pl-5 lg:pt-0">
          <dt className="text-xs text-[#9A9DA8]">Tickets Sold</dt>
          <dd className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#F4F1EA]">
            {totalTicketsSold}
            <span className="text-sm font-normal text-[#696E7A]">
              {' '}
              / {totalCapacity}
            </span>
          </dd>
        </div>
      </dl>

      {/* Self-Service Organizer Verification Banner */}
      {connectedAddress && !connectedIsVerified && (
        <div className="flex flex-col gap-3 rounded-xl border border-amber-500/35 bg-amber-500/10 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <p className="text-sm font-semibold text-[#F4F1EA]">
              Verify your organizer wallet
            </p>
            <p className="text-xs text-[#9A9DA8]">
              Sign a cryptographic wallet message to mark{' '}
              <span className="font-mono">{shortenAddress(connectedAddress)}</span>{' '}
              as a Verified Organizer on your shows.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={organizerLabel}
              onChange={(e) => setOrganizerLabel(e.target.value)}
              placeholder="Cinema / Organizer name"
              className="h-9 rounded-lg border border-white/15 bg-[#121419] px-3 text-xs text-[#F4F1EA] placeholder:text-[#696E7A] focus:border-[#E2A43B] focus:outline-none"
            />
            <button
              type="button"
              disabled={pendingAction !== null || isWrongNetwork}
              onClick={() =>
                onVerifyOrganizer(organizerLabel.trim() || 'Verified Organizer')
              }
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#E2A43B] px-3.5 text-xs font-semibold text-[#090A0D] hover:bg-[#EDB75C] disabled:opacity-50 transition-colors whitespace-nowrap"
            >
              <BadgeCheck className="h-3.5 w-3.5" />
              {pendingAction === 'verify-organizer'
                ? 'Signing…'
                : 'Verify Wallet'}
            </button>
          </div>
        </div>
      )}

      {/* Scope Toggle + Live Client-Side Search Filter */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div
          role="group"
          aria-label="Filter organizer ledger"
          className="inline-flex items-center gap-1 rounded-lg border border-white/[0.08] bg-[#121419] p-1 w-fit"
        >
          <button
            type="button"
            onClick={() => setScope('mine')}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              scope === 'mine'
                ? 'bg-[#232731] text-[#F4F1EA]'
                : 'text-[#9A9DA8] hover:text-[#F4F1EA]'
            }`}
          >
            My Shows ({myShows.length})
          </button>
          <button
            type="button"
            onClick={() => setScope('all')}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              scope === 'all'
                ? 'bg-[#232731] text-[#F4F1EA]'
                : 'text-[#9A9DA8] hover:text-[#F4F1EA]'
            }`}
          >
            All Contract Shows ({shows.length})
          </button>
        </div>

        <div className="relative w-full sm:w-64">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#696E7A]"
          />
          <label htmlFor="organizer-search" className="sr-only">
            Filter shows by title or ID
          </label>
          <input
            id="organizer-search"
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter by title or #ID"
            className="h-9 w-full rounded-lg border border-white/10 bg-[#121419] pl-8 pr-3 text-xs text-[#F4F1EA] placeholder:text-[#696E7A] focus:border-[#E2A43B] focus:outline-none"
          />
        </div>
      </div>

      {scopedShows.length === 0 ? (
        <div className="rounded-xl border border-white/[0.08] bg-[#121419] p-12 text-center">
          <h2 className="font-display text-xl font-semibold text-[#F4F1EA]">
            {connectedAddress
              ? 'No shows organized by this wallet'
              : 'Connect an organizer wallet'}
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-[#9A9DA8]">
            Publish a new show with your current address, or switch to Account
            #0 in the Wallet tab to manage the seeded screenings.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onOpenCreateShow}
              className="rounded-lg bg-[#E2A43B] px-5 py-2.5 text-sm font-semibold text-[#090A0D] hover:bg-[#EDB75C] transition-colors"
            >
              Create Show
            </button>
            <button
              type="button"
              onClick={onOpenWalletTab}
              className="rounded-lg border border-white/12 px-5 py-2.5 text-sm font-medium text-[#F4F1EA] hover:bg-[#191C23] transition-colors"
            >
              Switch Account
            </button>
          </div>
        </div>
      ) : displayedShows.length === 0 ? (
        <div className="rounded-xl border border-white/[0.08] bg-[#121419] p-10 text-center">
          <p className="text-sm text-[#9A9DA8]">
            No screenings match &ldquo;{searchQuery}&rdquo;.
          </p>
          <button
            type="button"
            onClick={() => setSearchQuery('')}
            className="mt-3 text-xs font-medium text-[#E2A43B] hover:underline"
          >
            Clear search
          </button>
        </div>
      ) : (
        <>
          {/* Mobile stacked cards (< md) to avoid awkward horizontal table scroll */}
          <div className="space-y-3 md:hidden">
            {displayedShows.map((show) => {
              const isMine = addressesEqual(connectedAddress, show.organizer);
              const pct =
                show.totalSeats > 0
                  ? Math.round((show.seatsBooked / show.totalSeats) * 100)
                  : 0;
              const isWithdrawing = pendingAction === `withdraw-${show.id}`;
              const anyPending = pendingAction !== null;

              return (
                <article
                  key={show.id}
                  className="rounded-xl border border-white/[0.08] bg-[#121419] p-4 space-y-3.5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-mono text-[11px] tabular-nums text-[#9A9DA8]">
                        Show #{show.id} · {formatEth(show.ticketPrice)} ETH
                      </p>
                      <button
                        type="button"
                        onClick={() => onInspectShow(show.id)}
                        className="mt-0.5 inline-flex items-center gap-1 font-display text-base font-semibold text-[#F4F1EA] hover:text-[#E2A43B] text-left"
                      >
                        <span>{show.movieName}</span>
                        <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-[#696E7A]" />
                      </button>
                    </div>
                    <span className="font-mono text-sm font-semibold tabular-nums text-[#E2A43B] whitespace-nowrap">
                      {formatEth(show.fundsCollected)} ETH
                    </span>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/[0.08]">
                      <div
                        className="h-full rounded-full bg-[#E2A43B]"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="font-mono text-xs tabular-nums text-[#9A9DA8] whitespace-nowrap">
                      {show.seatsBooked}/{show.totalSeats} ({pct}%)
                    </span>
                  </div>

                  <div className="flex items-center justify-between border-t border-white/[0.06] pt-3 text-xs">
                    <span className="font-mono tabular-nums text-[#696E7A]">
                      Withdrawn: {formatEth(show.totalWithdrawn)} ETH
                    </span>
                    {isMine ? (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={
                            anyPending ||
                            show.fundsCollected <= 0n ||
                            isWrongNetwork
                          }
                          onClick={() => onWithdrawFunds(show.id)}
                          aria-label={`Withdraw funds for ${show.movieName}`}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#E2A43B] px-3.5 py-2 text-xs font-semibold text-[#090A0D] hover:bg-[#EDB75C] disabled:bg-[#232731] disabled:text-[#696E7A] transition-colors whitespace-nowrap"
                        >
                          {isWithdrawing ? (
                            <>
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              Withdrawing…
                            </>
                          ) : show.fundsCollected > 0n ? (
                            <>
                              <ArrowDownLeft className="h-3.5 w-3.5" />
                              Withdraw Funds
                            </>
                          ) : (
                            'Settled'
                          )}
                        </button>
                        <button
                          type="button"
                          disabled={anyPending || isWrongNetwork || show.fundsCollected > 0n}
                          onClick={() => onRemoveShow(show.id)}
                          title={
                            show.fundsCollected > 0n
                              ? 'Withdraw escrow funds before removing'
                              : `Remove ${show.movieName}`
                          }
                          aria-label={`Remove ${show.movieName}`}
                          className="inline-flex items-center justify-center rounded-lg border border-red-500/30 bg-red-500/10 p-2 text-red-300 hover:bg-red-500/20 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ) : (
                      <span className="text-[#696E7A]">Organizer only</span>
                    )}
                  </div>
                </article>
              );
            })}
          </div>

          {/* Desktop high-density ledger table (md+) */}
          <div className="hidden md:block overflow-hidden rounded-xl border border-white/[0.08] bg-[#121419]">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[740px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-white/[0.08] text-xs font-medium text-[#9A9DA8]">
                    <th scope="col" className="px-5 py-3.5">
                      ID
                    </th>
                    <th scope="col" className="px-5 py-3.5">
                      Screening
                    </th>
                    <th scope="col" className="px-5 py-3.5 text-right">
                      Price
                    </th>
                    <th scope="col" className="px-5 py-3.5">
                      Occupancy
                    </th>
                    <th scope="col" className="px-5 py-3.5 text-right">
                      Escrow Balance
                    </th>
                    <th scope="col" className="px-5 py-3.5 text-right">
                      Withdrawn
                    </th>
                    <th scope="col" className="px-5 py-3.5 text-right">
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {displayedShows.map((show) => {
                    const isMine = addressesEqual(
                      connectedAddress,
                      show.organizer
                    );
                    const pct =
                      show.totalSeats > 0
                        ? Math.round((show.seatsBooked / show.totalSeats) * 100)
                        : 0;
                    const isWithdrawing =
                      pendingAction === `withdraw-${show.id}`;
                    const anyPending = pendingAction !== null;

                    return (
                      <tr
                        key={show.id}
                        className="transition-colors hover:bg-white/[0.02]"
                      >
                        <td className="px-5 py-4 font-mono text-xs tabular-nums text-[#9A9DA8]">
                          #{show.id}
                        </td>
                        <td className="px-5 py-4">
                          <button
                            type="button"
                            onClick={() => onInspectShow(show.id)}
                            className="group inline-flex items-center gap-1 font-medium text-[#F4F1EA] hover:text-[#E2A43B] transition-colors text-left"
                          >
                            <span>{show.movieName}</span>
                            <ArrowUpRight className="h-3.5 w-3.5 text-[#696E7A] group-hover:text-[#E2A43B]" />
                          </button>
                          <p className="mt-0.5 flex items-center gap-1.5 font-mono text-[11px] tabular-nums text-[#696E7A]">
                            <span>
                              {shortenAddress(show.organizer)}
                              {isMine ? ' (You)' : ''}
                            </span>
                            {isVerifiedOrganizer(show.organizer) && (
                              <span
                                title="Verified Organizer"
                                className="inline-flex items-center gap-0.5 text-emerald-400"
                              >
                                <BadgeCheck className="h-3.5 w-3.5" />
                              </span>
                            )}
                          </p>
                        </td>
                        <td className="px-5 py-4 text-right font-mono text-xs tabular-nums text-[#D8D6D0]">
                          {formatEth(show.ticketPrice)} ETH
                        </td>
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-3">
                            <div className="h-1.5 w-24 overflow-hidden rounded-full bg-white/[0.08]">
                              <div
                                className="h-full rounded-full bg-[#E2A43B]"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                            <span className="font-mono text-xs tabular-nums text-[#9A9DA8]">
                              {show.seatsBooked}/{show.totalSeats} ({pct}%)
                            </span>
                          </div>
                        </td>
                        <td className="px-5 py-4 text-right font-mono text-sm font-semibold tabular-nums text-[#E2A43B]">
                          {formatEth(show.fundsCollected)} ETH
                        </td>
                        <td className="px-5 py-4 text-right font-mono text-xs tabular-nums text-emerald-400">
                          {formatEth(show.totalWithdrawn)} ETH
                        </td>
                        <td className="px-5 py-4 text-right">
                          {isMine ? (
                            <div className="inline-flex items-center justify-end gap-2">
                              <button
                                type="button"
                                disabled={
                                  anyPending ||
                                  show.fundsCollected <= 0n ||
                                  isWrongNetwork
                                }
                                onClick={() => onWithdrawFunds(show.id)}
                                aria-label={`Withdraw funds for ${show.movieName}`}
                                className="inline-flex items-center gap-1.5 rounded-lg bg-[#E2A43B] px-3.5 py-2 text-xs font-semibold text-[#090A0D] hover:bg-[#EDB75C] disabled:bg-[#232731] disabled:text-[#696E7A] disabled:cursor-not-allowed transition-colors whitespace-nowrap"
                              >
                                {isWithdrawing ? (
                                  <>
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                    Withdrawing…
                                  </>
                                ) : show.fundsCollected > 0n ? (
                                  <>
                                    <ArrowDownLeft className="h-3.5 w-3.5" />
                                    Withdraw Funds
                                  </>
                                ) : (
                                  'Settled'
                                )}
                              </button>
                              <button
                                type="button"
                                disabled={anyPending || isWrongNetwork || show.fundsCollected > 0n}
                                onClick={() => onRemoveShow(show.id)}
                                title={
                                  show.fundsCollected > 0n
                                    ? 'Withdraw escrow funds before removing'
                                    : `Remove ${show.movieName}`
                                }
                                aria-label={`Remove ${show.movieName}`}
                                className="inline-flex items-center justify-center rounded-lg border border-red-500/30 bg-red-500/10 p-2 text-red-300 hover:bg-red-500/20 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          ) : (
                            <span className="text-xs text-[#696E7A] whitespace-nowrap">
                              Organizer only
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
