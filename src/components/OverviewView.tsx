import { ArrowRight, CalendarDays, CheckCircle2, AlertTriangle, AlertCircle, CircleDashed, Plus } from 'lucide-react';
import {
  getActivityCategoryLabel,
  type BudgetSummary,
  type NavTab,
  type SettlementTransfer,
  type TravelerBalance,
  type Trip,
} from '@/src/types/trip';
import { formatMinor } from '@/src/lib/money';
import { formatShortDate, getTripDays } from '@/src/lib/dates';

interface OverviewViewProps {
  trip: Trip;
  balances: TravelerBalance[];
  settlements: SettlementTransfer[];
  budget: BudgetSummary;
  onNavigate: (tab: NavTab) => void;
  onAddActivity: (defaultDate?: string) => void;
  onAddExpense: () => void;
}

function getStatusPresentation(status: BudgetSummary['status']) {
  switch (status) {
    case 'under':
      return {
        label: 'Under budget',
        icon: CheckCircle2,
        textClass: 'text-evergreen',
      };
    case 'near':
      return {
        label: 'Near limit',
        icon: AlertTriangle,
        textClass: 'text-ochre',
      };
    case 'over':
      return {
        label: 'Over budget',
        icon: AlertCircle,
        textClass: 'text-terracotta',
      };
    case 'no_budget':
    default:
      return {
        label: 'No budget set',
        icon: CircleDashed,
        textClass: 'text-ink-subtle',
      };
  }
}

