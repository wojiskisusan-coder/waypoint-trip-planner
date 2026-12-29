import { useEffect, useRef, useState } from 'react';
import {
  CalendarDays,
  Check,
  ChevronDown,
  LayoutGrid,
  PieChart,
  Plus,
  Receipt,
  RotateCcw,
  Trash2,
  Users,
  Pencil,
} from 'lucide-react';
import { type NavTab, type Trip } from '@/src/types/trip';
import { formatDateRange } from '@/src/lib/dates';

interface TopBarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  trips: Trip[];
  activeTrip: Trip | null;
  onSwitchTrip: (tripId: string) => void;
  onCreateTrip: () => void;
  onEditTrip: () => void;
  onDeleteTrip: () => void;
  onManageTravelers: () => void;
  onResetDemo: () => void;
}

const NAV_ITEMS: { id: NavTab; label: string; icon: typeof LayoutGrid }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutGrid },
  { id: 'itinerary', label: 'Itinerary', icon: CalendarDays },
  { id: 'expenses', label: 'Expenses', icon: Receipt },
  { id: 'budget', label: 'Budget', icon: PieChart },
];

export function TopBar({
  activeTab,
  onSelectTab,
  trips,
  activeTrip,
  onSwitchTrip,
  onCreateTrip,
  onEditTrip,
  onDeleteTrip,
  onManageTravelers,
  onResetDemo,
}: TopBarProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleEscape);
    };
  }, [menuOpen]);

  return (
    <>
      {/* Desktop & Mobile Top Navigation — strict 3-zone contract */}
      <header className="no-print sticky top-0 z-30 h-14 border-b border-border bg-canvas/95 backdrop-blur-sm">
        <div className="mx-auto flex h-full max-w-[1200px] items-center justify-between gap-4 px-4 sm:gap-8 sm:px-6">
          {/* Zone 1: Single text element wordmark */}
          <button
            type="button"
            onClick={() => onSelectTab('overview')}
            className="font-display shrink-0 whitespace-nowrap text-lg font-semibold tracking-[0.14em] text-evergreen transition-opacity hover:opacity-80"
          >
            WAYPOINT
          </button>

          {/* Zone 2: Clean single-line text navigation (desktop/tablet) */}
          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-7 md:flex"
          >
            {NAV_ITEMS.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`relative shrink-0 whitespace-nowrap py-4 text-sm font-medium transition-colors ${
                    isActive
                      ? 'text-ink'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {item.label}
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 bottom-0 h-[2px] bg-evergreen"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Trip switcher control */}
          <div ref={menuRef} className="relative shrink-0">
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              className="flex max-w-[200px] items-center gap-2 whitespace-nowrap rounded-lg border border-border bg-surface px-3 py-1.5 text-sm font-medium text-ink transition-colors hover:border-border-strong hover:bg-surface-subtle sm:max-w-[240px]"
            >
              <span className="truncate">
                {activeTrip ? activeTrip.title : 'Select trip'}
              </span>
              <ChevronDown
                className={`h-3.5 w-3.5 shrink-0 text-ink-subtle transition-transform ${
                  menuOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {menuOpen && (
              <div
                role="menu"
                className="absolute right-0 mt-2 w-72 overflow-hidden rounded-xl border border-border bg-surface shadow-lg"
              >
                <div className="px-3.5 pt-3 pb-1.5 text-xs font-medium text-ink-subtle">
                  Your trips
                </div>

                <div className="max-h-60 overflow-y-auto px-1.5 pb-1.5">
                  {trips.length === 0 ? (
                    <div className="px-2.5 py-3 text-xs text-ink-subtle">
                      No trips yet. Create one below or load the sample.
                    </div>
                  ) : (
                    trips.map((trip) => {
                      const isCurrent = activeTrip?.id === trip.id;
                      return (
                        <button
                          key={trip.id}
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            onSwitchTrip(trip.id);
                            setMenuOpen(false);
                          }}
                          className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left transition-colors ${
                            isCurrent
                              ? 'bg-evergreen-soft text-evergreen'
                              : 'text-ink hover:bg-surface-subtle'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="truncate text-sm font-medium">
                              {trip.title}
                            </div>
                            <div className="truncate text-xs text-ink-subtle">
                              {formatDateRange(trip.startDate, trip.endDate)} · {trip.travelers.length} travelers
                            </div>
                          </div>
                          {isCurrent && <Check className="h-4 w-4 shrink-0" />}
                        </button>
                      );
                    })
                  )}
                </div>

                <div className="border-t border-border p-1.5">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      onCreateTrip();
                    }}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium text-evergreen transition-colors hover:bg-evergreen-soft"
                  >
                    <Plus className="h-4 w-4" />
                    New trip
                  </button>

                  {activeTrip && (
                    <>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setMenuOpen(false);
                          onEditTrip();
                        }}
                        className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-ink transition-colors hover:bg-surface-subtle"
                      >
                        <Pencil className="h-3.5 w-3.5 text-ink-subtle" />
                        Edit current trip
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setMenuOpen(false);
                          onManageTravelers();
                        }}
                        className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-ink transition-colors hover:bg-surface-subtle"
                      >
                        <Users className="h-3.5 w-3.5 text-ink-subtle" />
                        Manage travelers ({activeTrip.travelers.length})
                      </button>
                    </>
                  )}
                </div>

                <div className="border-t border-border p-1.5">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      onResetDemo();
                    }}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-ink-muted transition-colors hover:bg-surface-subtle hover:text-ink"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Reset to Lisbon sample
                  </button>
                  {activeTrip && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false);
                        onDeleteTrip();
                      }}
                      className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-terracotta transition-colors hover:bg-terracotta-soft"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete current trip
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile navigation"
        className="no-print fixed inset-x-0 bottom-0 z-30 h-[58px] border-t border-border bg-canvas/95 backdrop-blur-sm md:hidden"
      >
        <div className="mx-auto grid h-full max-w-lg grid-cols-4">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
                  isActive ? 'text-evergreen' : 'text-ink-subtle hover:text-ink'
                }`}
              >
                <Icon className="h-[18px] w-[18px]" strokeWidth={isActive ? 2.2 : 1.75} />
                <span className="whitespace-nowrap">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
