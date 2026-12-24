import { useMemo, useState } from 'react';
import { Bell, Eye, X } from 'lucide-react';
import type { FamilyEvent } from '../types';
import { daysUntilEvent, formatMarathiDate, getEventMeta } from '../utils/eventMeta';

interface EventRemindersBannerProps {
  events: FamilyEvent[];
  onPreviewCard: (event: FamilyEvent) => void;
  onNotify: (msg: string) => void;
}

export function EventRemindersBanner({
  events,
  onPreviewCard,
  onNotify,
}: EventRemindersBannerProps) {
  const [dismissed, setDismissed] = useState(false);

  const upcoming = useMemo(() => {
    return events
      .filter((e) => e.approvalStatus === 'approved')
      .map((e) => ({ event: e, daysLeft: daysUntilEvent(e.eventDate) }))
      .filter((x): x is { event: FamilyEvent; daysLeft: number } => x.daysLeft !== null && x.daysLeft >= 0 && x.daysLeft <= 14)
      .sort((a, b) => a.daysLeft - b.daysLeft);
  }, [events]);

  if (dismissed || upcoming.length === 0) return null;

  const enableBrowserAlert = async () => {
    if (typeof Notification === 'undefined') {
      onNotify('या ब्राउझरमध्ये नोटिफिकेशन सुविधा उपलब्ध नाही.');
      return;
    }
    try {
      const perm = await Notification.requestPermission();
      if (perm === 'granted') {
        const first = upcoming[0];
        const when = first.daysLeft === 0 ? 'आज' : first.daysLeft === 1 ? 'उद्या' : `${first.daysLeft} दिवसांनी`;
        new Notification(`Magic Moment आठवण: ${when}`, {
          body: `${first.event.honoreeName || getEventMeta(first.event.eventType).labelMr} — ${first.event.hostName}`,
        });
        onNotify('कार्यक्रमाच्या आठवणी (Reminders) सुरू केल्या गेल्या!');
      } else {
        onNotify('ब्राउझर नोटिफिकेशन परवानगी दिली गेली नाही.');
      }
    } catch {
      onNotify('नोटिफिकेशन सुरू करताना अडचण आली.');
    }
  };

  return (
    <section className="border-b border-[#E5B84B]/25 bg-gradient-to-r from-[#241345] via-[#1C0E36] to-[#241345]">
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-5 py-3.5 md:flex-row md:items-center md:justify-between md:px-8">
        <div className="flex flex-1 items-start gap-3">
          <div className="mt-0.5 rounded-lg bg-[#E5B84B]/20 p-2 text-[#F2CF73]">
            <Bell className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[#F7E19C]">
              आगामी कार्यक्रमांची आठवण ({upcoming.length})
            </p>
            <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#E5DBF2]">
              {upcoming.slice(0, 3).map(({ event, daysLeft }) => {
                const when =
                  daysLeft === 0
                    ? 'आज!'
                    : daysLeft === 1
                      ? 'उद्या'
                      : `${daysLeft} दिवसांनी`;
                return (
                  <button
                    key={event.id}
                    type="button"
                    onClick={() => onPreviewCard(event)}
                    className="inline-flex items-center gap-1.5 text-left hover:text-[#F2CF73] cursor-pointer"
                  >
                    <strong className="text-[#F2CF73]">{when}</strong>
                    <span>
                      {getEventMeta(event.eventType).labelMr}: {event.honoreeName || event.hostName} ({formatMarathiDate(event.eventDate)})
                    </span>
                    <Eye className="h-3 w-3 opacity-70" />
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void enableBrowserAlert()}
            className="rounded-lg border border-[#E5B84B]/40 px-3 py-1.5 text-[11px] font-medium text-[#F2CF73] hover:bg-[#E5B84B]/10 cursor-pointer whitespace-nowrap"
          >
            आठवण अलर्ट सुरू करा
          </button>
          <button
            type="button"
            onClick={() => setDismissed(true)}
            aria-label="बंद करा"
            className="rounded-lg p-1.5 text-[#9B8CB3] hover:text-[#FAF5E9] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    </section>
  );
}
