import { formatEther, parseEther } from 'ethers';
import {
  SANDBOX_ACCOUNTS,
  ZERO_ADDRESS,
  type ShowVisualMeta,
} from './constants.ts';

export interface OnChainShow {
  id: number;
  movieName: string;
  ticketPrice: bigint; // wei
  totalSeats: number;
  seatsBooked: number;
  organizer: string;
  fundsCollected: bigint; // wei currently in escrow
  totalWithdrawn: bigint; // cumulative wei withdrawn by organizer
  seats: Record<number, string>; // 1-indexed seatNumber -> owner address
  bookingTxHashes: Record<number, string>; // 1-indexed seatNumber -> tx hash
  bookingTimestamps: Record<number, number>; // 1-indexed seatNumber -> epoch ms
  meta?: Partial<ShowVisualMeta>;
}

export type ContractEventType =
  | 'ShowCreated'
  | 'TicketBooked'
  | 'TicketCancelled'
  | 'FundsWithdrawn'
  | 'ShowRemoved';

export interface ContractEventLog {
  id: string;
  type: ContractEventType;
  showId: number;
  movieName: string;
  actor: string;
  seatNumber?: number;
  amountWei?: bigint;
  txHash: string;
  blockNumber: number;
  timestamp: number;
}

export interface LocalChainState {
  blockNumber: number;
  txCounter: number;
  showCount: number;
  shows: Record<number, OnChainShow>;
  balances: Record<string, bigint>;
  events: ContractEventLog[];
}

export interface CreateShowFormInput {
  movieName: string;
  ticketPriceEth: string;
  totalSeats: string;
}

export interface CreateShowValidationErrors {
  movieName?: string;
  ticketPriceEth?: string;
  totalSeats?: string;
}

export interface ActiveTicketRecord {
  showId: number;
  movieName: string;
  seatNumber: number;
  seatLabel: string;
  totalSeats: number;
  ticketPrice: bigint;
  organizer: string;
  canRefund: boolean;
  txHash: string;
  bookedAt: number;
  meta?: Partial<ShowVisualMeta>;
}

const STARTING_BALANCE_WEI = parseEther('100');
const DEFAULT_GAS_COST_WEI = parseEther('0.00018');

export function normalizeAddress(address: string): string {
  return address.trim().toLowerCase();
}

export function addressesEqual(a?: string | null, b?: string | null): boolean {
  if (!a || !b) return false;
  return normalizeAddress(a) === normalizeAddress(b);
}

export function shortenAddress(address: string, chars = 4): string {
  if (!address || address.length < chars * 2 + 2) return address;
  return `${address.slice(0, chars + 2)}…${address.slice(-chars)}`;
}

export function formatEth(wei: bigint, maxDecimals = 4): string {
  const raw = formatEther(wei);
  const [whole, frac = ''] = raw.split('.');
  if (!frac) return `${whole}.00`;
  const trimmed = frac.slice(0, maxDecimals).replace(/0+$/, '');
  const padded = trimmed.length < 2 ? trimmed.padEnd(2, '0') : trimmed;
  return `${whole}.${padded}`;
}

export function deterministicTxHash(counter: number, blockNumber: number): string {
  const seedA = ((counter * 2654435761) >>> 0).toString(16).padStart(8, '0');
  const seedB = ((blockNumber * 2246822519 + counter * 97) >>> 0)
    .toString(16)
    .padStart(8, '0');
  const seedC = (((counter + 17) * 3266489917) >>> 0).toString(16).padStart(8, '0');
  const seedD = (((blockNumber + 53) * 668265263) >>> 0).toString(16).padStart(8, '0');
  return `0x${seedA}${seedB}${seedC}${seedD}${seedB}${seedA}${seedD}${seedC}`;
}

export interface SeatGridLayout {
  rows: number;
  cols: number;
  aisleAfterCol: number; // 0 means no center aisle split
  rowLabels: string[];
}

