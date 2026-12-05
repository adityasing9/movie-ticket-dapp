import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, X } from 'lucide-react';
import {
  DEPLOYED_CONTRACT_ADDRESS,
  LOCALHOST_CHAIN_ID,
  registerVerifiedOrganizer,
  SANDBOX_ACCOUNTS,
  saveCustomMovieMeta,
  SEPOLIA_CHAIN_ID,
  type ShowVisualMeta,
} from './blockchain/constants';
import {
  bookSeatTx,
  cancelTicketTx,
  createInitialChainState,
  createShowTx,
  deserializeChainState,
  extractRevertReason,
  formatEth,
  formatSeatLabel,
  getAccountBalance,
  getAllShows,
  getUserTickets,
  removeShowTx,
  serializeChainState,
  shortenAddress,
  withdrawFundsTx,
  type LocalChainState,
  type OnChainShow,
} from './blockchain/contractEngine';
import {
  callBookSeatMetaMask,
  callCancelTicketMetaMask,
  callCreateShowMetaMask,
  callRemoveShowMetaMask,
  callWithdrawFundsMetaMask,
  connectMetaMaskWallet,
  readShowsFromMetaMask,
  signOrganizerVerification,
  switchMetaMaskToLocalhost,
} from './blockchain/web3Client';
import { TopBar, type ActiveTab, type ThemeMode } from './components/TopBar';
import { ShowDiscoveryView } from './components/ShowDiscoveryView';
import { MyTicketsView } from './components/MyTicketsView';
import { OrganizerDashboardView } from './components/OrganizerDashboardView';
import {
  WalletNetworkView,
  type ProviderMode,
} from './components/WalletNetworkView';
import { CreateShowModal } from './components/CreateShowModal';

const STORAGE_KEY = 'marquee_hardhat_31337_state_v1';
const ACCOUNT_KEY = 'marquee_sandbox_account_v1';
const THEME_KEY = 'marquee_theme_v1';

function getSystemTheme(): ThemeMode {
  if (typeof window === 'undefined' || !window.matchMedia) return 'dark';
  return window.matchMedia('(prefers-color-scheme: dark)').matches
    ? 'dark'
    : 'light';
}

function loadInitialTheme(): ThemeMode {
  if (typeof window === 'undefined') return 'dark';
  const saved = window.localStorage.getItem(THEME_KEY);
  if (saved === 'light' || saved === 'dark') return saved;
  return getSystemTheme();
}

interface BannerMessage {
  kind: 'success' | 'error';
  text: string;
  detail?: string;
  txHash?: string;
}

function loadInitialChainState(): LocalChainState {
  if (typeof window === 'undefined') return createInitialChainState();
  const saved = window.localStorage.getItem(STORAGE_KEY);
  if (saved) {
    const parsed = deserializeChainState(saved);
    if (parsed) return parsed;
  }
  return createInitialChainState();
}

