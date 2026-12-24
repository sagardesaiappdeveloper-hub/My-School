import { useState, type FormEvent } from 'react';
import { Check, Send, Trash2, X } from 'lucide-react';
import type { Translations } from '../i18n';
import type { FriendshipNote, Language } from '../types';
import { MarathiInput, MarathiTextarea } from './MarathiInput';

interface FriendshipWallProps {
  notes: FriendshipNote[];
  language: Language;
  t: Translations;
  isAdmin?: boolean;
  onAddNote: (author: string, batch: string, message: string) => void;
  onDeleteNote: (id: string) => void;
  onApproveNote?: (id: string) => void;
  onRejectNote?: (id: string) => void;
  onNotify?: (msg: string) => void;
}

export function FriendshipWall({
  notes,
  language,
  t,
  isAdmin = true,
  onAddNote,
  onDeleteNote,
  onApproveNote,
  onRejectNote,
  onNotify,
}: FriendshipWallProps) {
  const [author, setAuthor] = useState('');
  const [batch, setBatch] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!author.trim() || !message.trim()) {
      setError(language === 'mr' ? 'कृपया नाव आणि संदेश लिहा.' : language === 'hi' ? 'कृपया नाम और संदेश लिखें।' : 'Please enter your name and message.');
      return;
    }
    setError('');
    onAddNote(author.trim(), batch.trim() || 'Friends', message.trim());
    setAuthor('');
    setBatch('');
    setMessage('');
  };

  return (
    <section id="notes" className="border-t border-[#E5B84B]/15 bg-[#160C2A]">
      <div className="mx-auto max-w-6xl px-5 py-20 md:px-8">
        <div className="mb-10 max-w-2xl">
          <h2 className="font-display text-3xl font-semibold tracking-tight text-[#FAF5E9] md:text-4xl">
            {t.notes.title}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-[#C7BBD6] md:text-base">
            {t.notes.subtitle}
          </p>
        </div>

        <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[0.85fr_1.35fr]">
          {/* Post a Note Form */}
          <form
            onSubmit={handleSubmit}
            className="space-y-4 rounded-2xl border border-[#E5B84B]/20 bg-[#1A0F30] p-6"
          >
            <div>
              <label htmlFor="note-author" className="mb-1.5 block text-xs font-medium text-[#C7BBD6]">
                {t.notes.authorLabel}
              </label>
              <MarathiInput
                id="note-author"
                language={language}
                value={author}
                onChange={setAuthor}
                placeholder={t.notes.authorPlaceholder}
                allowAiPolish
                onNotify={onNotify}
              />
            </div>

            <div>
              <label htmlFor="note-batch" className="mb-1.5 block text-xs font-medium text-[#C7BBD6]">
                {t.notes.batchLabel}
              </label>
              <MarathiInput
                id="note-batch"
                language={language}
                value={batch}
                onChange={setBatch}
                placeholder={t.notes.batchPlaceholder}
                onNotify={onNotify}
              />
            </div>

            <div>
              <label htmlFor="note-message" className="mb-1.5 block text-xs font-medium text-[#C7BBD6]">
                {t.notes.messageLabel}
              </label>
              <MarathiTextarea
                id="note-message"
                language={language}
                rows={4}
                value={message}
                onChange={setMessage}
                placeholder={t.notes.messagePlaceholder}
                onNotify={onNotify}
              />
            </div>

            {error && <p className="text-xs text-rose-300">{error}</p>}

            <button
              type="submit"
              className="gold-button flex w-full items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold cursor-pointer"
            >
              <Send className="h-4 w-4" />
              {t.notes.addNoteBtn}
            </button>
          </form>

          {/* Notes Grid */}
          {(() => {
            const visibleNotes = isAdmin
              ? notes
              : notes.filter((n) => (n.approvalStatus || 'approved') === 'approved');
            if (visibleNotes.length === 0) {
              return (
                <div className="rounded-2xl border border-[#E5B84B]/20 bg-[#1A0F30]/60 p-12 text-center text-sm text-[#C7BBD6]">
                  {t.notes.emptyNotes}
                </div>
              );
            }
            return (
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                {visibleNotes.map((note) => {
                  const status = note.approvalStatus || 'approved';
                  return (
                    <article
                      key={note.id}
                      className="flex flex-col justify-between rounded-2xl border border-[#E5B84B]/20 bg-[#1A0F30] p-6"
                    >
                      <div>
                        {isAdmin && status !== 'approved' && (
                          <p
                            className={`mb-2 text-[11px] font-medium ${
                              status === 'pending' ? 'text-amber-300' : 'text-rose-300'
                            }`}
                          >
                            {status === 'pending' ? t.approval.pendingLabel : t.approval.rejectedLabel}
                          </p>
                        )}
                        <p className="font-display text-lg leading-relaxed text-[#FAF5E9]">
                          “{note.message[language]}”
                        </p>
                      </div>
                      <div className="mt-6 flex items-center justify-between gap-2 border-t border-[#E5B84B]/15 pt-4">
                        <div className="min-w-0 text-xs">
                          <p className="font-semibold text-[#F2CF73] truncate">{note.author}</p>
                          <p className="text-[#9B8CB3] tabular-nums">{note.batch}</p>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          {isAdmin && status !== 'approved' && onApproveNote && (
                            <button
                              type="button"
                              onClick={() => onApproveNote(note.id)}
                              aria-label={t.approval.approveBtn}
                              title={t.approval.approveBtn}
                              className="rounded-md p-2 text-emerald-300 hover:bg-emerald-950/60 cursor-pointer"
                            >
                              <Check className="h-4 w-4" />
                            </button>
                          )}
                          {isAdmin && status === 'pending' && onRejectNote && (
                            <button
                              type="button"
                              onClick={() => onRejectNote(note.id)}
                              aria-label={t.approval.rejectBtn}
                              title={t.approval.rejectBtn}
                              className="rounded-md p-2 text-rose-300 hover:bg-rose-950/60 cursor-pointer"
                            >
                              <X className="h-4 w-4" />
                            </button>
                          )}
                          {isAdmin && (
                            <button
                              type="button"
                              onClick={() => onDeleteNote(note.id)}
                              aria-label={t.notes.deleteNote}
                              className="rounded-md p-2 text-[#9B8CB3] transition-colors hover:bg-rose-950/60 hover:text-rose-300 cursor-pointer"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            );
          })()}
        </div>
      </div>
    </section>
  );
}
