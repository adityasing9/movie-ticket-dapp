import { useState } from 'react';
import { Menu, Moon, Sun, X } from 'lucide-react';
import { shortenAddress } from '../blockchain/contractEngine';

export type ActiveTab = 'shows' | 'tickets' | 'organizer' | 'wallet';
export type ThemeMode = 'light' | 'dark';

interface TopBarProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  connectedAddress: string | null;
  onPrimaryWalletAction: () => void;
  ticketCount: number;
  isWrongNetwork: boolean;
  theme: ThemeMode;
  onToggleTheme: () => void;
  mode?: 'sandbox' | 'metamask';
}

const NAV_ITEMS: { id: ActiveTab; label: string }[] = [
  { id: 'shows', label: 'Shows' },
  { id: 'tickets', label: 'My Tickets' },
  { id: 'organizer', label: 'Organizer' },
  { id: 'wallet', label: 'Wallet' },
];

export function TopBar({
  activeTab,
  onSelectTab,
  connectedAddress,
  onPrimaryWalletAction,
  ticketCount,
  isWrongNetwork,
  theme,
  onToggleTheme,
  mode = 'sandbox',
}: TopBarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleNavClick = (tab: ActiveTab) => {
    onSelectTab(tab);
    setMobileMenuOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.08] bg-[#090A0D]/92 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-[1280px] items-center justify-between gap-8 px-4 sm:px-6 lg:h-16 lg:px-8">
        {/* Zone 1: Single-element Brand Wordmark */}
        <button
          type="button"
          onClick={() => handleNavClick('shows')}
          className="font-display text-xl font-bold tracking-tight text-[#F4F1EA] whitespace-nowrap shrink-0 transition-colors hover:text-[#E2A43B] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#E2A43B]"
        >
          Marquee
        </button>

        {/* Zone 2: 4 clean single-line text navigation links */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                aria-current={isActive ? 'page' : undefined}
                aria-label={
                  item.id === 'tickets' && ticketCount > 0
                    ? `My Tickets (${ticketCount})`
                    : undefined
                }
                className={`relative py-2 text-sm font-medium whitespace-nowrap shrink-0 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#E0A13A] ${
                  isActive
                    ? 'text-[#F2F0EC]'
                    : 'text-[#9B9EA8] hover:text-[#F2F0EC]'
                }`}
              >
                {item.label}
                {item.id === 'tickets' && ticketCount > 0 && (
                  <span className="ml-1.5 font-mono text-xs tabular-nums text-[#E0A13A]">
                    {ticketCount}
                  </span>
                )}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-[1px] h-[2px] bg-[#E0A13A]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Mode Badge + Theme Toggle + Single Primary Action + mobile menu disclosure */}
        <div className="flex items-center gap-2 shrink-0">
          <span
            className={`hidden sm:inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium whitespace-nowrap ${
              mode === 'metamask'
                ? 'border border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                : 'border border-amber-500/35 bg-amber-500/10 text-amber-300'
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                mode === 'metamask' ? 'bg-emerald-400' : 'bg-amber-400'
              }`}
            />
            {mode === 'metamask' ? 'Sepolia Live' : 'Local Demo'}
          </span>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={
              theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'
            }
            title={
              theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'
            }
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 bg-[#1A1D24] text-[#F2F0EC] hover:border-[#E0A13A]/60 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E0A13A]"
          >
            {theme === 'dark' ? (
              <Sun className="h-4 w-4 text-[#E2A43B]" />
            ) : (
              <Moon className="h-4 w-4 text-[#14161B]" />
            )}
          </button>

          <button
            type="button"
            onClick={onPrimaryWalletAction}
            className={`px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg whitespace-nowrap shrink-0 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E0A13A] ${
              connectedAddress
                ? isWrongNetwork
                  ? 'border border-red-500/50 bg-red-950/60 text-red-200 hover:bg-red-950'
                  : 'border border-white/15 bg-[#1A1D24] font-mono tabular-nums text-[#F2F0EC] hover:border-[#E0A13A]/60'
                : 'bg-[#E0A13A] text-[#0B0C0F] hover:bg-[#EBB65C]'
            }`}
          >
            {connectedAddress
              ? isWrongNetwork
                ? 'Wrong Network'
                : shortenAddress(connectedAddress)
              : 'Connect Wallet'}
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileMenuOpen}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-white/10 text-[#F2F0EC] md:hidden hover:bg-[#1A1D24] focus-visible:outline-2 focus-visible:outline-[#E0A13A]"
          >
            {mobileMenuOpen ? (
              <X className="h-4 w-4" />
            ) : (
              <Menu className="h-4 w-4" />
            )}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <nav
          aria-label="Mobile navigation"
          className="border-t border-white/[0.08] bg-[#13151A] px-4 py-2 md:hidden"
        >
          <div className="flex flex-col">
            {NAV_ITEMS.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavClick(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`flex items-center justify-between py-3 text-left text-sm font-medium border-b border-white/[0.06] last:border-b-0 ${
                    isActive ? 'text-[#E0A13A]' : 'text-[#F2F0EC]'
                  }`}
                >
                  <span>{item.label}</span>
                  {item.id === 'tickets' && ticketCount > 0 && (
                    <span className="font-mono text-xs tabular-nums text-[#9B9EA8]">
                      {ticketCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </nav>
      )}
    </header>
  );
}
