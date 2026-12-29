import {
  type BudgetStatus,
  type BudgetSummary,
  type CategoryBudgetRow,
  CURRENCIES,
  type CurrencyCode,
  type DailyBudgetRow,
  type Expense,
  type ExpenseShareAllocation,
  type SettlementTransfer,
  type Traveler,
  type TravelerBalance,
  type Trip,
} from '@/src/types/trip';
import { getTripDays } from '@/src/lib/dates';

export function getCurrencyMeta(code: CurrencyCode) {
  return CURRENCIES.find((c) => c.code === code) ?? CURRENCIES[0];
}

/**
 * Parse a decimal string into exact integer minor units without floating-point rounding.
 * Returns null if input is invalid, non-finite, exceeds currency decimals, or fails min constraint.
 */
export function parseMajorToMinor(
  raw: string,
  currency: CurrencyCode,
  options: { allowZero?: boolean; allowEmpty?: boolean } = {}
): number | null {
  const { allowZero = false, allowEmpty = false } = options;
  const trimmed = raw.trim().replaceAll(',', '');
  if (trimmed === '') {
    return allowEmpty ? null : null;
  }

  const { minorDigits } = getCurrencyMeta(currency);
  const pattern =
    minorDigits === 0 ? /^\d+$/ : new RegExp(`^\\d+(?:\\.\\d{1,${minorDigits}})?$`);

  if (!pattern.test(trimmed)) {
    return null;
  }

  const [wholePart, fracPart = ''] = trimmed.split('.');
  const paddedFrac = minorDigits === 0 ? '' : fracPart.padEnd(minorDigits, '0');
  const scale = minorDigits === 0 ? 1 : 10 ** minorDigits;

  const whole = Number.parseInt(wholePart, 10);
  const frac = paddedFrac === '' ? 0 : Number.parseInt(paddedFrac, 10);

  if (!Number.isSafeInteger(whole) || !Number.isSafeInteger(frac)) {
    return null;
  }

  const minor = whole * scale + frac;
  if (!Number.isSafeInteger(minor)) {
    return null;
  }

  if (minor < 0) return null;
  if (!allowZero && minor === 0) return null;

  return minor;
}

/**
 * Format integer minor units to display string (never produces "-0.00").
 */
export function formatMinor(
  amountMinor: number,
  currency: CurrencyCode,
  options: { showPlus?: boolean } = {}
): string {
  const { minorDigits } = getCurrencyMeta(currency);
  const safeMinor = Number.isFinite(amountMinor) ? Math.trunc(amountMinor) : 0;
  const normalizedMinor = safeMinor === 0 ? 0 : safeMinor;
  const divisor = minorDigits === 0 ? 1 : 10 ** minorDigits;
  const value = normalizedMinor / divisor;

  const formatter = new Intl.NumberFormat('en-IE', {
    style: 'currency',
    currency,
    minimumFractionDigits: minorDigits,
    maximumFractionDigits: minorDigits,
  });

  if (options.showPlus && normalizedMinor > 0) {
    return `+${formatter.format(value)}`;
  }

  return formatter.format(value);
}

/**
 * Format integer minor units to plain editable decimal string without currency symbols.
 */
export function formatMinorForInput(amountMinor: number, currency: CurrencyCode): string {
  const { minorDigits } = getCurrencyMeta(currency);
  const safeMinor = Number.isFinite(amountMinor) ? Math.trunc(amountMinor) : 0;
  if (minorDigits === 0) {
    return String(safeMinor);
  }
  const abs = Math.abs(safeMinor);
  const divisor = 10 ** minorDigits;
  const whole = Math.floor(abs / divisor);
  const frac = String(abs % divisor).padStart(minorDigits, '0');
  return `${safeMinor < 0 ? '-' : ''}${whole}.${frac}`;
}

/**
 * Order participant IDs canonically by the trip's traveler roster order so
 * odd-cent remainder distribution is 100% deterministic regardless of selection order.
 */
export function orderParticipantsCanonically(
  participantIds: string[],
  travelers: Traveler[]
): string[] {
  const orderMap = new Map<string, number>();
  travelers.forEach((t, idx) => orderMap.set(t.id, idx));

  const uniqueValid = Array.from(new Set(participantIds)).filter((id) =>
    orderMap.has(id)
  );

  return uniqueValid.sort((a, b) => {
    const idxA = orderMap.get(a) ?? Number.MAX_SAFE_INTEGER;
    const idxB = orderMap.get(b) ?? Number.MAX_SAFE_INTEGER;
    if (idxA !== idxB) return idxA - idxB;
    return a.localeCompare(b);
  });
}

