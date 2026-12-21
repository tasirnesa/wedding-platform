import { useState, type FormEvent } from 'react';
import { Plus, X } from 'lucide-react';
import type { SupportedLocale } from '@wedora/shared';
import type {
  GuestCategory,
  GuestGroupRecord,
  GuestRecord,
  WeddingEventRecord,
} from '../types/dashboard';

export interface GuestFormSubmission {
  full_name: string;
  phone: string | null;
  email: string | null;
  group_id: string | null;
  guest_category: GuestCategory;
  max_party_size: number;
  notes: string | null;
  event_ids: string[];
}

interface GuestFormDrawerProps {
  open: boolean;
  editingGuest: GuestRecord | null;
  initialMaxPartySize: number;
  initialEventIds: string[];
  groups: GuestGroupRecord[];
  events: WeddingEventRecord[];
  locale: SupportedLocale;
  onCreateGroup: (name: string) => GuestGroupRecord;
  onSubmit: (values: GuestFormSubmission) => void;
  onClose: () => void;
  labels: Record<string, string>;
}

const CATEGORIES: GuestCategory[] = [
  'Bride Family',
  'Groom Family',
  'Friends',
  'Colleagues',
  'VIP',
];

export function GuestFormDrawer({
  open,
  editingGuest,
  initialMaxPartySize,
  initialEventIds,
  groups,
  events,
  locale,
  onCreateGroup,
  onSubmit,
  onClose,
  labels,
}: GuestFormDrawerProps) {
  const [fullName, setFullName] = useState(editingGuest?.full_name ?? '');
  const [phone, setPhone] = useState(editingGuest?.phone ?? '+251');
  const [email, setEmail] = useState(editingGuest?.email ?? '');
  const [groupId, setGroupId] = useState<string>(editingGuest?.group_id ?? '');
  const [category, setCategory] = useState<GuestCategory>(
    editingGuest?.guest_category ?? 'Friends',
  );
  const [maxPartySize, setMaxPartySize] = useState<number>(initialMaxPartySize || 1);
  const [notes, setNotes] = useState(editingGuest?.notes ?? '');
  const [selectedEventIds, setSelectedEventIds] = useState<string[]>(initialEventIds);
  const [inlineGroupName, setInlineGroupName] = useState('');
  const [showNewGroup, setShowNewGroup] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  function toggleEvent(eventId: string) {
    setSelectedEventIds((current) =>
      current.includes(eventId) ? current.filter((id) => id !== eventId) : [...current, eventId],
    );
  }

  function handleInlineGroupCreate() {
    const trimmed = inlineGroupName.trim();
    if (!trimmed) return;
    const created = onCreateGroup(trimmed);
    setGroupId(created.id);
    setInlineGroupName('');
    setShowNewGroup(false);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleanedName = fullName.trim();
    const rawPhone = phone.trim();
    const cleanedPhone = rawPhone === '+251' || rawPhone === '' ? null : rawPhone;
    const cleanedEmail = email.trim() || null;

    if (!cleanedName) {
      setError(labels.guestNameRequired);
      return;
    }
    if (!cleanedPhone && !cleanedEmail) {
      setError(labels.guestContactRequired);
      return;
    }

    onSubmit({
      full_name: cleanedName,
      phone: cleanedPhone,
      email: cleanedEmail,
      group_id: groupId || null,
      guest_category: category,
      max_party_size: Math.max(1, Math.min(20, maxPartySize)),
      notes: notes.trim() || null,
      event_ids: selectedEventIds,
    });
  }

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/40"
      role="dialog"
      aria-modal="true"
    >
      <div className="flex h-full w-full max-w-md flex-col bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-stone-200 px-5 py-4">
          <h2 className="font-serif text-xl font-semibold text-stone-900">
            {editingGuest ? labels.editGuestTitle : labels.addGuestTitle}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 space-y-4 overflow-y-auto p-5">
          {error && (
            <div
              role="alert"
              className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800"
            >
              {error}
            </div>
          )}

          <div>
            <label htmlFor="guest-full-name" className="block text-xs font-semibold text-stone-700">
              {labels.fullName} *
            </label>
            <input
              id="guest-full-name"
              value={fullName}
              onChange={(e) => {
                setFullName(e.target.value);
                setError(null);
              }}
              placeholder="Abebe Bikila"
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="guest-phone" className="block text-xs font-semibold text-stone-700">
                {labels.phone}
              </label>
              <input
                id="guest-phone"
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value);
                  setError(null);
                }}
                placeholder="+251911223344"
                className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="guest-email" className="block text-xs font-semibold text-stone-700">
                {labels.email}
              </label>
              <input
                id="guest-email"
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setError(null);
                }}
                placeholder="guest@example.et"
                className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label htmlFor="guest-group" className="block text-xs font-semibold text-stone-700">
                {labels.group}
              </label>
              <button
                type="button"
                onClick={() => setShowNewGroup((s) => !s)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-purple-700 hover:text-purple-900"
              >
                <Plus className="h-3 w-3" />
                {labels.newGroup}
              </button>
            </div>
            <select
              id="guest-group"
              value={groupId}
              onChange={(e) => setGroupId(e.target.value)}
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
            >
              <option value="">{labels.noGroup}</option>
              {groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>

            {showNewGroup && (
              <div className="mt-2 flex gap-2">
                <input
                  value={inlineGroupName}
                  onChange={(e) => setInlineGroupName(e.target.value)}
                  placeholder={labels.newGroupPlaceholder}
                  aria-label={labels.newGroupPlaceholder}
                  className="flex-1 rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs"
                />
                <button
                  type="button"
                  onClick={handleInlineGroupCreate}
                  className="rounded-lg bg-purple-800 px-3 py-1.5 text-xs font-semibold text-white"
                >
                  {labels.add}
                </button>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="guest-category"
                className="block text-xs font-semibold text-stone-700"
              >
                {labels.category}
              </label>
              <select
                id="guest-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as GuestCategory)}
                className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label
                htmlFor="guest-max-party"
                className="block text-xs font-semibold text-stone-700"
              >
                {labels.maxPartySize}
              </label>
              <input
                id="guest-max-party"
                type="number"
                min={1}
                max={20}
                value={maxPartySize}
                onChange={(e) => setMaxPartySize(Number(e.target.value) || 1)}
                className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <div className="block text-xs font-semibold text-stone-700">
              {labels.eventVisibility}
            </div>
            <div className="mt-1.5 space-y-2 rounded-xl border border-stone-200 bg-stone-50/70 p-3">
              {events.map((ev) => (
                <label key={ev.id} className="flex items-center gap-2 text-xs text-stone-800">
                  <input
                    type="checkbox"
                    checked={selectedEventIds.includes(ev.id)}
                    onChange={() => toggleEvent(ev.id)}
                    className="rounded border-stone-300 text-purple-800"
                  />
                  <span>{locale === 'am' ? ev.event_name_am : ev.event_name}</span>
                </label>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="guest-notes" className="block text-xs font-semibold text-stone-700">
              {labels.notes}
            </label>
            <textarea
              id="guest-notes"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="flex justify-end gap-2 border-t border-stone-100 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-stone-200 px-4 py-2 text-sm font-semibold text-stone-700 hover:bg-stone-50"
            >
              {labels.cancel}
            </button>
            <button
              type="submit"
              className="rounded-xl bg-purple-900 px-4 py-2 text-sm font-semibold text-white hover:bg-purple-950"
            >
              {editingGuest ? labels.saveChanges : labels.addGuestBtn}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
