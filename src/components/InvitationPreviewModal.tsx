import { useRef, useState } from 'react';
import {
  Check,
  Download,
  FileText,
  Image as ImageIcon,
  Loader2,
  MessageCircle,
  Pencil,
  Save,
  Share2,
  X,
} from 'lucide-react';
import type { FamilyEvent, Language } from '../types';
import { buildEventWhatsAppMessage } from '../utils/eventMeta';
import {
  downloadCardAsJpg,
  downloadCardAsPdf,
  downloadCardAsPng,
  shareCardViaDevice,
} from '../utils/invitationExport';
import { InvitationCard } from './InvitationCard';
import { MarathiInput, MarathiTextarea } from './MarathiInput';

interface InvitationPreviewModalProps {
  event: FamilyEvent;
  language: Language;
  canEdit: boolean;
  onSaveEdits?: (updated: FamilyEvent) => Promise<void>;
  onClose: () => void;
  onNotify: (msg: string) => void;
}

const THEME_CHOICES = [
  { id: 'wedding', label: 'लग्नपत्रिका लाल-सोनेरी' },
  { id: 'traditional', label: 'पारंपरिक भगवा-केशरी' },
  { id: 'birthday', label: 'वाढदिवस रॉयल पर्पल' },
  { id: 'naamkaran', label: 'नामकरण गुलाबी-सोनेरी' },
  { id: 'royal', label: 'रॉयल निळा-सोनेरी' },
] as const;