/**
 * Exact equal split in integer minor units.
 * Remainder cents (amountMinor % n) are distributed +1 minor unit to each of the
 * first `remainder` participants ordered canonically by the trip traveler roster.
 * Guarantees: sum(shareMinor) === amountMinor exactly.
 */
export function splitEqualDeterministic(
  amountMinor: number,
  participantIds: string[],
  travelers: Traveler[]
): ExpenseShareAllocation[] {
  const ordered = orderParticipantsCanonically(participantIds, travelers);
  if (ordered.length === 0) return [];

  const safeAmount = Math.max(0, Math.trunc(amountMinor));
  const count = ordered.length;
  const baseShare = Math.floor(safeAmount / count);
  const remainder = safeAmount - baseShare * count;

  return ordered.map((travelerId, idx) => ({
    travelerId,
    shareMinor: baseShare + (idx < remainder ? 1 : 0),
    isRemainderRecipient: idx < remainder,
  }));
}

/**
 * Compute per-traveler paid, share, and net balance (paid - share) in integer minor units.
 * Invariant: sum(netMinor) === 0 across all travelers.
 */
export function computeBalances(trip: Trip): TravelerBalance[] {
  const paidMap = new Map<string, number>();
  const shareMap = new Map<string, number>();
  const paidCountMap = new Map<string, number>();
  const shareCountMap = new Map<string, number>();

  for (const t of trip.travelers) {
    paidMap.set(t.id, 0);
    shareMap.set(t.id, 0);
    paidCountMap.set(t.id, 0);
    shareCountMap.set(t.id, 0);
  }

  for (const exp of trip.expenses) {
    if (!paidMap.has(exp.payerId)) continue;
    const amount = Math.trunc(exp.amountMinor);
    paidMap.set(exp.payerId, (paidMap.get(exp.payerId) ?? 0) + amount);
    paidCountMap.set(exp.payerId, (paidCountMap.get(exp.payerId) ?? 0) + 1);

    const allocations = splitEqualDeterministic(amount, exp.participantIds, trip.travelers);
    for (const alloc of allocations) {
      shareMap.set(alloc.travelerId, (shareMap.get(alloc.travelerId) ?? 0) + alloc.shareMinor);
      shareCountMap.set(alloc.travelerId, (shareCountMap.get(alloc.travelerId) ?? 0) + 1);
    }
  }

  return trip.travelers.map((t) => {
    const paidMinor = paidMap.get(t.id) ?? 0;
    const shareMinor = shareMap.get(t.id) ?? 0;
    const netMinor = paidMinor - shareMinor;
    return {
      travelerId: t.id,
      name: t.name,
      paidMinor,
      shareMinor,
      netMinor,
      paidCount: paidCountMap.get(t.id) ?? 0,
      shareCount: shareCountMap.get(t.id) ?? 0,
    };
  });
}

/**
 * Minimize settlement transfers using greedy largest-debtor / largest-creditor matching.
 * Tie-breaks deterministically by travelerId.
 * Guarantees: every debtor pays out exactly their debt, every creditor receives their credit,
 * and net aggregate of all transfers equals zero.
 */
export function computeSettlements(balances: TravelerBalance[]): SettlementTransfer[] {
  const debtors: { id: string; name: string; amount: number }[] = [];
  const creditors: { id: string; name: string; amount: number }[] = [];

  for (const b of balances) {
    if (b.netMinor < 0) {
      debtors.push({ id: b.travelerId, name: b.name, amount: -b.netMinor });
    } else if (b.netMinor > 0) {
      creditors.push({ id: b.travelerId, name: b.name, amount: b.netMinor });
    }
  }

  const sortDesc = (a: { id: string; amount: number }, b: { id: string; amount: number }) => {
    if (b.amount !== a.amount) return b.amount - a.amount;
    return a.id.localeCompare(b.id);
  };

  const transfers: SettlementTransfer[] = [];

  while (debtors.length > 0 && creditors.length > 0) {
    debtors.sort(sortDesc);
    creditors.sort(sortDesc);

    const debtor = debtors[0];
    const creditor = creditors[0];
    const payment = Math.min(debtor.amount, creditor.amount);

    if (payment > 0) {
      transfers.push({
        fromId: debtor.id,
        fromName: debtor.name,
        toId: creditor.id,
        toName: creditor.name,
        amountMinor: payment,
      });
    }

    debtor.amount -= payment;
    creditor.amount -= payment;

    if (debtor.amount === 0) debtors.shift();
    if (creditor.amount === 0) creditors.shift();
  }

  return transfers;
}

/**
 * Map itinerary activity categories cleanly to budget comparison buckets without
 * conflating estimated totals and actual expense totals.
 */
function mapActivityCategoryToBucket(category: string): string {
  switch (category) {
    case 'dining':
      return 'dining';
    case 'lodging':
      return 'lodging';
    case 'transit':
      return 'transit';
    case 'sightseeing':
    case 'culture':
    case 'leisure':
      return 'activities';
    default:
      return 'other';
  }
}

