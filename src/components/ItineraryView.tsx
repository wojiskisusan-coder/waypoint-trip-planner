import { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CalendarDays,
  MapPin,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import {
  ACTIVITY_CATEGORIES,
  getActivityCategoryLabel,
  type ActivityCategory,
  type ItineraryItem,
  type Trip,
} from '@/src/types/trip';
import { formatLongDate, formatShortDate, getTripDays } from '@/src/lib/dates';
import { formatMinor } from '@/src/lib/money';

interface ItineraryViewProps {
  trip: Trip;
  onAddActivity: (defaultDate?: string) => void;
  onEditActivity: (activity: ItineraryItem) => void;
  onDeleteActivity: (activity: ItineraryItem) => void;
  onReorderActivity: (activityId: string, direction: 'up' | 'down') => void;
}

export function ItineraryView({
  trip,
  onAddActivity,
  onEditActivity,
  onDeleteActivity,
  onReorderActivity,
}: ItineraryViewProps) {
  const tripDays = useMemo(
    () => getTripDays(trip.startDate, trip.endDate),
    [trip.startDate, trip.endDate]
  );

  const [selectedDay, setSelectedDay] = useState<string>('all');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');

  // If the user switches trips or edits trip dates and the selected day no longer exists, fall back cleanly to 'all'
  const activeDayFilter =
    selectedDay === 'all' || tripDays.includes(selectedDay) ? selectedDay : 'all';

  const allDates = useMemo(() => {
    const extraDates = trip.itinerary
      .map((i) => i.date)
      .filter((d) => !tripDays.includes(d));
    return Array.from(new Set([...tripDays, ...extraDates])).sort();
  }, [tripDays, trip.itinerary]);

  const visibleDates = useMemo(() => {
    if (activeDayFilter === 'all') return allDates;
    return [activeDayFilter];
  }, [activeDayFilter, allDates]);

  const filteredItems = useMemo(() => {
    return trip.itinerary.filter((item) => {
      if (activeDayFilter !== 'all' && item.date !== activeDayFilter) return false;
      if (selectedCategory !== 'all' && item.category !== (selectedCategory as ActivityCategory)) {
        return false;
      }
      return true;
    });
  }, [trip.itinerary, activeDayFilter, selectedCategory]);

  const totalFilteredEstimate = filteredItems.reduce(
    (sum, item) => sum + item.estimatedCostMinor,
    0
  );

  const isFiltered = activeDayFilter !== 'all' || selectedCategory !== 'all';

  return (
    <div className="space-y-5">
      {/* Header & Controls */}
      <div className="flex flex-col justify-between gap-4 rounded-xl border border-border bg-surface p-5 sm:flex-row sm:items-center">
        <div>
          <h2 className="font-display text-2xl font-semibold text-ink">Itinerary</h2>
          <p className="mt-1 text-xs text-ink-subtle tabular-nums">
            {filteredItems.length} {filteredItems.length === 1 ? 'activity' : 'activities'} shown ·
            Estimated total:{' '}
            <span className="num font-medium text-ink">
              {formatMinor(totalFilteredEstimate, trip.currency)}
            </span>
          </p>
        </div>

        <button
          type="button"
          onClick={() =>
            onAddActivity(activeDayFilter !== 'all' ? activeDayFilter : tripDays[0])
          }
          className="no-print inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-evergreen px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-evergreen-hover"
        >
          <Plus className="h-4 w-4" />
          Add activity
        </button>
      </div>

      {/* Day & Category Filters */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Filter itinerary by day"
          className="flex flex-wrap items-center gap-1 rounded-lg border border-border bg-surface-subtle p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeDayFilter === 'all'}
            onClick={() => setSelectedDay('all')}
            className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              activeDayFilter === 'all'
                ? 'bg-surface text-ink shadow-xs'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            All days
          </button>
          {tripDays.map((day, idx) => {
            const active = activeDayFilter === day;
            return (
              <button
                key={day}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedDay(day)}
                className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? 'bg-surface text-ink shadow-xs'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                Day {idx + 1} · {formatShortDate(day)}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="itin-cat-filter" className="text-xs font-medium text-ink-subtle">
            Category
          </label>
          <select
            id="itin-cat-filter"
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-medium text-ink focus:border-evergreen"
          >
            <option value="all">All categories</option>
            {ACTIVITY_CATEGORIES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>

          {isFiltered && (
            <button
              type="button"
              onClick={() => {
                setSelectedDay('all');
                setSelectedCategory('all');
              }}
              className="whitespace-nowrap text-xs font-medium text-terracotta hover:underline"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      {/* Empty states */}
      {trip.itinerary.length === 0 ? (
        <div className="rounded-xl border border-border bg-surface px-6 py-14 text-center">
          <CalendarDays className="mx-auto h-8 w-8 text-ink-subtle/70" />
          <h3 className="font-display mt-3 text-lg font-semibold text-ink">
            Build your day-by-day plan
          </h3>
          <p className="mx-auto mt-1 max-w-sm text-sm text-ink-muted">
            Add sights, dining reservations, trains, and estimated costs. Reorder stops anytime as plans evolve.
          </p>
          <button
            type="button"
            onClick={() => onAddActivity(tripDays[0])}
            className="mt-5 inline-flex items-center gap-1.5 rounded-lg bg-evergreen px-4 py-2 text-sm font-medium text-white hover:bg-evergreen-hover"
          >
            <Plus className="h-4 w-4" />
            Add first activity
          </button>
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="rounded-xl border border-border bg-surface px-6 py-12 text-center">
          <p className="text-sm font-medium text-ink">No activities match your current filters.</p>
          <p className="mt-1 text-xs text-ink-subtle">
            Try viewing all days or switching the category filter.
          </p>
          <button
            type="button"
            onClick={() => {
              setSelectedDay('all');
              setSelectedCategory('all');
            }}
            className="mt-4 rounded-lg border border-border bg-surface px-3.5 py-1.5 text-xs font-medium text-ink hover:bg-surface-subtle"
          >
            Clear filters
          </button>
        </div>
      ) : (
        <div className="space-y-5">
          {visibleDates.map((date) => {
            const fullDaySorted = trip.itinerary
              .filter((item) => item.date === date)
              .sort((a, b) => a.order - b.order || a.time.localeCompare(b.time));

            const visibleDayItems = fullDaySorted.filter((item) =>
              selectedCategory === 'all' ? true : item.category === selectedCategory
            );

            if (activeDayFilter === 'all' && visibleDayItems.length === 0 && selectedCategory !== 'all') {
              return null;
            }

            const dayIndex = tripDays.indexOf(date);
            const dayEst = visibleDayItems.reduce((sum, i) => sum + i.estimatedCostMinor, 0);

            return (
              <section
                key={date}
                className="overflow-hidden rounded-xl border border-border bg-surface print-break-inside-avoid"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-surface-subtle/50 px-5 py-3.5">
                  <div>
                    <h3 className="font-display text-lg font-semibold text-ink">
                      {dayIndex >= 0
                        ? `Day ${dayIndex + 1} · ${formatLongDate(date)}`
                        : `${formatLongDate(date)} (outside trip range)`}
                    </h3>
                  </div>
                  <div className="flex items-center gap-3 text-xs text-ink-subtle">
                    <span className="tabular-nums">
                      Est.{' '}
                      <strong className="num font-semibold text-ink">
                        {formatMinor(dayEst, trip.currency)}
                      </strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => onAddActivity(date)}
                      className="no-print inline-flex items-center gap-1 font-medium text-evergreen hover:underline"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add stop
                    </button>
                  </div>
                </div>

                {visibleDayItems.length === 0 ? (
                  <div className="px-5 py-8 text-center text-xs text-ink-subtle">
                    No stops scheduled for this day yet.
                  </div>
                ) : (
                  <ol className="divide-y divide-border">
                    {visibleDayItems.map((item) => {
                      const posInFullDay = fullDaySorted.findIndex((i) => i.id === item.id);
                      const isFirst = posInFullDay <= 0;
                      const isLast = posInFullDay >= fullDaySorted.length - 1;
                      const reorderDisabled = selectedCategory !== 'all';

                      return (
                        <li
                          key={item.id}
                          className="flex flex-col gap-3 px-5 py-4 transition-colors hover:bg-canvas/60 sm:flex-row sm:items-start sm:justify-between"
                        >
                          <div className="flex min-w-0 gap-4">
                            <div className="num w-14 shrink-0 pt-0.5 text-sm font-semibold text-evergreen">
                              {item.time}
                            </div>
                            <div className="min-w-0">
                              <div className="text-sm font-semibold text-ink">
                                {item.title}
                              </div>
                              <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-ink-subtle">
                                <span>{getActivityCategoryLabel(item.category)}</span>
                                {item.location && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span className="inline-flex items-center gap-1">
                                      <MapPin className="h-3 w-3" aria-hidden="true" />
                                      {item.location}
                                    </span>
                                  </>
                                )}
                              </div>
                              {item.notes && (
                                <p className="mt-2 max-w-[65ch] text-xs leading-relaxed text-ink-muted">
                                  {item.notes}
                                </p>
                              )}
                            </div>
                          </div>

                          <div className="flex shrink-0 items-center justify-between gap-4 sm:flex-col sm:items-end sm:gap-2">
                            <div className="num text-sm font-medium text-ink">
                              {item.estimatedCostMinor > 0
                                ? formatMinor(item.estimatedCostMinor, trip.currency)
                                : 'Free'}
                            </div>
                            <div className="no-print flex items-center gap-1">
                              {!reorderDisabled && fullDaySorted.length > 1 && (
                                <>
                                  <button
                                    type="button"
                                    disabled={isFirst}
                                    onClick={() => onReorderActivity(item.id, 'up')}
                                    aria-label={`Move ${item.title} earlier`}
                                    className="rounded-md p-1.5 text-ink-subtle transition-colors hover:bg-surface-subtle hover:text-ink disabled:opacity-30"
                                  >
                                    <ArrowUp className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isLast}
                                    onClick={() => onReorderActivity(item.id, 'down')}
                                    aria-label={`Move ${item.title} later`}
                                    className="rounded-md p-1.5 text-ink-subtle transition-colors hover:bg-surface-subtle hover:text-ink disabled:opacity-30"
                                  >
                                    <ArrowDown className="h-3.5 w-3.5" />
                                  </button>
                                </>
                              )}
                              <button
                                type="button"
                                onClick={() => onEditActivity(item)}
                                aria-label={`Edit ${item.title}`}
                                className="rounded-md p-1.5 text-ink-subtle transition-colors hover:bg-surface-subtle hover:text-ink"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeleteActivity(item)}
                                aria-label={`Delete ${item.title}`}
                                className="rounded-md p-1.5 text-ink-subtle transition-colors hover:bg-terracotta-soft hover:text-terracotta"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
