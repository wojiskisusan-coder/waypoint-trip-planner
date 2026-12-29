import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import {
  ACTIVITY_CATEGORIES,
  type ActivityCategory,
  type ItineraryItem,
  type Trip,
} from '@/src/types/trip';
import { formatMinorForInput, getCurrencyMeta, parseMajorToMinor } from '@/src/lib/money';
import { formatLongDate, getTripDays, isValidDateString, isValidTimeString } from '@/src/lib/dates';

interface ActivityModalProps {
  open: boolean;
  trip: Trip;
  initialActivity?: ItineraryItem | null;
  defaultDate?: string;
  onClose: () => void;
  onSave: (data: Omit<ItineraryItem, 'id' | 'order'>) => void;
}

export function ActivityModal({
  open,
  trip,
  initialActivity,
  defaultDate,
  onClose,
  onSave,
}: ActivityModalProps) {
  const tripDays = getTripDays(trip.startDate, trip.endDate);
  const currencyMeta = getCurrencyMeta(trip.currency);

  const [title, setTitle] = useState('');
  const [date, setDate] = useState(tripDays[0] ?? trip.startDate);
  const [time, setTime] = useState('10:00');
  const [location, setLocation] = useState('');
  const [category, setCategory] = useState<ActivityCategory>('sightseeing');
  const [estimateText, setEstimateText] = useState('0');
  const [notes, setNotes] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!open) return;
    if (initialActivity) {
      setTitle(initialActivity.title);
      setDate(initialActivity.date);
      setTime(initialActivity.time);
      setLocation(initialActivity.location);
      setCategory(initialActivity.category);
      setEstimateText(
        initialActivity.estimatedCostMinor === 0
          ? ''
          : formatMinorForInput(initialActivity.estimatedCostMinor, trip.currency)
      );
      setNotes(initialActivity.notes);
    } else {
      setTitle('');
      setDate(
        defaultDate && tripDays.includes(defaultDate)
          ? defaultDate
          : tripDays[0] ?? trip.startDate
      );
      setTime('10:00');
      setLocation('');
      setCategory('sightseeing');
      setEstimateText('');
      setNotes('');
    }
    setErrors({});
  }, [open, initialActivity, defaultDate, trip.startDate, trip.currency]); // eslint-disable-line react-hooks/exhaustive-deps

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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: Record<string, string> = {};

    if (!title.trim()) nextErrors.title = 'Activity title is required.';
    if (!isValidDateString(date)) nextErrors.date = 'Select a valid trip day.';
    if (!isValidTimeString(time)) nextErrors.time = 'Use a valid 24-hour time (HH:MM).';

    let estimatedCostMinor = 0;
    if (estimateText.trim() !== '') {
      const parsed = parseMajorToMinor(estimateText, trip.currency, { allowZero: true });
      if (parsed === null) {
        nextErrors.estimate =
          currencyMeta.minorDigits === 0
            ? 'Enter a whole nonnegative amount.'
            : `Enter a nonnegative amount (up to ${currencyMeta.minorDigits} decimals).`;
      } else {
        estimatedCostMinor = parsed;
      }
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    onSave({
      title: title.trim(),
      date,
      time: time.trim(),
      location: location.trim(),
      category,
      estimatedCostMinor,
      notes: notes.trim(),
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1b201e]/45 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="activity-modal-title"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-xl border border-border bg-surface shadow-lg"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-border px-6 py-4">
          <h2 id="activity-modal-title" className="font-display text-xl font-semibold text-ink">
            {initialActivity ? 'Edit activity' : 'Add itinerary activity'}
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
              <label htmlFor="act-title" className="mb-1.5 block text-xs font-medium text-ink">
                Title <span className="text-terracotta">*</span>
              </label>
              <input
                id="act-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Sunset viewpoint walk"
                className="w-full rounded-lg border border-border bg-canvas px-3 py-2 text-sm text-ink focus:border-evergreen focus:bg-surface"
              />
              {errors.title && <p className="mt-1 text-xs text-terracotta">{errors.title}</p>}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="act-date" className="mb-1.5 block text-xs font-medium text-ink">
                  Trip day <span className="text-terracotta">*</span>
                </label>
                <select
                  id="act-date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full rounded-lg border border-border bg-canvas px-3 py-2 text-sm text-ink focus:border-evergreen focus:bg-surface"
                >
                  {tripDays.map((d, idx) => (
                    <option key={d} value={d}>
                      Day {idx + 1} · {formatLongDate(d)}
                    </option>
                  ))}
                  {!tripDays.includes(date) && (
                    <option value={date}>{formatLongDate(date)} (outside range)</option>
                  )}
                </select>
                {errors.date && <p className="mt-1 text-xs text-terracotta">{errors.date}</p>}
              </div>

              <div>
                <label htmlFor="act-time" className="mb-1.5 block text-xs font-medium text-ink">
                  Time <span className="text-terracotta">*</span>
                </label>
                <input
                  id="act-time"
                  type="time"
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                  className="num w-full rounded-lg border border-border bg-canvas px-3 py-2 text-sm text-ink focus:border-evergreen focus:bg-surface"
                />
                {errors.time && <p className="mt-1 text-xs text-terracotta">{errors.time}</p>}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="act-category" className="mb-1.5 block text-xs font-medium text-ink">
                  Category
                </label>
                <select
                  id="act-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as ActivityCategory)}
                  className="w-full rounded-lg border border-border bg-canvas px-3 py-2 text-sm text-ink focus:border-evergreen focus:bg-surface"
                >
                  {ACTIVITY_CATEGORIES.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="act-estimate" className="mb-1.5 block text-xs font-medium text-ink">
                  Estimated cost ({trip.currency})
                </label>
                <input
                  id="act-estimate"
                  type="text"
                  inputMode="decimal"
                  value={estimateText}
                  onChange={(e) => setEstimateText(e.target.value)}
                  placeholder={currencyMeta.minorDigits === 0 ? '0' : '0.00'}
                  className="num w-full rounded-lg border border-border bg-canvas px-3 py-2 text-sm text-ink focus:border-evergreen focus:bg-surface"
                />
                {errors.estimate && (
                  <p className="mt-1 text-xs text-terracotta">{errors.estimate}</p>
                )}
              </div>
            </div>

            <div>
              <label htmlFor="act-location" className="mb-1.5 block text-xs font-medium text-ink">
                Location
              </label>
              <input
                id="act-location"
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Neighborhood, venue, or station"
                className="w-full rounded-lg border border-border bg-canvas px-3 py-2 text-sm text-ink focus:border-evergreen focus:bg-surface"
              />
            </div>

            <div>
              <label htmlFor="act-notes" className="mb-1.5 block text-xs font-medium text-ink">
                Notes
              </label>
              <textarea
                id="act-notes"
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Booking numbers, tips, meeting spot…"
                className="w-full rounded-lg border border-border bg-canvas px-3 py-2 text-sm text-ink focus:border-evergreen focus:bg-surface"
              />
            </div>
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
              {initialActivity ? 'Save activity' : 'Add activity'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
