import { useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  CircleDashed,
  Download,
  FileJson,
  Printer,
  Pencil,
} from 'lucide-react';
import { type BudgetSummary, type Trip } from '@/src/types/trip';
import { formatMinor, formatMinorForInput, getCurrencyMeta, parseMajorToMinor } from '@/src/lib/money';
import { formatShortDate } from '@/src/lib/dates';
import { exportExpensesToCsv, exportTripToJson } from '@/src/lib/storage';

interface BudgetViewProps {
  trip: Trip;
  budget: BudgetSummary;
  onUpdateBudget: (budgetMinor: number | null) => void;
}

function getStatusBanner(status: BudgetSummary['status']) {
  switch (status) {
    case 'under':
      return {
        label: 'Under budget',
        desc: 'Actual spending is comfortably within your planned cap.',
        icon: CheckCircle2,
        containerClass: 'border-evergreen-border bg-evergreen-soft/60',
        textClass: 'text-evergreen',
        barClass: 'bg-evergreen',
      };
    case 'near':
      return {
        label: 'Near limit',
        desc: 'Actual spending has reached 85% or more of your budget.',
        icon: AlertTriangle,
        containerClass: 'border-ochre-border bg-ochre-soft/70',
        textClass: 'text-ochre',
        barClass: 'bg-ochre',
      };
    case 'over':
      return {
        label: 'Over budget',
        desc: 'Actual spending exceeds your current trip budget.',
        icon: AlertCircle,
        containerClass: 'border-terracotta-border bg-terracotta-soft/70',
        textClass: 'text-terracotta',
        barClass: 'bg-terracotta',
      };
    case 'no_budget':
    default:
      return {
        label: 'No budget set',
        desc: 'Add an optional trip budget to track remaining funds and threshold alerts.',
        icon: CircleDashed,
        containerClass: 'border-border bg-surface-subtle/60',
        textClass: 'text-ink-muted',
        barClass: 'bg-ink-subtle',
      };
  }
}

