import { useEffect, useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import {
  COVER_THEMES,
  CURRENCIES,
  type CoverTheme,
  type CurrencyCode,
  type Traveler,
  type Trip,
} from '@/src/types/trip';
import { formatMinorForInput, parseMajorToMinor, getCurrencyMeta } from '@/src/lib/money';
import { isValidDateString } from '@/src/lib/dates';
import { createId } from '@/src/lib/storage';

interface TripModalProps {
  open: boolean;
  mode: 'create' | 'edit';
  initialTrip?: Trip | null;
  onClose: () => void;
  onSave: (data: {
    title: string;
    destination: string;
    startDate: string;
    endDate: string;
    currency: CurrencyCode;
    budgetMinor: number | null;
    coverTheme: CoverTheme;
    travelers?: Traveler[]; // only used on create
  }) => void;
}

export function TripModal({
  open,
  mode,
  initialTrip,
  onClose,
  onSave,
}: TripModalProps) {
  const [title, setTitle] = useState('');
  const [destination, setDestination] = useState('');
  const [startDate, setStartDate] = useState('2026-06-12');
  const [endDate, setEndDate] = useState('2026-06-14');
  const [currency, setCurrency] = useState<CurrencyCode>('EUR');
  const [budgetText, setBudgetText] = useState('');
  const [coverTheme, setCoverTheme] = useState<CoverTheme>('coastal');
  const [travelers, setTravelers] = useState<Traveler[]>([
    { id: createId('trav'), name: '' },
    { id: createId('trav'), name: '' },
  ]);
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!open) return;
    if (mode === 'edit' && initialTrip) {
      setTitle(initialTrip.title);
      setDestination(initialTrip.destination);
      setStartDate(initialTrip.startDate);
      setEndDate(initialTrip.endDate);
      setCurrency(initialTrip.currency);
      setBudgetText(
        initialTrip.budgetMinor === null
          ? ''
          : formatMinorForInput(initialTrip.budgetMinor, initialTrip.currency)
      );
      setCoverTheme(initialTrip.coverTheme);
    } else {
      setTitle('');
      setDestination('');
      setStartDate('2026-06-12');
      setEndDate('2026-06-14');
      setCurrency('EUR');
      setBudgetText('');
      setCoverTheme('coastal');
      setTravelers([
        { id: createId('trav'), name: '' },
        { id: createId('trav'), name: '' },
      ]);
    }
    setErrors({});
  }, [open, mode, initialTrip]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  const currencyMeta = getCurrencyMeta(currency);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: Record<string, string> = {};

    if (!title.trim()) nextErrors.title = 'Trip title is required.';
    if (!destination.trim()) nextErrors.destination = 'Destination is required.';
    if (!isValidDateString(startDate)) nextErrors.startDate = 'Enter a valid start date.';
    if (!isValidDateString(endDate)) nextErrors.endDate = 'Enter a valid end date.';
    if (isValidDateString(startDate) && isValidDateString(endDate) && startDate > endDate) {
      nextErrors.endDate = 'End date must be on or after the start date.';
    }

    let budgetMinor: number | null = null;
    if (budgetText.trim() !== '') {
      const parsed = parseMajorToMinor(budgetText, currency, { allowZero: true });
      if (parsed === null) {
        nextErrors.budget =
          currencyMeta.minorDigits === 0
            ? 'Enter a whole nonnegative amount.'
            : `Enter a valid nonnegative amount (up to ${currencyMeta.minorDigits} decimals).`;
      } else {
        budgetMinor = parsed;
      }
    }

    let cleanTravelers: Traveler[] | undefined;
    if (mode === 'create') {
      cleanTravelers = travelers
        .map((t) => ({ id: t.id, name: t.name.trim() }))
        .filter((t) => t.name.length > 0);

      if (cleanTravelers.length < 2) {
        nextErrors.travelers = 'Add at least 2 named travelers.';
      } else if (cleanTravelers.length > 8) {
        nextErrors.travelers = 'Maximum of 8 travelers per trip.';
      } else {
        const lower = cleanTravelers.map((t) => t.name.toLowerCase());
        if (new Set(lower).size !== lower.length) {
          nextErrors.travelers = 'Traveler names should be unique.';
        }
      }
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    onSave({
      title: title.trim(),
      destination: destination.trim(),
      startDate,
      endDate,
      currency,
      budgetMinor,
      coverTheme,
      travelers: cleanTravelers,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1b201e]/45 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="trip-modal-title"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-xl border border-border bg-surface shadow-lg"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-border px-6 py-4">
          <h2 id="trip-modal-title" className="font-display text-xl font-semibold text-ink">
            {mode === 'create' ? 'Create a new trip' : 'Edit trip details'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-md p-1.5 text-ink-subtle transition-colors hover:bg-surface-subtle hover:text-ink"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto px-6 py-5" noValidate>
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="trip-title" className="mb-1.5 block text-xs font-medium text-ink">
                  Trip title <span className="text-terracotta">*</span>
                </label>
                <input
                  id="trip-title"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Kyoto Autumn"
                  className="w-full rounded-lg border border-border bg-canvas px-3 py-2 text-sm text-ink transition-colors focus:border-evergreen focus:bg-surface"
                />
                {errors.title && (
                  <p className="mt-1 text-xs text-terracotta">{errors.title}</p>
                )}
              </div>

              <div>
                <label htmlFor="trip-destination" className="mb-1.5 block text-xs font-medium text-ink">
                  Destination <span className="text-terracotta">*</span>
                </label>
                <input
                  id="trip-destination"
                  type="text"
                  value={destination}
                  onChange={(e) => setDestination(e.target.value)}
                  placeholder="e.g., Kyoto, Japan"
                  className="w-full rounded-lg border border-border bg-canvas px-3 py-2 text-sm text-ink transition-colors focus:border-evergreen focus:bg-surface"
                />
                {errors.destination && (
                  <p className="mt-1 text-xs text-terracotta">{errors.destination}</p>
                )}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="trip-start" className="mb-1.5 block text-xs font-medium text-ink">
                  Start date <span className="text-terracotta">*</span>
                </label>
                <input
                  id="trip-start"
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="num w-full rounded-lg border border-border bg-canvas px-3 py-2 text-sm text-ink transition-colors focus:border-evergreen focus:bg-surface"
                />
                {errors.startDate && (
                  <p className="mt-1 text-xs text-terracotta">{errors.startDate}</p>
                )}
              </div>

              <div>
                <label htmlFor="trip-end" className="mb-1.5 block text-xs font-medium text-ink">
                  End date <span className="text-terracotta">*</span>
                </label>
                <input
                  id="trip-end"
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="num w-full rounded-lg border border-border bg-canvas px-3 py-2 text-sm text-ink transition-colors focus:border-evergreen focus:bg-surface"
                />
                {errors.endDate && (
                  <p className="mt-1 text-xs text-terracotta">{errors.endDate}</p>
                )}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="trip-currency" className="mb-1.5 block text-xs font-medium text-ink">
                  Currency
                </label>
                <select
                  id="trip-currency"
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                  className="w-full rounded-lg border border-border bg-canvas px-3 py-2 text-sm text-ink transition-colors focus:border-evergreen focus:bg-surface"
                >
                  {CURRENCIES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.code} — {c.label} ({c.symbol})
                    </option>
                  ))}
                </select>
                {mode === 'edit' && initialTrip && initialTrip.currency !== currency && (
                  <p className="mt-1 text-xs text-ochre">
                    Existing numeric amounts stay as recorded; display currency changes.
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="trip-budget" className="mb-1.5 block text-xs font-medium text-ink">
                  Total budget (optional)
                </label>
                <input
                  id="trip-budget"
                  type="text"
                  inputMode="decimal"
                  value={budgetText}
                  onChange={(e) => setBudgetText(e.target.value)}
                  placeholder={currencyMeta.minorDigits === 0 ? 'e.g., 180000' : 'e.g., 1400.00'}
                  className="num w-full rounded-lg border border-border bg-canvas px-3 py-2 text-sm text-ink transition-colors focus:border-evergreen focus:bg-surface"
                />
                {errors.budget && (
                  <p className="mt-1 text-xs text-terracotta">{errors.budget}</p>
                )}
              </div>
            </div>

            {/* Cover imagery selector */}
            <div>
              <span className="mb-2 block text-xs font-medium text-ink">Cover photograph</span>
              <div className="grid grid-cols-3 gap-2.5">
                {(Object.keys(COVER_THEMES) as CoverTheme[]).map((key) => {
                  const theme = COVER_THEMES[key];
                  const selected = coverTheme === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setCoverTheme(key)}
                      className={`group overflow-hidden rounded-lg border text-left transition-all ${
                        selected
                          ? 'border-evergreen ring-2 ring-evergreen/20'
                          : 'border-border hover:border-border-strong'
                      }`}
                    >
                      <div className="relative h-14 w-full overflow-hidden bg-surface-subtle">
                        <img
                          src={theme.src}
                          alt={theme.alt}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
                        />
                      </div>
                      <div className="px-2 py-1.5 text-[11px] font-medium text-ink truncate">
                        {theme.label}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Travelers section on create only */}
            {mode === 'create' && (
              <div className="border-t border-border pt-4">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-medium text-ink">
                    Travelers (2–8 required) <span className="text-terracotta">*</span>
                  </span>
                  <button
                    type="button"
                    disabled={travelers.length >= 8}
                    onClick={() =>
                      setTravelers((prev) =>
                        prev.length >= 8 ? prev : [...prev, { id: createId('trav'), name: '' }]
                      )
                    }
                    className="inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2 py-1 text-xs font-medium text-evergreen transition-colors hover:bg-evergreen-soft disabled:opacity-40"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add traveler
                  </button>
                </div>

                <div className="space-y-2">
                  {travelers.map((t, idx) => (
                    <div key={t.id} className="flex items-center gap-2">
                      <input
                        type="text"
                        aria-label={`Traveler ${idx + 1} name`}
                        value={t.name}
                        onChange={(e) =>
                          setTravelers((prev) =>
                            prev.map((row) =>
                              row.id === t.id ? { ...row, name: e.target.value } : row
                            )
                          )
                        }
                        placeholder={`Traveler ${idx + 1} name`}
                        className="w-full rounded-lg border border-border bg-canvas px-3 py-1.5 text-sm text-ink transition-colors focus:border-evergreen focus:bg-surface"
                      />
                      <button
                        type="button"
                        disabled={travelers.length <= 2}
                        aria-label={`Remove traveler ${idx + 1}`}
                        onClick={() =>
                          setTravelers((prev) =>
                            prev.length <= 2 ? prev : prev.filter((row) => row.id !== t.id)
                          )
                        }
                        className="rounded-md p-2 text-ink-subtle transition-colors hover:bg-terracotta-soft hover:text-terracotta disabled:opacity-30"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
                {errors.travelers && (
                  <p className="mt-2 text-xs text-terracotta">{errors.travelers}</p>
                )}
              </div>
            )}
          </div>

          <div className="mt-6 flex items-center justify-end gap-3 border-t border-border pt-4">
            <button
              type="button"
              onClick={onClose}
              className="whitespace-nowrap rounded-lg border border-border bg-surface px-4 py-2 text-sm font-medium text-ink transition-colors hover:bg-surface-subtle"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="whitespace-nowrap rounded-lg bg-evergreen px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-evergreen-hover"
            >
              {mode === 'create' ? 'Create trip' : 'Save changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
