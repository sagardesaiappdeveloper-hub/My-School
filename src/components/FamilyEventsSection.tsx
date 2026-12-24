import { useMemo, useState } from 'react';
import {
  CalendarPlus,
  CheckCircle2,
  Clock,
  Eye,
  MessageCircle,
  Pencil,
  Trash2,
  Users,
  XCircle,
} from 'lucide-react';
import type { FamilyEvent } from '../types';
import {
  buildEventWhatsAppMessage,
  formatMarathiDate,
  getEventMeta,
} from '../utils/eventMeta';

interface FamilyEventsSectionProps {
  events: FamilyEvent[];
  currentUid: string;
  isAdmin: boolean;
  isBlocked: boolean;
  canPost: boolean;
  onAddEvent: () => void;
  onEditEvent: (event: FamilyEvent) => void;
  onDeleteEvent: (event: FamilyEvent) => void;
  onPreviewCard: (event: FamilyEvent) => void;
  onOpenGuestList: (event: FamilyEvent) => void;
}

export function FamilyEventsSection({
  events,
  currentUid,
  isAdmin,
  isBlocked,
  canPost,
  onAddEvent,
  onEditEvent,
  onDeleteEvent,
  onPreviewCard,
  onOpenGuestList,
}: FamilyEventsSectionProps) {
  const [tab, setTab] = useState<'approved' | 'mine'>('approved');

  const approvedEvents = useMemo(
    () =>
      events
        .filter((e) => e.approvalStatus === 'approved')
        .sort((a, b) => (a.eventDate || '9999').localeCompare(b.eventDate || '9999')),
    [events]
  );

  const myEvents = useMemo(
    () =>
      events
        .filter((e) => e.ownerUid === currentUid)
        .sort((a, b) => b.createdAt - a.createdAt),
    [events, currentUid]
  );

  const shown = tab === 'approved' ? approvedEvents : myEvents;
  const allowAdd = isAdmin || (!isBlocked && canPost);

  return (
    <section id="events" className="border-t border-[#E5B84B]/15 bg-[#150B27]">
      <div className="mx-auto max-w-6xl px-5 py-16 md:px-8">
        <div className="mb-8 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <h2 className="font-display text-3xl font-semibold text-[#FAF5E9] md:text-4xl">
              कौटुंबिक कार्यक्रम व डिजिटल निमंत्रण पत्रिका
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#C7BBD6] md:text-base">
              वाढदिवस, लग्न समारंभ, पूजा, वास्तुशांती, नामकरण, मुंज किंवा इतर कौटुंबिक कार्यक्रमाची माहिती भरा, आकर्षक मराठी निमंत्रण पत्रिका तयार करा आणि मंजुरीनंतर WhatsApp वर शेअर करा.
            </p>
          </div>
          {allowAdd ? (
            <button
              type="button"
              onClick={onAddEvent}
              className="gold-button flex min-h-[48px] items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            >
              <CalendarPlus className="h-5 w-5" />
              नवीन कार्यक्रम जोडा
            </button>
          ) : (
            <p className="rounded-xl border border-rose-500/35 bg-rose-950/35 px-4 py-2.5 text-xs text-rose-200">
              {isBlocked
                ? 'अ‍ॅडमिनने तुमचे खाते ब्लॉक केले आहे. तुम्ही नवीन कार्यक्रम जोडू शकत नाही.'
                : 'अ‍ॅडमिनने तुमच्यासाठी नवीन पोस्ट करण्याची परवानगी तात्पुरती बंद केली आहे.'}
            </p>
          )}
        </div>

        {/* Tabs */}
        <div className="mb-6 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setTab('approved')}
            className={`min-h-[42px] rounded-xl px-4 py-2 text-sm font-semibold transition-colors cursor-pointer ${
              tab === 'approved'
                ? 'bg-[#E5B84B] text-[#140924]'
                : 'border border-[#E5B84B]/25 bg-[#1A0F30] text-[#C7BBD6] hover:text-[#FAF5E9]'
            }`}
          >
            मंजूर कार्यक्रम ({approvedEvents.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('mine')}
            className={`min-h-[42px] rounded-xl px-4 py-2 text-sm font-semibold transition-colors cursor-pointer ${
              tab === 'mine'
                ? 'bg-[#E5B84B] text-[#140924]'
                : 'border border-[#E5B84B]/25 bg-[#1A0F30] text-[#C7BBD6] hover:text-[#FAF5E9]'
            }`}
          >
            माझे कार्यक्रम ({myEvents.length})
          </button>
        </div>

        {shown.length === 0 ? (
          <div className="rounded-2xl border border-[#E5B84B]/20 bg-[#1A0F30]/60 px-6 py-14 text-center">
            <p className="text-base text-[#C7BBD6]">
              {tab === 'approved'
                ? 'सध्या कोणताही मंजूर कार्यक्रम प्रकाशित नाही.'
                : 'तुम्ही अद्याप कोणताही कार्यक्रम जोडलेला नाही.'}
            </p>
            {allowAdd && (
              <button
                type="button"
                onClick={onAddEvent}
                className="gold-button mt-4 inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold cursor-pointer"
              >
                <CalendarPlus className="h-4 w-4" />
                पहिला कार्यक्रम जोडा
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {shown.map((ev) => {
              const meta = getEventMeta(ev.eventType);
              const isOwner = ev.ownerUid === currentUid;
              const canManagePrivate = isAdmin || isOwner;
              const isApproved = ev.approvalStatus === 'approved';
              const waUrl = `https://wa.me/?text=${encodeURIComponent(buildEventWhatsAppMessage(ev))}`;

              return (
                <article
                  key={ev.id}
                  className="flex flex-col justify-between rounded-2xl border border-[#E5B84B]/25 bg-[#1A0F30] p-5 shadow-lg transition-colors hover:border-[#E5B84B]/50"
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className={`rounded-md border px-2.5 py-0.5 text-xs font-medium ${meta.badgeClass}`}>
                        {meta.labelMr}
                      </span>
                      {ev.approvalStatus === 'approved' ? (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-300">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          मंजूर
                        </span>
                      ) : ev.approvalStatus === 'rejected' ? (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-rose-300">
                          <XCircle className="h-3.5 w-3.5" />
                          नाकारले
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-300">
                          <Clock className="h-3.5 w-3.5" />
                          मंजुरी प्रलंबित
                        </span>
                      )}
                    </div>

                    <h3 className="mt-3 font-display text-xl font-semibold text-[#FAF5E9]">
                      {ev.honoreeName || ev.cardTitle || meta.labelMr}
                    </h3>
                    <p className="mt-1 text-sm text-[#F2CF73]">{ev.hostName}</p>

                    <div className="mt-3 space-y-1 text-xs text-[#C7BBD6]">
                      <p>
                        📅 {formatMarathiDate(ev.eventDate)}
                        {ev.eventDay ? ` (${ev.eventDay})` : ''}
                      </p>
                      {ev.eventTime && <p>⏰ {ev.eventTime}</p>}
                      {ev.venue && <p>📍 {ev.venue}</p>}
                    </div>

                    {ev.approvalStatus === 'rejected' && ev.rejectionReason && (
                      <div className="mt-3 rounded-lg border border-rose-500/35 bg-rose-950/35 px-3 py-2 text-xs text-rose-200">
                        <strong>नाकारण्याचे कारण:</strong> {ev.rejectionReason}
                      </div>
                    )}
                  </div>

                  <div className="mt-5 space-y-2 border-t border-[#E5B84B]/15 pt-4">
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => onPreviewCard(ev)}
                        className="gold-button flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold cursor-pointer"
                      >
                        <Eye className="h-4 w-4" />
                        पत्रिका पहा
                      </button>
                      {isApproved && (
                        <a
                          href={waUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-emerald-500/45 bg-emerald-950/40 px-3 py-2 text-xs font-semibold text-emerald-300 hover:bg-emerald-900/50"
                        >
                          <MessageCircle className="h-4 w-4" />
                          WhatsApp
                        </a>
                      )}
                    </div>

                    {canManagePrivate && (
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => onOpenGuestList(ev)}
                          className="flex items-center gap-1 rounded-lg border border-[#E5B84B]/25 bg-[#140924] px-2.5 py-1.5 text-xs text-[#F2CF73] hover:bg-[#2B1A4D] cursor-pointer"
                        >
                          <Users className="h-3.5 w-3.5" />
                          निमंत्रित यादी ({ev.guestCount || 0})
                        </button>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onEditEvent(ev)}
                            aria-label="दुरुस्त करा"
                            className="rounded-lg p-1.5 text-[#C7BBD6] hover:bg-[#2B1A4D] hover:text-[#FAF5E9] cursor-pointer"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteEvent(ev)}
                            aria-label="हटवा"
                            className="rounded-lg p-1.5 text-[#C7BBD6] hover:bg-rose-950/50 hover:text-rose-300 cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
