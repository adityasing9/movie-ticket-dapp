import { useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  RefreshCw,
  ShieldCheck,
  Wallet,
} from 'lucide-react';
import contractAbi from '../abi.json';
import contractSource from '../../../contracts/MovieTicketBooking.sol?raw';
import {
  DEPLOYED_CONTRACT_ADDRESS,
  LOCALHOST_CHAIN_ID,
  LOCALHOST_RPC_URL,
  SANDBOX_ACCOUNTS,
  SEPOLIA_CHAIN_ID,
  SEPOLIA_RPC_URL,
} from '../blockchain/constants';
import {
  addressesEqual,
  formatEth,
  formatSeatLabel,
  getAccountBalance,
  getOrganizerShows,
  getUserTickets,
  shortenAddress,
  type LocalChainState,
} from '../blockchain/contractEngine';
import { hasInjectedWallet } from '../blockchain/web3Client';

export type ProviderMode = 'sandbox' | 'metamask';

interface WalletNetworkViewProps {
  mode: ProviderMode;
  connectedAddress: string | null;
  chainId: number;
  balanceWei: bigint;
  blockNumber: number;
  chainState: LocalChainState;
  onConnectMetaMask: () => Promise<void>;
  onSelectSandboxAccount: (address: string) => void;
  onDisconnect: () => void;
  onSwitchToLocalhost: () => Promise<void>;
  onToggleWrongNetworkTest: () => void;
  onResetSandbox: () => void;
  onRefreshLive: () => Promise<void>;
  isConnecting: boolean;
}