export function getSeatLayout(totalSeats: number): SeatGridLayout {
  const clamped = Math.max(1, Math.min(100, Math.floor(totalSeats)));
  let cols = 8;
  if (clamped <= 6) cols = clamped;
  else if (clamped <= 16) cols = 4;
  else if (clamped <= 30) cols = 6;
  else if (clamped <= 64) cols = 8;
  else cols = 10;

  const rows = Math.ceil(clamped / cols);
  const aisleAfterCol = cols >= 6 ? Math.floor(cols / 2) : 0;
  const rowLabels = Array.from({ length: rows }, (_, i) =>
    String.fromCharCode(65 + i)
  );
  return { rows, cols, aisleAfterCol, rowLabels };
}

export function formatSeatLabel(seatNumber: number, totalSeats: number): string {
  const { cols } = getSeatLayout(totalSeats);
  const zeroBased = Math.max(0, seatNumber - 1);
  const rowIndex = Math.floor(zeroBased / cols);
  const colIndex = (zeroBased % cols) + 1;
  const rowChar = String.fromCharCode(65 + rowIndex);
  return `${rowChar}${colIndex}`;
}

export function validateCreateShowInput(
  input: CreateShowFormInput
): CreateShowValidationErrors {
  const errors: CreateShowValidationErrors = {};
  const trimmedName = input.movieName.trim();

  if (!trimmedName) {
    errors.movieName = 'Enter a movie title.';
  } else if (trimmedName.length < 2) {
    errors.movieName = 'Movie title must be at least 2 characters.';
  } else if (trimmedName.length > 80) {
    errors.movieName = 'Movie title must be 80 characters or fewer.';
  }

  const priceStr = input.ticketPriceEth.trim();
  if (!priceStr) {
    errors.ticketPriceEth = 'Enter a ticket price in ETH.';
  } else {
    try {
      const parsed = parseEther(priceStr);
      if (parsed <= 0n) {
        errors.ticketPriceEth = 'Ticket price must be greater than 0 ETH.';
      } else if (parsed > parseEther('100')) {
        errors.ticketPriceEth = 'Ticket price cannot exceed 100 ETH.';
      }
    } catch {
      errors.ticketPriceEth = 'Enter a valid decimal ETH amount (e.g. 0.05).';
    }
  }

  const seatsStr = input.totalSeats.trim();
  if (!seatsStr) {
    errors.totalSeats = 'Enter total seats between 1 and 100.';
  } else if (!/^\d+$/.test(seatsStr)) {
    errors.totalSeats = 'Total seats must be a whole number.';
  } else {
    const seatsNum = Number(seatsStr);
    if (seatsNum < 1 || seatsNum > 100) {
      errors.totalSeats = 'Total seats must be between 1 and 100.';
    }
  }

  return errors;
}

export function getAccountBalance(state: LocalChainState, address: string): bigint {
  const key = normalizeAddress(address);
  return state.balances[key] ?? STARTING_BALANCE_WEI;
}

export function getShowDetails(state: LocalChainState, showId: number): OnChainShow {
  const show = state.shows[showId];
  if (!show) {
    throw new Error('Show does not exist');
  }
  return show;
}

export function getSeatStatus(
  state: LocalChainState,
  showId: number,
  seatNumber: number
): string {
  const show = getShowDetails(state, showId);
  if (
    !Number.isInteger(seatNumber) ||
    seatNumber < 1 ||
    seatNumber > show.totalSeats
  ) {
    throw new Error('Invalid seat number');
  }
  return show.seats[seatNumber] ?? ZERO_ADDRESS;
}

export interface TxResult<T = void> {
  nextState: LocalChainState;
  txHash: string;
  blockNumber: number;
  data: T;
}

