import { Check, CheckCheck, ShieldCheck, X } from 'lucide-react';
import type { Translations } from '../i18n';
import type { FriendContact, FriendshipNote, Language, MemoryItem } from '../types';
import { formatPhoneDisplay } from '../utils/security';

interface AdminApprovalQueueProps {
  language: Language;
  t: Translations;
  requireApproval: boolean;
  onToggleRequireApproval: () => void;
  pendingFriends: FriendContact[];
  pendingMemories: MemoryItem[];
  pendingNotes: FriendshipNote[];
  onApproveFriend: (id: string) => void;
  onRejectFriend: (id: string) => void;
  onApproveMemory: (id: string) => void;
  onRejectMemory: (id: string) => void;
  onApproveNote: (id: string) => void;
  onRejectNote: (id: string) => void;
  onApproveAll: () => void;
}

export function AdminApprovalQueue({
  language,
  t,
  requireApproval,
  onToggleRequireApproval,
  pendingFriends,
  pendingMemories,
  pendingNotes,
  onApproveFriend,
  onRejectFriend,
  onApproveMemory,
  onRejectMemory,
  onApproveNote,
  onRejectNote,
  onApproveAll,
}: AdminApprovalQueueProps) {
  const totalPending = pendingFriends.length + pendingMemories.length + pendingNotes.length;

  return (
    <section id="approval" className="border-b border-[#E5B84B]/15 bg-[#150B27]">
      <div className="mx-auto max-w-6xl px-5 py-8 md:px-8">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-[#E5B84B]" />
              <h2 className="font-display text-2xl font-semibold text-[#FAF5E9]">
                {t.approval.queueTitle}
              </h2>
              {totalPending > 0 && (
                <span className="text-sm font-semibold text-[#F2CF73] tabular-nums">
                  · {totalPending}
                </span>
              )}
            </div>
            <p className="mt-1 text-xs leading-relaxed text-[#C7BBD6] md:text-sm">
              {t.approval.queueSubtitle}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 text-xs text-[#FAF5E9] cursor-pointer whitespace-nowrap">
              <input
                type="checkbox"
                checked={requireApproval}
                onChange={onToggleRequireApproval}
                className="h-4 w-4 rounded accent-[#E5B84B]"
              />
              <span>{t.approval.requireToggle}</span>
            </label>

            {totalPending > 0 && (
              <button
                type="button"
                onClick={onApproveAll}
                className="gold-button inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold whitespace-nowrap cursor-pointer"
              >
                <CheckCheck className="h-4 w-4" />
                {t.approval.approveAllBtn}
              </button>
            )}
          </div>
        </div>

        {totalPending === 0 ? (
          <p className="mt-4 text-xs text-[#9B8CB3]">{t.approval.emptyQueue}</p>
        ) : (
          <div className="mt-5 divide-y divide-[#E5B84B]/15 rounded-xl border border-[#E5B84B]/25 bg-[#1A0F30]">
            {pendingFriends.map((f) => (
              <div
                key={`pf-${f.id}`}
                className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <p className="text-xs text-[#F2CF73]">
                    {t.approval.friendsType} · {t.approval.pendingLabel}
                  </p>
                  <p className="mt-0.5 font-medium text-[#FAF5E9] truncate">
                    {f.name}
                    {f.phone ? ` · ${formatPhoneDisplay(f.phone)}` : ''}
                  </p>
                  <p className="text-xs text-[#9B8CB3] truncate">
                    {[f.village, f.currentLocation, f.school].filter(Boolean).join(' · ')}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onApproveFriend(f.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/45 bg-emerald-950/40 px-3 py-1.5 text-xs font-medium text-emerald-300 hover:bg-emerald-900/50 cursor-pointer whitespace-nowrap"
                  >
                    <Check className="h-3.5 w-3.5" />
                    {t.approval.approveBtn}
                  </button>
                  <button
                    type="button"
                    onClick={() => onRejectFriend(f.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-500/35 bg-rose-950/35 px-3 py-1.5 text-xs font-medium text-rose-300 hover:bg-rose-900/50 cursor-pointer whitespace-nowrap"
                  >
                    <X className="h-3.5 w-3.5" />
                    {t.approval.rejectBtn}
                  </button>
                </div>
              </div>
            ))}

            {pendingMemories.map((m) => (
              <div
                key={`pm-${m.id}`}
                className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <p className="text-xs text-[#F2CF73]">
                    {t.approval.memoriesType} · {t.approval.pendingLabel}
                  </p>
                  <p className="mt-0.5 font-medium text-[#FAF5E9] truncate">
                    {m.title[language]}
                    {m.year ? ` · ${m.year}` : ''}
                  </p>
                  {m.location[language] && (
                    <p className="text-xs text-[#9B8CB3] truncate">{m.location[language]}</p>
                  )}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onApproveMemory(m.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/45 bg-emerald-950/40 px-3 py-1.5 text-xs font-medium text-emerald-300 hover:bg-emerald-900/50 cursor-pointer whitespace-nowrap"
                  >
                    <Check className="h-3.5 w-3.5" />
                    {t.approval.approveBtn}
                  </button>
                  <button
                    type="button"
                    onClick={() => onRejectMemory(m.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-500/35 bg-rose-950/35 px-3 py-1.5 text-xs font-medium text-rose-300 hover:bg-rose-900/50 cursor-pointer whitespace-nowrap"
                  >
                    <X className="h-3.5 w-3.5" />
                    {t.approval.rejectBtn}
                  </button>
                </div>
              </div>
            ))}

            {pendingNotes.map((n) => (
              <div
                key={`pn-${n.id}`}
                className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <p className="text-xs text-[#F2CF73]">
                    {t.approval.notesType} · {t.approval.pendingLabel}
                  </p>
                  <p className="mt-0.5 font-medium text-[#FAF5E9] truncate">
                    {n.author} · {n.batch}
                  </p>
                  <p className="line-clamp-1 text-xs text-[#9B8CB3]">“{n.message[language]}”</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onApproveNote(n.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/45 bg-emerald-950/40 px-3 py-1.5 text-xs font-medium text-emerald-300 hover:bg-emerald-900/50 cursor-pointer whitespace-nowrap"
                  >
                    <Check className="h-3.5 w-3.5" />
                    {t.approval.approveBtn}
                  </button>
                  <button
                    type="button"
                    onClick={() => onRejectNote(n.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-500/35 bg-rose-950/35 px-3 py-1.5 text-xs font-medium text-rose-300 hover:bg-rose-900/50 cursor-pointer whitespace-nowrap"
                  >
                    <X className="h-3.5 w-3.5" />
                    {t.approval.rejectBtn}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
