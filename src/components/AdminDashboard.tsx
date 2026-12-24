import { useMemo, useState } from 'react';
import {
  Ban,
  CalendarClock,
  Check,
  Eye,
  FileSpreadsheet,
  Pencil,
  Search,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import type { FamilyEvent, MemberProfile } from '../types';
import { daysUntilEvent, formatMarathiDate, getEventMeta } from '../utils/eventMeta';

interface AdminDashboardProps {
  members: MemberProfile[];
  events: FamilyEvent[];
  onToggleBlockMember: (member: MemberProfile) => void;
  onToggleCanPostMember: (member: MemberProfile) => void;
  onApproveEvent: (event: FamilyEvent) => void;
  onRejectEvent: (event: FamilyEvent, reason: string) => void;
  onEditEvent: (event: FamilyEvent) => void;
  onPreviewEvent: (event: FamilyEvent) => void;
  onOpenGuestList: (event: FamilyEvent) => void;
}

type DashTab = 'events' | 'members' | 'guests';

export function AdminDashboard({
  members,
  events,
  onToggleBlockMember,
  onToggleCanPostMember,
  onApproveEvent,
  onRejectEvent,
  onEditEvent,
  onPreviewEvent,
  onOpenGuestList,
}: AdminDashboardProps) {
  const [tab, setTab] = useState<DashTab>('events');
  const [search, setSearch] = useState('');
  const [eventFilter, setEventFilter] = useState<'all' | 'pending' | 'approved' | 'rejected' | 'upcoming'>('all');
  const [rejectDraftId, setRejectDraftId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  const kpis = useMemo(() => {
    const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
    const activeMembers = members.filter((m) => !m.isBlocked).length;
    const blockedMembers = members.filter((m) => m.isBlocked).length;
    const newMembers = members.filter((m) => m.createdAt >= weekAgo).length;

    const pendingEvents = events.filter((e) => e.approvalStatus === 'pending').length;
    const approvedEvents = events.filter((e) => e.approvalStatus === 'approved').length;
    const rejectedEvents = events.filter((e) => e.approvalStatus === 'rejected').length;
    const upcomingEvents = events.filter((e) => {
      if (e.approvalStatus !== 'approved') return false;
      const d = daysUntilEvent(e.eventDate);
      return d !== null && d >= 0;
    }).length;
    const guestListsCount = events.filter((e) => (e.guestCount || 0) > 0).length;

    return {
      totalMembers: members.length,
      activeMembers,
      blockedMembers,
      newMembers,
      pendingEvents,
      approvedEvents,
      rejectedEvents,
      upcomingEvents,
      guestListsCount,
    };
  }, [members, events]);

  const filteredEvents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return events.filter((e) => {
      if (eventFilter === 'upcoming') {
        const d = daysUntilEvent(e.eventDate);
        if (e.approvalStatus !== 'approved' || d === null || d < 0) return false;
      } else if (eventFilter !== 'all' && e.approvalStatus !== eventFilter) {
        return false;
      }
      if (!q) return true;
      return [e.hostName, e.honoreeName, e.venue, e.fullAddress, e.ownerEmail || '', getEventMeta(e.eventType).labelMr]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [events, eventFilter, search]);

  const filteredMembers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return members;
    return members.filter((m) =>
      [m.displayName, m.email, m.role].join(' ').toLowerCase().includes(q)
    );
  }, [members, search]);

  const eventsWithGuests = useMemo(
    () => events.filter((e) => (e.guestCount || 0) > 0),
    [events]
  );

  return (
    <section id="admin-dashboard" className="border-b border-[#E5B84B]/20 bg-[#140A26]">
      <div className="mx-auto max-w-6xl px-5 py-12 md:px-8">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-[#F2CF73]">
              <ShieldCheck className="h-5 w-5" />
              <span className="text-xs font-semibold tracking-wider">अ‍ॅडमिन नियंत्रण केंद्र</span>
            </div>
            <h2 className="mt-1 font-display text-3xl font-semibold text-[#FAF5E9]">
              अ‍ॅडमिन डॅशबोर्ड
            </h2>
          </div>
        </div>

        {/* 9 Live KPI Cards */}
        <div className="mb-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {[
            { label: 'एकूण सदस्य', value: kpis.totalMembers, color: 'text-[#F2CF73]' },
            { label: 'सक्रिय सदस्य', value: kpis.activeMembers, color: 'text-emerald-300' },
            { label: 'ब्लॉक केलेले सदस्य', value: kpis.blockedMembers, color: 'text-rose-300' },
            { label: 'नवीन सदस्य (7 दिवस)', value: kpis.newMembers, color: 'text-sky-300' },
            { label: 'Pending कार्यक्रम', value: kpis.pendingEvents, color: 'text-amber-300' },
            { label: 'मंजूर कार्यक्रम', value: kpis.approvedEvents, color: 'text-emerald-300' },
            { label: 'नाकारलेले कार्यक्रम', value: kpis.rejectedEvents, color: 'text-rose-300' },
            { label: 'आगामी कार्यक्रम', value: kpis.upcomingEvents, color: 'text-purple-200' },
            { label: 'निमंत्रितांच्या याद्या', value: kpis.guestListsCount, color: 'text-[#F7E19C]' },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-xl border border-[#E5B84B]/20 bg-[#1A0F30] p-4"
            >
              <p className={`font-display text-2xl font-bold tabular-nums ${stat.color}`}>
                {stat.value}
              </p>
              <p className="mt-1 text-xs text-[#C7BBD6]">{stat.label}</p>
            </div>
          ))}
        </div>

        {/* Tabs & Search */}
        <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setTab('events')}
              className={`flex min-h-[40px] items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold cursor-pointer ${
                tab === 'events'
                  ? 'bg-[#E5B84B] text-[#140924]'
                  : 'border border-[#E5B84B]/25 bg-[#1A0F30] text-[#C7BBD6]'
              }`}
            >
              <CalendarClock className="h-4 w-4" />
              कार्यक्रम ({events.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('members')}
              className={`flex min-h-[40px] items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold cursor-pointer ${
                tab === 'members'
                  ? 'bg-[#E5B84B] text-[#140924]'
                  : 'border border-[#E5B84B]/25 bg-[#1A0F30] text-[#C7BBD6]'
              }`}
            >
              <Users className="h-4 w-4" />
              सदस्य व्यवस्थापन ({members.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('guests')}
              className={`flex min-h-[40px] items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold cursor-pointer ${
                tab === 'guests'
                  ? 'bg-[#E5B84B] text-[#140924]'
                  : 'border border-[#E5B84B]/25 bg-[#1A0F30] text-[#C7BBD6]'
              }`}
            >
              <FileSpreadsheet className="h-4 w-4" />
              निमंत्रित याद्या ({eventsWithGuests.length})
            </button>
          </div>

          <div className="flex items-center rounded-xl border border-[#E5B84B]/25 bg-[#1A0F30] px-3 py-1.5 sm:w-64">
            <Search className="mr-2 h-4 w-4 text-[#9B8CB3]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="शोधा..."
              className="w-full bg-transparent text-xs text-[#FAF5E9] placeholder-[#9B8CB3] outline-none"
            />
          </div>
        </div>

        {/* EVENTS TAB */}
        {tab === 'events' && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2 text-xs">
              {([
                { id: 'all', label: 'सर्व' },
                { id: 'pending', label: `Pending (${kpis.pendingEvents})` },
                { id: 'approved', label: `मंजूर (${kpis.approvedEvents})` },
                { id: 'rejected', label: `नाकारलेले (${kpis.rejectedEvents})` },
                { id: 'upcoming', label: `आगामी (${kpis.upcomingEvents})` },
              ] as const).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setEventFilter(f.id)}
                  className={`rounded-lg px-3 py-1.5 font-medium cursor-pointer ${
                    eventFilter === f.id
                      ? 'bg-[#E5B84B] text-[#140924]'
                      : 'bg-[#1A0F30] text-[#C7BBD6] hover:text-[#FAF5E9]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {filteredEvents.length === 0 ? (
              <div className="rounded-xl border border-[#E5B84B]/15 bg-[#1A0F30]/60 py-10 text-center text-sm text-[#9B8CB3]">
                कोणतेही कार्यक्रम सापडले नाहीत.
              </div>
            ) : (
              <div className="divide-y divide-[#E5B84B]/15 rounded-2xl border border-[#E5B84B]/20 bg-[#1A0F30]">
                {filteredEvents.map((ev) => {
                  const meta = getEventMeta(ev.eventType);
                  const isRejecting = rejectDraftId === ev.id;
                  return (
                    <div key={ev.id} className="space-y-3 p-4">
                      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className={`rounded border px-2 py-0.5 font-medium ${meta.badgeClass}`}>
                              {meta.labelMr}
                            </span>
                            <span className="font-semibold text-[#F2CF73]">
                              {formatMarathiDate(ev.eventDate)}
                            </span>
                            <span
                              className={
                                ev.approvalStatus === 'approved'
                                  ? 'text-emerald-300'
                                  : ev.approvalStatus === 'rejected'
                                    ? 'text-rose-300'
                                    : 'text-amber-300'
                              }
                            >
                              · {ev.approvalStatus === 'approved' ? 'मंजूर' : ev.approvalStatus === 'rejected' ? 'नाकारले' : 'Pending'}
                            </span>
                          </div>
                          <p className="mt-1 font-display text-lg font-semibold text-[#FAF5E9]">
                            {ev.honoreeName || ev.cardTitle || meta.labelMr}
                          </p>
                          <p className="text-xs text-[#C7BBD6]">
                            यजमान: {ev.hostName}
                            {ev.ownerEmail ? ` (${ev.ownerEmail})` : ''}
                            {ev.venue ? ` · ${ev.venue}` : ''}
                          </p>
                          {ev.rejectionReason && (
                            <p className="mt-1 text-xs text-rose-300">कारण: {ev.rejectionReason}</p>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => onPreviewEvent(ev)}
                            className="flex items-center gap-1 rounded-lg border border-[#E5B84B]/30 px-2.5 py-1.5 text-xs text-[#F2CF73] hover:bg-[#2B1A4D] cursor-pointer"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            पत्रिका
                          </button>
                          <button
                            type="button"
                            onClick={() => onEditEvent(ev)}
                            className="flex items-center gap-1 rounded-lg border border-[#E5B84B]/30 px-2.5 py-1.5 text-xs text-[#FAF5E9] hover:bg-[#2B1A4D] cursor-pointer"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            दुरुस्त
                          </button>
                          {ev.approvalStatus !== 'approved' && (
                            <button
                              type="button"
                              onClick={() => onApproveEvent(ev)}
                              className="flex items-center gap-1 rounded-lg border border-emerald-500/45 bg-emerald-950/45 px-3 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-900/50 cursor-pointer"
                            >
                              <Check className="h-3.5 w-3.5" />
                              मंजूर करा
                            </button>
                          )}
                          {ev.approvalStatus !== 'rejected' && (
                            <button
                              type="button"
                              onClick={() => {
                                setRejectDraftId(ev.id);
                                setRejectReason(ev.rejectionReason || '');
                              }}
                              className="flex items-center gap-1 rounded-lg border border-rose-500/35 bg-rose-950/40 px-3 py-1.5 text-xs font-semibold text-rose-300 hover:bg-rose-900/50 cursor-pointer"
                            >
                              <X className="h-3.5 w-3.5" />
                              नाकारा
                            </button>
                          )}
                        </div>
                      </div>

                      {isRejecting && (
                        <div className="flex flex-col gap-2 rounded-xl border border-rose-500/30 bg-rose-950/25 p-3 sm:flex-row">
                          <input
                            type="text"
                            value={rejectReason}
                            onChange={(e) => setRejectReason(e.target.value)}
                            placeholder="नाकारण्याचे कारण लिहा (सदस्याला दिसेल)..."
                            className="flex-1 rounded-lg border border-rose-400/30 bg-[#140924] px-3 py-2 text-xs text-[#FAF5E9] outline-none"
                          />
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                onRejectEvent(ev, rejectReason.trim() || 'माहिती अपूर्ण आहे.');
                                setRejectDraftId(null);
                                setRejectReason('');
                              }}
                              className="rounded-lg bg-rose-600 px-3 py-2 text-xs font-semibold text-white hover:bg-rose-500 cursor-pointer"
                            >
                              निश्चित नाकारा
                            </button>
                            <button
                              type="button"
                              onClick={() => setRejectDraftId(null)}
                              className="rounded-lg border border-[#E5B84B]/20 px-3 py-2 text-xs text-[#C7BBD6] cursor-pointer"
                            >
                              रद्द
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* MEMBERS TAB */}
        {tab === 'members' && (
          <div className="divide-y divide-[#E5B84B]/15 rounded-2xl border border-[#E5B84B]/20 bg-[#1A0F30]">
            {filteredMembers.length === 0 ? (
              <p className="py-10 text-center text-sm text-[#9B8CB3]">नोंदणीकृत सदस्य सापडले नाहीत.</p>
            ) : (
              filteredMembers.map((m) => (
                <div
                  key={m.uid}
                  className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-semibold text-[#FAF5E9]">{m.displayName}</p>
                      <span className="rounded border border-[#E5B84B]/30 px-2 py-0.5 text-[10px] text-[#F2CF73]">
                        {m.role === 'admin' ? 'Admin' : 'सदस्य'}
                      </span>
                      {m.isBlocked && (
                        <span className="rounded border border-rose-500/40 bg-rose-950/40 px-2 py-0.5 text-[10px] text-rose-300">
                          ब्लॉक
                        </span>
                      )}
                      {!m.isBlocked && !m.canPost && (
                        <span className="rounded border border-amber-500/40 bg-amber-950/40 px-2 py-0.5 text-[10px] text-amber-200">
                          पोस्ट बंद
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#9B8CB3]">{m.email}</p>
                  </div>

                  {m.role !== 'admin' && (
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onToggleCanPostMember(m)}
                        className="rounded-lg border border-[#E5B84B]/30 bg-[#140924] px-3 py-1.5 text-xs text-[#F2CF73] hover:bg-[#2B1A4D] cursor-pointer"
                      >
                        {m.canPost ? 'पोस्ट परवानगी बंद करा' : 'पोस्ट परवानगी द्या'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleBlockMember(m)}
                        className={`flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                          m.isBlocked
                            ? 'bg-emerald-950/50 text-emerald-300 hover:bg-emerald-900/50'
                            : 'bg-rose-950/50 text-rose-300 hover:bg-rose-900/50'
                        }`}
                      >
                        {m.isBlocked ? <ShieldCheck className="h-3.5 w-3.5" /> : <Ban className="h-3.5 w-3.5" />}
                        {m.isBlocked ? 'अनब्लॉक करा' : 'ब्लॉक करा'}
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        )}

        {/* GUEST LISTS TAB */}
        {tab === 'guests' && (
          <div className="divide-y divide-[#E5B84B]/15 rounded-2xl border border-[#E5B84B]/20 bg-[#1A0F30]">
            {eventsWithGuests.length === 0 ? (
              <p className="py-10 text-center text-sm text-[#9B8CB3]">
                अद्याप कोणत्याही कार्यक्रमासाठी निमंत्रितांची यादी अपलोड झालेली नाही.
              </p>
            ) : (
              eventsWithGuests.map((ev) => (
                <div
                  key={ev.id}
                  className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <p className="font-semibold text-[#FAF5E9]">
                      {ev.honoreeName || getEventMeta(ev.eventType).labelMr} — {ev.hostName}
                    </p>
                    <p className="text-xs text-[#C7BBD6]">
                      {formatMarathiDate(ev.eventDate)} · एकूण निमंत्रित कुटुंबे:{' '}
                      <strong className="text-[#F2CF73]">{ev.guestCount}</strong>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenGuestList(ev)}
                    className="gold-button flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold cursor-pointer"
                  >
                    <FileSpreadsheet className="h-4 w-4" />
                    यादी पहा / Export करा
                  </button>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </section>
  );
}
