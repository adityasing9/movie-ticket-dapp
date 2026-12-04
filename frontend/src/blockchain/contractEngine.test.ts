import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { Interface, parseEther } from 'ethers';
import {
  bookSeatTx,
  cancelTicketTx,
  createInitialChainState,
  createShowTx,
  deserializeChainState,
  formatEth,
  formatSeatLabel,
  getAccountBalance,
  getSeatLayout,
  getSeatStatus,
  getShowDetails,
  getUserTickets,
  serializeChainState,
  validateCreateShowInput,
  withdrawFundsTx,
} from './contractEngine';
import { SANDBOX_ACCOUNTS, ZERO_ADDRESS } from './constants';

const organizer = SANDBOX_ACCOUNTS[0].address;
const buyerA = SANDBOX_ACCOUNTS[1].address;
const buyerB = SANDBOX_ACCOUNTS[2].address;

test('compiled ABI JSON exists in both src and frontend/src with all contract methods and events', () => {
  const rootAbiPath = path.resolve(process.cwd(), 'src/abi.json');
  const frontendAbiPath = path.resolve(process.cwd(), 'frontend/src/abi.json');
  const artifactPath = path.resolve(
    process.cwd(),
    'artifacts/contracts/MovieTicketBooking.sol/MovieTicketBooking.json'
  );

  assert.equal(fs.existsSync(rootAbiPath), true);
  assert.equal(fs.existsSync(frontendAbiPath), true);
  assert.equal(fs.existsSync(artifactPath), true);

  const abiRaw = fs.readFileSync(rootAbiPath, 'utf8');
  assert.equal(abiRaw, fs.readFileSync(frontendAbiPath, 'utf8'));

  const iface = new Interface(JSON.parse(abiRaw));
  for (const fn of [
    'createShow',
    'bookSeat',
    'cancelTicket',
    'withdrawFunds',
    'getShowDetails',
    'getSeatStatus',
    'getShowSeats',
    'showCount',
  ]) {
    assert.ok(iface.getFunction(fn), `Missing ABI function: ${fn}`);
  }
  for (const evt of [
    'ShowCreated',
    'TicketBooked',
    'TicketCancelled',
    'FundsWithdrawn',
  ]) {
    assert.ok(iface.getEvent(evt), `Missing ABI event: ${evt}`);
  }
});

test('createShow creates a show, assigns organizer, and emits ShowCreated', () => {
  const initial = createInitialChainState();
  const price = parseEther('0.075');
  const { nextState, data } = createShowTx(
    initial,
    organizer,
    'The Last Projectionist',
    price,
    30
  );

  assert.equal(data.showId, initial.showCount + 1);
  const details = getShowDetails(nextState, data.showId);
  assert.equal(details.movieName, 'The Last Projectionist');
  assert.equal(details.ticketPrice, price);
  assert.equal(details.totalSeats, 30);
  assert.equal(details.seatsBooked, 0);
  assert.equal(details.organizer, organizer);
  assert.equal(details.fundsCollected, 0n);
  assert.equal(nextState.events[0].type, 'ShowCreated');
  assert.equal(nextState.events[0].showId, data.showId);
});

test('bookSeat stores funds in escrow and prevents double-booking or wrong ETH value', () => {
  const initial = createInitialChainState();
  const price = parseEther('0.05');
  const created = createShowTx(initial, organizer, 'Dune Archival', price, 20);
  const showId = created.data.showId;

  // Reject incorrect ETH amount
  assert.throws(
    () => bookSeatTx(created.nextState, buyerA, showId, 5, parseEther('0.04')),
    /Incorrect ETH amount sent/
  );

  // Reject out-of-range seat
  assert.throws(
    () => bookSeatTx(created.nextState, buyerA, showId, 21, price),
    /Invalid seat number/
  );

  // Succeed with exact price
  const balBefore = getAccountBalance(created.nextState, buyerA);
  const booked = bookSeatTx(created.nextState, buyerA, showId, 5, price);
  assert.equal(getSeatStatus(booked.nextState, showId, 5), buyerA);
  assert.equal(getShowDetails(booked.nextState, showId).fundsCollected, price);
  assert.equal(getShowDetails(booked.nextState, showId).seatsBooked, 1);
  assert.ok(getAccountBalance(booked.nextState, buyerA) < balBefore - price);

  // Revert on double-booking
  assert.throws(
    () => bookSeatTx(booked.nextState, buyerB, showId, 5, price),
    /Seat already booked/
  );
});