export function createShowTx(
  state: LocalChainState,
  sender: string,
  movieName: string,
  ticketPriceWei: bigint,
  totalSeats: number,
  meta?: Partial<ShowVisualMeta>,
  timestamp = Date.now()
): TxResult<{ showId: number }> {
  const cleanName = movieName.trim();
  if (cleanName.length === 0) {
    throw new Error('Movie name required');
  }
  if (ticketPriceWei <= 0n) {
    throw new Error('Ticket price must be greater than zero');
  }
  if (!Number.isInteger(totalSeats) || totalSeats < 1 || totalSeats > 100) {
    throw new Error('Total seats must be between 1 and 100');
  }

  const senderKey = normalizeAddress(sender);
  const currentBalance = getAccountBalance(state, sender);
  if (currentBalance < DEFAULT_GAS_COST_WEI) {
    throw new Error('Insufficient ETH for gas');
  }

  const showId = state.showCount + 1;
  const blockNumber = state.blockNumber + 1;
  const txCounter = state.txCounter + 1;
  const txHash = deterministicTxHash(txCounter, blockNumber);

  const newShow: OnChainShow = {
    id: showId,
    movieName: cleanName,
    ticketPrice: ticketPriceWei,
    totalSeats,
    seatsBooked: 0,
    organizer: sender,
    fundsCollected: 0n,
    totalWithdrawn: 0n,
    seats: {},
    bookingTxHashes: {},
    bookingTimestamps: {},
    meta,
  };

  const event: ContractEventLog = {
    id: `evt-${txCounter}`,
    type: 'ShowCreated',
    showId,
    movieName: cleanName,
    actor: sender,
    amountWei: ticketPriceWei,
    txHash,
    blockNumber,
    timestamp,
  };

  return {
    txHash,
    blockNumber,
    data: { showId },
    nextState: {
      ...state,
      blockNumber,
      txCounter,
      showCount: showId,
      shows: {
        ...state.shows,
        [showId]: newShow,
      },
      balances: {
        ...state.balances,
        [senderKey]: currentBalance - DEFAULT_GAS_COST_WEI,
      },
      events: [event, ...state.events],
    },
  };
}

export function bookSeatTx(
  state: LocalChainState,
  sender: string,
  showId: number,
  seatNumber: number,
  valueWei: bigint,
  timestamp = Date.now()
): TxResult<{ showId: number; seatNumber: number }> {
  const show = getShowDetails(state, showId);
  if (
    !Number.isInteger(seatNumber) ||
    seatNumber < 1 ||
    seatNumber > show.totalSeats
  ) {
    throw new Error('Invalid seat number');
  }

  const existingOwner = show.seats[seatNumber] ?? ZERO_ADDRESS;
  if (!addressesEqual(existingOwner, ZERO_ADDRESS)) {
    throw new Error('Seat already booked');
  }

  if (valueWei !== show.ticketPrice) {
    throw new Error('Incorrect ETH amount sent');
  }

  const senderKey = normalizeAddress(sender);
  const currentBalance = getAccountBalance(state, sender);
  const totalDebit = valueWei + DEFAULT_GAS_COST_WEI;
  if (currentBalance < totalDebit) {
    throw new Error('Insufficient ETH balance');
  }

  const blockNumber = state.blockNumber + 1;
  const txCounter = state.txCounter + 1;
  const txHash = deterministicTxHash(txCounter, blockNumber);

  const updatedShow: OnChainShow = {
    ...show,
    seatsBooked: show.seatsBooked + 1,
    fundsCollected: show.fundsCollected + valueWei,
    seats: {
      ...show.seats,
      [seatNumber]: sender,
    },
    bookingTxHashes: {
      ...show.bookingTxHashes,
      [seatNumber]: txHash,
    },
    bookingTimestamps: {
      ...show.bookingTimestamps,
      [seatNumber]: timestamp,
    },
  };

  const event: ContractEventLog = {
    id: `evt-${txCounter}`,
    type: 'TicketBooked',
    showId,
    movieName: show.movieName,
    actor: sender,
    seatNumber,
    amountWei: valueWei,
    txHash,
    blockNumber,
    timestamp,
  };

  return {
    txHash,
    blockNumber,
    data: { showId, seatNumber },
    nextState: {
      ...state,
      blockNumber,
      txCounter,
      shows: {
        ...state.shows,
        [showId]: updatedShow,
      },
      balances: {
        ...state.balances,
        [senderKey]: currentBalance - totalDebit,
      },
      events: [event, ...state.events],
    },
  };
}