export function OverviewView({
  trip,
  balances,
  settlements,
  budget,
  onNavigate,
  onAddActivity,
  onAddExpense,
}: OverviewViewProps) {
  const tripDays = getTripDays(trip.startDate, trip.endDate);
  const statusMeta = getStatusPresentation(budget.status);
  const StatusIcon = statusMeta.icon;

  return (
    <div className="space-y-6">
      {/* Full-width 4-metric strip — keeps Estimated & Actual strictly separate */}
      <section
        aria-label="Trip summary metrics"
        className="grid grid-cols-1 divide-y divide-border overflow-hidden rounded-xl border border-border bg-surface sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x"
      >
        <div className="p-5 sm:border-b sm:border-r sm:border-border lg:border-b-0 lg:border-r-0">
          <div className="text-xs font-medium text-ink-subtle">Actual spent</div>
          <div className="num mt-2 text-2xl font-semibold tracking-tight text-ink">
            {formatMinor(budget.actualTotalMinor, trip.currency)}
          </div>
          <div className="mt-1 text-xs text-ink-subtle tabular-nums">
            {trip.expenses.length}{' '}
            {trip.expenses.length === 1 ? 'recorded expense' : 'recorded expenses'}
          </div>
        </div>

        <div className="p-5 sm:border-b sm:border-border lg:border-b-0">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-ink-subtle">Budget status</span>
            <span
              className={`inline-flex items-center gap-1 text-xs font-medium ${statusMeta.textClass}`}
            >
              <StatusIcon className="h-3.5 w-3.5" aria-hidden="true" />
              {statusMeta.label}
            </span>
          </div>
          <div className="num mt-2 text-2xl font-semibold tracking-tight text-ink">
            {budget.remainingMinor === null
              ? '—'
              : budget.remainingMinor < 0
                ? formatMinor(Math.abs(budget.remainingMinor), trip.currency)
                : formatMinor(budget.remainingMinor, trip.currency)}
          </div>
          <div className="mt-1 text-xs text-ink-subtle tabular-nums">
            {budget.budgetMinor === null
              ? 'Optional spending cap not set'
              : budget.remainingMinor !== null && budget.remainingMinor < 0
                ? `Over ${formatMinor(budget.budgetMinor, trip.currency)} budget`
                : `Remaining of ${formatMinor(budget.budgetMinor, trip.currency)}`}
          </div>
        </div>

        <div className="p-5 sm:border-r sm:border-border lg:border-r-0">
          <div className="text-xs font-medium text-ink-subtle">Itinerary estimate</div>
          <div className="num mt-2 text-2xl font-semibold tracking-tight text-ink">
            {formatMinor(budget.estimatedTotalMinor, trip.currency)}
          </div>
          <div className="mt-1 text-xs text-ink-subtle tabular-nums">
            Planned across {trip.itinerary.length}{' '}
            {trip.itinerary.length === 1 ? 'stop' : 'stops'} · separate from actuals
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-ink-subtle">Open settlements</div>
          <div className="num mt-2 text-2xl font-semibold tracking-tight text-ink">
            {settlements.length}
          </div>
          <div className="mt-1 text-xs text-ink-subtle">
            {settlements.length === 0
              ? 'All balances are even'
              : `Minimized ${settlements.length === 1 ? 'transfer' : 'transfers'} to zero`}
          </div>
        </div>
      </section>

      {/* Main 2-column dashboard workspace */}
      <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
        {/* Left: Day-by-day Itinerary Snapshot */}
        <section className="rounded-xl border border-border bg-surface lg:col-span-7">
          <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-4">
            <div>
              <h2 className="font-display text-xl font-semibold text-ink">Itinerary plan</h2>
              <p className="mt-0.5 text-xs text-ink-subtle tabular-nums">
                {tripDays.length} {tripDays.length === 1 ? 'day' : 'days'} · {trip.itinerary.length} scheduled stops
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onAddActivity()}
                className="no-print inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-medium text-ink transition-colors hover:bg-surface-subtle"
              >
                <Plus className="h-3.5 w-3.5" />
                Add stop
              </button>
              <button
                type="button"
                onClick={() => onNavigate('itinerary')}
                className="no-print inline-flex items-center gap-1 whitespace-nowrap text-xs font-medium text-evergreen hover:underline"
              >
                View all
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {trip.itinerary.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <CalendarDays className="mx-auto h-7 w-7 text-ink-subtle/70" />
              <p className="mt-3 text-sm font-medium text-ink">No itinerary stops planned yet</p>
              <p className="mt-1 text-xs text-ink-subtle">
                Add morning coffee, museum bookings, or transit times to build your schedule.
              </p>
              <button
                type="button"
                onClick={() => onAddActivity()}
                className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-evergreen px-3.5 py-2 text-xs font-medium text-white hover:bg-evergreen-hover"
              >
                <Plus className="h-3.5 w-3.5" />
                Add first activity
              </button>
            </div>
          ) : (
            <div className="divide-y divide-border">
              {tripDays.map((day, idx) => {
                const dayItems = trip.itinerary
                  .filter((i) => i.date === day)
                  .sort((a, b) => a.order - b.order || a.time.localeCompare(b.time));
                const dayEst = dayItems.reduce((s, i) => s + i.estimatedCostMinor, 0);

                return (
                  <div key={day} className="p-5">
                    <div className="mb-3 flex items-baseline justify-between gap-2">
                      <h3 className="text-sm font-semibold text-ink">
                        Day {idx + 1} · {formatShortDate(day)}
                      </h3>
                      <span className="num text-xs text-ink-subtle">
                        Est. {formatMinor(dayEst, trip.currency)}
                      </span>
                    </div>

                    {dayItems.length === 0 ? (
                      <div className="flex items-center justify-between text-xs text-ink-subtle">
                        <span>No stops scheduled for this day.</span>
                        <button
                          type="button"
                          onClick={() => onAddActivity(day)}
                          className="no-print font-medium text-evergreen hover:underline"
                        >
                          Add stop
                        </button>
                      </div>
                    ) : (
                      <ul className="space-y-2.5">
                        {dayItems.slice(0, 4).map((item) => (
                          <li
                            key={item.id}
                            className="flex items-baseline justify-between gap-3 text-sm"
                          >
                            <div className="flex min-w-0 items-baseline gap-3">
                              <span className="num w-11 shrink-0 text-xs text-ink-subtle">
                                {item.time}
                              </span>
                              <div className="min-w-0">
                                <span className="font-medium text-ink">{item.title}</span>
                                <span className="ml-2 text-xs text-ink-subtle">
                                  {getActivityCategoryLabel(item.category)}
                                  {item.location ? ` · ${item.location}` : ''}
                                </span>
                              </div>
                            </div>
                            <span className="num shrink-0 text-xs text-ink-muted">
                              {item.estimatedCostMinor > 0
                                ? formatMinor(item.estimatedCostMinor, trip.currency)
                                : 'Free'}
                            </span>
                          </li>
                        ))}
                        {dayItems.length > 4 && (
                          <li className="pl-14 text-xs text-ink-subtle">
                            + {dayItems.length - 4} more{' '}
                            {dayItems.length - 4 === 1 ? 'stop' : 'stops'} scheduled
                          </li>
                        )}
                      </ul>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Right: Traveler Balances & Settlement Preview */}
        <div className="space-y-6 lg:col-span-5">
          <section className="rounded-xl border border-border bg-surface">
            <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-4">
              <div>
                <h2 className="font-display text-xl font-semibold text-ink">Balances</h2>
                <p className="mt-0.5 text-xs text-ink-subtle">
                  Paid minus fair share across expenses
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('expenses')}
                className="no-print inline-flex items-center gap-1 whitespace-nowrap text-xs font-medium text-evergreen hover:underline"
              >
                Open ledger
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border text-xs text-ink-subtle">
                  <tr>
                    <th className="py-2.5 pl-5 pr-2 font-medium">Traveler</th>
                    <th className="px-2 py-2.5 text-right font-medium">Paid</th>
                    <th className="py-2.5 pl-2 pr-5 text-right font-medium">Net</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {balances.map((b) => (
                    <tr key={b.travelerId} className="hover:bg-canvas/70">
                      <td className="py-2.5 pl-5 pr-2 font-medium text-ink truncate max-w-[160px]">
                        {b.name}
                      </td>
                      <td className="num px-2 py-2.5 text-right text-xs text-ink-muted">
                        {formatMinor(b.paidMinor, trip.currency)}
                      </td>
                      <td
                        className={`num py-2.5 pl-2 pr-5 text-right text-xs font-semibold ${
                          b.netMinor > 0
                            ? 'text-evergreen'
                            : b.netMinor < 0
                              ? 'text-terracotta'
                              : 'text-ink-subtle'
                        }`}
                      >
                        {formatMinor(b.netMinor, trip.currency, { showPlus: true })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="border-t border-border bg-surface-subtle/50 px-5 py-4">
              <div className="mb-2 text-xs font-semibold text-ink">Suggested settlement</div>
              {settlements.length === 0 ? (
                <div className="flex items-center justify-between gap-2 text-xs text-ink-muted">
                  <span>All settled — no transfers needed.</span>
                  <button
                    type="button"
                    onClick={onAddExpense}
                    className="no-print font-medium text-evergreen hover:underline"
                  >
                    Add expense
                  </button>
                </div>
              ) : (
                <ul className="space-y-1.5">
                  {settlements.map((s) => (
                    <li
                      key={`${s.fromId}-${s.toId}`}
                      className="flex items-center justify-between gap-2 text-xs"
                    >
                      <span className="text-ink-muted truncate">
                        <strong className="font-medium text-ink">
                          {s.fromName.split(' ')[0]}
                        </strong>{' '}
                        pays{' '}
                        <strong className="font-medium text-ink">
                          {s.toName.split(' ')[0]}
                        </strong>
                      </span>
                      <span className="num shrink-0 font-semibold text-ink">
                        {formatMinor(s.amountMinor, trip.currency)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>

          {/* Compact Recent Expenses snapshot */}
          <section className="rounded-xl border border-border bg-surface">
            <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-3.5">
              <h2 className="text-sm font-semibold text-ink">Recent expenses</h2>
              <button
                type="button"
                onClick={onAddExpense}
                className="no-print inline-flex items-center gap-1 whitespace-nowrap text-xs font-medium text-evergreen hover:underline"
              >
                <Plus className="h-3.5 w-3.5" />
                Log expense
              </button>
            </div>
            {trip.expenses.length === 0 ? (
              <div className="px-5 py-6 text-xs text-ink-subtle">
                No expenses recorded yet. Shared costs added here calculate balances automatically.
              </div>
            ) : (
              <ul className="divide-y divide-border">
                {trip.expenses
                  .slice()
                  .sort((a, b) => b.date.localeCompare(a.date))
                  .slice(0, 4)
                  .map((exp) => {
                    const payer = trip.travelers.find((t) => t.id === exp.payerId);
                    return (
                      <li
                        key={exp.id}
                        className="flex items-baseline justify-between gap-3 px-5 py-2.5 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="truncate font-medium text-ink">
                            {exp.description}
                          </div>
                          <div className="mt-0.5 text-ink-subtle">
                            {formatShortDate(exp.date)} · Paid by{' '}
                            {payer?.name.split(' ')[0] ?? 'Unknown'} · {exp.participantIds.length}{' '}
                            {exp.participantIds.length === 1 ? 'person' : 'people'}
                          </div>
                        </div>
                        <span className="num shrink-0 font-medium text-ink">
                          {formatMinor(exp.amountMinor, trip.currency)}
                        </span>
                      </li>
                    );
                  })}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
