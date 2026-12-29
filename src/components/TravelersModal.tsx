import { useEffect, useState } from 'react';
import { AlertCircle, Check, Pencil, Plus, Trash2, X } from 'lucide-react';
import { type Trip } from '@/src/types/trip';
import { getExpensesReferencingTraveler, formatMinor } from '@/src/lib/money';

interface TravelersModalProps {
  open: boolean;
  trip: Trip;
  onClose: () => void;
  onAddTraveler: (name: string) => void;
  onRenameTraveler: (travelerId: string, name: string) => void;
  onRemoveTraveler: (travelerId: string) => void;
  onJumpToExpenses: () => void;
}

export function TravelersModal({
  open,
  trip,
  onClose,
  onAddTraveler,
  onRenameTraveler,
  onRemoveTraveler,
  onJumpToExpenses,
}: TravelersModalProps) {
  const [newName, setNewName] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setNewName('');
    setEditingId(null);
    setEditingName('');
    setErrorMsg(null);
  }, [open, trip.id]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) {
      setErrorMsg('Enter a traveler name before adding.');
      return;
    }
    if (trip.travelers.length >= 8) {
      setErrorMsg('A trip can have at most 8 travelers.');
      return;
    }
    if (trip.travelers.some((t) => t.name.toLowerCase() === trimmed.toLowerCase())) {
      setErrorMsg('A traveler with that name is already on this trip.');
      return;
    }
    onAddTraveler(trimmed);
    setNewName('');
    setErrorMsg(null);
  };

  const handleSaveRename = (travelerId: string) => {
    const trimmed = editingName.trim();
    if (!trimmed) {
      setErrorMsg('Traveler name cannot be empty.');
      return;
    }
    if (
      trip.travelers.some(
        (t) => t.id !== travelerId && t.name.toLowerCase() === trimmed.toLowerCase()
      )
    ) {
      setErrorMsg('Another traveler already uses that name.');
      return;
    }
    onRenameTraveler(travelerId, trimmed);
    setEditingId(null);
    setEditingName('');
    setErrorMsg(null);
  };

  const handleRemove = (travelerId: string, name: string) => {
    if (trip.travelers.length <= 2) {
      setErrorMsg('Trips require at least 2 travelers.');
      return;
    }
    const referencing = getExpensesReferencingTraveler(trip.expenses, travelerId);
    if (referencing.length > 0) {
      const sampleList = referencing
        .slice(0, 3)
        .map((e) => `“${e.description}” (${formatMinor(e.amountMinor, trip.currency)})`)
        .join(', ');
      const suffix = referencing.length > 3 ? ` and ${referencing.length - 3} more` : '';
      setErrorMsg(
        `Cannot remove ${name} because they are referenced in ${referencing.length} ${
          referencing.length === 1 ? 'expense' : 'expenses'
        }: ${sampleList}${suffix}. Edit or delete those expenses first.`
      );
      return;
    }
    onRemoveTraveler(travelerId);
    setErrorMsg(null);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1b201e]/45 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="travelers-modal-title"
      onClick={onClose}
    >
      <div
        className="flex max-h-[88vh] w-full max-w-lg flex-col overflow-hidden rounded-xl border border-border bg-surface shadow-lg"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-border px-6 py-4">
          <div>
            <h2
              id="travelers-modal-title"
              className="font-display text-xl font-semibold text-ink"
            >
              Manage travelers
            </h2>
            <p className="mt-0.5 text-xs text-ink-subtle tabular-nums">
              {trip.travelers.length} of 8 travelers · Minimum 2 required
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-md p-1.5 text-ink-subtle transition-colors hover:bg-surface-subtle hover:text-ink"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="overflow-y-auto px-6 py-5">
          {errorMsg && (
            <div
              role="alert"
              className="mb-4 flex items-start gap-2.5 rounded-lg border border-terracotta-border bg-terracotta-soft px-3.5 py-2.5 text-xs leading-relaxed text-[#7c341f]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-terracotta" />
              <div className="flex-1">
                <p>{errorMsg}</p>
                {errorMsg.includes('expense') && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onJumpToExpenses();
                    }}
                    className="mt-1.5 font-medium underline underline-offset-2 hover:text-ink"
                  >
                    Go to Expenses to update them
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Add traveler form */}
          <form onSubmit={handleAdd} className="mb-5 flex gap-2">
            <input
              type="text"
              aria-label="New traveler name"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              disabled={trip.travelers.length >= 8}
              placeholder={
                trip.travelers.length >= 8
                  ? 'Maximum 8 travelers reached'
                  : 'Add traveler name…'
              }
              className="w-full rounded-lg border border-border bg-canvas px-3 py-2 text-sm text-ink transition-colors focus:border-evergreen focus:bg-surface disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={trip.travelers.length >= 8}
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-evergreen px-3.5 py-2 text-sm font-medium text-white transition-colors hover:bg-evergreen-hover disabled:opacity-40"
            >
              <Plus className="h-4 w-4" />
              Add
            </button>
          </form>

          {/* Traveler roster */}
          <ul className="divide-y divide-border rounded-lg border border-border bg-surface">
            {trip.travelers.map((t, index) => {
              const refCount = getExpensesReferencingTraveler(trip.expenses, t.id).length;
              const isEditing = editingId === t.id;

              return (
                <li key={t.id} className="flex items-center justify-between gap-3 px-3.5 py-3">
                  {isEditing ? (
                    <div className="flex flex-1 items-center gap-2">
                      <input
                        type="text"
                        aria-label={`Rename ${t.name}`}
                        value={editingName}
                        onChange={(e) => setEditingName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleSaveRename(t.id);
                          } else if (e.key === 'Escape') {
                            setEditingId(null);
                          }
                        }}
                        autoFocus
                        className="w-full rounded-md border border-evergreen bg-canvas px-2.5 py-1 text-sm text-ink"
                      />
                      <button
                        type="button"
                        onClick={() => handleSaveRename(t.id)}
                        aria-label="Save name"
                        className="rounded-md bg-evergreen p-1.5 text-white hover:bg-evergreen-hover"
                      >
                        <Check className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        aria-label="Cancel rename"
                        className="rounded-md p-1.5 text-ink-subtle hover:bg-surface-subtle hover:text-ink"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium text-ink">
                          {t.name}
                        </div>
                        <div className="mt-0.5 text-xs text-ink-subtle tabular-nums">
                          Split order #{index + 1} ·{' '}
                          {refCount === 0
                            ? 'No linked expenses'
                            : `${refCount} ${refCount === 1 ? 'expense' : 'expenses'}`}
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(t.id);
                            setEditingName(t.name);
                            setErrorMsg(null);
                          }}
                          aria-label={`Rename ${t.name}`}
                          className="rounded-md p-1.5 text-ink-subtle transition-colors hover:bg-surface-subtle hover:text-ink"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemove(t.id, t.name)}
                          aria-label={`Remove ${t.name}`}
                          className="rounded-md p-1.5 text-ink-subtle transition-colors hover:bg-terracotta-soft hover:text-terracotta"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </>
                  )}
                </li>
              );
            })}
          </ul>

          <p className="mt-4 text-xs leading-relaxed text-ink-subtle">
            Roster order determines how odd minor-unit remainders (such as €0.01) are distributed on equal splits so totals always stay exact.
          </p>
        </div>

        <div className="flex justify-end border-t border-border px-6 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="whitespace-nowrap rounded-lg border border-border bg-surface px-4 py-2 text-sm font-medium text-ink transition-colors hover:bg-surface-subtle"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
