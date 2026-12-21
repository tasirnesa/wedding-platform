import { Clock, MessageSquare, X } from 'lucide-react';
import type { SupportedLocale } from '@wedora/shared';
import { formatCalendarDateTime, type CalendarMode } from '../../../lib/ethiopian-calendar';
import type { GuestRecord, RsvpHistoryRecord } from '../types/dashboard';

interface RsvpHistoryDrawerProps {
  guest: GuestRecord | null;
  history: RsvpHistoryRecord[];
  locale: SupportedLocale;
  calendar: CalendarMode;
  timeZone: string;
  onClose: () => void;
  labels: Record<string, string>;
}

export function RsvpHistoryDrawer({
  guest,
  history,
  locale,
  calendar,
  timeZone,
  onClose,
  labels,
}: RsvpHistoryDrawerProps) {
  if (!guest) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/40"
      role="dialog"
      aria-modal="true"
    >
      <div className="flex h-full w-full max-w-md flex-col bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-stone-200 px-5 py-4">
          <div>
            <h2 className="font-serif text-xl font-semibold text-stone-900">
              {labels.rsvpHistory}
            </h2>
            <p className="text-xs text-stone-500">{guest.full_name}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close history"
            className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {history.length === 0 ? (
            <div className="rounded-xl border border-dashed border-stone-200 p-6 text-center text-xs text-stone-500">
              {labels.noRsvpHistory}
            </div>
          ) : (
            <ol className="relative space-y-4 border-l border-purple-200 pl-4">
              {history.map((entry) => (
                <li key={entry.id} className="relative">
                  <span className="absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full bg-purple-700 ring-4 ring-white" />
                  <div className="rounded-xl border border-stone-200/80 bg-stone-50/70 p-3 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold capitalize text-stone-900">
                        {entry.previous_status
                          ? `${entry.previous_status} → ${entry.new_status}`
                          : entry.new_status}
                      </span>
                      <span className="rounded-full bg-purple-100 px-2 py-0.5 text-[11px] font-semibold text-purple-800">
                        {entry.new_party_size} {labels.seats}
                      </span>
                    </div>
                    <div className="mt-1 flex items-center gap-1 text-[11px] text-stone-500">
                      <Clock className="h-3 w-3" />
                      {formatCalendarDateTime(entry.responded_at, calendar, locale, timeZone)}
                    </div>
                    {entry.guest_message && (
                      <div className="mt-2 flex items-start gap-1.5 rounded-lg bg-white p-2 text-stone-700">
                        <MessageSquare className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                        <span>“{entry.guest_message}”</span>
                      </div>
                    )}
                  </div>
                </li>
              ))}
            </ol>
          )}
        </div>
      </div>
    </div>
  );
}
