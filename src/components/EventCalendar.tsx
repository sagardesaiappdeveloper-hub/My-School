import { useMemo, useState } from 'react';
import { Cake, CalendarDays, ChevronLeft, ChevronRight, Eye, MessageCircle } from 'lucide-react';
import type { FamilyEvent, FriendContact } from '../types';
import {
  buildEventWhatsAppMessage,
  formatMarathiDate,
  getEventMeta,
  MARATHI_DAYS,
  MARATHI_MONTHS,
} from '../utils/eventMeta';
import { buildBirthdayWhatsAppUrl, formatBirthdayMarathi } from '../utils/pushNotifications';
import { sanitizeBirthDate } from '../utils/security';

interface EventCalendarProps {
  events: FamilyEvent[];
  friends?: FriendContact[];
  canViewPhones?: boolean;
  onPreviewCard: (event: FamilyEvent) => void;
}

export function EventCalendar({
  events,
  friends = [],
  canViewPhones = false,
  onPreviewCard,
}: EventCalendarProps) {
  const now = new Date();
  const [viewYear, setViewYear] = useState(now.getFullYear());
  const [viewMonth, setViewMonth] = useState(now.getMonth()); // 0..11
  const [selectedDay, setSelectedDay] = useState<number | null>(now.getDate());

  // Strictly show ONLY Admin-approved events in public calendar
  const approvedEvents = useMemo(
    () => events.filter((e) => e.approvalStatus === 'approved' && /^\d{4}-\d{2}-\d{2}$/.test(e.eventDate)),
    [events]
  );

  const monthEventsByDay = useMemo(() => {
    const map = new Map<number, FamilyEvent[]>();
    approvedEvents.forEach((e) => {
      const [y, m, d] = e.eventDate.split('-').map(Number);
      if (y === viewYear && m - 1 === viewMonth) {
        const list = map.get(d) || [];
        list.push(e);
        map.set(d, list);
      }
    });
    return map;
  }, [approvedEvents, viewYear, viewMonth]);

  const monthBirthdaysByDay = useMemo(() => {
    const map = new Map<number, FriendContact[]>();
    friends.forEach((f) => {
      if (f.approvalStatus !== 'approved') return;
      const clean = sanitizeBirthDate(f.birthDate);
      if (!clean) return;
      const [, mm, dd] = clean.split('-').map(Number);
      if (mm - 1 === viewMonth) {
        const list = map.get(dd) || [];
        list.push(f);
        map.set(dd, list);
      }
    });
    return map;
  }, [friends, viewMonth]);

  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const firstWeekday = new Date(viewYear, viewMonth, 1).getDay();

  const shiftMonth = (delta: number) => {
    const dt = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(dt.getFullYear());
    setViewMonth(dt.getMonth());
    setSelectedDay(null);
  };

  const dayEvents = selectedDay ? monthEventsByDay.get(selectedDay) || [] : [];
  const dayBirthdays = selectedDay ? monthBirthdaysByDay.get(selectedDay) || [] : [];
  const monthAllEvents = useMemo(
    () =>
      Array.from(monthEventsByDay.values())
        .flat()
        .sort((a, b) => a.eventDate.localeCompare(b.eventDate)),
    [monthEventsByDay]
  );
  const monthAllBirthdays = useMemo(
    () =>
      Array.from(monthBirthdaysByDay.entries())
        .sort((a, b) => a[0] - b[0])
        .flatMap(([, list]) => list),
    [monthBirthdaysByDay]
  );
  const hasDayItems = Boolean(selectedDay && (dayEvents.length > 0 || dayBirthdays.length > 0));
  const shownList = hasDayItems ? dayEvents : monthAllEvents;
  const shownBirthdays = hasDayItems ? dayBirthdays : monthAllBirthdays;

  return (
    <section id="calendar" className="border-t border-[#E5B84B]/15 bg-[#120822]">
      <div className="mx-auto max-w-6xl px-5 py-16 md:px-8">
        <div className="mb-8 flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div>
            <div className="flex items-center gap-2 text-[#F2CF73]">
              <CalendarDays className="h-5 w-5" />
              <span className="text-xs font-semibold tracking-wider">कौटुंबिक दिनदर्शिका</span>
            </div>
            <h2 className="mt-1 font-display text-3xl font-semibold text-[#FAF5E9] md:text-4xl">
              कार्यक्रमांचे कॅलेंडर
            </h2>
            <p className="mt-1.5 text-sm text-[#C7BBD6]">
              महिन्यानुसार सर्व मंजूर झालेले वाढदिवस, लग्न, पूजा व इतर कौटुंबिक कार्यक्रम येथे पहा.
            </p>
          </div>
          <div className="flex items-center gap-2 rounded-xl border border-[#E5B84B]/25 bg-[#1A0F30] p-1.5">
            <button
              type="button"
              onClick={() => shiftMonth(-1)}
              aria-label="मागील महिना"
              className="rounded-lg p-2 text-[#F2CF73] hover:bg-[#2B1A4D] cursor-pointer"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <span className="min-w-[140px] text-center font-display text-lg font-semibold text-[#FAF5E9]">
              {MARATHI_MONTHS[viewMonth]} {viewYear}
            </span>
            <button
              type="button"
              onClick={() => shiftMonth(1)}
              aria-label="पुढील महिना"
              className="rounded-lg p-2 text-[#F2CF73] hover:bg-[#2B1A4D] cursor-pointer"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.2fr_0.8fr]">
          {/* Calendar Grid */}
          <div className="rounded-2xl border border-[#E5B84B]/20 bg-[#1A0F30] p-4 sm:p-5">
            <div className="mb-3 grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-[#F2CF73]">
              {MARATHI_DAYS.map((day) => (
                <div key={day} className="truncate py-1">
                  {day.slice(0, 3)}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1.5">
              {Array.from({ length: firstWeekday }).map((_, i) => (
                <div key={`pad-${i}`} className="aspect-square" />
              ))}
              {Array.from({ length: daysInMonth }).map((_, idx) => {
                const dayNum = idx + 1;
                const list = monthEventsByDay.get(dayNum) || [];
                const bdays = monthBirthdaysByDay.get(dayNum) || [];
                const hasItems = list.length > 0 || bdays.length > 0;
                const isToday =
                  dayNum === now.getDate() &&
                  viewMonth === now.getMonth() &&
                  viewYear === now.getFullYear();
                const isSelected = selectedDay === dayNum;
                return (
                  <button
                    key={dayNum}
                    type="button"
                    onClick={() => setSelectedDay(dayNum)}
                    className={`flex aspect-square flex-col items-center justify-center rounded-xl border text-sm font-medium transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-[#E5B84B] bg-[#E5B84B] text-[#140924] font-bold'
                        : isToday
                          ? 'border-[#E5B84B]/60 bg-[#2B1A4D] text-[#F7E19C]'
                          : hasItems
                            ? 'border-[#E5B84B]/30 bg-[#140924] text-[#FAF5E9] hover:bg-[#2B1A4D]'
                            : 'border-transparent text-[#C7BBD6] hover:bg-[#140924]'
                    }`}
                  >
                    <span className="tabular-nums">{dayNum}</span>
                    {hasItems && (
                      <div className="mt-1 flex items-center gap-0.5">
                        {list.slice(0, 2).map((ev) => (
                          <span
                            key={ev.id}
                            style={{ backgroundColor: isSelected ? '#140924' : getEventMeta(ev.eventType).dotColor }}
                            className="h-1.5 w-1.5 rounded-full"
                          />
                        ))}
                        {bdays.slice(0, 2).map((fr) => (
                          <span
                            key={fr.id}
                            style={{ backgroundColor: isSelected ? '#831843' : '#F472B6' }}
                            className="h-1.5 w-1.5 rounded-full"
                          />
                        ))}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Month / Selected Day Event & Birthday Cards */}
          <div className="space-y-3 rounded-2xl border border-[#E5B84B]/20 bg-[#1A0F30] p-5">
            <h3 className="font-display text-xl font-semibold text-[#F7E19C]">
              {hasDayItems
                ? `${selectedDay} ${MARATHI_MONTHS[viewMonth]} चे कार्यक्रम व वाढदिवस`
                : `${MARATHI_MONTHS[viewMonth]} महिना (${monthAllEvents.length + monthAllBirthdays.length})`}
            </h3>

            {shownList.length === 0 && shownBirthdays.length === 0 ? (
              <p className="py-10 text-center text-sm text-[#9B8CB3]">
                या महिन्यात कोणतेही मंजूर कार्यक्रम किंवा वाढदिवस नोंदवलेले नाहीत.
              </p>
            ) : (
              <div className="max-h-80 space-y-3 overflow-y-auto pr-1">
                {shownBirthdays.map((fr) => {
                  const bdayWa = buildBirthdayWhatsAppUrl(fr, canViewPhones && !fr.hideMyPhone);
                  return (
                    <div
                      key={`bday-${fr.id}`}
                      className="rounded-xl border border-pink-400/35 bg-pink-950/25 p-3.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1 rounded-md border border-pink-400/40 bg-pink-950/50 px-2 py-0.5 text-[11px] font-medium text-pink-200">
                          <Cake className="h-3 w-3" /> मित्राचा वाढदिवस
                        </span>
                        <span className="text-xs font-semibold text-pink-200">
                          {formatBirthdayMarathi(fr.birthDate)}
                        </span>
                      </div>
                      <p className="mt-2 font-display text-base font-semibold text-[#FAF5E9]">
                        {fr.name}
                      </p>
                      {(fr.village || fr.currentLocation) && (
                        <p className="text-xs text-[#C7BBD6]">
                          {[fr.village, fr.currentLocation].filter(Boolean).join(' · ')}
                        </p>
                      )}
                      <div className="mt-3">
                        <a
                          href={bdayWa}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/35 bg-emerald-950/35 px-3 py-1.5 text-xs font-medium text-emerald-300 hover:bg-emerald-900/45"
                        >
                          <MessageCircle className="h-3.5 w-3.5" />
                          वाढदिवसाच्या शुभेच्छा
                        </a>
                      </div>
                    </div>
                  );
                })}
                {shownList.map((ev) => {
                  const meta = getEventMeta(ev.eventType);
                  const waUrl = `https://wa.me/?text=${encodeURIComponent(buildEventWhatsAppMessage(ev))}`;
                  return (
                    <div
                      key={ev.id}
                      className="rounded-xl border border-[#E5B84B]/20 bg-[#140924] p-3.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className={`rounded-md border px-2 py-0.5 text-[11px] font-medium ${meta.badgeClass}`}>
                          {meta.labelMr}
                        </span>
                        <span className="text-xs font-semibold text-[#F2CF73]">
                          {formatMarathiDate(ev.eventDate)}
                        </span>
                      </div>
                      <p className="mt-2 font-display text-base font-semibold text-[#FAF5E9]">
                        {ev.honoreeName || ev.cardTitle || meta.labelMr}
                      </p>
                      <p className="text-xs text-[#C7BBD6]">
                        {ev.hostName}
                        {ev.venue ? ` · ${ev.venue}` : ''}
                      </p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => onPreviewCard(ev)}
                          className="flex items-center gap-1 rounded-lg border border-[#E5B84B]/35 px-3 py-1.5 text-xs font-medium text-[#F2CF73] hover:bg-[#E5B84B]/10 cursor-pointer"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          पत्रिका पहा
                        </button>
                        <a
                          href={waUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center gap-1 rounded-lg border border-emerald-500/35 bg-emerald-950/35 px-3 py-1.5 text-xs font-medium text-emerald-300 hover:bg-emerald-900/45"
                        >
                          <MessageCircle className="h-3.5 w-3.5" />
                          WhatsApp
                        </a>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