export function BudgetView({ trip, budget, onUpdateBudget }: BudgetViewProps) {
  const [editingBudget, setEditingBudget] = useState(false);
  const [budgetInput, setBudgetInput] = useState('');
  const [budgetError, setBudgetError] = useState<string | null>(null);

  const meta = getStatusBanner(budget.status);
  const StatusIcon = meta.icon;
  const currencyMeta = getCurrencyMeta(trip.currency);

  const startEditBudget = () => {
    setBudgetInput(
      budget.budgetMinor === null ? '' : formatMinorForInput(budget.budgetMinor, trip.currency)
    );
    setBudgetError(null);
    setEditingBudget(true);
  };

  const saveBudget = (e: React.FormEvent) => {
    e.preventDefault();
    if (budgetInput.trim() === '') {
      onUpdateBudget(null);
      setEditingBudget(false);
      setBudgetError(null);
      return;
    }
    const parsed = parseMajorToMinor(budgetInput, trip.currency, { allowZero: true });
    if (parsed === null) {
      setBudgetError(
        currencyMeta.minorDigits === 0
          ? 'Enter a whole nonnegative amount or leave blank.'
          : `Enter a nonnegative amount (up to ${currencyMeta.minorDigits} decimals) or leave blank.`
      );
      return;
    }
    onUpdateBudget(parsed);
    setEditingBudget(false);
    setBudgetError(null);
  };

  const maxCategoryValue = Math.max(
    1,
    ...budget.categories.map((c) => Math.max(c.estimatedMinor, c.actualMinor))
  );

  const barPercent =
    budget.budgetMinor === null || budget.budgetMinor === 0
      ? budget.actualTotalMinor > 0
        ? 100
        : 0
      : Math.min(100, (budget.actualTotalMinor / budget.budgetMinor) * 100);

  return (
    <div className="space-y-6">
      {/* Status Banner + Progress */}
      <section className={`rounded-xl border p-5 sm:p-6 ${meta.containerClass} print-break-inside-avoid`}>
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div>
            <div className={`inline-flex items-center gap-2 text-sm font-semibold ${meta.textClass}`}>
              <StatusIcon className="h-4 w-4" aria-hidden="true" />
              <span>{meta.label}</span>
            </div>
            <h2 className="font-display mt-2 text-2xl font-semibold text-ink sm:text-3xl">
              {budget.budgetMinor === null
                ? `${formatMinor(budget.actualTotalMinor, trip.currency)} spent so far`
                : budget.remainingMinor !== null && budget.remainingMinor < 0
                  ? `${formatMinor(Math.abs(budget.remainingMinor), trip.currency)} over budget`
                  : `${formatMinor(budget.remainingMinor ?? 0, trip.currency)} remaining`}
            </h2>
            <p className="mt-1 text-xs text-ink-muted">{meta.desc}</p>
          </div>

          <div className="no-print shrink-0">
            {!editingBudget ? (
              <button
                type="button"
                onClick={startEditBudget}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-border-strong bg-surface px-3.5 py-2 text-xs font-medium text-ink transition-colors hover:bg-surface-subtle"
              >
                <Pencil className="h-3.5 w-3.5 text-ink-subtle" />
                {budget.budgetMinor === null ? 'Set budget' : 'Edit budget'}
              </button>
            ) : (
              <form onSubmit={saveBudget} className="flex flex-col gap-1.5">
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    inputMode="decimal"
                    aria-label={`Budget amount in ${trip.currency}`}
                    value={budgetInput}
                    onChange={(e) => setBudgetInput(e.target.value)}
                    placeholder="Blank to clear"
                    autoFocus
                    className="num w-36 rounded-lg border border-border-strong bg-surface px-2.5 py-1.5 text-sm text-ink"
                  />
                  <button
                    type="submit"
                    className="whitespace-nowrap rounded-lg bg-evergreen px-3 py-1.5 text-xs font-medium text-white hover:bg-evergreen-hover"
                  >
                    Save
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingBudget(false)}
                    className="whitespace-nowrap rounded-lg px-2 py-1.5 text-xs text-ink-muted hover:text-ink"
                  >
                    Cancel
                  </button>
                </div>
                {budgetError && <p className="text-xs text-terracotta">{budgetError}</p>}
              </form>
            )}
          </div>
        </div>

        {budget.budgetMinor !== null && (
          <div className="mt-5">
            <div className="mb-1.5 flex items-center justify-between text-xs text-ink-muted tabular-nums">
              <span>
                Actual: <strong className="num text-ink">{formatMinor(budget.actualTotalMinor, trip.currency)}</strong>
              </span>
              <span>
                {budget.percentUsed !== null ? `${budget.percentUsed}% of ` : ''}
                Budget: <strong className="num text-ink">{formatMinor(budget.budgetMinor, trip.currency)}</strong>
              </span>
            </div>
            <div
              className="h-2.5 w-full overflow-hidden rounded-full bg-surface/90 border border-border"
              role="progressbar"
              aria-valuenow={budget.percentUsed ?? 0}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Actual spending versus trip budget"
            >
              <div
                className={`h-full transition-all duration-300 ${meta.barClass}`}
                style={{ width: `${barPercent}%` }}
              />
            </div>
          </div>
        )}
      </section>

      {/* Strict Separation Summary: Estimated vs Actual vs Budget */}
      <section className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-border bg-surface p-5">
          <div className="text-xs font-medium text-ink-subtle">Optional trip budget</div>
          <div className="num mt-2 text-2xl font-semibold text-ink">
            {budget.budgetMinor === null
              ? 'Not set'
              : formatMinor(budget.budgetMinor, trip.currency)}
          </div>
          <p className="mt-1 text-xs text-ink-subtle">
            Target cap for actual shared expenses
          </p>
        </div>

        <div className="rounded-xl border border-border bg-surface p-5">
          <div className="text-xs font-medium text-ink-subtle">Actual expense total</div>
          <div className="num mt-2 text-2xl font-semibold text-evergreen">
            {formatMinor(budget.actualTotalMinor, trip.currency)}
          </div>
          <p className="mt-1 text-xs text-ink-subtle tabular-nums">
            Sum of {trip.expenses.length} recorded{' '}
            {trip.expenses.length === 1 ? 'expense' : 'expenses'}
          </p>
        </div>

        <div className="rounded-xl border border-border bg-surface p-5">
          <div className="text-xs font-medium text-ink-subtle">Estimated itinerary total</div>
          <div className="num mt-2 text-2xl font-semibold text-ink">
            {formatMinor(budget.estimatedTotalMinor, trip.currency)}
          </div>
          <p className="mt-1 text-xs text-ink-subtle tabular-nums">
            Planned across {trip.itinerary.length}{' '}
            {trip.itinerary.length === 1 ? 'activity' : 'activities'} (not added to actuals)
          </p>
        </div>
      </section>

      {/* Breakdown grid: Category + Daily */}
      <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
        <section className="rounded-xl border border-border bg-surface lg:col-span-7 print-break-inside-avoid">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-5 py-4">
            <div>
              <h3 className="font-display text-lg font-semibold text-ink">
                Estimated vs. actual by category
              </h3>
              <p className="mt-0.5 text-xs text-ink-subtle">
                Sightseeing, culture, and leisure estimates map to Activities &amp; Culture
              </p>
            </div>
            <div className="flex items-center gap-4 text-[11px] text-ink-subtle">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-[#cfc9bc]" aria-hidden="true" />
                Estimated
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-evergreen" aria-hidden="true" />
                Actual
              </span>
            </div>
          </div>

          {budget.categories.length === 0 ? (
            <div className="px-5 py-10 text-center text-xs text-ink-subtle">
              Add itinerary estimates or record expenses to compare category totals.
            </div>
          ) : (
            <div className="divide-y divide-border">
              {budget.categories.map((cat) => {
                const estWidth = Math.round((cat.estimatedMinor / maxCategoryValue) * 100);
                const actWidth = Math.round((cat.actualMinor / maxCategoryValue) * 100);
                return (
                  <div key={cat.key} className="px-5 py-4">
                    <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2 text-xs">
                      <span className="text-sm font-medium text-ink">{cat.label}</span>
                      <div className="num flex items-center gap-4">
                        <span className="text-ink-subtle">
                          Est. {formatMinor(cat.estimatedMinor, trip.currency)}
                        </span>
                        <span className="font-semibold text-evergreen">
                          Act. {formatMinor(cat.actualMinor, trip.currency)}
                        </span>
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <div className="h-2 w-full rounded-xs bg-surface-subtle overflow-hidden">
                        <div
                          className="h-full bg-[#cfc9bc]"
                          style={{ width: `${cat.estimatedMinor > 0 ? Math.max(2, estWidth) : 0}%` }}
                        />
                      </div>
                      <div className="h-2 w-full rounded-xs bg-surface-subtle overflow-hidden">
                        <div
                          className="h-full bg-evergreen"
                          style={{ width: `${cat.actualMinor > 0 ? Math.max(2, actWidth) : 0}%` }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Daily breakdown table */}
        <section className="overflow-hidden rounded-xl border border-border bg-surface lg:col-span-5 print-break-inside-avoid">
          <div className="border-b border-border px-5 py-4">
            <h3 className="font-display text-lg font-semibold text-ink">Daily totals</h3>
            <p className="mt-0.5 text-xs text-ink-subtle">
              Estimated plans alongside actual receipts
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border text-xs text-ink-subtle">
                <tr>
                  <th className="py-2.5 pl-5 pr-2 font-medium">Day</th>
                  <th className="px-2 py-2.5 text-right font-medium">Estimated</th>
                  <th className="py-2.5 pl-2 pr-5 text-right font-medium">Actual</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {budget.days.map((d) => (
                  <tr key={d.date} className="hover:bg-canvas/70">
                    <td className="py-3 pl-5 pr-2">
                      <div className="text-xs font-medium text-ink">
                        Day {d.dayIndex} · {formatShortDate(d.date)}
                      </div>
                      <div className="text-[11px] text-ink-subtle tabular-nums">
                        {d.activityCount} {d.activityCount === 1 ? 'stop' : 'stops'} ·{' '}
                        {d.expenseCount} {d.expenseCount === 1 ? 'expense' : 'expenses'}
                      </div>
                    </td>
                    <td className="num px-2 py-3 text-right text-xs text-ink-muted">
                      {formatMinor(d.estimatedMinor, trip.currency)}
                    </td>
                    <td className="num py-3 pl-2 pr-5 text-right text-xs font-semibold text-ink">
                      {formatMinor(d.actualMinor, trip.currency)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* Export & Print Tools */}
      <section className="no-print flex flex-col justify-between gap-4 rounded-xl border border-border bg-surface p-5 sm:flex-row sm:items-center">
        <div>
          <h3 className="text-sm font-semibold text-ink">Export &amp; print</h3>
          <p className="mt-0.5 text-xs text-ink-subtle">
            Download your trip records for spreadsheets, backups, or a clean printable summary.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              exportExpensesToCsv(trip, (minor) => formatMinor(minor, trip.currency))
            }
            disabled={trip.expenses.length === 0}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-border bg-surface px-3.5 py-2 text-xs font-medium text-ink transition-colors hover:bg-surface-subtle disabled:opacity-40"
          >
            <Download className="h-3.5 w-3.5 text-ink-subtle" />
            Export expenses CSV
          </button>
          <button
            type="button"
            onClick={() => exportTripToJson(trip)}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-border bg-surface px-3.5 py-2 text-xs font-medium text-ink transition-colors hover:bg-surface-subtle"
          >
            <FileJson className="h-3.5 w-3.5 text-ink-subtle" />
            Export trip JSON
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-evergreen px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-evergreen-hover"
          >
            <Printer className="h-3.5 w-3.5" />
            Print summary
          </button>
        </div>
      </section>
    </div>
  );
}