function getBucketLabel(key: string): string {
  switch (key) {
    case 'dining':
      return 'Dining';
    case 'lodging':
      return 'Lodging';
    case 'transit':
      return 'Transit';
    case 'activities':
      return 'Activities & Culture';
    case 'groceries':
      return 'Groceries';
    default:
      return 'Other';
  }
}

export function getBudgetStatus(
  actualTotalMinor: number,
  budgetMinor: number | null
): BudgetStatus {
  if (budgetMinor === null || budgetMinor === undefined || !Number.isFinite(budgetMinor)) {
    return 'no_budget';
  }
  if (budgetMinor === 0) {
    return actualTotalMinor > 0 ? 'over' : 'under';
  }
  if (actualTotalMinor > budgetMinor) {
    return 'over';
  }
  // Near limit: 85% or higher of budget (using integer math: actual * 100 >= budget * 85)
  if (actualTotalMinor * 100 >= budgetMinor * 85) {
    return 'near';
  }
  return 'under';
}

export function computeBudgetSummary(trip: Trip): BudgetSummary {
  const estimatedTotalMinor = trip.itinerary.reduce(
    (sum, item) => sum + Math.trunc(item.estimatedCostMinor),
    0
  );
  const actualTotalMinor = trip.expenses.reduce(
    (sum, exp) => sum + Math.trunc(exp.amountMinor),
    0
  );

  const budgetMinor = trip.budgetMinor === null ? null : Math.trunc(trip.budgetMinor);
  const remainingMinor = budgetMinor === null ? null : budgetMinor - actualTotalMinor;
  const percentUsed =
    budgetMinor === null || budgetMinor === 0
      ? null
      : Math.round((actualTotalMinor / budgetMinor) * 1000) / 10;

  const status = getBudgetStatus(actualTotalMinor, budgetMinor);

  const bucketOrder = ['lodging', 'dining', 'transit', 'activities', 'groceries', 'other'];
  const estByBucket = new Map<string, number>();
  const actByBucket = new Map<string, number>();

  for (const key of bucketOrder) {
    estByBucket.set(key, 0);
    actByBucket.set(key, 0);
  }

  for (const item of trip.itinerary) {
    const key = mapActivityCategoryToBucket(item.category);
    estByBucket.set(key, (estByBucket.get(key) ?? 0) + Math.trunc(item.estimatedCostMinor));
  }

  for (const exp of trip.expenses) {
    const key = bucketOrder.includes(exp.category) ? exp.category : 'other';
    actByBucket.set(key, (actByBucket.get(key) ?? 0) + Math.trunc(exp.amountMinor));
  }

  const categories: CategoryBudgetRow[] = bucketOrder
    .map((key) => ({
      key,
      label: getBucketLabel(key),
      estimatedMinor: estByBucket.get(key) ?? 0,
      actualMinor: actByBucket.get(key) ?? 0,
    }))
    .filter((row) => row.estimatedMinor > 0 || row.actualMinor > 0);

  const tripDays = getTripDays(trip.startDate, trip.endDate);
  const allDates = Array.from(
    new Set([
      ...tripDays,
      ...trip.itinerary.map((i) => i.date),
      ...trip.expenses.map((e) => e.date),
    ])
  ).sort();

  const days: DailyBudgetRow[] = allDates.map((date, idx) => {
    const dayActivities = trip.itinerary.filter((i) => i.date === date);
    const dayExpenses = trip.expenses.filter((e) => e.date === date);
    return {
      date,
      dayIndex: idx + 1,
      estimatedMinor: dayActivities.reduce((s, i) => s + Math.trunc(i.estimatedCostMinor), 0),
      actualMinor: dayExpenses.reduce((s, e) => s + Math.trunc(e.amountMinor), 0),
      activityCount: dayActivities.length,
      expenseCount: dayExpenses.length,
    };
  });

  return {
    budgetMinor,
    estimatedTotalMinor,
    actualTotalMinor,
    remainingMinor,
    percentUsed,
    status,
    categories,
    days,
  };
}

/**
 * Find all expenses referencing a traveler (either as payer or participant).
 */
export function getExpensesReferencingTraveler(
  expenses: Expense[],
  travelerId: string
): Expense[] {
  return expenses.filter(
    (exp) => exp.payerId === travelerId || exp.participantIds.includes(travelerId)
  );
}

/**
 * Verify zero-sum invariant: sum of netMinor across balances === 0.
 */
export function verifyZeroSum(balances: TravelerBalance[]): boolean {
  const totalNet = balances.reduce((sum, b) => sum + b.netMinor, 0);
  return totalNet === 0;
}