function loadInitialAccount(): string {
  if (typeof window === 'undefined') return SANDBOX_ACCOUNTS[0].address;
  const saved = window.localStorage.getItem(ACCOUNT_KEY);
  if (
    saved &&
    SANDBOX_ACCOUNTS.some(
      (a) => a.address.toLowerCase() === saved.toLowerCase()
    )
  ) {
    return saved;
  }
  return SANDBOX_ACCOUNTS[0].address;
}

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('shows');
  const [mode, setMode] = useState<ProviderMode>('sandbox');
  const [theme, setTheme] = useState<ThemeMode>(loadInitialTheme);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove('light', 'dark');
    root.classList.add(theme);
    root.dataset.theme = theme;
    root.style.colorScheme = theme;
  }, [theme]);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handleSystemThemeChange = (e: MediaQueryListEvent) => {
      if (!window.localStorage.getItem(THEME_KEY)) {
        setTheme(e.matches ? 'dark' : 'light');
      }
    };
    mq.addEventListener('change', handleSystemThemeChange);
    return () => mq.removeEventListener('change', handleSystemThemeChange);
  }, []);

  const handleToggleTheme = () => {
    setTheme((prev) => {
      const next: ThemeMode = prev === 'dark' ? 'light' : 'dark';
      try {
        window.localStorage.setItem(THEME_KEY, next);
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  // Local deterministic Hardhat #31337 chain state (persisted to localStorage)
  const [chainState, setChainState] = useState<LocalChainState>(
    loadInitialChainState
  );
  const [connectedAddress, setConnectedAddress] = useState<string | null>(
    loadInitialAccount
  );
  const [chainId, setChainId] = useState<number>(LOCALHOST_CHAIN_ID);

  // Live MetaMask state snapshot when connected in metamask mode
  const [liveShows, setLiveShows] = useState<Record<number, OnChainShow>>({});
  const [liveBalanceWei, setLiveBalanceWei] = useState<bigint>(0n);
  const [liveBlockNumber, setLiveBlockNumber] = useState<number>(0);

  const [activeShowId, setActiveShowId] = useState<number>(1);
  const [selectedSeat, setSelectedSeat] = useState<number | null>(null);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [pendingAction, setPendingAction] = useState<string | null>(null);
  const [isConnecting, setIsConnecting] = useState(false);
  const [banner, setBanner] = useState<BannerMessage | null>(null);

  // Persist local Hardhat sandbox state across reloads
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, serializeChainState(chainState));
    } catch {
      // Ignore storage quota errors
    }
  }, [chainState]);

  useEffect(() => {
    if (mode === 'sandbox' && connectedAddress) {
      try {
        window.localStorage.setItem(ACCOUNT_KEY, connectedAddress);
      } catch {
        // Ignore storage errors
      }
    }
  }, [mode, connectedAddress]);

  const activeShows = useMemo(() => {
    if (mode === 'metamask') {
      return Object.values(liveShows).sort((a, b) => a.id - b.id);
    }
    return getAllShows(chainState);
  }, [mode, liveShows, chainState]);

  const effectiveStateForTickets = useMemo<LocalChainState>(() => {
    if (mode === 'metamask') {
      return {
        ...chainState,
        shows: liveShows,
        showCount: Object.keys(liveShows).length,
      };
    }
    return chainState;
  }, [mode, chainState, liveShows]);

  const userTickets = useMemo(
    () => getUserTickets(effectiveStateForTickets, connectedAddress),
    [effectiveStateForTickets, connectedAddress]
  );

  const activeBalanceWei = useMemo(() => {
    if (!connectedAddress) return 0n;
    if (mode === 'metamask') return liveBalanceWei;
    return getAccountBalance(chainState, connectedAddress);
  }, [mode, connectedAddress, liveBalanceWei, chainState]);

  const expectedChainId =
    mode === 'metamask' ? SEPOLIA_CHAIN_ID : LOCALHOST_CHAIN_ID;
  const activeBlockNumber =
    mode === 'metamask' ? liveBlockNumber : chainState.blockNumber;
  const isWrongNetwork =
    connectedAddress !== null && chainId !== expectedChainId;

  const syncLiveMetaMaskState = useCallback(async () => {
    try {
      const result = await readShowsFromMetaMask(DEPLOYED_CONTRACT_ADDRESS);
      setLiveShows(result.shows);
      setLiveBalanceWei(result.balanceWei);
      setLiveBlockNumber(result.blockNumber);
      const ids = Object.keys(result.shows).map(Number).sort((a, b) => a - b);
      if (ids.length > 0 && !result.shows[activeShowId]) {
        setActiveShowId(ids[0]);
      }
    } catch (err) {
      setBanner({
        kind: 'error',
        text: extractRevertReason(err),
      });
    }
  }, [activeShowId]);

  // Listen to MetaMask account / chain events when in metamask mode
  useEffect(() => {
    if (mode !== 'metamask' || !window.ethereum?.on) return;
    const handleAccountsChanged = (accounts: unknown) => {
      const list = Array.isArray(accounts) ? (accounts as string[]) : [];
      if (list.length === 0) {
        setConnectedAddress(null);
      } else {
        setConnectedAddress(list[0]);
        setSelectedSeat(null);
        void syncLiveMetaMaskState();
      }
    };
    const handleChainChanged = (hexChainId: unknown) => {
      const parsed =
        typeof hexChainId === 'string' ? parseInt(hexChainId, 16) : 0;
      setChainId(parsed);
      if (parsed === SEPOLIA_CHAIN_ID) {
        void syncLiveMetaMaskState();
      }
    };
    window.ethereum.on('accountsChanged', handleAccountsChanged);
    window.ethereum.on('chainChanged', handleChainChanged);
    return () => {
      window.ethereum?.removeListener?.(
        'accountsChanged',
        handleAccountsChanged
      );
      window.ethereum?.removeListener?.('chainChanged', handleChainChanged);
    };
  }, [mode, syncLiveMetaMaskState]);

  const handleConnectMetaMask = async () => {
    setIsConnecting(true);
    setBanner(null);
    try {
      const {
        address,
        chainId: detectedChain,
        balanceWei,
      } = await connectMetaMaskWallet();
      setMode('metamask');
      setConnectedAddress(address);
      setChainId(detectedChain);
      setLiveBalanceWei(balanceWei);
      setSelectedSeat(null);

      if (detectedChain === SEPOLIA_CHAIN_ID) {
        await syncLiveMetaMaskState();
        setBanner({
          kind: 'success',
          text: `Connected MetaMask wallet ${shortenAddress(address)} on Sepolia (11155111).`,
        });
      } else {
        setBanner({
          kind: 'error',
          text: `Connected to chainId ${detectedChain}. Please switch to Sepolia Testnet (11155111).`,
        });
      }
    } catch (err) {
      setBanner({
        kind: 'error',
        text: extractRevertReason(err),
      });
    } finally {
      setIsConnecting(false);
    }
  };

  const handleSelectSandboxAccount = (address: string) => {
    setMode('sandbox');
    setConnectedAddress(address);
    setChainId(LOCALHOST_CHAIN_ID);
    setSelectedSeat(null);
    setBanner({
      kind: 'success',
      text: `Active signer switched to ${shortenAddress(address)}.`,
    });
  };

  const handleDisconnect = () => {
    setConnectedAddress(null);
    setSelectedSeat(null);
    setBanner(null);
  };

  const handleSwitchToLocalhost = async () => {
    setBanner(null);
    if (mode === 'sandbox') {
      setChainId(LOCALHOST_CHAIN_ID);
      setBanner({
        kind: 'success',
        text: 'Switched back to Hardhat Localhost (chainId 31337).',
      });
      return;
    }
    try {
      await switchMetaMaskToLocalhost();
      setChainId(SEPOLIA_CHAIN_ID);
      await syncLiveMetaMaskState();
      setBanner({
        kind: 'success',
        text: 'MetaMask switched to Sepolia Testnet (chainId 11155111).',
      });
    } catch (err) {
      setBanner({
        kind: 'error',
        text: extractRevertReason(err),
      });
    }
  };

  const handleToggleWrongNetworkTest = () => {
    if (mode !== 'sandbox') return;
    setChainId((prev) => (prev === LOCALHOST_CHAIN_ID ? 11155111 : LOCALHOST_CHAIN_ID));
  };

  const handleResetSandbox = () => {
    const fresh = createInitialChainState();
    setChainState(fresh);
    setActiveShowId(1);
    setSelectedSeat(null);
    setChainId(LOCALHOST_CHAIN_ID);
    setBanner({
      kind: 'success',
      text: 'Local Hardhat #31337 chain reset to initial seeded screenings.',
    });
  };

  const handleCreateShow = async ({
    movieName,
    ticketPriceWei,
    totalSeats,
    meta,
  }: {
    movieName: string;
    ticketPriceWei: bigint;
    totalSeats: number;
    meta?: Partial<ShowVisualMeta>;
  }) => {
    if (!connectedAddress) {
      throw new Error('Connect a wallet before creating a show.');
    }
    setPendingAction('create-show');
    setBanner(null);
    if (meta) {
      saveCustomMovieMeta(movieName, meta);
    }
    try {
      if (mode === 'metamask') {
        const txHash = await callCreateShowMetaMask(
          movieName,
          ticketPriceWei,
          totalSeats,
          DEPLOYED_CONTRACT_ADDRESS
        );
        const refreshed = await readShowsFromMetaMask(
          DEPLOYED_CONTRACT_ADDRESS
        );
        setLiveShows(refreshed.shows);
        setLiveBalanceWei(refreshed.balanceWei);
        setLiveBlockNumber(refreshed.blockNumber);
        const createdId = Math.max(0, refreshed.showCount - 1);
        setActiveShowId(createdId);
        setSelectedSeat(null);
        setActiveTab('shows');
        setBanner({
          kind: 'success',
          text: `Created Show #${createdId}: "${movieName}" (${totalSeats} seats at ${formatEth(ticketPriceWei)} ETH).`,
          detail: `Tx ${shortenAddress(txHash, 6)}`,
          txHash,
        });
      } else {
        await delay(140);
        const result = createShowTx(
          chainState,
          connectedAddress,
          movieName,
          ticketPriceWei,
          totalSeats,
          meta
        );
        setChainState(result.nextState);
        setActiveShowId(result.data.showId);
        setSelectedSeat(null);
        setActiveTab('shows');
        setBanner({
          kind: 'success',
          text: `Created Show #${result.data.showId}: "${movieName}" (${totalSeats} seats at ${formatEth(ticketPriceWei)} ETH).`,
          detail: `Tx ${shortenAddress(result.txHash, 6)}`,
        });
      }
    } catch (err) {
      const reason = extractRevertReason(err);
      setBanner({ kind: 'error', text: reason });
      throw new Error(reason);
    } finally {
      setPendingAction(null);
    }
  };

  const handleBookSeat = async (showId: number, seatNumber: number) => {
    if (!connectedAddress) {
      setActiveTab('wallet');
      return;
    }
    const show = activeShows.find((s) => s.id === showId);
    if (!show) return;

    setPendingAction(`book-${showId}-${seatNumber}`);
    setBanner(null);
    try {
      const label = formatSeatLabel(seatNumber, show.totalSeats);
      if (mode === 'metamask') {
        const txHash = await callBookSeatMetaMask(
          showId,
          seatNumber,
          show.ticketPrice,
          DEPLOYED_CONTRACT_ADDRESS
        );
        await syncLiveMetaMaskState();
        setSelectedSeat(null);
        setBanner({
          kind: 'success',
          text: `Seat ${label} (#${seatNumber}) booked for "${show.movieName}". ${formatEth(show.ticketPrice)} ETH held in escrow.`,
          detail: `Tx ${shortenAddress(txHash, 6)}`,
          txHash,
        });
      } else {
        await delay(140);
        const result = bookSeatTx(
          chainState,
          connectedAddress,
          showId,
          seatNumber,
          show.ticketPrice
        );
        setChainState(result.nextState);
        setSelectedSeat(null);
        setBanner({
          kind: 'success',
          text: `Seat ${label} (#${seatNumber}) booked for "${show.movieName}". ${formatEth(show.ticketPrice)} ETH held in escrow.`,
          detail: `Tx ${shortenAddress(result.txHash, 6)}`,
        });
      }
    } catch (err) {
      setBanner({ kind: 'error', text: extractRevertReason(err) });
    } finally {
      setPendingAction(null);
    }
  };

  const handleCancelTicket = async (showId: number, seatNumber: number) => {
    if (!connectedAddress) return;
    const show = activeShows.find((s) => s.id === showId);
    if (!show) return;

    setPendingAction(`cancel-${showId}-${seatNumber}`);
    setBanner(null);
    try {
      const label = formatSeatLabel(seatNumber, show.totalSeats);
      if (mode === 'metamask') {
        const txHash = await callCancelTicketMetaMask(
          showId,
          seatNumber,
          DEPLOYED_CONTRACT_ADDRESS
        );
        await syncLiveMetaMaskState();
        setSelectedSeat(null);
        setBanner({
          kind: 'success',
          text: `Cancelled Seat ${label} (#${seatNumber}) for "${show.movieName}". Refunded ${formatEth(show.ticketPrice)} ETH.`,
          detail: `Tx ${shortenAddress(txHash, 6)}`,
          txHash,
        });
      } else {
        await delay(140);
        const result = cancelTicketTx(
          chainState,
          connectedAddress,
          showId,
          seatNumber
        );
        setChainState(result.nextState);
        setSelectedSeat(null);
        setBanner({
          kind: 'success',
          text: `Cancelled Seat ${label} (#${seatNumber}) for "${show.movieName}". Refunded ${formatEth(result.data.refundWei)} ETH.`,
          detail: `Tx ${shortenAddress(result.txHash, 6)}`,
        });
      }
    } catch (err) {
      setBanner({ kind: 'error', text: extractRevertReason(err) });
    } finally {
      setPendingAction(null);
    }
  };

  const handleWithdrawFunds = async (showId: number) => {
    if (!connectedAddress) return;
    const show = activeShows.find((s) => s.id === showId);
    if (!show) return;

    setPendingAction(`withdraw-${showId}`);
    setBanner(null);
    try {
      if (mode === 'metamask') {
        const txHash = await callWithdrawFundsMetaMask(
          showId,
          DEPLOYED_CONTRACT_ADDRESS
        );
        await syncLiveMetaMaskState();
        setBanner({
          kind: 'success',
          text: `Withdrew ${formatEth(show.fundsCollected)} ETH from Show #${showId} ("${show.movieName}") to organizer wallet.`,
          detail: `Tx ${shortenAddress(txHash, 6)}`,
          txHash,
        });
      } else {
        await delay(140);
        const result = withdrawFundsTx(chainState, connectedAddress, showId);
        setChainState(result.nextState);
        setBanner({
          kind: 'success',
          text: `Withdrew ${formatEth(result.data.withdrawnWei)} ETH from Show #${showId} ("${show.movieName}") to organizer wallet.`,
          detail: `Tx ${shortenAddress(result.txHash, 6)}`,
        });
      }
    } catch (err) {
      setBanner({ kind: 'error', text: extractRevertReason(err) });
    } finally {
      setPendingAction(null);
    }
  };

  const handleRemoveShow = async (showId: number) => {
    if (!connectedAddress) return;
    const show = activeShows.find((s) => s.id === showId);
    if (!show) return;

    setPendingAction(`remove-${showId}`);
    setBanner(null);
    try {
      if (mode === 'metamask') {
        const txHash = await callRemoveShowMetaMask(
          showId,
          DEPLOYED_CONTRACT_ADDRESS
        );
        await syncLiveMetaMaskState();
        setBanner({
          kind: 'success',
          text: `Removed Show #${showId} ("${show.movieName}").`,
          detail: `Tx ${shortenAddress(txHash, 6)}`,
          txHash,
        });
      } else {
        await delay(140);
        const result = removeShowTx(chainState, connectedAddress, showId);
        setChainState(result.nextState);
        const remainingIds = Object.keys(result.nextState.shows)
          .map(Number)
          .sort((a, b) => a - b);
        if (activeShowId === showId && remainingIds.length > 0) {
          setActiveShowId(remainingIds[0]);
        }
        setBanner({
          kind: 'success',
          text: `Removed Show #${showId} ("${show.movieName}").`,
          detail: `Tx ${shortenAddress(result.txHash, 6)}`,
        });
      }
    } catch (err) {
      setBanner({ kind: 'error', text: extractRevertReason(err) });
    } finally {
      setPendingAction(null);
    }
  };

  const handleVerifyOrganizer = async (label: string) => {
    if (!connectedAddress) return;
    setPendingAction('verify-organizer');
    setBanner(null);
    try {
      if (mode === 'metamask') {
        const { address, signature } = await signOrganizerVerification(label);
        registerVerifiedOrganizer(address, label);
        setBanner({
          kind: 'success',
          text: `Verified organizer wallet ${shortenAddress(address)} ("${label}").`,
          detail: `Sig ${shortenAddress(signature, 6)}`,
        });
      } else {
        await delay(140);
        registerVerifiedOrganizer(connectedAddress, label);
        setBanner({
          kind: 'success',
          text: `Verified organizer wallet ${shortenAddress(connectedAddress)} ("${label}").`,
        });
      }
    } catch (err) {
      setBanner({ kind: 'error', text: extractRevertReason(err) });
    } finally {
      setPendingAction(null);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-transparent text-[#F4F1EA]">
      <TopBar
        activeTab={activeTab}
        onSelectTab={(tab) => {
          setActiveTab(tab);
          setBanner(null);
        }}
        connectedAddress={connectedAddress}
        onPrimaryWalletAction={() => {
          setActiveTab('wallet');
          setBanner(null);
        }}
        ticketCount={userTickets.length}
        isWrongNetwork={isWrongNetwork}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        mode={mode}
      />

      {/* Wrong-network guard alert */}
      {isWrongNetwork && (
        <div
          role="alert"
          className="border-b border-red-500/35 bg-red-950/60 text-red-100"
        >
          <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-3 px-4 py-2.5 text-xs sm:px-6 lg:px-8">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 text-red-300" />
              <span>
                Wrong network detected (chainId{' '}
                <strong className="font-mono tabular-nums">{chainId}</strong>).
                Switch to {mode === 'metamask' ? 'Sepolia Testnet' : 'Hardhat Localhost'} (
                <strong className="font-mono tabular-nums">{expectedChainId}</strong>) to
                send transactions.
              </span>
            </div>
            <button
              type="button"
              onClick={handleSwitchToLocalhost}
              className="rounded-md bg-red-100 px-3 py-1 text-xs font-semibold text-red-950 hover:bg-white transition-colors whitespace-nowrap"
            >
              Switch to {expectedChainId}
            </button>
          </div>
        </div>
      )}

      {/* Inline Error Alert (high visibility) */}
      {banner && banner.kind === 'error' && (
        <div
          role="alert"
          className="mx-auto mt-4 w-full max-w-[1280px] px-4 sm:px-6 lg:px-8"
        >
          <div className="flex items-start justify-between gap-3 rounded-lg border border-red-500/40 bg-red-950/50 px-4 py-3 text-sm text-red-100">
            <div className="flex items-start gap-2.5 min-w-0">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
              <div className="min-w-0">
                <p className="leading-snug">{banner.text}</p>
                {banner.detail && (
                  <p className="mt-0.5 font-mono text-xs tabular-nums opacity-75">
                    {banner.detail}
                  </p>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setBanner(null)}
              aria-label="Dismiss notification"
              className="shrink-0 p-1 opacity-70 hover:opacity-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Zero-layout-shift floating confirmation toast */}
      {banner && banner.kind === 'success' && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 w-[calc(100vw-2.5rem)] max-w-md"
        >
          <div className="flex items-start justify-between gap-3 rounded-xl border border-emerald-500/35 bg-[#121614]/95 px-4 py-3.5 text-sm text-emerald-50 shadow-2xl shadow-black/60 backdrop-blur-md">
            <div className="flex items-start gap-2.5 min-w-0">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              <div className="min-w-0">
                <p className="leading-snug">{banner.text}</p>
                {banner.detail && (
                  <p className="mt-1 font-mono text-xs tabular-nums text-emerald-300/75">
                    {banner.detail}
                  </p>
                )}
                {banner.txHash && (
                  <a
                    href={`https://sepolia.etherscan.io/tx/${banner.txHash}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-1 inline-block font-mono text-xs underline text-emerald-300 hover:text-emerald-200"
                  >
                    View on Sepolia Etherscan ↗
                  </a>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setBanner(null)}
              aria-label="Dismiss notification"
              className="shrink-0 rounded p-1 text-emerald-200/70 hover:bg-white/5 hover:text-white transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      <main className="flex-1">
        {activeTab === 'shows' && (
          <ShowDiscoveryView
            shows={activeShows}
            activeShowId={activeShowId}
            onSelectShow={setActiveShowId}
            selectedSeat={selectedSeat}
            onSelectSeat={setSelectedSeat}
            connectedAddress={connectedAddress}
            onBookSeat={handleBookSeat}
            onCancelTicket={handleCancelTicket}
            onWithdrawFunds={handleWithdrawFunds}
            onOpenOrganizer={() => {
              setActiveTab('organizer');
              setBanner(null);
            }}
            onConnectWallet={() => setActiveTab('wallet')}
            pendingAction={pendingAction}
            isWrongNetwork={isWrongNetwork}
            onSwitchNetwork={handleSwitchToLocalhost}
            mode={mode}
          />
        )}

        {activeTab === 'tickets' && (
          <MyTicketsView
            tickets={userTickets}
            connectedAddress={connectedAddress}
            onConnectWallet={() => setActiveTab('wallet')}
            onCancelTicket={handleCancelTicket}
            onInspectSeatMap={(showId, seatNum) => {
              setActiveShowId(showId);
              setSelectedSeat(seatNum);
              setActiveTab('shows');
            }}
            onBrowseShows={() => setActiveTab('shows')}
            pendingAction={pendingAction}
            isWrongNetwork={isWrongNetwork}
          />
        )}

        {activeTab === 'organizer' && (
          <OrganizerDashboardView
            shows={activeShows}
            connectedAddress={connectedAddress}
            onWithdrawFunds={handleWithdrawFunds}
            onRemoveShow={handleRemoveShow}
            onVerifyOrganizer={handleVerifyOrganizer}
            onOpenCreateShow={() => setCreateModalOpen(true)}
            onInspectShow={(showId) => {
              setActiveShowId(showId);
              setSelectedSeat(null);
              setActiveTab('shows');
            }}
            onOpenWalletTab={() => setActiveTab('wallet')}
            pendingAction={pendingAction}
            isWrongNetwork={isWrongNetwork}
          />
        )}

        {activeTab === 'wallet' && (
          <WalletNetworkView
            mode={mode}
            connectedAddress={connectedAddress}
            chainId={chainId}
            balanceWei={activeBalanceWei}
            blockNumber={activeBlockNumber}
            chainState={chainState}
            onConnectMetaMask={handleConnectMetaMask}
            onSelectSandboxAccount={handleSelectSandboxAccount}
            onDisconnect={handleDisconnect}
            onSwitchToLocalhost={handleSwitchToLocalhost}
            onToggleWrongNetworkTest={handleToggleWrongNetworkTest}
            onResetSandbox={handleResetSandbox}
            onRefreshLive={syncLiveMetaMaskState}
            isConnecting={isConnecting}
          />
        )}
      </main>

      <footer className="mt-12 border-t border-white/[0.06] py-6">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-4 px-4 text-xs text-[#696D78] sm:px-6 lg:px-8">
          <span>Marquee · MovieTicketBooking.sol</span>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono tabular-nums">
            <a
              href={`https://sepolia.etherscan.io/address/${DEPLOYED_CONTRACT_ADDRESS}`}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-[#E2A43B] underline"
            >
              Sepolia Contract {shortenAddress(DEPLOYED_CONTRACT_ADDRESS, 6)} ↗
            </a>
            <span aria-hidden="true">·</span>
            <span>Chain {expectedChainId}</span>
          </div>
        </div>
      </footer>

      <CreateShowModal
        open={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        onSubmit={handleCreateShow}
        isSubmitting={pendingAction === 'create-show'}
        connectedAddress={connectedAddress}
        isWrongNetwork={isWrongNetwork}
      />
    </div>
  );
}
