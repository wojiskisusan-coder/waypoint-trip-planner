import {
  type ActivityCategory,
  type CoverTheme,
  type CurrencyCode,
  type Expense,
  type ExpenseCategory,
  type ItineraryItem,
  type Traveler,
  type Trip,
  type WorkspaceState,
} from '@/src/types/trip';
import { isValidDateString, isValidTimeString } from '@/src/lib/dates';
import { createDemoTrip } from '@/src/lib/seed';

export const STORAGE_KEY = 'waypoint_workspace_v1';
const CURRENT_VERSION = 1;

const VALID_CURRENCIES: CurrencyCode[] = ['EUR', 'USD', 'GBP', 'CHF', 'CAD', 'AUD', 'JPY'];
const VALID_ACT_CATS: ActivityCategory[] = [
  'sightseeing',
  'dining',
  'transit',
  'lodging',
  'culture',
  'leisure',
];
const VALID_EXP_CATS: ExpenseCategory[] = [
  'dining',
  'lodging',
  'transit',
  'activities',
  'groceries',
  'other',
];
const VALID_THEMES: CoverTheme[] = ['lisbon', 'sintra', 'coastal'];

export interface LoadResult {
  state: WorkspaceState;
  recoveredFromCorruption: boolean;
  wasFirstRun: boolean;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function sanitizeNonNegInt(value: unknown, fallback = 0): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    return fallback;
  }
  return Math.trunc(value);
}

function sanitizePosInt(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
    return null;
  }
  const intVal = Math.trunc(value);
  return intVal > 0 ? intVal : null;
}

function sanitizeTraveler(raw: unknown): Traveler | null {
  if (!isObject(raw)) return null;
  if (typeof raw.id !== 'string' || !raw.id.trim()) return null;
  if (typeof raw.name !== 'string' || !raw.name.trim()) return null;
  return {
    id: raw.id.trim(),
    name: raw.name.trim().slice(0, 60),
  };
}

function sanitizeItineraryItem(raw: unknown, index: number, fallbackDate: string): ItineraryItem | null {
  if (!isObject(raw)) return null;
  if (typeof raw.id !== 'string' || !raw.id.trim()) return null;
  if (typeof raw.title !== 'string' || !raw.title.trim()) return null;

  const date = typeof raw.date === 'string' && isValidDateString(raw.date) ? raw.date : fallbackDate;
  const time = typeof raw.time === 'string' && isValidTimeString(raw.time) ? raw.time : '09:00';
  const category =
    typeof raw.category === 'string' && VALID_ACT_CATS.includes(raw.category as ActivityCategory)
      ? (raw.category as ActivityCategory)
      : 'sightseeing';

  return {
    id: raw.id.trim(),
    date,
    time,
    title: raw.title.trim().slice(0, 120),
    location: typeof raw.location === 'string' ? raw.location.trim().slice(0, 120) : '',
    category,
    estimatedCostMinor: sanitizeNonNegInt(raw.estimatedCostMinor, 0),
    notes: typeof raw.notes === 'string' ? raw.notes.slice(0, 1000) : '',
    order: typeof raw.order === 'number' && Number.isFinite(raw.order) ? Math.trunc(raw.order) : index,
  };
}

function sanitizeExpense(
  raw: unknown,
  validTravelerIds: Set<string>,
  fallbackDate: string
): Expense | null {
  if (!isObject(raw)) return null;
  if (typeof raw.id !== 'string' || !raw.id.trim()) return null;
  if (typeof raw.description !== 'string' || !raw.description.trim()) return null;

  const amountMinor = sanitizePosInt(raw.amountMinor);
  if (amountMinor === null) return null;

  if (typeof raw.payerId !== 'string' || !validTravelerIds.has(raw.payerId)) return null;

  const rawParticipants = Array.isArray(raw.participantIds) ? raw.participantIds : [];
  const participantIds = Array.from(
    new Set(
      rawParticipants.filter(
        (id): id is string => typeof id === 'string' && validTravelerIds.has(id)
      )
    )
  );
  if (participantIds.length === 0) return null;

  const date = typeof raw.date === 'string' && isValidDateString(raw.date) ? raw.date : fallbackDate;
  const category =
    typeof raw.category === 'string' && VALID_EXP_CATS.includes(raw.category as ExpenseCategory)
      ? (raw.category as ExpenseCategory)
      : 'other';

  return {
    id: raw.id.trim(),
    description: raw.description.trim().slice(0, 140),
    amountMinor,
    date,
    category,
    payerId: raw.payerId,
    participantIds,
    notes: typeof raw.notes === 'string' ? raw.notes.slice(0, 600) : undefined,
  };
}

