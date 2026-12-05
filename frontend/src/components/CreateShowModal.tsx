import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { ImagePlus, Loader2, X } from 'lucide-react';
import { parseEther } from 'ethers';
import {
  formatEth,
  getSeatLayout,
  validateCreateShowInput,
  type CreateShowValidationErrors,
} from '../blockchain/contractEngine';
import { PRESET_POSTERS, type ShowVisualMeta } from '../blockchain/constants';

interface CreateShowModalProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (params: {
    movieName: string;
    ticketPriceWei: bigint;
    totalSeats: number;
    meta?: Partial<ShowVisualMeta>;
  }) => Promise<void>;
  isSubmitting: boolean;
  connectedAddress: string | null;
  isWrongNetwork: boolean;
}

const SEAT_PRESETS = [24, 36, 48, 64, 100];

export function CreateShowModal({
  open,
  onClose,
  onSubmit,
  isSubmitting,
  connectedAddress,
  isWrongNetwork,
}: CreateShowModalProps) {
  const [movieName, setMovieName] = useState('');
  const [ticketPriceEth, setTicketPriceEth] = useState('0.05');
  const [totalSeats, setTotalSeats] = useState('40');
  const [genre, setGenre] = useState('');
  const [showtime, setShowtime] = useState('');
  const [auditorium, setAuditorium] = useState('');
  const [posterUrl, setPosterUrl] = useState(PRESET_POSTERS[0].url);
  const [errors, setErrors] = useState<CreateShowValidationErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, isSubmitting, onClose]);

  if (!open) return null;

  const parsedSeatsNum = /^\d+$/.test(totalSeats.trim())
    ? Math.max(1, Math.min(100, Number(totalSeats.trim())))
    : null;

  let maxRevenueLabel = '—';
  if (parsedSeatsNum !== null) {
    try {
      const wei = parseEther(ticketPriceEth.trim() || '0');
      if (wei > 0n) {
        maxRevenueLabel = `${formatEth(wei * BigInt(parsedSeatsNum))} ETH`;
      }
    } catch {
      maxRevenueLabel = '—';
    }
  }

  const previewLayout =
    parsedSeatsNum !== null ? getSeatLayout(parsedSeatsNum) : null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    const validation = validateCreateShowInput({
      movieName,
      ticketPriceEth,
      totalSeats,
    });
    setErrors(validation);
    if (Object.keys(validation).length > 0) {
      return;
    }

    if (!connectedAddress) {
      setSubmitError('Connect a wallet before creating a show.');
      return;
    }
    if (isWrongNetwork) {
      setSubmitError('Please switch to the expected network first.');
      return;
    }

    try {
      const ticketPriceWei = parseEther(ticketPriceEth.trim());
      const seatsNum = Number(totalSeats.trim());
      const customMeta: Partial<ShowVisualMeta> = {};
      if (genre.trim()) customMeta.genre = genre.trim();
      if (showtime.trim()) customMeta.showtime = showtime.trim();
      if (auditorium.trim()) customMeta.auditorium = auditorium.trim();
      if (posterUrl.trim()) customMeta.posterUrl = posterUrl.trim();

      await onSubmit({
        movieName: movieName.trim(),
        ticketPriceWei,
        totalSeats: seatsNum,
        meta: Object.keys(customMeta).length > 0 ? customMeta : undefined,
      });

      setMovieName('');
      setTicketPriceEth('0.05');
      setTotalSeats('40');
      setGenre('');
      setShowtime('');
      setAuditorium('');
      setPosterUrl(PRESET_POSTERS[0].url);
      setErrors({});
      onClose();
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'Failed to create show.'
      );
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSubmitting) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-show-title"
        className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-xl border border-white/12 bg-[#13151A] shadow-2xl"
      >
        <div className="flex items-start justify-between gap-4 border-b border-white/[0.08] px-6 py-5">
          <div>
            <h2
              id="create-show-title"
              className="font-display text-xl font-semibold text-[#F2F0EC]"
            >
              Create New Show
            </h2>
            <p className="mt-1 text-sm text-[#9B9EA8]">
              Deploy a screening on-chain. Your connected wallet becomes the
              organizer eligible to withdraw escrow funds.
            </p>
          </div>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            aria-label="Close create show modal"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/10 text-[#9B9EA8] hover:bg-[#1A1D24] hover:text-[#F2F0EC] focus-visible:outline-2 focus-visible:outline-[#E0A13A]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="p-6 space-y-5">
          {submitError && (
            <div
              role="alert"
              className="rounded-lg border border-red-500/40 bg-red-950/50 px-4 py-3 text-sm text-red-200"
            >
              {submitError}
            </div>
          )}

          <div>
            <label
              htmlFor="create-movie-name"
              className="block text-sm font-medium text-[#F2F0EC]"
            >
              Movie Name
            </label>
            <input
              id="create-movie-name"
              type="text"
              value={movieName}
              onChange={(e) => {
                setMovieName(e.target.value);
                if (errors.movieName) {
                  setErrors((prev) => ({ ...prev, movieName: undefined }));
                }
              }}
              placeholder="e.g. The Last Projectionist"
              maxLength={80}
              aria-invalid={Boolean(errors.movieName)}
              aria-describedby={
                errors.movieName ? 'create-movie-name-error' : undefined
              }
              className="mt-1.5 w-full rounded-lg border border-white/12 bg-[#0B0C0F] px-3.5 py-2.5 text-sm text-[#F2F0EC] placeholder:text-[#696D78] focus:border-[#E0A13A] focus:outline-none"
            />
            {errors.movieName && (
              <p
                id="create-movie-name-error"
                className="mt-1.5 text-xs text-red-400"
              >
                {errors.movieName}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="create-ticket-price"
                className="block text-sm font-medium text-[#F2F0EC]"
              >
                Ticket Price (ETH)
              </label>
              <input
                id="create-ticket-price"
                type="text"
                inputMode="decimal"
                value={ticketPriceEth}
                onChange={(e) => {
                  setTicketPriceEth(e.target.value);
                  if (errors.ticketPriceEth) {
                    setErrors((prev) => ({
                      ...prev,
                      ticketPriceEth: undefined,
                    }));
                  }
                }}
                placeholder="0.05"
                aria-invalid={Boolean(errors.ticketPriceEth)}
                aria-describedby={
                  errors.ticketPriceEth ? 'create-ticket-price-error' : undefined
                }
                className="mt-1.5 w-full rounded-lg border border-white/12 bg-[#0B0C0F] px-3.5 py-2.5 font-mono text-sm tabular-nums text-[#F2F0EC] placeholder:text-[#696D78] focus:border-[#E0A13A] focus:outline-none"
              />
              {errors.ticketPriceEth && (
                <p
                  id="create-ticket-price-error"
                  className="mt-1.5 text-xs text-red-400"
                >
                  {errors.ticketPriceEth}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="create-total-seats"
                className="block text-sm font-medium text-[#F2F0EC]"
              >
                Total Seats (1–100)
              </label>
              <input
                id="create-total-seats"
                type="number"
                min={1}
                max={100}
                step={1}
                value={totalSeats}
                onChange={(e) => {
                  setTotalSeats(e.target.value);
                  if (errors.totalSeats) {
                    setErrors((prev) => ({ ...prev, totalSeats: undefined }));
                  }
                }}
                placeholder="40"
                aria-invalid={Boolean(errors.totalSeats)}
                aria-describedby={
                  errors.totalSeats ? 'create-total-seats-error' : undefined
                }
                className="mt-1.5 w-full rounded-lg border border-white/12 bg-[#0B0C0F] px-3.5 py-2.5 font-mono text-sm tabular-nums text-[#F2F0EC] placeholder:text-[#696D78] focus:border-[#E0A13A] focus:outline-none"
              />
              {errors.totalSeats && (
                <p
                  id="create-total-seats-error"
                  className="mt-1.5 text-xs text-red-400"
                >
                  {errors.totalSeats}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-xs text-[#696D78]">Quick capacity:</span>
            {SEAT_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => {
                  setTotalSeats(String(preset));
                  setErrors((prev) => ({ ...prev, totalSeats: undefined }));
                }}
                className={`rounded-md px-2.5 py-1 font-mono text-xs tabular-nums transition-colors ${
                  totalSeats === String(preset)
                    ? 'bg-[#E0A13A]/20 text-[#E0A13A] border border-[#E0A13A]/50'
                    : 'bg-[#1A1D24] text-[#9B9EA8] border border-white/[0.06] hover:text-[#F2F0EC]'
                }`}
              >
                {preset}
              </button>
            ))}
          </div>

          {/* Poster Photo Picker & Upload */}
          <div className="border-t border-white/[0.06] pt-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-[#9B9EA8]">
                Movie Poster Photo
              </p>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-white/10 bg-[#1A1D24] px-2.5 py-1 text-xs font-medium text-[#F2F0EC] hover:border-[#E0A13A]/60 transition-colors">
                <ImagePlus className="h-3.5 w-3.5 text-[#E0A13A]" />
                <span>Upload Image</span>
                <input
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  onChange={(e: ChangeEvent<HTMLInputElement>) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const reader = new FileReader();
                    reader.onload = () => {
                      if (typeof reader.result === 'string') {
                        setPosterUrl(reader.result);
                      }
                    };
                    reader.readAsDataURL(file);
                  }}
                />
              </label>
            </div>

            <div className="flex items-center gap-3">
              {posterUrl && (
                <img
                  src={posterUrl}
                  alt="Selected poster preview"
                  className="h-16 w-12 shrink-0 rounded-md object-cover ring-1 ring-white/15"
                />
              )}
              <div className="min-w-0 flex-1 space-y-2">
                <input
                  id="create-poster-url"
                  type="text"
                  value={posterUrl}
                  onChange={(e) => setPosterUrl(e.target.value)}
                  placeholder="Paste image URL or upload above"
                  className="w-full rounded-lg border border-white/10 bg-[#0B0C0F] px-3 py-2 text-xs text-[#F2F0EC] placeholder:text-[#696D78] focus:border-[#E0A13A] focus:outline-none"
                />
                <div className="flex flex-wrap items-center gap-1.5">
                  {PRESET_POSTERS.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => setPosterUrl(preset.url)}
                      className={`rounded px-2 py-0.5 text-[11px] font-medium transition-colors ${
                        posterUrl === preset.url
                          ? 'bg-[#E0A13A]/20 text-[#E0A13A] border border-[#E0A13A]/50'
                          : 'bg-[#1A1D24] text-[#9B9EA8] border border-white/[0.06] hover:text-[#F2F0EC]'
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Optional editorial display metadata */}
          <div className="border-t border-white/[0.06] pt-4">
            <p className="text-xs font-medium text-[#9B9EA8]">
              Display details (optional, off-chain metadata)
            </p>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label htmlFor="create-genre" className="sr-only">
                  Genre
                </label>
                <input
                  id="create-genre"
                  type="text"
                  value={genre}
                  onChange={(e) => setGenre(e.target.value)}
                  placeholder="Genre (Drama)"
                  className="w-full rounded-lg border border-white/10 bg-[#0B0C0F] px-3 py-2 text-xs text-[#F2F0EC] placeholder:text-[#696D78] focus:border-[#E0A13A] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="create-showtime" className="sr-only">
                  Showtime
                </label>
                <input
                  id="create-showtime"
                  type="text"
                  value={showtime}
                  onChange={(e) => setShowtime(e.target.value)}
                  placeholder="Time (Fri, 20:00)"
                  className="w-full rounded-lg border border-white/10 bg-[#0B0C0F] px-3 py-2 text-xs text-[#F2F0EC] placeholder:text-[#696D78] focus:border-[#E0A13A] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="create-auditorium" className="sr-only">
                  Auditorium
                </label>
                <input
                  id="create-auditorium"
                  type="text"
                  value={auditorium}
                  onChange={(e) => setAuditorium(e.target.value)}
                  placeholder="Hall (Hall 4)"
                  className="w-full rounded-lg border border-white/10 bg-[#0B0C0F] px-3 py-2 text-xs text-[#F2F0EC] placeholder:text-[#696D78] focus:border-[#E0A13A] focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Live Contract Call Summary */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-y border-white/[0.06] py-3.5 text-xs text-[#9B9EA8]">
            <span>
              Layout:{' '}
              <strong className="font-mono font-medium tabular-nums text-[#F2F0EC]">
                {previewLayout
                  ? `${previewLayout.rows} rows × ${previewLayout.cols} cols`
                  : '—'}
              </strong>
            </span>
            <span>
              Max Gross Escrow:{' '}
              <strong className="font-mono font-medium tabular-nums text-[#E0A13A]">
                {maxRevenueLabel}
              </strong>
            </span>
          </div>

          <div className="flex items-center justify-end gap-3 pt-1">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={onClose}
              className="rounded-lg border border-white/12 px-4 py-2.5 text-sm font-medium text-[#D8D6D0] hover:bg-[#1A1D24] transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#E0A13A] px-5 py-2.5 text-sm font-semibold text-[#0B0C0F] hover:bg-[#EBB65C] disabled:opacity-60 transition-colors whitespace-nowrap"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Creating show…
                </>
              ) : (
                'Create Show'
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
