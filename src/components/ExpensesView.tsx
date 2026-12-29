import { useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Info,
  Pencil,
  Plus,
  Receipt,
  Trash2,
} from 'lucide-react';
import {
  EXPENSE_CATEGORIES,
  getExpenseCategoryLabel,
  type Expense,
  type ExpenseCategory,
  type SettlementTransfer,
  type TravelerBalance,
  type Trip,
} from '@/src/types/trip';
import {
  formatMinor,
  splitEqualDeterministic,
  verifyZeroSum,
} from '@/src/lib/money';
import { formatShortDate, getTripDays } from '@/src/lib/dates';

interface ExpensesViewProps {
  trip: Trip;
  balances: TravelerBalance[];
  settlements: SettlementTransfer[];
  onAddExpense: () => void;
  onEditExpense: (expense: Expense) => void;
  onDeleteExpense: (expense: Expense) => void;
}

export function ExpensesView({
  trip,
  balances,
  settlements,
  onAddExpense,
  onEditExpense,
  onDeleteExpense,
}: ExpensesViewProps) {
  const [filterDay, setFilterDay] = useState<string>('all');
  const [filterCategory, setFilterCategory] = useState<string>('all');
  const [filterPayer, setFilterPayer] = useState<string>('all');
  const [expandedExpenseId, setExpandedExpenseId] = useState<string | null>(null);
  const [showSplitInfo, setShowSplitInfo] = useState(false);

  const tripDays = useMemo(
    () => getTripDays(trip.startDate, trip.endDate),
    [trip.startDate, trip.endDate]
  );

  const availableDates = useMemo(() => {
    const expDates = trip.expenses.map((e) => e.date);
    return Array.from(new Set([...tripDays, ...expDates])).sort();
  }, [tripDays, trip.expenses]);

  const activeDay =
    filterDay === 'all' || availableDates.includes(filterDay) ? filterDay : 'all';
  const activePayer =
    filterPayer === 'all' || trip.travelers.some((t) => t.id === filterPayer)
      ? filterPayer
      : 'all';

  const filteredExpenses = useMemo(() => {
    return trip.expenses
      .filter((exp) => {
        if (activeDay !== 'all' && exp.date !== activeDay) return false;
        if (filterCategory !== 'all' && exp.category !== (filterCategory as ExpenseCategory)) {
          return false;
        }
        if (activePayer !== 'all' && exp.payerId !== activePayer) return false;
        return true;
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [trip.expenses, activeDay, filterCategory, activePayer]);

  const isFiltered =
    activeDay !== 'all' || filterCategory !== 'all' || activePayer !== 'all';

  const totalActualMinor = trip.expenses.reduce((s, e) => s + e.amountMinor, 0);
  const filteredTotalMinor = filteredExpenses.reduce((s, e) => s + e.amountMinor, 0);
  const totalNetMinor = balances.reduce((s, b) => s + b.netMinor, 0);
  const isZeroSum = verifyZeroSum(balances);

  const travelerName = (id: string) =>
    trip.travelers.find((t) => t.id === id)?.name ?? 'Unknown';

  return (
    <div className="space-y-6">
      {/* Balances & Settlements Row */}
      <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
        {/* Traveler Balances Table */}
        <section className="overflow-hidden rounded-xl border border-border bg-surface lg:col-span-7 print-break-inside-avoid">
          <div className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
            <div>
              <h2 className="font-display text-xl font-semibold text-ink">
                Traveler balances
              </h2>
              <p className="mt-0.5 text-xs text-ink-subtle">
                Exact minor-unit math · Paid minus share across {trip.expenses.length}{' '}
                {trip.expenses.length === 1 ? 'expense' : 'expenses'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowSplitInfo((prev) => !prev)}
              aria-expanded={showSplitInfo}
              className="no-print inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs font-medium text-ink-muted transition-colors hover:bg-surface-subtle hover:text-ink"
            >
              <Info className="h-3.5 w-3.5" />
              Split method
            </button>
          </div>

          {showSplitInfo && (
            <div className="border-b border-border bg-surface-subtle/60 px-5 py-3 text-xs leading-relaxed text-ink-muted">
              Each expense is divided equally among its selected participants using exact integer minor units (cents). When an amount does not divide evenly, any leftover cent(s) are assigned +1 unit at a time to the earliest participants in the trip roster order so shares always sum exactly to the recorded total.
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border text-xs text-ink-subtle">
                <tr>
                  <th className="py-3 pl-5 pr-2 font-medium">Traveler</th>
                  <th className="px-3 py-3 text-right font-medium">Paid</th>
                  <th className="px-3 py-3 text-right font-medium">Share</th>
                  <th className="py-3 pl-3 pr-5 text-right font-medium">Net balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {balances.map((b) => (
                  <tr key={b.travelerId} className="hover:bg-canvas/70">
                    <td className="py-3 pl-5 pr-2">
                      <div className="font-medium text-ink">{b.name}</div>
                      <div className="text-[11px] text-ink-subtle tabular-nums">
                        Paid {b.paidCount} · Included in {b.shareCount}
                      </div>
                    </td>
                    <td className="num px-3 py-3 text-right text-xs text-ink-muted">
                      {formatMinor(b.paidMinor, trip.currency)}
                    </td>
                    <td className="num px-3 py-3 text-right text-xs text-ink-muted">
                      {formatMinor(b.shareMinor, trip.currency)}
                    </td>
                    <td
                      className={`num py-3 pl-3 pr-5 text-right text-sm font-semibold ${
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
              <tfoot className="border-t border-border bg-surface-subtle/50 text-xs">
                <tr>
                  <td className="py-2.5 pl-5 pr-2 font-semibold text-ink">
                    Group total ({isZeroSum ? 'zero-sum exact' : 'check balance'})
                  </td>
                  <td className="num px-3 py-2.5 text-right font-semibold text-ink">
                    {formatMinor(totalActualMinor, trip.currency)}
                  </td>
                  <td className="num px-3 py-2.5 text-right font-semibold text-ink">
                    {formatMinor(
                      balances.reduce((s, b) => s + b.shareMinor, 0),
                      trip.currency
                    )}
                  </td>
                  <td className="num py-2.5 pl-3 pr-5 text-right font-semibold text-ink">
                    {formatMinor(totalNetMinor, trip.currency)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </section>

        {/* Minimized Settlement Plan */}
        <section className="rounded-xl border border-border bg-surface lg:col-span-5 print-break-inside-avoid">
          <div className="border-b border-border px-5 py-4">
            <h2 className="font-display text-xl font-semibold text-ink">
              Settlement plan
            </h2>
            <p className="mt-0.5 text-xs text-ink-subtle">
              Minimized direct transfers so everyone ends at zero
            </p>
          </div>

          <div className="p-5">
            {settlements.length === 0 ? (
              <div className="flex flex-col items-center rounded-lg border border-evergreen-border bg-evergreen-soft/50 px-4 py-8 text-center">
                <CheckCircle2 className="h-6 w-6 text-evergreen" />
                <p className="mt-2.5 text-sm font-semibold text-evergreen">
                  No settlement needed
                </p>
                <p className="mt-1 text-xs text-ink-muted">
                  Every traveler&apos;s payments match their share of recorded expenses.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {settlements.map((s) => (
                  <div
                    key={`${s.fromId}-${s.toId}`}
                    className="flex items-center justify-between gap-3 rounded-lg border border-border bg-canvas px-4 py-3"
                  >
                    <div className="flex min-w-0 items-center gap-2 text-sm">
                      <span className="truncate font-semibold text-ink">{s.fromName}</span>
                      <ArrowRight
                        className="h-3.5 w-3.5 shrink-0 text-ink-subtle"
                        aria-label="pays"
                      />
                      <span className="truncate font-medium text-ink-muted">
                        {s.toName}
                      </span>
                    </div>
                    <span className="num shrink-0 text-sm font-semibold text-evergreen">
                      {formatMinor(s.amountMinor, trip.currency)}
                    </span>
                  </div>
                ))}

                <p className="pt-2 text-xs text-ink-subtle tabular-nums">
                  {settlements.length}{' '}
                  {settlements.length === 1 ? 'payment' : 'payments'} settle{' '}
                  <strong className="num font-medium text-ink">
                    {formatMinor(
                      settlements.reduce((s, t) => s + t.amountMinor, 0),
                      trip.currency
                    )}
                  </strong>{' '}
                  and bring all net balances to {formatMinor(0, trip.currency)}.
                </p>
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Expense Ledger Section */}
      <section className="overflow-hidden rounded-xl border border-border bg-surface">
        <div className="flex flex-col justify-between gap-4 border-b border-border px-5 py-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="font-display text-xl font-semibold text-ink">Expense ledger</h2>
            <p className="mt-0.5 text-xs text-ink-subtle tabular-nums">
              {filteredExpenses.length}{' '}
              {filteredExpenses.length === 1 ? 'entry' : 'entries'} · Total shown:{' '}
              <span className="num font-medium text-ink">
                {formatMinor(filteredTotalMinor, trip.currency)}
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={onAddExpense}
            className="no-print inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-evergreen px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-evergreen-hover"
          >
            <Plus className="h-4 w-4" />
            Add expense
          </button>
        </div>

        {/* Ledger Filters */}
        <div className="no-print flex flex-wrap items-center gap-3 border-b border-border bg-surface-subtle/40 px-5 py-3">
          <div className="flex items-center gap-2">
            <label htmlFor="exp-filter-day" className="text-xs font-medium text-ink-subtle">
              Day
            </label>
            <select
              id="exp-filter-day"
              value={activeDay}
              onChange={(e) => setFilterDay(e.target.value)}
              className="rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs font-medium text-ink"
            >
              <option value="all">All days</option>
              {availableDates.map((d) => {
                const idx = tripDays.indexOf(d);
                return (
                  <option key={d} value={d}>
                    {idx >= 0 ? `Day ${idx + 1} · ${formatShortDate(d)}` : formatShortDate(d)}
                  </option>
                );
              })}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="exp-filter-cat" className="text-xs font-medium text-ink-subtle">
              Category
            </label>
            <select
              id="exp-filter-cat"
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value)}
              className="rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs font-medium text-ink"
            >
              <option value="all">All categories</option>
              {EXPENSE_CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="exp-filter-payer" className="text-xs font-medium text-ink-subtle">
              Payer
            </label>
            <select
              id="exp-filter-payer"
              value={activePayer}
              onChange={(e) => setFilterPayer(e.target.value)}
              className="rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs font-medium text-ink"
            >
              <option value="all">All travelers</option>
              {trip.travelers.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>

          {isFiltered && (
            <button
              type="button"
              onClick={() => {
                setFilterDay('all');
                setFilterCategory('all');
                setFilterPayer('all');
              }}
              className="ml-auto whitespace-nowrap text-xs font-medium text-terracotta hover:underline"
            >
              Reset filters
            </button>
          )}
        </div>

        {/* Ledger Rows */}
        {trip.expenses.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <Receipt className="mx-auto h-8 w-8 text-ink-subtle/70" />
            <h3 className="font-display mt-3 text-lg font-semibold text-ink">
              No shared expenses yet
            </h3>
            <p className="mx-auto mt-1 max-w-sm text-sm text-ink-muted">
              Record who paid and which travelers shared the cost to see exact balances and settlement transfers.
            </p>
            <button
              type="button"
              onClick={onAddExpense}
              className="mt-5 inline-flex items-center gap-1.5 rounded-lg bg-evergreen px-4 py-2 text-sm font-medium text-white hover:bg-evergreen-hover"
            >
              <Plus className="h-4 w-4" />
              Add first expense
            </button>
          </div>
        ) : filteredExpenses.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-medium text-ink">
              No expenses match the selected filters.
            </p>
            <button
              type="button"
              onClick={() => {
                setFilterDay('all');
                setFilterCategory('all');
                setFilterPayer('all');
              }}
              className="mt-3 rounded-lg border border-border bg-surface px-3.5 py-1.5 text-xs font-medium text-ink hover:bg-surface-subtle"
            >
              Clear filters
            </button>
          </div>
        ) : (
          <ul className="divide-y divide-border">
            {filteredExpenses.map((exp) => {
              const isAll = exp.participantIds.length === trip.travelers.length;
              const splitDetails = splitEqualDeterministic(
                exp.amountMinor,
                exp.participantIds,
                trip.travelers
              );
              const hasOddCents = splitDetails.some((a) => a.isRemainderRecipient);
              const isExpanded = expandedExpenseId === exp.id;

              return (
                <li key={exp.id} className="transition-colors hover:bg-canvas/60">
                  <div className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                        <span className="text-sm font-semibold text-ink">
                          {exp.description}
                        </span>
                        <span className="text-xs text-ink-subtle">
                          {getExpenseCategoryLabel(exp.category)}
                        </span>
                      </div>

                      <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-ink-subtle">
                        <span className="num">{formatShortDate(exp.date)}</span>
                        <span aria-hidden="true">·</span>
                        <span>
                          Paid by{' '}
                          <strong className="font-medium text-ink-muted">
                            {travelerName(exp.payerId)}
                          </strong>
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {isAll
                            ? `All ${trip.travelers.length} travelers`
                            : `Subset (${splitDetails.length}/${trip.travelers.length}): ${splitDetails
                                .map((a) => travelerName(a.travelerId).split(' ')[0])
                                .join(', ')}`}
                        </span>
                        {hasOddCents && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-ochre">Exact odd-cent split</span>
                          </>
                        )}
                      </div>

                      {exp.notes && (
                        <p className="mt-1.5 text-xs text-ink-muted">{exp.notes}</p>
                      )}
                    </div>

                    <div className="flex shrink-0 items-center justify-between gap-4 sm:justify-end">
                      <div className="num text-base font-semibold text-ink">
                        {formatMinor(exp.amountMinor, trip.currency)}
                      </div>
                      <div className="no-print flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedExpenseId((prev) => (prev === exp.id ? null : exp.id))
                          }
                          aria-expanded={isExpanded}
                          aria-label={`Show split breakdown for ${exp.description}`}
                          className="rounded-md p-1.5 text-ink-subtle transition-colors hover:bg-surface-subtle hover:text-ink"
                        >
                          {isExpanded ? (
                            <ChevronUp className="h-3.5 w-3.5" />
                          ) : (
                            <ChevronDown className="h-3.5 w-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => onEditExpense(exp)}
                          aria-label={`Edit ${exp.description}`}
                          className="rounded-md p-1.5 text-ink-subtle transition-colors hover:bg-surface-subtle hover:text-ink"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteExpense(exp)}
                          aria-label={`Delete ${exp.description}`}
                          className="rounded-md p-1.5 text-ink-subtle transition-colors hover:bg-terracotta-soft hover:text-terracotta"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="border-t border-border/70 bg-surface-subtle/40 px-5 py-3">
                      <div className="mb-2 text-[11px] font-medium text-ink-subtle">
                        Exact per-participant share ({trip.currency})
                      </div>
                      <div className="flex flex-wrap gap-x-6 gap-y-2 text-xs">
                        {splitDetails.map((alloc) => (
                          <div key={alloc.travelerId} className="flex items-center gap-1.5">
                            <span className="text-ink-muted">
                              {travelerName(alloc.travelerId)}:
                            </span>
                            <span className="num font-semibold text-ink">
                              {formatMinor(alloc.shareMinor, trip.currency)}
                            </span>
                            {alloc.isRemainderRecipient && (
                              <span className="text-[11px] text-ochre">(+remainder)</span>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