export function InvitationPreviewModal({
  event,
  language,
  canEdit,
  onSaveEdits,
  onClose,
  onNotify,
}: InvitationPreviewModalProps) {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [draft, setDraft] = useState<FamilyEvent>(event);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);

  const isApproved = draft.approvalStatus === 'approved';
  const waText = buildEventWhatsAppMessage(draft);
  const waUrl = `https://wa.me/?text=${encodeURIComponent(waText)}`;
  const fileBase = `${draft.hostName}_${draft.eventType}_${draft.eventDate}`;

  const handleDownload = async (format: 'png' | 'jpg' | 'pdf') => {
    if (!cardRef.current) return;
    setBusy(format);
    try {
      if (format === 'png') await downloadCardAsPng(cardRef.current, fileBase);
      if (format === 'jpg') await downloadCardAsJpg(cardRef.current, fileBase);
      if (format === 'pdf') await downloadCardAsPdf(cardRef.current, fileBase);
      onNotify(`निमंत्रण पत्रिका ${format.toUpperCase()} स्वरूपात डाउनलोड झाली!`);
    } catch {
      onNotify('पत्रिका डाउनलोड करताना अडचण आली. कृपया पुन्हा प्रयत्न करा.');
    } finally {
      setBusy(null);
    }
  };

  const handleWhatsAppShare = async (format: 'png' | 'pdf') => {
    if (!cardRef.current) return;
    setBusy(`wa-${format}`);
    try {
      const result = await shareCardViaDevice(cardRef.current, fileBase, waText, format);
      if (result === 'shared') {
        onNotify('पत्रिका शेअर करण्यासाठी तयार झाली!');
      } else {
        // Fallback: download file + open WhatsApp message composer
        if (format === 'pdf') await downloadCardAsPdf(cardRef.current, fileBase);
        else await downloadCardAsPng(cardRef.current, fileBase);
        onNotify(
          `पत्रिका डाउनलोड झाली आहे! आता WhatsApp उघडून ही ${format.toUpperCase()} फाईल पाठवा.`
        );
        const anchor = document.createElement('a');
        anchor.href = waUrl;
        anchor.target = '_blank';
        anchor.rel = 'noopener noreferrer';
        document.body.appendChild(anchor);
        anchor.click();
        document.body.removeChild(anchor);
      }
    } catch {
      onNotify('WhatsApp शेअर करताना अडचण आली. कृपया डाउनलोड करून पाठवा.');
    } finally {
      setBusy(null);
    }
  };

  const handleSaveText = async () => {
    if (!onSaveEdits) {
      setEditing(false);
      return;
    }
    setBusy('save');
    try {
      await onSaveEdits(draft);
      setEditing(false);
      onNotify('पत्रिकेतील बदल सेव्ह झाले!');
    } catch {
      onNotify('बदल सेव्ह करताना अडचण आली.');
    } finally {
      setBusy(null);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/80 p-4 backdrop-blur-sm sm:p-6"
    >
      <div className="relative my-4 w-full max-w-4xl rounded-2xl border border-[#E5B84B]/35 bg-[#160C2A] p-5 shadow-2xl sm:p-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-[#E5B84B]/15 pb-4">
          <div>
            <h3 className="font-display text-2xl font-semibold text-[#F7E19C]">
              डिजिटल निमंत्रण पत्रिका
            </h3>
            <p className="mt-0.5 text-xs text-[#C7BBD6]">
              {isApproved
                ? 'ही पत्रिका मंजूर आहे — डाउनलोड किंवा WhatsApp वर शेअर करा.'
                : 'ही पत्रिका अद्याप ॲडमिन मंजुरीच्या प्रतीक्षेत आहे (फक्त प्रीव्ह्यू व डाउनलोड उपलब्ध).'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {canEdit && (
              <button
                type="button"
                onClick={() => setEditing((v) => !v)}
                className="flex items-center gap-1.5 rounded-lg border border-[#E5B84B]/35 px-3 py-2 text-xs font-medium text-[#F2CF73] hover:bg-[#E5B84B]/10 cursor-pointer"
              >
                <Pencil className="h-3.5 w-3.5" />
                {editing ? 'प्रीव्ह्यू पहा' : 'मजकूर बदला'}
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="बंद करा"
              className="rounded-lg border border-[#E5B84B]/25 p-2 text-[#C7BBD6] hover:text-[#FAF5E9] cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.15fr_0.85fr]">
          {/* Live Rendered Invitation Card */}
          <div className="flex items-center justify-center rounded-xl bg-[#0D0619] p-3 sm:p-5">
            <InvitationCard event={draft} cardRef={cardRef} />
          </div>

          {/* Actions & Inline Marathi Text Editor */}
          <div className="space-y-4">
            {editing ? (
              <div className="space-y-3 rounded-xl border border-[#E5B84B]/20 bg-[#1A0F30] p-4">
                <p className="text-sm font-semibold text-[#F2CF73]">पत्रिकेचा मजकूर व डिझाइन दुरुस्त करा</p>
                <div>
                  <label className="mb-1 block text-xs text-[#C7BBD6]">पत्रिकेचे शीर्षक</label>
                  <MarathiInput
                    language={language}
                    value={draft.cardTitle}
                    onChange={(v) => setDraft({ ...draft, cardTitle: v })}
                    onNotify={onNotify}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-[#C7BBD6]">शुभ संदेश / आशीर्वाद ओळ</label>
                  <MarathiInput
                    language={language}
                    value={draft.cardBlessing}
                    onChange={(v) => setDraft({ ...draft, cardBlessing: v })}
                    onNotify={onNotify}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-[#C7BBD6]">रंगसंगती (डिझाइन थीम)</label>
                  <select
                    value={draft.cardTheme}
                    onChange={(e) => setDraft({ ...draft, cardTheme: e.target.value })}
                    className="w-full rounded-xl border border-[#E5B84B]/25 bg-[#140924] px-3 py-2.5 text-sm text-[#FAF5E9] outline-none"
                  >
                    {THEME_CHOICES.map((c) => (
                      <option key={c.id} value={c.id} className="bg-[#140924]">
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs text-[#C7BBD6]">विशेष माहिती</label>
                  <MarathiTextarea
                    language={language}
                    rows={3}
                    value={draft.specialInfo}
                    onChange={(v) => setDraft({ ...draft, specialInfo: v })}
                    onNotify={onNotify}
                  />
                </div>
                <button
                  type="button"
                  disabled={busy === 'save'}
                  onClick={() => void handleSaveText()}
                  className="gold-button flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold cursor-pointer disabled:opacity-50"
                >
                  {busy === 'save' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                  बदल सेव्ह करा
                </button>
              </div>
            ) : (
              <>
                {/* Download Buttons */}
                <div className="space-y-2.5 rounded-xl border border-[#E5B84B]/20 bg-[#1A0F30] p-4">
                  <p className="text-sm font-semibold text-[#F2CF73]">डाउनलोड पर्याय</p>
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      disabled={busy !== null}
                      onClick={() => void handleDownload('jpg')}
                      className="flex min-h-[46px] flex-col items-center justify-center gap-1 rounded-xl border border-[#E5B84B]/30 bg-[#140924] px-2 py-2 text-xs font-semibold text-[#FAF5E9] hover:bg-[#2B1A4D] disabled:opacity-50 cursor-pointer"
                    >
                      {busy === 'jpg' ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImageIcon className="h-4 w-4 text-[#F2CF73]" />}
                      JPG
                    </button>
                    <button
                      type="button"
                      disabled={busy !== null}
                      onClick={() => void handleDownload('png')}
                      className="flex min-h-[46px] flex-col items-center justify-center gap-1 rounded-xl border border-[#E5B84B]/30 bg-[#140924] px-2 py-2 text-xs font-semibold text-[#FAF5E9] hover:bg-[#2B1A4D] disabled:opacity-50 cursor-pointer"
                    >
                      {busy === 'png' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4 text-[#F2CF73]" />}
                      PNG
                    </button>
                    <button
                      type="button"
                      disabled={busy !== null}
                      onClick={() => void handleDownload('pdf')}
                      className="flex min-h-[46px] flex-col items-center justify-center gap-1 rounded-xl border border-[#E5B84B]/30 bg-[#140924] px-2 py-2 text-xs font-semibold text-[#FAF5E9] hover:bg-[#2B1A4D] disabled:opacity-50 cursor-pointer"
                    >
                      {busy === 'pdf' ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileText className="h-4 w-4 text-[#F2CF73]" />}
                      PDF
                    </button>
                  </div>
                </div>

                {/* WhatsApp Share Box */}
                <div className="space-y-3 rounded-xl border border-emerald-500/30 bg-emerald-950/20 p-4">
                  <div className="flex items-center gap-2 text-sm font-semibold text-emerald-300">
                    <MessageCircle className="h-4 w-4" />
                    WhatsApp वर शेअर करा
                  </div>

                  {isApproved ? (
                    <>
                      <button
                        type="button"
                        disabled={busy !== null}
                        onClick={() => void handleWhatsAppShare('png')}
                        className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-50 cursor-pointer"
                      >
                        {busy === 'wa-png' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Share2 className="h-4 w-4" />}
                        इमेज + मराठी संदेश शेअर करा
                      </button>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          disabled={busy !== null}
                          onClick={() => void handleWhatsAppShare('pdf')}
                          className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-emerald-400/40 bg-emerald-950/40 px-3 py-2 text-xs font-medium text-emerald-200 hover:bg-emerald-900/50 cursor-pointer"
                        >
                          <FileText className="h-3.5 w-3.5" />
                          PDF शेअर करा
                        </button>
                        <a
                          href={waUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-emerald-400/40 bg-emerald-950/40 px-3 py-2 text-xs font-medium text-emerald-200 hover:bg-emerald-900/50"
                        >
                          <MessageCircle className="h-3.5 w-3.5" />
                          फक्त संदेश पाठवा
                        </a>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard?.writeText(waText);
                          onNotify('मराठी WhatsApp संदेश कॉपी झाला!');
                        }}
                        className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#E5B84B]/20 py-2 text-xs text-[#C7BBD6] hover:text-[#FAF5E9] cursor-pointer"
                      >
                        <Check className="h-3.5 w-3.5" />
                        संदेश कॉपी करा
                      </button>
                    </>
                  ) : (
                    <p className="text-xs leading-relaxed text-amber-200">
                      ॲडमिनने कार्यक्रमाला मंजुरी दिल्यानंतरच WhatsApp Share पर्याय सर्वांसाठी खुला होईल.
                    </p>
                  )}
                </div>

                {/* Generated Marathi Message Preview */}
                <div className="rounded-xl border border-[#E5B84B]/15 bg-[#140924] p-3.5">
                  <p className="mb-1.5 text-[11px] font-semibold text-[#F2CF73]">तयार मराठी संदेश:</p>
                  <pre className="max-h-40 overflow-y-auto whitespace-pre-wrap font-sans text-xs leading-relaxed text-[#C7BBD6]">
                    {waText}
                  </pre>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