export function cancelTicketTx(
  state: LocalChainState,
  sender: string,
  showId: number,
  seatNumber: number,
  timestamp = Date.now()
): TxResult<{ refundWei: bigint }> {
  const show = getShowDetails(state, showId);
  if (
    !Number.isInteger(seatNumber) ||
    seatNumber < 1 ||
    seatNumber > show.totalSeats
  ) {
    throw new Error('Invalid seat number');
  }

  const existingOwner = show.seats[seatNumber] ?? ZERO_ADDRESS;
  if (!addressesEqual(existingOwner, sender)) {
    throw new Error('Caller is not the seat owner');
  }

  const refundAmount = show.ticketPrice;
  if (show.fundsCollected < refundAmount) {
    throw new Error('Escrow already withdrawn by organizer');
  }

  const senderKey = normalizeAddress(sender);
  const currentBalance = getAccountBalance(state, sender);
  if (currentBalance < DEFAULT_GAS_COST_WEI) {
    throw new Error('Insufficient ETH for gas');
  }

  const blockNumber = state.blockNumber + 1;
  const txCounter = state.txCounter + 1;
  const txHash = deterministicTxHash(txCounter, blockNumber);

  const nextSeats = { ...show.seats };
  delete nextSeats[seatNumber];
  const nextTxHashes = { ...show.bookingTxHashes };
  delete nextTxHashes[seatNumber];
  const nextTimestamps = { ...show.bookingTimestamps };
  delete nextTimestamps[seatNumber];

  const updatedShow: OnChainShow = {
    ...show,
    seatsBooked: show.seatsBooked - 1,
    fundsCollected: show.fundsCollected - refundAmount,
    seats: nextSeats,
    bookingTxHashes: nextTxHashes,
    bookingTimestamps: nextTimestamps,
  };

  const event: ContractEventLog = {
    id: `evt-${txCounter}`,
    type: 'TicketCancelled',
    showId,
    movieName: show.movieName,
    actor: sender,
    seatNumber,
    amountWei: refundAmount,
    txHash,
    blockNumber,
    timestamp,
  };

  return {
    txHash,
    blockNumber,
    data: { refundWei: refundAmount },
    nextState: {
      ...state,
      blockNumber,
      txCounter,
      shows: {
        ...state.shows,
        [showId]: updatedShow,
      },
      balances: {
        ...state.balances,
        [senderKey]: currentBalance + refundAmount - DEFAULT_GAS_COST_WEI,
      },
      events: [event, ...state.events],
    },
  };
}

export function withdrawFundsTx(
  state: LocalChainState,
  sender: string,
  showId: number,
  timestamp = Date.now()
): TxResult<{ withdrawnWei: bigint }> {
  const show = getShowDetails(state, showId);
  if (!addressesEqual(show.organizer, sender)) {
    throw new Error('Only organizer can withdraw funds');
  }

  const amount = show.fundsCollected;
  if (amount <= 0n) {
    throw new Error('No funds available to withdraw');
  }

  const senderKey = normalizeAddress(sender);
  const currentBalance = getAccountBalance(state, sender);
  if (currentBalance < DEFAULT_GAS_COST_WEI) {
    throw new Error('Insufficient ETH for gas');
  }

  const blockNumber = state.blockNumber + 1;
  const txCounter = state.txCounter + 1;
  const txHash = deterministicTxHash(txCounter, blockNumber);

  const updatedShow: OnChainShow = {
    ...show,
    fundsCollected: 0n,
    totalWithdrawn: show.totalWithdrawn + amount,
  };

  const event: ContractEventLog = {
    id: `evt-${txCounter}`,
    type: 'FundsWithdrawn',
    showId,
    movieName: show.movieName,
    actor: sender,
    amountWei: amount,
    txHash,
    blockNumber,
    timestamp,
  };

  return {
    txHash,
    blockNumber,
    data: { withdrawnWei: amount },
    nextState: {
      ...state,
      blockNumber,
      txCounter,
      shows: {
        ...state.shows,
        [showId]: updatedShow,
      },
      balances: {
        ...state.balances,
        [senderKey]: currentBalance + amount - DEFAULT_GAS_COST_WEI,
      },
      events: [event, ...state.events],
    },
  };
}

