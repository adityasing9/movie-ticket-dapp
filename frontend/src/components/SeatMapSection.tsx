import { Fragment } from 'react';
import {
  ArrowDownLeft,
  Check,
  Loader2,
  RotateCcw,
  ShieldCheck,
  Ticket,
  Wallet,
  X,
} from 'lucide-react';
import {
  addressesEqual,
  formatEth,
  formatSeatLabel,
  getSeatLayout,
  shortenAddress,
  type OnChainShow,
} from '../blockchain/contractEngine';
import { DEPLOYED_CONTRACT_ADDRESS, ZERO_ADDRESS } from '../blockchain/constants';

interface SeatMapSectionProps {
  show: OnChainShow;
  connectedAddress: string | null;
  selectedSeat: number | null;
  onSelectSeat: (seatNumber: number | null) => void;
  onBookSeat: (showId: number, seatNumber: number) => Promise<void>;
  onCancelTicket: (showId: number, seatNumber: number) => Promise<void>;
  onWithdrawFunds: (showId: number) => Promise<void>;
  onConnectWallet: () => void;
  pendingAction: string | null;
  isWrongNetwork: boolean;
  onSwitchNetwork: () => void;
}

export function SeatMapSection({
  show,
  connectedAddress,
  selectedSeat,
  onSelectSeat,
  onBookSeat,
  onCancelTicket,
  onWithdrawFunds,
  onConnectWallet,
  pendingAction,
  isWrongNetwork,
  onSwitchNetwork,
}: SeatMapSectionProps) {
  const layout = getSeatLayout(show.totalSeats);
  const isOrganizer = addressesEqual(connectedAddress, show.organizer);

  const mySeats = Object.entries(show.seats)
    .filter(([, owner]) => addressesEqual(owner, connectedAddress))
    .map(([num]) => Number(num))
    .sort((a, b) => a - b);

  const selectedOwner =
    selectedSeat !== null ? show.seats[selectedSeat] ?? ZERO_ADDRESS : null;
  const selectedIsAvailable =
    selectedSeat !== null && addressesEqual(selectedOwner, ZERO_ADDRESS);
  const selectedIsMine =
    selectedSeat !== null && addressesEqual(selectedOwner, connectedAddress);
  const selectedCanRefund =
    selectedIsMine && show.fundsCollected >= show.ticketPrice;

  const isBookingThis = pendingAction === `book-${show.id}-${selectedSeat}`;
  const isCancellingThis =
    pendingAction === `cancel-${show.id}-${selectedSeat}`;
  const isWithdrawingThis = pendingAction === `withdraw-${show.id}`;
  const anyPending = pendingAction !== null;

  return (
    <section
      aria-labelledby="seat-map-heading"
      className="overflow-hidden rounded-xl border border-white/[0.08] bg-[#121419]"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12">
        {/* Left: Interactive Auditorium Seat Grid */}
        <div className="p-5 sm:p-8 lg:col-span-8 lg:border-r lg:border-white/[0.08]">
          <div className="flex flex-wrap items-baseline justify-between gap-4 pb-6 border-b border-white/[0.06]">
            <div>
              <h2
                id="seat-map-heading"
                className="font-display text-xl font-semibold text-[#F4F1EA]"
              >
                Auditorium Seat Map
              </h2>
              <p className="mt-1 text-sm text-[#9A9DA8]">
                Select an available seat to escrow ETH, or click your green seat
                to cancel and refund.
              </p>
            </div>
            <span className="font-mono text-xs tabular-nums text-[#9A9DA8]">
              {show.totalSeats - show.seatsBooked} / {show.totalSeats} open
            </span>
          </div>

          {/* Architectural Curved Cinema Screen with Soft Projection Beam */}
          <div className="relative mt-6 mb-7 flex flex-col items-center">
            <svg
              viewBox="0 0 460 30"
              aria-hidden="true"
              className="w-full max-w-[460px] h-7 overflow-visible"
            >
              <defs>
                <linearGradient
                  id="cinema-screen-stroke"
                  x1="0%"
                  y1="0%"
                  x2="100%"
                  y2="0%"
                >
                  <stop offset="0%" stopColor="#E2A43B" stopOpacity="0.1" />
                  <stop offset="50%" stopColor="#F4F1EA" stopOpacity="0.85" />
                  <stop offset="100%" stopColor="#E2A43B" stopOpacity="0.1" />
                </linearGradient>
              </defs>
              <path
                d="M 12 22 Q 230 2 448 22"
                fill="none"
                stroke="url(#cinema-screen-stroke)"
                strokeWidth="3"
                strokeLinecap="round"
              />
            </svg>
            <div
              aria-hidden="true"
              className="screen-beam -mt-2 h-8 w-full max-w-[440px] pointer-events-none"
            />
            <span className="-mt-6 text-[11px] font-medium tracking-[0.2em] text-[#696E7A] uppercase">
              Screen
            </span>
          </div>

          {/* Tactile Cinema-Silhouette Seat Grid */}
          <div className="overflow-x-auto pb-2">
            <div className="mx-auto flex w-fit flex-col gap-2.5">
              {layout.rowLabels.map((rowLabel, rowIdx) => {
                const startSeat = rowIdx * layout.cols + 1;
                return (
                  <div
                    key={rowLabel}
                    className="flex items-center gap-2 sm:gap-3"
                  >
                    <span
                      aria-hidden="true"
                      className="w-4 text-right font-mono text-[11px] text-[#696E7A] select-none shrink-0"
                    >
                      {rowLabel}
                    </span>

                    <div className="flex items-center gap-1.5 sm:gap-2">
                      {Array.from({ length: layout.cols }, (_, colIdx) => {
                        const seatNum = startSeat + colIdx;
                        const needsAisle =
                          layout.aisleAfterCol > 0 &&
                          colIdx === layout.aisleAfterCol;

                        if (seatNum > show.totalSeats) {
                          return (
                            <Fragment key={`empty-${rowIdx}-${colIdx}`}>
                              {needsAisle && (
                                <span
                                  aria-hidden="true"
                                  className="w-3.5 sm:w-6 shrink-0"
                                />
                              )}
                              <span
                                aria-hidden="true"
                                className="h-10 w-10 sm:h-10 sm:w-10 shrink-0"
                              />
                            </Fragment>
                          );
                        }

                        const owner = show.seats[seatNum] ?? ZERO_ADDRESS;
                        const isAvailable = addressesEqual(owner, ZERO_ADDRESS);
                        const isMine =
                          connectedAddress !== null &&
                          addressesEqual(owner, connectedAddress);
                        const isBookedOther = !isAvailable && !isMine;
                        const isSelected = selectedSeat === seatNum;
                        const seatCode = formatSeatLabel(
                          seatNum,
                          show.totalSeats
                        );

                        let stateClasses = '';
                        let ariaState = '';

                        if (isBookedOther) {
                          stateClasses =
                            'seat-silhouette seat-taken-pattern border-red-900/80 text-red-200/70 cursor-not-allowed';
                          ariaState = 'booked by another wallet, unavailable';
                        } else if (isMine && isSelected) {
                          stateClasses =
                            'seat-silhouette-mine bg-emerald-500 border-emerald-200 text-[#051B0E] ring-2 ring-emerald-300/70 ring-offset-2 ring-offset-[#121419] -translate-y-0.5';
                          ariaState =
                            'booked by you, selected for cancellation';
                        } else if (isMine) {
                          stateClasses =
                            'seat-silhouette-mine bg-emerald-600/90 border-emerald-400/55 text-white hover:bg-emerald-500 hover:-translate-y-0.5';
                          ariaState =
                            'booked by you, click to cancel and refund';
                        } else if (isSelected) {
                          stateClasses =
                            'seat-silhouette-selected bg-[#E2A43B] border-[#F8DB9F] text-[#090A0D] font-semibold ring-2 ring-[#E2A43B]/60 ring-offset-2 ring-offset-[#121419] -translate-y-0.5';
                          ariaState = `selected, ${formatEth(show.ticketPrice)} ETH`;
                        } else {
                          stateClasses =
                            'seat-silhouette bg-[#232731] border-white/[0.14] text-[#D8D6D0] hover:border-[#E2A43B]/80 hover:bg-[#2B303D] hover:text-white hover:-translate-y-0.5';
                          ariaState = `available, ${formatEth(show.ticketPrice)} ETH`;
                        }

                        return (
                          <Fragment key={seatNum}>
                            {needsAisle && (
                              <span
                                aria-hidden="true"
                                className="w-3.5 sm:w-6 shrink-0"
                              />
                            )}
                            <button
                              type="button"
                              disabled={isBookedOther}
                              onClick={() =>
                                onSelectSeat(isSelected ? null : seatNum)
                              }
                              aria-label={`Seat ${seatCode} (#${seatNum}), ${ariaState}`}
                              aria-pressed={isSelected}
                              title={`Seat ${seatCode} (#${seatNum}) — ${
                                isMine
                                  ? 'Booked by you (click to cancel)'
                                  : isBookedOther
                                    ? `Booked by ${shortenAddress(owner)}`
                                    : `Available (${formatEth(show.ticketPrice)} ETH)`
                              }`}
                              className={`relative flex h-10 w-10 shrink-0 flex-col items-center justify-center border font-mono text-[11px] tabular-nums transition-transform transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E2A43B] ${stateClasses}`}
                            >
                              {isBookedOther ? (
                                <X
                                  className="h-3.5 w-3.5 text-red-300/80"
                                  aria-hidden="true"
                                />
                              ) : isMine ? (
                                <>
                                  <Check
                                    className="h-3 w-3 leading-none"
                                    aria-hidden="true"
                                  />
                                  <span className="text-[9px] leading-none">
                                    {seatCode}
                                  </span>
                                </>
                              ) : (
                                <span>{seatCode}</span>
                              )}
                            </button>
                          </Fragment>
                        );
                      })}
                    </div>

                    <span
                      aria-hidden="true"
                      className="w-4 text-left font-mono text-[11px] text-[#696E7A] select-none shrink-0"
                    >
                      {rowLabel}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Accessible Color + Silhouette + Text Legend */}
          <div className="mt-7 flex flex-wrap items-center justify-center gap-x-6 gap-y-2.5 border-t border-white/[0.06] pt-5 text-xs text-[#9A9DA8]">
            <div className="flex items-center gap-2">
              <span
                aria-hidden="true"
                className="seat-silhouette inline-block h-4 w-4 border border-white/15 bg-[#232731]"
              />
              <span>Available</span>
            </div>
            <div className="flex items-center gap-2">
              <span
                aria-hidden="true"
                className="seat-silhouette-selected inline-block h-4 w-4 border border-[#F8DB9F] bg-[#E2A43B]"
              />
              <span>Selected</span>
            </div>
            <div className="flex items-center gap-2">
              <span
                aria-hidden="true"
                className="seat-silhouette-mine inline-flex h-4 w-4 items-center justify-center border border-emerald-400/60 bg-emerald-600/90 text-white"
              >
                <Check className="h-2.5 w-2.5" />
              </span>
              <span>Booked by you (cancelable)</span>
            </div>
            <div className="flex items-center gap-2">
              <span
                aria-hidden="true"
                className="seat-silhouette seat-taken-pattern inline-flex h-4 w-4 items-center justify-center border border-red-900/80 text-red-300"
              >
                <X className="h-2.5 w-2.5" />
              </span>
              <span>Booked by others</span>
            </div>
          </div>
        </div>

        {/* Right: Booking / Escrow Receipt / Cancellation / Organizer Inspector */}
        <div className="flex flex-col justify-between bg-[#15181F]/60 p-5 sm:p-7 lg:col-span-4 border-t border-white/[0.08] lg:border-t-0">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-base font-semibold text-[#F4F1EA]">
                Ticket Selection
              </h3>
              <span className="font-mono text-[11px] tabular-nums text-[#696E7A]">
                Show #{show.id}
              </span>
            </div>

            {selectedSeat === null ? (
              <div className="mt-5 space-y-5">
                <div className="py-6 border-y border-white/[0.06]">
                  <div className="flex items-center gap-2.5 text-sm font-medium text-[#F4F1EA]">
                    <Ticket className="h-4 w-4 text-[#E2A43B]" />
                    <span>Choose a seat to begin</span>
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-[#9A9DA8]">
                    Select any open seat on the left to lock{' '}
                    <span className="font-mono tabular-nums text-[#F4F1EA]">
                      {formatEth(show.ticketPrice)} ETH
                    </span>{' '}
                    into contract escrow, or click one of your emerald seats for
                    an instant refund.
                  </p>
                </div>

                {mySeats.length > 0 && (
                  <div>
                    <p className="text-xs font-medium text-[#9A9DA8]">
                      Your seats for this show
                    </p>
                    <div className="mt-2.5 flex flex-wrap gap-2">
                      {mySeats.map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => onSelectSeat(s)}
                          className="rounded-md border border-emerald-500/40 bg-emerald-950/50 px-2.5 py-1.5 font-mono text-xs tabular-nums text-emerald-200 hover:bg-emerald-900/60 transition-colors"
                        >
                          {formatSeatLabel(s, show.totalSeats)} (#{s})
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex items-start gap-2.5 pt-1 text-xs text-[#808491]">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#E2A43B]/80" />
                  <p className="leading-relaxed">
                    Escrow-protected booking on{' '}
                    <span className="font-mono text-[#B2B5C0]">
                      {shortenAddress(DEPLOYED_CONTRACT_ADDRESS, 4)}
                    </span>
                    . Double-booking is prevented on-chain.
                  </p>
                </div>
              </div>
            ) : selectedIsAvailable ? (
              <div className="mt-5 space-y-5">
                <dl className="divide-y divide-white/[0.06] border-y border-white/[0.06] text-sm">
                  <div className="flex items-center justify-between py-3">
                    <dt className="text-[#9A9DA8]">Screening</dt>
                    <dd className="font-medium text-[#F4F1EA] text-right truncate max-w-[60%]">
                      {show.movieName}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between py-3">
                    <dt className="text-[#9A9DA8]">Seat</dt>
                    <dd className="font-mono font-semibold tabular-nums text-[#E2A43B]">
                      {formatSeatLabel(selectedSeat, show.totalSeats)} (Seat #
                      {selectedSeat})
                    </dd>
                  </div>
                  <div className="flex items-center justify-between py-3">
                    <dt className="text-[#9A9DA8]">Escrow Deposit</dt>
                    <dd className="font-mono font-semibold tabular-nums text-[#F4F1EA]">
                      {formatEth(show.ticketPrice)} ETH
                    </dd>
                  </div>
                  <div className="flex items-center justify-between py-3">
                    <dt className="text-[#9A9DA8]">Refund Policy</dt>
                    <dd className="text-xs text-emerald-400">
                      100% prior to payout
                    </dd>
                  </div>
                </dl>

                {!connectedAddress ? (
                  <button
                    type="button"
                    onClick={onConnectWallet}
                    className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#E2A43B] px-4 py-3 text-sm font-semibold text-[#090A0D] hover:bg-[#EDB75C] transition-colors"
                  >
                    <Wallet className="h-4 w-4" />
                    Connect Wallet to Book
                  </button>
                ) : isWrongNetwork ? (
                  <button
                    type="button"
                    onClick={onSwitchNetwork}
                    className="flex w-full items-center justify-center gap-2 rounded-lg border border-red-400/50 bg-red-950/60 px-4 py-3 text-sm font-semibold text-red-100 hover:bg-red-900/60 transition-colors"
                  >
                    Switch to Localhost (31337)
                  </button>
                ) : (
                  <div className="space-y-2.5">
                    <button
                      type="button"
                      disabled={anyPending}
                      onClick={() => onBookSeat(show.id, selectedSeat)}
                      className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#E2A43B] px-4 py-3 text-sm font-semibold text-[#090A0D] hover:bg-[#EDB75C] disabled:opacity-60 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
                    >
                      {isBookingThis ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          Booking seat…
                        </>
                      ) : (
                        <>
                          Book Seat{' '}
                          {formatSeatLabel(selectedSeat, show.totalSeats)} ·{' '}
                          {formatEth(show.ticketPrice)} ETH
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      disabled={anyPending}
                      onClick={() => onSelectSeat(null)}
                      className="w-full py-2 text-xs font-medium text-[#9A9DA8] hover:text-[#F4F1EA] transition-colors"
                    >
                      Clear selection
                    </button>
                  </div>
                )}
              </div>
            ) : selectedIsMine ? (
              <div className="mt-5 space-y-5">
                <dl className="divide-y divide-white/[0.06] border-y border-white/[0.06] text-sm">
                  <div className="flex items-center justify-between py-3">
                    <dt className="text-[#9A9DA8]">Seat</dt>
                    <dd className="font-mono font-semibold tabular-nums text-emerald-400">
                      {formatSeatLabel(selectedSeat, show.totalSeats)} (Seat #
                      {selectedSeat})
                    </dd>
                  </div>
                  <div className="flex items-center justify-between py-3">
                    <dt className="text-[#9A9DA8]">Owner</dt>
                    <dd className="font-mono text-xs tabular-nums text-[#F4F1EA]">
                      You ({shortenAddress(connectedAddress ?? '')})
                    </dd>
                  </div>
                  <div className="flex items-center justify-between py-3">
                    <dt className="text-[#9A9DA8]">Refund Amount</dt>
                    <dd className="font-mono font-semibold tabular-nums text-[#F4F1EA]">
                      {formatEth(show.ticketPrice)} ETH
                    </dd>
                  </div>
                </dl>

                {selectedCanRefund ? (
                  <p className="text-xs leading-relaxed text-[#9A9DA8]">
                    Cancelling frees this seat to{' '}
                    <span className="font-mono text-[#D8D6D0]">address(0)</span>{' '}
                    and immediately refunds{' '}
                    <span className="font-mono tabular-nums text-[#F4F1EA]">
                      {formatEth(show.ticketPrice)} ETH
                    </span>{' '}
                    from contract escrow.
                  </p>
                ) : (
                  <p className="rounded-lg border border-amber-500/30 bg-amber-950/30 p-3 text-xs leading-relaxed text-amber-200">
                    The organizer has already withdrawn this show&apos;s escrow
                    balance, so automatic refunds are no longer available.
                  </p>
                )}

                {isWrongNetwork ? (
                  <button
                    type="button"
                    onClick={onSwitchNetwork}
                    className="flex w-full items-center justify-center gap-2 rounded-lg border border-red-400/50 bg-red-950/60 px-4 py-3 text-sm font-semibold text-red-100 hover:bg-red-900/60 transition-colors"
                  >
                    Switch to Localhost (31337)
                  </button>
                ) : (
                  <div className="space-y-2.5">
                    <button
                      type="button"
                      disabled={anyPending || !selectedCanRefund}
                      onClick={() => onCancelTicket(show.id, selectedSeat)}
                      className="flex w-full items-center justify-center gap-2 rounded-lg border border-emerald-400/50 bg-emerald-600 px-4 py-3 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
                    >
                      {isCancellingThis ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          Refunding ticket…
                        </>
                      ) : (
                        <>
                          <RotateCcw className="h-4 w-4" />
                          Cancel &amp; Refund {formatEth(show.ticketPrice)} ETH
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      disabled={anyPending}
                      onClick={() => onSelectSeat(null)}
                      className="w-full py-2 text-xs font-medium text-[#9A9DA8] hover:text-[#F4F1EA] transition-colors"
                    >
                      Keep ticket
                    </button>
                  </div>
                )}
              </div>
            ) : null}
          </div>

          {/* Inline Organizer Panel (shown only when connected wallet matches show.organizer) */}
          {isOrganizer && (
            <div className="mt-8 border-t border-white/[0.08] pt-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[#E2A43B]">
                  Organizer Panel
                </span>
                <span className="font-mono text-xs tabular-nums text-[#F4F1EA]">
                  {formatEth(show.fundsCollected)} ETH
                </span>
              </div>
              <p className="mt-1.5 text-xs text-[#9A9DA8]">
                Your connected wallet is the organizer of Show #{show.id}.
              </p>
              <button
                type="button"
                disabled={
                  anyPending || show.fundsCollected <= 0n || isWrongNetwork
                }
                onClick={() => onWithdrawFunds(show.id)}
                className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-[#E2A43B]/45 bg-[#191C23] px-4 py-2.5 text-xs font-semibold text-[#F4F1EA] hover:border-[#E2A43B] hover:bg-[#222630] disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
              >
                {isWithdrawingThis ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Withdrawing…
                  </>
                ) : (
                  <>
                    <ArrowDownLeft className="h-3.5 w-3.5 text-[#E2A43B]" />
                    {show.fundsCollected > 0n
                      ? `Withdraw Funds (${formatEth(show.fundsCollected)} ETH)`
                      : 'No Escrow to Withdraw'}
                  </>
                )}
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
