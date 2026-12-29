import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Compass, Plus, RotateCcw, X } from 'lucide-react';
import {
  type CoverTheme,
  type CurrencyCode,
  type Expense,
  type ItineraryItem,
  type NavTab,
  type Traveler,
  type Trip,
  type WorkspaceState,
} from '@/src/types/trip';
import {
  computeBalances,
  computeBudgetSummary,
  computeSettlements,
} from '@/src/lib/money';
import {
  createId,
  createSeededWorkspace,
  loadWorkspace,
  saveWorkspace,
} from '@/src/lib/storage';
import { TopBar } from '@/src/components/TopBar';
import { TripHeader } from '@/src/components/TripHeader';
import { OverviewView } from '@/src/components/OverviewView';
import { ItineraryView } from '@/src/components/ItineraryView';
import { ExpensesView } from '@/src/components/ExpensesView';
import { BudgetView } from '@/src/components/BudgetView';
import { TripModal } from '@/src/components/TripModal';
import { TravelersModal } from '@/src/components/TravelersModal';
import { ActivityModal } from '@/src/components/ActivityModal';
import { ExpenseModal } from '@/src/components/ExpenseModal';
import { ConfirmDialog } from '@/src/components/ConfirmDialog';

export default function App() {
  const initialLoadRef = useRef<ReturnType<typeof loadWorkspace> | null>(null);
  if (initialLoadRef.current === null) {
    initialLoadRef.current = loadWorkspace();
  }

  const [workspace, setWorkspace] = useState<WorkspaceState>(
    initialLoadRef.current.state
  );
  const [showRecoveryBanner, setShowRecoveryBanner] = useState<boolean>(
    initialLoadRef.current.recoveredFromCorruption
  );
  const [saveFailed, setSaveFailed] = useState(false);

  const [activeTab, setActiveTab] = useState<NavTab>('overview');

  // Modals state
  const [tripModalState, setTripModalState] = useState<{
    open: boolean;
    mode: 'create' | 'edit';
  }>({ open: false, mode: 'create' });
  const [travelersModalOpen, setTravelersModalOpen] = useState(false);
  const [activityModalState, setActivityModalState] = useState<{
    open: boolean;
    activity: ItineraryItem | null;
    defaultDate?: string;
  }>({ open: false, activity: null });
  const [expenseModalState, setExpenseModalState] = useState<{
    open: boolean;
    expense: Expense | null;
  }>({ open: false, expense: null });

  // Confirmations
  const [confirmState, setConfirmState] = useState<{
    open: boolean;
    title: string;
    description: string;
    confirmLabel: string;
    variant: 'danger' | 'primary';
    onConfirm: () => void;
  }>({
    open: false,
    title: '',
    description: '',
    confirmLabel: 'Confirm',
    variant: 'danger',
    onConfirm: () => {},
  });

  // Persist workspace safely on every state change (skips initial mount overwrite if first run already saved)
  const isFirstEffect = useRef(true);
  useEffect(() => {
    if (isFirstEffect.current) {
      isFirstEffect.current = false;
      return;
    }
    const ok = saveWorkspace(workspace);
    setSaveFailed(!ok);
  }, [workspace]);

  const activeTrip = useMemo(() => {
    if (!workspace.activeTripId) return workspace.trips[0] ?? null;
    return (
      workspace.trips.find((t) => t.id === workspace.activeTripId) ??
      workspace.trips[0] ??
      null
    );
  }, [workspace.trips, workspace.activeTripId]);

  const balances = useMemo(
    () => (activeTrip ? computeBalances(activeTrip) : []),
    [activeTrip]
  );

  const settlements = useMemo(
    () => computeSettlements(balances),
    [balances]
  );

  const budget = useMemo(
    () => (activeTrip ? computeBudgetSummary(activeTrip) : null),
    [activeTrip]
  );

  const updateActiveTrip = (updater: (trip: Trip) => Trip) => {
    if (!activeTrip) return;
    const now = new Date().toISOString();
    setWorkspace((prev) => ({
      ...prev,
      lastSavedAt: now,
      trips: prev.trips.map((t) =>
        t.id === activeTrip.id ? { ...updater(t), updatedAt: now } : t
      ),
    }));
  };

  // --- Trip Actions ---
  const handleSaveTrip = (data: {
    title: string;
    destination: string;
    startDate: string;
    endDate: string;
    currency: CurrencyCode;
    budgetMinor: number | null;
    coverTheme: CoverTheme;
    travelers?: Traveler[];
  }) => {
    const now = new Date().toISOString();
    if (tripModalState.mode === 'create') {
      const newTrip: Trip = {
        id: createId('trip'),
        title: data.title,
        destination: data.destination,
        startDate: data.startDate,
        endDate: data.endDate,
        currency: data.currency,
        budgetMinor: data.budgetMinor,
        coverTheme: data.coverTheme,
        travelers: data.travelers ?? [],
        itinerary: [],
        expenses: [],
        isDemo: false,
        createdAt: now,
        updatedAt: now,
      };
      setWorkspace((prev) => ({
        ...prev,
        trips: [...prev.trips, newTrip],
        activeTripId: newTrip.id,
        lastSavedAt: now,
      }));
      setActiveTab('overview');
    } else if (activeTrip) {
      updateActiveTrip((trip) => ({
        ...trip,
        title: data.title,
        destination: data.destination,
        startDate: data.startDate,
        endDate: data.endDate,
        currency: data.currency,
        budgetMinor: data.budgetMinor,
        coverTheme: data.coverTheme,
        isDemo: false,
      }));
    }
    setTripModalState({ open: false, mode: 'create' });
  };

  const handleRequestDeleteTrip = () => {
    if (!activeTrip) return;
    const tripToDelete = activeTrip;
    setConfirmState({
      open: true,
      title: `Delete “${tripToDelete.title}”?`,
      description:
        'This permanently removes the trip, its itinerary, and all recorded expenses from this browser.',
      confirmLabel: 'Delete trip',
      variant: 'danger',
      onConfirm: () => {
        const now = new Date().toISOString();
        setWorkspace((prev) => {
          const remaining = prev.trips.filter((t) => t.id !== tripToDelete.id);
          return {
            ...prev,
            trips: remaining,
            activeTripId: remaining[0]?.id ?? null,
            lastSavedAt: now,
          };
        });
        setConfirmState((s) => ({ ...s, open: false }));
      },
    });
  };

  const handleRequestResetDemo = () => {
    setConfirmState({
      open: true,
      title: 'Reset to Lisbon & Sintra sample?',
      description:
        'This replaces all saved trips in this browser with the default 3-day Lisbon & Sintra sample trip for 4 travelers.',
      confirmLabel: 'Reset sample data',
      variant: 'danger',
      onConfirm: () => {
        const fresh = createSeededWorkspace();
        setWorkspace(fresh);
        setShowRecoveryBanner(false);
        setActiveTab('overview');
        setConfirmState((s) => ({ ...s, open: false }));
      },
    });
  };

  const handleLoadSampleIntoEmpty = () => {
    const fresh = createSeededWorkspace();
    setWorkspace(fresh);
    setActiveTab('overview');
  };

  // --- Traveler Actions ---
  const handleAddTraveler = (name: string) => {
    updateActiveTrip((trip) => ({
      ...trip,
      isDemo: false,
      travelers: [...trip.travelers, { id: createId('trav'), name }],
    }));
  };

  const handleRenameTraveler = (travelerId: string, name: string) => {
    updateActiveTrip((trip) => ({
      ...trip,
      isDemo: false,
      travelers: trip.travelers.map((t) =>
        t.id === travelerId ? { ...t, name } : t
      ),
    }));
  };

  const handleRemoveTraveler = (travelerId: string) => {
    updateActiveTrip((trip) => ({
      ...trip,
      isDemo: false,
      travelers: trip.travelers.filter((t) => t.id !== travelerId),
    }));
  };

  // --- Itinerary Actions ---
  const handleSaveActivity = (data: Omit<ItineraryItem, 'id' | 'order'>) => {
    const editing = activityModalState.activity;
    updateActiveTrip((trip) => {
      if (editing) {
        const sameDay = editing.date === data.date;
        const targetDayCount = trip.itinerary.filter((i) => i.date === data.date).length;
        return {
          ...trip,
          isDemo: false,
          itinerary: trip.itinerary.map((item) =>
            item.id === editing.id
              ? {
                  ...item,
                  ...data,
                  order: sameDay ? item.order : targetDayCount,
                }
              : item
          ),
        };
      }
      const sameDayItems = trip.itinerary.filter((i) => i.date === data.date);
      const nextOrder = sameDayItems.length;
      return {
        ...trip,
        isDemo: false,
        itinerary: [
          ...trip.itinerary,
          { id: createId('act'), order: nextOrder, ...data },
        ],
      };
    });
    setActivityModalState({ open: false, activity: null });
  };

  const handleRequestDeleteActivity = (activity: ItineraryItem) => {
    setConfirmState({
      open: true,
      title: `Remove “${activity.title}”?`,
      description:
        'This removes the activity and its estimated cost from the itinerary. Recorded expenses are not affected.',
      confirmLabel: 'Remove activity',
      variant: 'danger',
      onConfirm: () => {
        updateActiveTrip((trip) => ({
          ...trip,
          isDemo: false,
          itinerary: trip.itinerary.filter((i) => i.id !== activity.id),
        }));
        setConfirmState((s) => ({ ...s, open: false }));
      },
    });
  };

  const handleReorderActivity = (activityId: string, direction: 'up' | 'down') => {
    updateActiveTrip((trip) => {
      const target = trip.itinerary.find((i) => i.id === activityId);
      if (!target) return trip;

      const dayItems = trip.itinerary
        .filter((i) => i.date === target.date)
        .sort((a, b) => a.order - b.order || a.time.localeCompare(b.time));

      const idx = dayItems.findIndex((i) => i.id === activityId);
      const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
      if (idx < 0 || swapIdx < 0 || swapIdx >= dayItems.length) return trip;

      const reordered = dayItems.slice();
      const [moved] = reordered.splice(idx, 1);
      reordered.splice(swapIdx, 0, moved);

      const newOrderMap = new Map<string, number>();
      reordered.forEach((item, orderIdx) => newOrderMap.set(item.id, orderIdx));

      return {
        ...trip,
        isDemo: false,
        itinerary: trip.itinerary.map((item) =>
          newOrderMap.has(item.id)
            ? { ...item, order: newOrderMap.get(item.id)! }
            : item
        ),
      };
    });
  };

  // --- Expense Actions ---
  const handleSaveExpense = (data: Omit<Expense, 'id'>) => {
    const editing = expenseModalState.expense;
    updateActiveTrip((trip) => {
      if (editing) {
        return {
          ...trip,
          isDemo: false,
          expenses: trip.expenses.map((exp) =>
            exp.id === editing.id ? { ...exp, ...data } : exp
          ),
        };
      }
      return {
        ...trip,
        isDemo: false,
        expenses: [...trip.expenses, { id: createId('exp'), ...data }],
      };
    });
    setExpenseModalState({ open: false, expense: null });
  };

  const handleRequestDeleteExpense = (expense: Expense) => {
    setConfirmState({
      open: true,
      title: `Delete “${expense.description}”?`,
      description:
        'Balances, budget totals, and settlement transfers will recalculate immediately after deletion.',
      confirmLabel: 'Delete expense',
      variant: 'danger',
      onConfirm: () => {
        updateActiveTrip((trip) => ({
          ...trip,
          isDemo: false,
          expenses: trip.expenses.filter((e) => e.id !== expense.id),
        }));
        setConfirmState((s) => ({ ...s, open: false }));
      },
    });
  };

  const handleUpdateBudget = (budgetMinor: number | null) => {
    updateActiveTrip((trip) => ({
      ...trip,
      isDemo: false,
      budgetMinor,
    }));
  };

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <TopBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        trips={workspace.trips}
        activeTrip={activeTrip}
        onSwitchTrip={(tripId) => {
          setWorkspace((prev) => ({ ...prev, activeTripId: tripId }));
          setActiveTab('overview');
        }}
        onCreateTrip={() => setTripModalState({ open: true, mode: 'create' })}
        onEditTrip={() => setTripModalState({ open: true, mode: 'edit' })}
        onDeleteTrip={handleRequestDeleteTrip}
        onManageTravelers={() => setTravelersModalOpen(true)}
        onResetDemo={handleRequestResetDemo}
      />

      <main className="mx-auto max-w-[1200px] px-4 pb-24 pt-6 sm:px-6 md:pb-12">
        {/* Safe malformed-data recovery banner */}
        {showRecoveryBanner && (
          <div
            role="status"
            className="no-print mb-5 flex items-start justify-between gap-3 rounded-xl border border-ochre-border bg-ochre-soft px-4 py-3 text-xs text-[#69460e]"
          >
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-ochre" />
              <p>
                Stored trip data could not be read and was safely restored to the Lisbon &amp; Sintra sample trip so you can keep working.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowRecoveryBanner(false)}
              aria-label="Dismiss notice"
              className="rounded p-1 hover:bg-ochre/10"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {saveFailed && (
          <div
            role="alert"
            className="no-print mb-5 flex items-center gap-2.5 rounded-xl border border-terracotta-border bg-terracotta-soft px-4 py-3 text-xs text-[#7c341f]"
          >
            <AlertTriangle className="h-4 w-4 shrink-0 text-terracotta" />
            <span>
              Browser storage is unavailable or full. Changes remain active in this tab but may not persist on reload.
            </span>
          </div>
        )}

        {!activeTrip || !budget ? (
          /* Empty Workspace State */
          <section className="mx-auto mt-10 max-w-lg rounded-xl border border-border bg-surface px-6 py-14 text-center">
            <Compass className="mx-auto h-9 w-9 text-evergreen" />
            <h1 className="font-display mt-4 text-3xl font-semibold text-ink">
              Plan your next trip together
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-ink-muted">
              Organize day-by-day itineraries, track shared spending with exact minor-unit math, and settle group balances cleanly in one workspace.
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => setTripModalState({ open: true, mode: 'create' })}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-evergreen px-4 py-2.5 text-sm font-medium text-white hover:bg-evergreen-hover"
              >
                <Plus className="h-4 w-4" />
                Create a trip
              </button>
              <button
                type="button"
                onClick={handleLoadSampleIntoEmpty}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-border bg-surface px-4 py-2.5 text-sm font-medium text-ink hover:bg-surface-subtle"
              >
                <RotateCcw className="h-4 w-4 text-ink-subtle" />
                Load Lisbon &amp; Sintra sample
              </button>
            </div>
          </section>
        ) : (
          <div className="space-y-6">
            <TripHeader
              trip={activeTrip}
              lastSavedAt={workspace.lastSavedAt}
              onEditTrip={() => setTripModalState({ open: true, mode: 'edit' })}
              onManageTravelers={() => setTravelersModalOpen(true)}
              onAddExpense={() => setExpenseModalState({ open: true, expense: null })}
            />

            {activeTab === 'overview' && (
              <OverviewView
                trip={activeTrip}
                balances={balances}
                settlements={settlements}
                budget={budget}
                onNavigate={setActiveTab}
                onAddActivity={(defaultDate) =>
                  setActivityModalState({ open: true, activity: null, defaultDate })
                }
                onAddExpense={() => setExpenseModalState({ open: true, expense: null })}
              />
            )}

            {activeTab === 'itinerary' && (
              <ItineraryView
                trip={activeTrip}
                onAddActivity={(defaultDate) =>
                  setActivityModalState({ open: true, activity: null, defaultDate })
                }
                onEditActivity={(activity) =>
                  setActivityModalState({ open: true, activity })
                }
                onDeleteActivity={handleRequestDeleteActivity}
                onReorderActivity={handleReorderActivity}
              />
            )}

            {activeTab === 'expenses' && (
              <ExpensesView
                trip={activeTrip}
                balances={balances}
                settlements={settlements}
                onAddExpense={() => setExpenseModalState({ open: true, expense: null })}
                onEditExpense={(expense) =>
                  setExpenseModalState({ open: true, expense })
                }
                onDeleteExpense={handleRequestDeleteExpense}
              />
            )}

            {activeTab === 'budget' && (
              <BudgetView
                trip={activeTrip}
                budget={budget}
                onUpdateBudget={handleUpdateBudget}
              />
            )}
          </div>
        )}
      </main>

      {/* Modals */}
      <TripModal
        open={tripModalState.open}
        mode={tripModalState.mode}
        initialTrip={tripModalState.mode === 'edit' ? activeTrip : null}
        onClose={() => setTripModalState({ open: false, mode: 'create' })}
        onSave={handleSaveTrip}
      />

      {activeTrip && (
        <>
          <TravelersModal
            open={travelersModalOpen}
            trip={activeTrip}
            onClose={() => setTravelersModalOpen(false)}
            onAddTraveler={handleAddTraveler}
            onRenameTraveler={handleRenameTraveler}
            onRemoveTraveler={handleRemoveTraveler}
            onJumpToExpenses={() => setActiveTab('expenses')}
          />

          <ActivityModal
            open={activityModalState.open}
            trip={activeTrip}
            initialActivity={activityModalState.activity}
            defaultDate={activityModalState.defaultDate}
            onClose={() => setActivityModalState({ open: false, activity: null })}
            onSave={handleSaveActivity}
          />

          <ExpenseModal
            open={expenseModalState.open}
            trip={activeTrip}
            initialExpense={expenseModalState.expense}
            onClose={() => setExpenseModalState({ open: false, expense: null })}
            onSave={handleSaveExpense}
          />
        </>
      )}

      <ConfirmDialog
        open={confirmState.open}
        title={confirmState.title}
        description={confirmState.description}
        confirmLabel={confirmState.confirmLabel}
        variant={confirmState.variant}
        onConfirm={confirmState.onConfirm}
        onCancel={() => setConfirmState((s) => ({ ...s, open: false }))}
      />
    </div>
  );
}