export function removeShowTx(
  state: LocalChainState,
  sender: string,
  showId: number,
  timestamp = Date.now()
): TxResult<{ showId: number }> {
  const show = getShowDetails(state, showId);
  if (!addressesEqual(show.organizer, sender)) {
    throw new Error('Only organizer can remove show');
  }
  if (show.fundsCollected > 0n) {
    throw new Error('Withdraw or refund active bookings first');
  }

  const senderKey = normalizeAddress(sender);
  const currentBalance = getAccountBalance(state, sender);
  if (currentBalance < DEFAULT_GAS_COST_WEI) {
    throw new Error('Insufficient ETH for gas');
  }

  const blockNumber = state.blockNumber + 1;
  const txCounter = state.txCounter + 1;
  const txHash = deterministicTxHash(txCounter, blockNumber);

  const remainingShows = { ...state.shows };
  delete remainingShows[showId];

  const event: ContractEventLog = {
    id: `evt-${txCounter}`,
    type: 'ShowRemoved',
    showId,
    movieName: show.movieName,
    actor: sender,
    txHash,
    blockNumber,
    timestamp,
  };

  return {
    txHash,
    blockNumber,
    data: { showId },
    nextState: {
      ...state,
      blockNumber,
      txCounter,
      shows: remainingShows,
      balances: {
        ...state.balances,
        [senderKey]: currentBalance - DEFAULT_GAS_COST_WEI,
      },
      events: [event, ...state.events],
    },
  };
}

export function getAllShows(state: LocalChainState): OnChainShow[] {
  return Object.values(state.shows).sort((a, b) => a.id - b.id);
}

export function getUserTickets(
  state: LocalChainState,
  walletAddress: string | null
): ActiveTicketRecord[] {
  if (!walletAddress) return [];
  const tickets: ActiveTicketRecord[] = [];
  for (const show of getAllShows(state)) {
    const seatNums = Object.keys(show.seats)
      .map(Number)
      .sort((a, b) => a - b);
    for (const seatNumber of seatNums) {
      if (addressesEqual(show.seats[seatNumber], walletAddress)) {
        tickets.push({
          showId: show.id,
          movieName: show.movieName,
          seatNumber,
          seatLabel: formatSeatLabel(seatNumber, show.totalSeats),
          totalSeats: show.totalSeats,
          ticketPrice: show.ticketPrice,
          organizer: show.organizer,
          canRefund: show.fundsCollected >= show.ticketPrice,
          txHash:
            show.bookingTxHashes[seatNumber] ??
            deterministicTxHash(show.id * 100 + seatNumber, state.blockNumber),
          bookedAt: show.bookingTimestamps[seatNumber] ?? 1764840000000,
          meta: show.meta,
        });
      }
    }
  }
  return tickets;
}

export function getOrganizerShows(
  state: LocalChainState,
  walletAddress: string | null
): OnChainShow[] {
  if (!walletAddress) return [];
  return getAllShows(state).filter((s) =>
    addressesEqual(s.organizer, walletAddress)
  );
}

