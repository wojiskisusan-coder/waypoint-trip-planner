export type CurrencyCode = 'EUR' | 'USD' | 'GBP' | 'CHF' | 'CAD' | 'AUD' | 'JPY';

export type ActivityCategory =
  | 'sightseeing'
  | 'dining'
  | 'transit'
  | 'lodging'
  | 'culture'
  | 'leisure';

export type ExpenseCategory =
  | 'dining'
  | 'lodging'
  | 'transit'
  | 'activities'
  | 'groceries'
  | 'other';

export type CoverTheme = 'lisbon' | 'sintra' | 'coastal';

export type NavTab = 'overview' | 'itinerary' | 'expenses' | 'budget';

export interface Traveler {
  id: string;
  name: string;
}

export interface ItineraryItem {
  id: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:MM (24-hour)
  title: string;
  location: string;
  category: ActivityCategory;
  estimatedCostMinor: number; // integer minor units >= 0
  notes: string;
  order: number; // integer ordering within day
}

export interface Expense {
  id: string;
  description: string;
  amountMinor: number; // integer minor units > 0
  date: string; // YYYY-MM-DD
  category: ExpenseCategory;
  payerId: string;
  participantIds: string[]; // non-empty subset of traveler ids
  notes?: string;
}

export interface Trip {
  id: string;
  title: string;
  destination: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  currency: CurrencyCode;
  budgetMinor: number | null; // optional integer minor units >= 0
  travelers: Traveler[]; // 2 to 8 travelers
  itinerary: ItineraryItem[];
  expenses: Expense[];
  coverTheme: CoverTheme;
  isDemo?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface WorkspaceState {
  version: number;
  trips: Trip[];
  activeTripId: string | null;
  lastSavedAt: string | null;
}

export interface ExpenseShareAllocation {
  travelerId: string;
  shareMinor: number;
  isRemainderRecipient: boolean;
}

export interface TravelerBalance {
  travelerId: string;
  name: string;
  paidMinor: number;
  shareMinor: number;
  netMinor: number; // paidMinor - shareMinor
  paidCount: number;
  shareCount: number;
}

export interface SettlementTransfer {
  fromId: string;
  fromName: string;
  toId: string;
  toName: string;
  amountMinor: number;
}

export type BudgetStatus = 'no_budget' | 'under' | 'near' | 'over';

export interface CategoryBudgetRow {
  key: string;
  label: string;
  estimatedMinor: number;
  actualMinor: number;
}

export interface DailyBudgetRow {
  date: string;
  dayIndex: number;
  estimatedMinor: number;
  actualMinor: number;
  activityCount: number;
  expenseCount: number;
}

export interface BudgetSummary {
  budgetMinor: number | null;
  estimatedTotalMinor: number;
  actualTotalMinor: number;
  remainingMinor: number | null; // budget - actual
  percentUsed: number | null; // actual / budget * 100
  status: BudgetStatus;
  categories: CategoryBudgetRow[];
  days: DailyBudgetRow[];
}

export const ACTIVITY_CATEGORIES: { value: ActivityCategory; label: string }[] = [
  { value: 'sightseeing', label: 'Sightseeing' },
  { value: 'dining', label: 'Dining' },
  { value: 'transit', label: 'Transit' },
  { value: 'culture', label: 'Culture' },
  { value: 'lodging', label: 'Lodging' },
  { value: 'leisure', label: 'Leisure' },
];

export const EXPENSE_CATEGORIES: { value: ExpenseCategory; label: string }[] = [
  { value: 'dining', label: 'Dining' },
  { value: 'lodging', label: 'Lodging' },
  { value: 'transit', label: 'Transit' },
  { value: 'activities', label: 'Activities' },
  { value: 'groceries', label: 'Groceries' },
  { value: 'other', label: 'Other' },
];

export const CURRENCIES: {
  code: CurrencyCode;
  label: string;
  symbol: string;
  minorDigits: number;
}[] = [
  { code: 'EUR', label: 'Euro', symbol: '€', minorDigits: 2 },
  { code: 'USD', label: 'US Dollar', symbol: '$', minorDigits: 2 },
  { code: 'GBP', label: 'British Pound', symbol: '£', minorDigits: 2 },
  { code: 'CHF', label: 'Swiss Franc', symbol: 'CHF', minorDigits: 2 },
  { code: 'CAD', label: 'Canadian Dollar', symbol: 'C$', minorDigits: 2 },
  { code: 'AUD', label: 'Australian Dollar', symbol: 'A$', minorDigits: 2 },
  { code: 'JPY', label: 'Japanese Yen', symbol: '¥', minorDigits: 0 },
];

export const COVER_THEMES: Record<
  CoverTheme,
  { label: string; src: string; alt: string; gradientFallback: string }
> = {
  lisbon: {
    label: 'Lisbon Rooftops',
    src: '/src/assets/images/lisbon_sintra_hero_1798556648487.jpg',
    alt: 'Terracotta rooftops of Lisbon overlooking the Tagus river at golden hour',
    gradientFallback: 'from-[#28453a] via-[#4a5b52] to-[#915b45]',
  },
  sintra: {
    label: 'Sintra Gardens',
    src: '/src/assets/images/sintra_mist_gardens_1798556647983.jpg',
    alt: 'Misty stone garden terraces and evergreen forest hills in Sintra',
    gradientFallback: 'from-[#1a3329] via-[#2f4d40] to-[#63705e]',
  },
  coastal: {
    label: 'Coastal Promenade',
    src: '/src/assets/images/coastal_europe_default_1798556647767.jpg',
    alt: 'Quiet European limestone promenade overlooking calm sea water at sunset',
    gradientFallback: 'from-[#2c4347] via-[#4c5e5d] to-[#8f7c60]',
  },
};

export function getActivityCategoryLabel(cat: ActivityCategory): string {
  return ACTIVITY_CATEGORIES.find((c) => c.value === cat)?.label ?? 'Sightseeing';
}

export function getExpenseCategoryLabel(cat: ExpenseCategory): string {
  return EXPENSE_CATEGORIES.find((c) => c.value === cat)?.label ?? 'Other';
}