test('cancelTicket refunds seat owner and rejects non-owner callers', () => {
  const initial = createInitialChainState();
  const price = parseEther('0.08');
  const created = createShowTx(initial, organizer, 'Night Train', price, 16);
  const showId = created.data.showId;
  const booked = bookSeatTx(created.nextState, buyerA, showId, 4, price);

  // Non-owner cannot cancel
  assert.throws(
    () => cancelTicketTx(booked.nextState, buyerB, showId, 4),
    /Caller is not the seat owner/
  );

  // Owner cancels and receives full refund minus gas
  const balBeforeCancel = getAccountBalance(booked.nextState, buyerA);
  const cancelled = cancelTicketTx(booked.nextState, buyerA, showId, 4);
  assert.equal(cancelled.data.refundWei, price);
  assert.equal(getSeatStatus(cancelled.nextState, showId, 4), ZERO_ADDRESS);
  assert.equal(getShowDetails(cancelled.nextState, showId).fundsCollected, 0n);
  assert.equal(getShowDetails(cancelled.nextState, showId).seatsBooked, 0);
  assert.ok(getAccountBalance(cancelled.nextState, buyerA) > balBeforeCancel);
  assert.equal(cancelled.nextState.events[0].type, 'TicketCancelled');
});

test('withdrawFunds restricts access to organizer and transfers full escrow', () => {
  const initial = createInitialChainState();
  const price = parseEther('0.1');
  const created = createShowTx(initial, organizer, 'Glass Harbor', price, 12);
  const showId = created.data.showId;

  // Cannot withdraw when escrow is 0
  assert.throws(
    () => withdrawFundsTx(created.nextState, organizer, showId),
    /No funds available to withdraw/
  );

  const b1 = bookSeatTx(created.nextState, buyerA, showId, 1, price).nextState;
  const b2 = bookSeatTx(b1, buyerB, showId, 2, price).nextState;

  // Non-organizer cannot withdraw
  assert.throws(
    () => withdrawFundsTx(b2, buyerA, showId),
    /Only organizer can withdraw funds/
  );

  // Organizer withdraws 0.2 ETH
  const orgBefore = getAccountBalance(b2, organizer);
  const withdrawn = withdrawFundsTx(b2, organizer, showId);
  assert.equal(withdrawn.data.withdrawnWei, parseEther('0.2'));
  assert.equal(getShowDetails(withdrawn.nextState, showId).fundsCollected, 0n);
  assert.equal(
    getShowDetails(withdrawn.nextState, showId).totalWithdrawn,
    parseEther('0.2')
  );
  assert.ok(getAccountBalance(withdrawn.nextState, organizer) > orgBefore);

  // Cancelling after organizer withdrawal reverts gracefully
  assert.throws(
    () => cancelTicketTx(withdrawn.nextState, buyerA, showId, 1),
    /Escrow already withdrawn by organizer/
  );
});

test('validateCreateShowInput flags empty and out-of-range fields', () => {
  const emptyErrs = validateCreateShowInput({
    movieName: '  ',
    ticketPriceEth: '',
    totalSeats: '',
  });
  assert.ok(emptyErrs.movieName);
  assert.ok(emptyErrs.ticketPriceEth);
  assert.ok(emptyErrs.totalSeats);

  const boundsErrs = validateCreateShowInput({
    movieName: 'Valid Film',
    ticketPriceEth: '0',
    totalSeats: '150',
  });
  assert.equal(boundsErrs.movieName, undefined);
  assert.ok(boundsErrs.ticketPriceEth);
  assert.ok(boundsErrs.totalSeats);

  const ok = validateCreateShowInput({
    movieName: 'Valid Film',
    ticketPriceEth: '0.05',
    totalSeats: '48',
  });
  assert.deepEqual(ok, {});
});

test('state serialization round-trip preserves bigint wei values and seat ownership', () => {
  const state = createInitialChainState();
  const encoded = serializeChainState(state);
  const decoded = deserializeChainState(encoded);
  assert.ok(decoded);
  assert.equal(decoded.showCount, state.showCount);
  assert.equal(decoded.shows[1].ticketPrice, state.shows[1].ticketPrice);
  assert.equal(decoded.shows[1].fundsCollected, state.shows[1].fundsCollected);
  assert.equal(
    getUserTickets(decoded, buyerA).length,
    getUserTickets(state, buyerA).length
  );
});

test('seat layout geometry and formatting cover boundaries 1..100', () => {
  assert.equal(getSeatLayout(1).cols, 1);
  assert.equal(getSeatLayout(1).rows, 1);
  assert.equal(getSeatLayout(48).cols, 8);
  assert.equal(getSeatLayout(48).rows, 6);
  assert.equal(getSeatLayout(100).cols, 10);
  assert.equal(getSeatLayout(100).rows, 10);
  assert.equal(formatSeatLabel(1, 48), 'A1');
  assert.equal(formatSeatLabel(9, 48), 'B1');
  assert.equal(formatEth(parseEther('0.05')), '0.05');
  assert.equal(formatEth(parseEther('0.045')), '0.045');
});