export function WalletNetworkView({
  mode,
  connectedAddress,
  chainId,
  balanceWei,
  blockNumber,
  chainState,
  onConnectMetaMask,
  onSelectSandboxAccount,
  onDisconnect,
  onSwitchToLocalhost,
  onToggleWrongNetworkTest,
  onResetSandbox,
  onRefreshLive,
  isConnecting,
}: WalletNetworkViewProps) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [codeTab, setCodeTab] = useState<'abi' | 'solidity'>('abi');
  const [eventFilter, setEventFilter] = useState<
    'all' | 'TicketBooked' | 'TicketCancelled' | 'ShowCreated' | 'FundsWithdrawn'
  >('all');
  const metaMaskDetected = hasInjectedWallet();
  const expectedChainId = mode === 'metamask' ? SEPOLIA_CHAIN_ID : LOCALHOST_CHAIN_ID;
  const isCorrectNetwork = chainId === expectedChainId;

  const filteredEvents =
    eventFilter === 'all'
      ? chainState.events
      : chainState.events.filter((e) => e.type === eventFilter);

  const copyText = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1600);
    } catch {
      // Clipboard blocked
    }
  };

  const abiFormatted = JSON.stringify(contractAbi, null, 2);

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8 space-y-8">
      <div>
        <p className="text-xs font-medium text-[#9B9EA8]">
          Provider, network guard &amp; contract verification
        </p>
        <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#F2F0EC]">
          Wallet &amp; Network Status
        </h1>
      </div>

      {/* Top 2-column split: Connection + Network Verification */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-stretch">
        {/* Active Wallet Connection */}
        <section className="flex flex-col justify-between rounded-xl border border-white/[0.08] bg-[#13151A] p-6 lg:col-span-7">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-white/[0.08]">
              <h2 className="font-display text-lg font-semibold text-[#F2F0EC]">
                Active Signer
              </h2>
              <span className="text-xs text-[#9B9EA8]">
                {mode === 'metamask'
                  ? 'MetaMask (BrowserProvider)'
                  : 'Local Hardhat Sandbox'}
              </span>
            </div>

            {connectedAddress ? (
              <dl className="mt-4 divide-y divide-white/[0.06] text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2 py-3">
                  <dt className="text-[#9B9EA8]">Connected Address</dt>
                  <dd className="flex items-center gap-2 font-mono text-xs sm:text-sm tabular-nums text-[#F2F0EC]">
                    <span className="break-all">{connectedAddress}</span>
                    <button
                      type="button"
                      onClick={() => copyText('wallet', connectedAddress)}
                      aria-label="Copy connected wallet address"
                      className="text-[#9B9EA8] hover:text-[#F2F0EC]"
                    >
                      {copiedKey === 'wallet' ? (
                        <Check className="h-3.5 w-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </dd>
                </div>
                <div className="flex items-center justify-between py-3">
                  <dt className="text-[#9B9EA8]">Wallet Balance</dt>
                  <dd className="font-mono text-base font-semibold tabular-nums text-[#E0A13A]">
                    {formatEth(balanceWei, 4)} ETH
                  </dd>
                </div>
                <div className="flex items-center justify-between py-3">
                  <dt className="text-[#9B9EA8]">Signing Engine</dt>
                  <dd className="text-[#F2F0EC]">
                    {mode === 'metamask'
                      ? 'ethers v6 BrowserProvider'
                      : 'Deterministic Local EVM (31337)'}
                  </dd>
                </div>
              </dl>
            ) : (
              <p className="mt-5 text-sm text-[#9B9EA8]">
                No wallet is currently connected. Connect MetaMask for a local
                Hardhat node or pick a pre-funded sandbox account below.
              </p>
            )}
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-white/[0.06] pt-5">
            {mode === 'metamask' && connectedAddress ? (
              <span className="inline-flex items-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-4 py-2.5 text-sm font-semibold text-emerald-300 whitespace-nowrap">
                <Check className="h-4 w-4" />
                MetaMask Connected
              </span>
            ) : (
              <button
                type="button"
                disabled={isConnecting}
                onClick={onConnectMetaMask}
                className="inline-flex items-center gap-2 rounded-lg bg-[#E0A13A] px-4 py-2.5 text-sm font-semibold text-[#0B0C0F] hover:bg-[#EBB65C] disabled:opacity-60 transition-colors whitespace-nowrap"
              >
                <Wallet className="h-4 w-4" />
                {isConnecting ? 'Connecting…' : 'Connect MetaMask'}
              </button>
            )}

            {mode === 'metamask' && connectedAddress && (
              <button
                type="button"
                onClick={onRefreshLive}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 px-3.5 py-2.5 text-sm font-medium text-[#F2F0EC] hover:bg-[#1A1D24] transition-colors whitespace-nowrap"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Sync Chain
              </button>
            )}

            {connectedAddress && (
              <button
                type="button"
                onClick={onDisconnect}
                className="rounded-lg border border-white/12 px-3.5 py-2.5 text-sm font-medium text-[#9B9EA8] hover:text-[#F2F0EC] hover:bg-[#1A1D24] transition-colors whitespace-nowrap"
              >
                Disconnect
              </button>
            )}

            {!metaMaskDetected && (
              <p className="w-full text-xs text-[#9B9EA8]">
                MetaMask extension not detected in this browser. Clicking
                Connect MetaMask will show an installation alert; Local Sandbox
                accounts below let you execute every contract method right now.
              </p>
            )}
          </div>
        </section>

        {/* Network & Deployment Guard */}
        <section className="flex flex-col justify-between rounded-xl border border-white/[0.08] bg-[#13151A] p-6 lg:col-span-5">
          <div>
            <div className="flex items-center justify-between gap-2 pb-4 border-b border-white/[0.08]">
              <h2 className="font-display text-lg font-semibold text-[#F2F0EC]">
                Network Check
              </h2>
              <span
                className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                  isCorrectNetwork ? 'text-emerald-400' : 'text-red-400'
                }`}
              >
                {isCorrectNetwork ? (
                  <>
                    <ShieldCheck className="h-4 w-4" />
                    Verified
                  </>
                ) : (
                  <>
                    <AlertTriangle className="h-4 w-4" />
                    Mismatch
                  </>
                )}
              </span>
            </div>

            <dl className="mt-4 divide-y divide-white/[0.06] text-sm">
              <div className="flex items-center justify-between py-2.5">
                <dt className="text-[#9B9EA8]">Expected Network</dt>
                <dd className="font-mono text-xs tabular-nums text-[#F2F0EC]">
                  {mode === 'metamask'
                    ? `Sepolia · ${SEPOLIA_CHAIN_ID}`
                    : `Localhost · ${LOCALHOST_CHAIN_ID}`}
                </dd>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <dt className="text-[#9B9EA8]">Active Chain ID</dt>
                <dd
                  className={`font-mono text-xs font-semibold tabular-nums ${
                    isCorrectNetwork ? 'text-emerald-400' : 'text-red-400'
                  }`}
                >
                  {chainId}
                </dd>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <dt className="text-[#9B9EA8]">RPC Endpoint</dt>
                <dd className="font-mono text-xs text-[#D8D6D0] truncate max-w-[60%]">
                  {mode === 'metamask' ? SEPOLIA_RPC_URL : LOCALHOST_RPC_URL}
                </dd>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <dt className="text-[#9B9EA8]">Block Height</dt>
                <dd className="font-mono text-xs tabular-nums text-[#D8D6D0]">
                  #{blockNumber}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-2 py-2.5">
                <dt className="text-[#9B9EA8] shrink-0">Contract</dt>
                <dd className="flex items-center gap-1.5 font-mono text-xs tabular-nums text-[#E0A13A]">
                  <span>{shortenAddress(DEPLOYED_CONTRACT_ADDRESS, 6)}</span>
                  <button
                    type="button"
                    onClick={() =>
                      copyText('contract', DEPLOYED_CONTRACT_ADDRESS)
                    }
                    aria-label="Copy deployed contract address"
                    className="text-[#9B9EA8] hover:text-[#F2F0EC]"
                  >
                    {copiedKey === 'contract' ? (
                      <Check className="h-3.5 w-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                  </button>
                </dd>
              </div>
            </dl>
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-2.5 border-t border-white/[0.06] pt-4">
            {!isCorrectNetwork ? (
              <button
                type="button"
                onClick={onSwitchToLocalhost}
                className="rounded-lg bg-[#E0A13A] px-3.5 py-2 text-xs font-semibold text-[#0B0C0F] hover:bg-[#EBB65C] transition-colors whitespace-nowrap"
              >
                Switch to Localhost (31337)
              </button>
            ) : mode === 'sandbox' ? (
              <button
                type="button"
                onClick={onToggleWrongNetworkTest}
                className="rounded-lg border border-white/12 px-3 py-2 text-xs font-medium text-[#9B9EA8] hover:text-[#F2F0EC] hover:bg-[#1A1D24] transition-colors whitespace-nowrap"
              >
                Simulate Wrong Network
              </button>
            ) : null}

            {mode === 'sandbox' && (
              <button
                type="button"
                onClick={onResetSandbox}
                className="rounded-lg border border-white/12 px-3 py-2 text-xs font-medium text-[#9B9EA8] hover:text-[#F2F0EC] hover:bg-[#1A1D24] transition-colors whitespace-nowrap"
              >
                Reset Local Chain
              </button>
            )}
          </div>
        </section>
      </div>

      {/* Hardhat Local Sandbox Accounts Switcher */}
      <section className="rounded-xl border border-white/[0.08] bg-[#13151A] p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-3 pb-4 border-b border-white/[0.08]">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#F2F0EC]">
              Hardhat Test Accounts
            </h2>
            <p className="mt-1 text-sm text-[#9B9EA8]">
              Switch accounts to test buyer bookings, cancellation refunds,
              double-booking protection, and organizer-only withdrawals.
            </p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {SANDBOX_ACCOUNTS.map((acc) => {
            const isSelected =
              mode === 'sandbox' &&
              addressesEqual(connectedAddress, acc.address);
            const bal = getAccountBalance(chainState, acc.address);
            const ownedTickets = getUserTickets(chainState, acc.address).length;
            const orgShows = getOrganizerShows(chainState, acc.address).length;

            return (
              <button
                key={acc.address}
                type="button"
                onClick={() => onSelectSandboxAccount(acc.address)}
                aria-pressed={isSelected}
                className={`flex flex-col justify-between rounded-lg border p-4 text-left transition-colors focus-visible:outline-2 focus-visible:outline-[#E0A13A] ${
                  isSelected
                    ? 'border-[#E0A13A] bg-[#1A1D24]'
                    : 'border-white/[0.08] bg-[#0F1115] hover:border-white/20'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#F2F0EC]">
                      {acc.label}
                    </span>
                    {isSelected && (
                      <span className="text-[11px] font-medium text-[#E0A13A]">
                        Active
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-[#9B9EA8]">{acc.role}</p>
                  <p className="mt-2 font-mono text-[11px] tabular-nums text-[#696D78]">
                    {shortenAddress(acc.address, 6)}
                  </p>
                </div>
                <div className="mt-4 flex items-baseline justify-between border-t border-white/[0.06] pt-2.5 text-xs">
                  <span className="font-mono font-medium tabular-nums text-[#E0A13A]">
                    {formatEth(bal, 3)} ETH
                  </span>
                  <span className="text-[11px] text-[#9B9EA8]">
                    {ownedTickets} tix · {orgShows} shows
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Emitted On-Chain Events Ledger */}
      <section className="overflow-hidden rounded-xl border border-white/[0.08] bg-[#121419]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] px-6 py-4">
          <div className="flex items-baseline gap-3">
            <h2 className="font-display text-lg font-semibold text-[#F4F1EA]">
              Contract Event Log
            </h2>
            <span className="font-mono text-xs tabular-nums text-[#9A9DA8]">
              {filteredEvents.length} events
            </span>
          </div>

          <div
            role="group"
            aria-label="Filter contract events"
            className="flex flex-wrap items-center gap-1 rounded-lg border border-white/[0.06] bg-[#090A0D] p-1"
          >
            {(
              [
                ['all', 'All'],
                ['TicketBooked', 'Booked'],
                ['TicketCancelled', 'Cancelled'],
                ['ShowCreated', 'Created'],
                ['FundsWithdrawn', 'Withdrawn'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setEventFilter(key)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                  eventFilter === key
                    ? 'bg-[#232731] text-[#F4F1EA]'
                    : 'text-[#9A9DA8] hover:text-[#F4F1EA]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <div className="overflow-x-auto max-h-80">
          <table className="w-full min-w-[680px] border-collapse text-left text-xs">
            <thead className="sticky top-0 bg-[#121419]">
              <tr className="border-b border-white/[0.08] text-[#9A9DA8]">
                <th scope="col" className="px-6 py-3 font-medium">
                  Block
                </th>
                <th scope="col" className="px-6 py-3 font-medium">
                  Event
                </th>
                <th scope="col" className="px-6 py-3 font-medium">
                  Details
                </th>
                <th scope="col" className="px-6 py-3 font-medium">
                  Caller
                </th>
                <th scope="col" className="px-6 py-3 font-medium text-right">
                  Value
                </th>
                <th scope="col" className="px-6 py-3 font-medium text-right">
                  Tx Hash
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {filteredEvents.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-6 py-8 text-center text-xs text-[#9A9DA8]"
                  >
                    No {eventFilter} events recorded yet.
                  </td>
                </tr>
              ) : (
                filteredEvents.slice(0, 25).map((evt) => {
                  const show = chainState.shows[evt.showId];
                  const seatTag =
                    evt.seatNumber && show
                      ? `Seat ${formatSeatLabel(evt.seatNumber, show.totalSeats)} (#${evt.seatNumber})`
                      : evt.seatNumber
                        ? `Seat #${evt.seatNumber}`
                        : null;

                const eventColor =
                  evt.type === 'TicketBooked'
                    ? 'text-emerald-400'
                    : evt.type === 'TicketCancelled'
                      ? 'text-amber-300'
                      : evt.type === 'FundsWithdrawn'
                        ? 'text-[#E0A13A]'
                        : 'text-[#F2F0EC]';

                return (
                  <tr key={evt.id} className="hover:bg-white/[0.02]">
                    <td className="px-6 py-3 font-mono tabular-nums text-[#696D78]">
                      #{evt.blockNumber}
                    </td>
                    <td className={`px-6 py-3 font-mono font-medium ${eventColor}`}>
                      {evt.type}
                    </td>
                    <td className="px-6 py-3 text-[#D8D6D0]">
                      Show #{evt.showId} — {evt.movieName}
                      {seatTag ? ` · ${seatTag}` : ''}
                    </td>
                    <td className="px-6 py-3 font-mono tabular-nums text-[#9B9EA8]">
                      {shortenAddress(evt.actor)}
                    </td>
                    <td className="px-6 py-3 text-right font-mono tabular-nums text-[#F2F0EC]">
                      {evt.amountWei !== undefined
                        ? `${formatEth(evt.amountWei)} ETH`
                        : '—'}
                    </td>
                    <td className="px-6 py-3 text-right font-mono tabular-nums text-[#696D78]">
                      {shortenAddress(evt.txHash, 5)}
                    </td>
                  </tr>
                );
              }))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Compiled ABI & Solidity Source Inspector */}
      <section className="overflow-hidden rounded-xl border border-white/[0.08] bg-[#13151A]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] px-6 py-4">
          <div className="flex items-center gap-1 rounded-lg bg-[#0B0C0F] p-1 border border-white/[0.06]">
            <button
              type="button"
              onClick={() => setCodeTab('abi')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                codeTab === 'abi'
                  ? 'bg-[#252933] text-[#F2F0EC]'
                  : 'text-[#9B9EA8] hover:text-[#F2F0EC]'
              }`}
            >
              Compiled ABI (abi.json)
            </button>
            <button
              type="button"
              onClick={() => setCodeTab('solidity')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                codeTab === 'solidity'
                  ? 'bg-[#252933] text-[#F2F0EC]'
                  : 'text-[#9B9EA8] hover:text-[#F2F0EC]'
              }`}
            >
              MovieTicketBooking.sol
            </button>
          </div>

          <button
            type="button"
            onClick={() =>
              copyText(
                codeTab,
                codeTab === 'abi' ? abiFormatted : contractSource
              )
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 px-3 py-1.5 text-xs font-medium text-[#D8D6D0] hover:bg-[#1A1D24] transition-colors"
          >
            {copiedKey === codeTab ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-400" />
                Copied
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                Copy {codeTab === 'abi' ? 'ABI' : 'Solidity'}
              </>
            )}
          </button>
        </div>

        <pre className="max-h-72 overflow-auto bg-[#0B0C0F] p-5 font-mono text-[11px] leading-relaxed text-[#B8BBC4]">
          <code>{codeTab === 'abi' ? abiFormatted : contractSource}</code>
        </pre>
      </section>
    </div>
  );
}
