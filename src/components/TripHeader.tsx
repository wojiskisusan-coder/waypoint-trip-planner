import { useEffect, useState } from 'react';
import { MapPin, Pencil, Plus, Users } from 'lucide-react';
import { COVER_THEMES, type Trip } from '@/src/types/trip';
import { formatDateRange, getTripDays } from '@/src/lib/dates';

interface TripHeaderProps {
  trip: Trip;
  lastSavedAt: string | null;
  onEditTrip: () => void;
  onManageTravelers: () => void;
  onAddExpense: () => void;
}

export function TripHeader({
  trip,
  lastSavedAt,
  onEditTrip,
  onManageTravelers,
  onAddExpense,
}: TripHeaderProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const cover = COVER_THEMES[trip.coverTheme] ?? COVER_THEMES.lisbon;
  const daysCount = getTripDays(trip.startDate, trip.endDate).length;

  useEffect(() => {
    setImgFailed(false);
  }, [cover.src]);

  const savedLabel = lastSavedAt
    ? `Saved ${new Date(lastSavedAt).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      })}`
    : 'Saved locally';

  return (
    <section
      aria-label="Active trip header"
      className="relative overflow-hidden rounded-xl border border-border bg-surface print-break-inside-avoid"
    >
      {/* Destination photograph with resilient CSS gradient fallback */}
      <div className="relative h-44 w-full overflow-hidden sm:h-52 md:h-56">
        <div
          className={`absolute inset-0 bg-gradient-to-br ${cover.gradientFallback}`}
          aria-hidden="true"
        />
        {!imgFailed && (
          <img
            src={cover.src}
            alt={cover.alt}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="absolute inset-0 h-full w-full object-cover object-center"
          />
        )}
        {/* Measured scrim for crisp WCAG AA contrast over photography */}
        <div
          className="absolute inset-0 bg-gradient-to-t from-[#121916]/85 via-[#121916]/45 to-[#121916]/15"
          aria-hidden="true"
        />

        {/* Editorial title & unboxed metadata */}
        <div className="relative flex h-full flex-col justify-end p-5 sm:p-7">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-medium text-[#f4f1ea]/90">
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
              {trip.destination}
            </span>
            {trip.isDemo && (
              <>
                <span aria-hidden="true">·</span>
                <span>Sample trip</span>
              </>
            )}
          </div>
          <h1 className="font-display mt-1.5 text-2xl font-semibold tracking-tight text-white sm:text-3xl md:text-[34px]">
            {trip.title}
          </h1>
          <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#f4f1ea]/90 sm:text-[13px]">
            <span>{formatDateRange(trip.startDate, trip.endDate)}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              {daysCount} {daysCount === 1 ? 'day' : 'days'}
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{trip.travelers.length} travelers</span>
            <span aria-hidden="true">·</span>
            <span>{trip.currency}</span>
          </div>
        </div>
      </div>

      {/* Action strip below photograph — calm paper surface */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3 border-t border-border bg-surface px-4 py-3 sm:px-6">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-subtle">
          <span className="truncate max-w-[260px] sm:max-w-none">
            {trip.travelers.map((t) => t.name.split(' ')[0]).join(', ')}
          </span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{savedLabel}</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onManageTravelers}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-medium text-ink transition-colors hover:bg-surface-subtle sm:text-[13px]"
          >
            <Users className="h-3.5 w-3.5 text-ink-subtle" />
            Travelers
          </button>
          <button
            type="button"
            onClick={onEditTrip}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-medium text-ink transition-colors hover:bg-surface-subtle sm:text-[13px]"
          >
            <Pencil className="h-3.5 w-3.5 text-ink-subtle" />
            Edit trip
          </button>
          <button
            type="button"
            onClick={onAddExpense}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-evergreen px-3.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-evergreen-hover sm:text-[13px]"
          >
            <Plus className="h-3.5 w-3.5" />
            Add expense
          </button>
        </div>
      </div>
    </section>
  );
}