export function createInitialChainState(): LocalChainState {
  const balances: Record<string, bigint> = {};
  for (const acc of SANDBOX_ACCOUNTS) {
    balances[normalizeAddress(acc.address)] = STARTING_BALANCE_WEI;
  }

  let state: LocalChainState = {
    blockNumber: 1,
    txCounter: 0,
    showCount: 0,
    shows: {},
    balances,
    events: [],
  };

  const baseTime = 1764835200000; // Deterministic baseline timestamp
  const org0 = SANDBOX_ACCOUNTS[0].address;
  const patron1 = SANDBOX_ACCOUNTS[1].address;
  const patron2 = SANDBOX_ACCOUNTS[2].address;
  const org3 = SANDBOX_ACCOUNTS[3].address;

  // Create 4 curated cinema shows
  state = createShowTx(
    state,
    org0,
    'Solaris Drift',
    parseEther('0.05'),
    48,
    undefined,
    baseTime + 60_000
  ).nextState;

  state = createShowTx(
    state,
    org0,
    'Rain Over Pontocho',
    parseEther('0.04'),
    36,
    undefined,
    baseTime + 120_000
  ).nextState;

  state = createShowTx(
    state,
    org0,
    'Sonata in Amber',
    parseEther('0.06'),
    32,
    undefined,
    baseTime + 180_000
  ).nextState;

  state = createShowTx(
    state,
    org3,
    'Northern Meridian',
    parseEther('0.045'),
    40,
    undefined,
    baseTime + 240_000
  ).nextState;

  // Seed realistic auditorium bookings across accounts
  const solarisPrice = parseEther('0.05');
  for (const [seat, buyer, offset] of [
    [11, patron1, 300_000],
    [12, patron1, 330_000],
    [13, patron2, 360_000],
    [14, patron2, 390_000],
    [19, org0, 420_000],
    [20, org0, 450_000],
    [21, patron2, 480_000],
    [28, patron1, 510_000],
    [29, patron2, 540_000],
    [35, patron1, 570_000],
  ] as const) {
    state = bookSeatTx(
      state,
      buyer,
      1,
      seat,
      solarisPrice,
      baseTime + offset
    ).nextState;
  }

  const pontochoPrice = parseEther('0.04');
  for (const [seat, buyer, offset] of [
    [8, patron1, 600_000],
    [9, patron1, 630_000],
    [15, patron2, 660_000],
    [16, patron2, 690_000],
    [22, patron2, 720_000],
  ] as const) {
    state = bookSeatTx(
      state,
      buyer,
      2,
      seat,
      pontochoPrice,
      baseTime + offset
    ).nextState;
  }

  const sonataPrice = parseEther('0.06');
  for (const [seat, buyer, offset] of [
    [10, patron2, 750_000],
    [11, patron2, 780_000],
    [18, patron1, 810_000],
  ] as const) {
    state = bookSeatTx(
      state,
      buyer,
      3,
      seat,
      sonataPrice,
      baseTime + offset
    ).nextState;
  }

  const meridianPrice = parseEther('0.045');
  for (const [seat, buyer, offset] of [
    [12, org0, 840_000],
    [13, patron2, 870_000],
    [14, patron1, 900_000],
    [21, patron2, 930_000],
  ] as const) {
    state = bookSeatTx(
      state,
      buyer,
      4,
      seat,
      meridianPrice,
      baseTime + offset
    ).nextState;
  }

  return state;
}

export function serializeChainState(state: LocalChainState): string {
  return JSON.stringify(state, (_key, value) =>
    typeof value === 'bigint' ? { __bigint: value.toString() } : value
  );
}

export function deserializeChainState(json: string): LocalChainState | null {
  try {
    const parsed = JSON.parse(json, (_key, value) => {
      if (value && typeof value === 'object' && '__bigint' in value) {
        return BigInt((value as { __bigint: string }).__bigint);
      }
      return value;
    });
    if (
      parsed &&
      typeof parsed === 'object' &&
      typeof parsed.showCount === 'number' &&
      parsed.shows &&
      parsed.balances &&
      Array.isArray(parsed.events)
    ) {
      return parsed as LocalChainState;
    }
    return null;
  } catch {
    return null;
  }
}

export function extractRevertReason(error: unknown): string {
  if (!error) return 'Transaction reverted.';
  if (typeof error === 'string') return error;
  const err = error as {
    reason?: string;
    shortMessage?: string;
    message?: string;
    code?: string | number;
    info?: { error?: { message?: string } };
  };
  if (err.code === 'ACTION_REJECTED' || err.code === 4001) {
    return 'Transaction was rejected in MetaMask.';
  }
  if (err.reason && typeof err.reason === 'string') {
    return err.reason;
  }
  if (err.info?.error?.message) {
    const match = err.info.error.message.match(/reverted with reason string '([^']+)'/);
    if (match?.[1]) return match[1];
    return err.info.error.message;
  }
  if (err.shortMessage) {
    return err.shortMessage;
  }
  if (err.message) {
    const match = err.message.match(/reverted with reason string '([^']+)'/);
    if (match?.[1]) return match[1];
    return err.message;
  }
  return 'Transaction failed.';
}