function sanitizeTrip(raw: unknown): Trip | null {
  if (!isObject(raw)) return null;
  if (typeof raw.id !== 'string' || !raw.id.trim()) return null;
  if (typeof raw.title !== 'string' || !raw.title.trim()) return null;
  if (typeof raw.destination !== 'string' || !raw.destination.trim()) return null;
  if (typeof raw.startDate !== 'string' || !isValidDateString(raw.startDate)) return null;
  if (typeof raw.endDate !== 'string' || !isValidDateString(raw.endDate)) return null;
  if (raw.startDate > raw.endDate) return null;

  const rawTravelers = Array.isArray(raw.travelers) ? raw.travelers : [];
  const travelers = rawTravelers
    .map(sanitizeTraveler)
    .filter((t): t is Traveler => t !== null)
    .slice(0, 8);
  if (travelers.length < 2) return null;

  const validTravelerIds = new Set(travelers.map((t) => t.id));
  const currency =
    typeof raw.currency === 'string' && VALID_CURRENCIES.includes(raw.currency as CurrencyCode)
      ? (raw.currency as CurrencyCode)
      : 'EUR';

  const budgetMinor =
    raw.budgetMinor === null || raw.budgetMinor === undefined
      ? null
      : sanitizeNonNegInt(raw.budgetMinor, 0);

  const coverTheme =
    typeof raw.coverTheme === 'string' && VALID_THEMES.includes(raw.coverTheme as CoverTheme)
      ? (raw.coverTheme as CoverTheme)
      : 'coastal';

  const itinerary = Array.isArray(raw.itinerary)
    ? raw.itinerary
        .map((item, idx) => sanitizeItineraryItem(item, idx, raw.startDate as string))
        .filter((i): i is ItineraryItem => i !== null)
    : [];

  const expenses = Array.isArray(raw.expenses)
    ? raw.expenses
        .map((exp) => sanitizeExpense(exp, validTravelerIds, raw.startDate as string))
        .filter((e): e is Expense => e !== null)
    : [];

  return {
    id: raw.id.trim(),
    title: raw.title.trim().slice(0, 100),
    destination: raw.destination.trim().slice(0, 120),
    startDate: raw.startDate,
    endDate: raw.endDate,
    currency,
    budgetMinor,
    travelers,
    itinerary,
    expenses,
    coverTheme,
    isDemo: raw.isDemo === true,
    createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : new Date().toISOString(),
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : new Date().toISOString(),
  };
}

export function createSeededWorkspace(): WorkspaceState {
  const demo = createDemoTrip();
  return {
    version: CURRENT_VERSION,
    trips: [demo],
    activeTripId: demo.id,
    lastSavedAt: new Date().toISOString(),
  };
}

export function loadWorkspace(): LoadResult {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === null) {
      const seeded = createSeededWorkspace();
      saveWorkspace(seeded);
      return {
        state: seeded,
        recoveredFromCorruption: false,
        wasFirstRun: true,
      };
    }

    const parsed: unknown = JSON.parse(raw);
    if (!isObject(parsed) || !Array.isArray(parsed.trips)) {
      const recovered = createSeededWorkspace();
      return {
        state: recovered,
        recoveredFromCorruption: true,
        wasFirstRun: false,
      };
    }

    const sanitizedTrips = parsed.trips
      .map(sanitizeTrip)
      .filter((t): t is Trip => t !== null);

    // If user had trips array that was completely valid and empty, respect it!
    if (parsed.trips.length > 0 && sanitizedTrips.length === 0) {
      const recovered = createSeededWorkspace();
      return {
        state: recovered,
        recoveredFromCorruption: true,
        wasFirstRun: false,
      };
    }

    const activeTripId =
      typeof parsed.activeTripId === 'string' &&
      sanitizedTrips.some((t) => t.id === parsed.activeTripId)
        ? parsed.activeTripId
        : sanitizedTrips[0]?.id ?? null;

    return {
      state: {
        version: CURRENT_VERSION,
        trips: sanitizedTrips,
        activeTripId,
        lastSavedAt: typeof parsed.lastSavedAt === 'string' ? parsed.lastSavedAt : null,
      },
      recoveredFromCorruption: false,
      wasFirstRun: false,
    };
  } catch {
    const recovered = createSeededWorkspace();
    return {
      state: recovered,
      recoveredFromCorruption: true,
      wasFirstRun: false,
    };
  }
}

export function saveWorkspace(state: WorkspaceState): boolean {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

function escapeCsvCell(value: string): string {
  if (/[",\n\r]/.test(value)) {
    return `"${value.replaceAll('"', '""')}"`;
  }
  return value;
}

export function exportExpensesToCsv(trip: Trip, formatAmount: (minor: number) => string): void {
  const travelerNameById = new Map(trip.travelers.map((t) => [t.id, t.name]));
  const header = ['Date', 'Description', 'Category', 'Payer', 'Participants', 'Amount', 'Notes'];
  const rows = trip.expenses
    .slice()
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((exp) => [
      exp.date,
      exp.description,
      exp.category,
      travelerNameById.get(exp.payerId) ?? 'Unknown',
      exp.participantIds.map((id) => travelerNameById.get(id) ?? 'Unknown').join('; '),
      formatAmount(exp.amountMinor),
      exp.notes ?? '',
    ]);

  const csv = [header, ...rows]
    .map((row) => row.map(escapeCsvCell).join(','))
    .join('\r\n');

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const slug = trip.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  link.href = url;
  link.download = `waypoint-${slug || 'trip'}-expenses.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportTripToJson(trip: Trip): void {
  const blob = new Blob([JSON.stringify(trip, null, 2)], {
    type: 'application/json;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const slug = trip.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  link.href = url;
  link.download = `waypoint-${slug || 'trip'}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function createId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}
