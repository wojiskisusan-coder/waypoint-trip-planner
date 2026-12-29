import { useEffect, useMemo, useState } from 'react';
import { X } from 'lucide-react';
import {
  EXPENSE_CATEGORIES,
  type Expense,
  type ExpenseCategory,
  type Trip,
} from '@/src/types/trip';
import {
  formatMinor,
  formatMinorForInput,
  getCurrencyMeta,
  parseMajorToMinor,
  splitEqualDeterministic,
} from '@/src/lib/money';
import { formatLongDate, getTripDays, isValidDateString } from '@/src/lib/dates';

interface ExpenseModalProps {
  open: boolean;
  trip: Trip;
  initialExpense?: Expense | null;
  onClose: () => void;
  onSave: (data: Omit<Expense, 'id'>) => void;
}

export function ExpenseModal({
  open,
  trip,
  initialExpense,
  onClose,
  onSave,
}: ExpenseModalProps) {
  const tripDays = getTripDays(trip.startDate, trip.endDate);
  const currencyMeta = getCurrencyMeta(trip.currency);

  const [description, setDescription] = useState('');
  const [amountText, setAmountText] = useState('');
  const [date, setDate] = useState(tripDays[0] ?? trip.startDate);
  const [category, setCategory] = useState<ExpenseCategory>('dining');
  const [payerId, setPayerId] = useState(trip.travelers[0]?.id ?? '');
  const [participantIds, setParticipantIds] = useState<string[]>(
    trip.travelers.map((t) => t.id)
  );
  const [notes, setNotes] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!open) return;
    if (initialExpense) {
      setDescription(initialExpense.description);
      setAmountText(formatMinorForInput(initialExpense.amountMinor, trip.currency));
      setDate(initialExpense.date);
      setCategory(initialExpense.category);
      setPayerId(initialExpense.payerId);
      setParticipantIds(initialExpense.participantIds);
      setNotes(initialExpense.notes ?? '');
    } else {
      setDescription('');
      setAmountText('');
      setDate(tripDays[0] ?? trip.startDate);
      setCategory('dining');
      setPayerId(trip.travelers[0]?.id ?? '');
      setParticipantIds(trip.travelers.map((t) => t.id));
      setNotes('');
    }
    setErrors({});
  }, [open, initialExpense, trip.id, trip.startDate, trip.currency]); // eslint-disable-line react-hooks/exhaustive-deps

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

  const parsedAmountPreview = useMemo(
    () => parseMajorToMinor(amountText, trip.currency, { allowZero: false }),
    [amountText, trip.currency]
  );

  const splitPreview = useMemo(() => {
    if (!parsedAmountPreview || participantIds.length === 0) return [];
    return splitEqualDeterministic(parsedAmountPreview, participantIds, trip.travelers);
  }, [parsedAmountPreview, participantIds, trip.travelers]);

  if (!open) return null;

  const toggleParticipant = (id: string) => {
    setParticipantIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: Record<string, string> = {};

    if (!description.trim()) nextErrors.description = 'Description is required.';

    const amountMinor = parseMajorToMinor(amountText, trip.currency, { allowZero: false });
    if (amountMinor === null) {
      nextErrors.amount =
        currencyMeta.minorDigits === 0
          ? 'Enter a positive whole amount.'
          : `Enter a positive amount (up to ${currencyMeta.minorDigits} decimals).`;
    }

    if (!isValidDateString(date)) nextErrors.date = 'Select a valid date.';

    if (!payerId || !trip.travelers.some((t) => t.id === payerId)) {
      nextErrors.payer = 'Select who paid.';
    }

    if (participantIds.length === 0) {
      nextErrors.participants = 'Select at least one participant to split this expense.';
    }

    if (Object.keys(nextErrors).length > 0 || amountMinor === null) {
      setErrors(nextErrors);
      return;
    }

    onSave({
      description: description.trim(),
      amountMinor,
      date,
      category,
      payerId,
      participantIds,
      notes: notes.trim() || undefined,
    });
  };

  const travelerName = (id: string) =>
    trip.travelers.find((t) => t.id === id)?.name ?? 'Traveler';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1b201e]/45 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="expense-modal-title"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-xl border border-border bg-surface shadow-lg"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-border px-6 py-4">
          <h2 id="expense-modal-title" className="font-display text-xl font-semibold text-ink">
            {initialExpense ? 'Edit expense' : 'Add shared expense'}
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
            <div>
              <label htmlFor="exp-desc" className="mb-1.5 block text-xs font-medium text-ink">
                Description <span className="text-terracotta">*</span>
              </label>
              <input
                id="exp-desc"
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="e.g., Dinner at Taberna"
                className="w-full rounded-lg border border-border bg-canvas px-3 py-2 text-sm text-ink focus:border-evergreen focus:bg-surface"
              />
              {errors.description && (
                <p className="mt-1 text-xs text-terracotta">{errors.description}</p>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="exp-amount" className="mb-1.5 block text-xs font-medium text-ink">
                  Amount ({trip.currency}) <span className="text-terracotta">*</span>
                </label>
                <input
                  id="exp-amount"
                  type="text"
                  inputMode="decimal"
                  value={amountText}
                  onChange={(e) => setAmountText(e.target.value)}
                  placeholder={currencyMeta.minorDigits === 0 ? 'e.g., 8500' : 'e.g., 47.50'}
                  className="num w-full rounded-lg border border-border bg-canvas px-3 py-2 text-sm text-ink focus:border-evergreen focus:bg-surface"
                />
                {errors.amount && (
                  <p className="mt-1 text-xs text-terracotta">{errors.amount}</p>
                )}
              </div>

              <div>
                <label htmlFor="exp-date" className="mb-1.5 block text-xs font-medium text-ink">
                  Date <span className="text-terracotta">*</span>
                </label>
                <input
                  id="exp-date"
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="num w-full rounded-lg border border-border bg-canvas px-3 py-2 text-sm text-ink focus:border-evergreen focus:bg-surface"
                />
                {errors.date && <p className="mt-1 text-xs text-terracotta">{errors.date}</p>}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="exp-category" className="mb-1.5 block text-xs font-medium text-ink">
                  Category
                </label>
                <select
                  id="exp-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
                  className="w-full rounded-lg border border-border bg-canvas px-3 py-2 text-sm text-ink focus:border-evergreen focus:bg-surface"
                >
                  {EXPENSE_CATEGORIES.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="exp-payer" className="mb-1.5 block text-xs font-medium text-ink">
                  Paid by <span className="text-terracotta">*</span>
                </label>
                <select
                  id="exp-payer"
                  value={payerId}
                  onChange={(e) => setPayerId(e.target.value)}
                  className="w-full rounded-lg border border-border bg-canvas px-3 py-2 text-sm text-ink focus:border-evergreen focus:bg-surface"
                >
                  {trip.travelers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
                {errors.payer && <p className="mt-1 text-xs text-terracotta">{errors.payer}</p>}
              </div>
            </div>

            {/* Participant subset selector */}
            <div className="border-t border-border pt-4">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-medium text-ink">
                  Split equally among <span className="text-terracotta">*</span>
                </span>
                <div className="flex items-center gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => setParticipantIds(trip.travelers.map((t) => t.id))}
                    className="font-medium text-evergreen hover:underline"
                  >
                    Select all
                  </button>
                  <span aria-hidden="true" className="text-border-strong">
                    ·
                  </span>
                  <button
                    type="button"
                    onClick={() => setParticipantIds([])}
                    className="text-ink-subtle hover:text-ink hover:underline"
                  >
                    Clear
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {trip.travelers.map((t) => {
                  const checked = participantIds.includes(t.id);
                  const alloc = splitPreview.find((a) => a.travelerId === t.id);
                  return (
                    <label
                      key={t.id}
                      className={`flex cursor-pointer items-center justify-between gap-2 rounded-lg border px-3 py-2 text-sm transition-colors ${
                        checked
                          ? 'border-evergreen bg-evergreen-soft/60 text-ink'
                          : 'border-border bg-canvas text-ink-muted hover:bg-surface-subtle'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleParticipant(t.id)}
                          className="h-4 w-4 accent-[#1d3e32]"
                        />
                        <span className="truncate font-medium">{t.name}</span>
                      </span>
                      {alloc && (
                        <span className="num shrink-0 text-xs text-ink-muted">
                          {formatMinor(alloc.shareMinor, trip.currency)}
                        </span>
                      )}
                    </label>
                  );
                })}
              </div>

              {errors.participants && (
                <p className="mt-2 text-xs text-terracotta">{errors.participants}</p>
              )}

              {splitPreview.length > 0 && (
                <p className="mt-2.5 text-xs text-ink-subtle">
                  Exact split sum:{' '}
                  <span className="num font-medium text-ink">
                    {formatMinor(
                      splitPreview.reduce((s, a) => s + a.shareMinor, 0),
                      trip.currency
                    )}
                  </span>
                  {splitPreview.some((a) => a.isRemainderRecipient) && (
                    <>
                      {' '}
                      · Odd-cent remainder assigned to{' '}
                      {splitPreview
                        .filter((a) => a.isRemainderRecipient)
                        .map((a) => travelerName(a.travelerId).split(' ')[0])
                        .join(', ')}
                      .
                    </>
                  )}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="exp-notes" className="mb-1.5 block text-xs font-medium text-ink">
                Notes (optional)
              </label>
              <input
                id="exp-notes"
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Receipt reference or context"
                className="w-full rounded-lg border border-border bg-canvas px-3 py-2 text-sm text-ink focus:border-evergreen focus:bg-surface"
              />
            </div>

            {date && tripDays.length > 0 && !tripDays.includes(date) && (
              <p className="text-xs text-ochre">
                Note: {formatLongDate(date)} is outside this trip&apos;s main date range, and will still be counted in totals.
              </p>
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
              {initialExpense ? 'Save expense' : 'Add expense'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
