import { useRef, useState } from 'react';
import { FileSpreadsheet, FileText, ImageUp, Loader2, Trash2, X } from 'lucide-react';
import * as XLSX from 'xlsx';
import type { Translations } from '../i18n';
import type { FriendContact, Language } from '../types';
import { getAuthJsonHeaders } from '../utils/firebase';
import { optimizeImageFile } from '../utils/mediaOptimizer';
import { sanitizeBirthDate, sanitizePhoneDigits, sanitizePlainText } from '../utils/security';
import { VoiceInputButton } from './VoiceInputButton';

export interface FriendDraft {
  id: string;
  name: string;
  phone: string;
  village: string;
  currentLocation: string;
  school: string;
  birthDate: string;
}

interface FriendImportModalProps {
  language: Language;
  t: Translations;
  onImport: (contacts: FriendContact[]) => void;
  onClose: () => void;
  onNotify?: (msg: string) => void;
}

type ImportTab = 'text' | 'excel' | 'image';

function makeDraft(raw: Partial<FriendDraft>, idx: number): FriendDraft {
  return {
    id: `draft-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
    name: sanitizePlainText(raw.name, 100),
    phone: sanitizePhoneDigits(raw.phone),
    village: sanitizePlainText(raw.village, 80),
    currentLocation: sanitizePlainText(raw.currentLocation, 100),
    school: sanitizePlainText(raw.school, 100),
    birthDate: sanitizeBirthDate(raw.birthDate),
  };
}

function parseTextLines(input: string): FriendDraft[] {
  const lines = input
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const out: FriendDraft[] = [];
  lines.forEach((line, idx) => {
    const parts = line.includes('\t')
      ? line.split('\t')
      : line.includes('|')
        ? line.split('|')
        : line.includes(',')
          ? line.split(',')
          : line.split(/\s{2,}/);

    const cleaned = parts.map((p) => p.trim());
    if (cleaned.length === 1) {
      const phoneMatch = line.match(/(?:\+?91[\s-]?)?([6-9]\d{4}[\s-]?\d{5}|\d{7,12})/);
      const phone = phoneMatch ? sanitizePhoneDigits(phoneMatch[0]) : '';
      const name = sanitizePlainText(line.replace(phoneMatch?.[0] ?? '', '').replace(/^[-:\s]+|[-:\s]+$/g, ''), 100);
      if (name || phone) out.push(makeDraft({ name, phone }, idx));
      return;
    }

    const [first = '', second = '', third = '', fourth = '', fifth = ''] = cleaned;
    // Detect if user put phone first vs name first
    const firstDigits = sanitizePhoneDigits(first);
    const secondDigits = sanitizePhoneDigits(second);
    const firstIsPhone = firstDigits.length >= 7 && firstDigits.length >= first.replace(/\s+/g, '').length - 2;
    if (firstIsPhone && !secondDigits) {
      out.push(makeDraft({ name: second, phone: firstDigits, village: third, currentLocation: fourth, school: fifth }, idx));
    } else {
      out.push(makeDraft({ name: first, phone: secondDigits || sanitizePhoneDigits(third), village: secondDigits ? third : fourth, currentLocation: secondDigits ? fourth : fifth, school: fifth }, idx));
    }
  });

  return out.filter((r) => r.name || r.phone);
}

function matchHeaderKey(header: string): keyof Omit<FriendDraft, 'id'> | null {
  const h = header.toLowerCase().trim();
  if (/^(name|full name|student|friend|नाव|संपूर्ण नाव|नाम|पूरा नाम|मित्र)/.test(h) || h.includes('name') || h.includes('नाव') || h.includes('नाम')) {
    return 'name';
  }
  if (/phone|mobile|contact|mob|number|whatsapp|फोन|मोबाइल|मोबाईल|नंबर|संपर्क/.test(h)) {
    return 'phone';
  }
  if (/village|native|hometown|gaon|gav|गाव|मूळ गाव|गाँव|गांव/.test(h)) {
    return 'village';
  }
  if (/current|location|city|address|place|stay|live|ठिकाण|सध्याचे|शहर|पत्ता|स्थान|वर्तमान/.test(h)) {
    return 'currentLocation';
  }
  if (/school|batch|college|class|शाळा|बॅच|स्कूल|बैच|हायस्कुल|विद्यालय/.test(h)) {
    return 'school';
  }
  if (/birth|dob|bday|वाढदिवस|जन्मतारीख|जन्मदिन|जन्म/.test(h)) {
    return 'birthDate';
  }
  return null;
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const base64 = result.includes(',') ? result.slice(result.indexOf(',') + 1) : result;
      resolve(base64);
    };
    reader.onerror = () => reject(new Error('Could not read image'));
    reader.readAsDataURL(blob);
  });
}

export function FriendImportModal({ language, t, onImport, onClose, onNotify }: FriendImportModalProps) {
  const [activeTab, setActiveTab] = useState<ImportTab>('text');
  const [textInput, setTextInput] = useState('');
  const [previewRows, setPreviewRows] = useState<FriendDraft[]>([]);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState('');
  const excelRef = useRef<HTMLInputElement | null>(null);
  const imageRef = useRef<HTMLInputElement | null>(null);

  const handleParseText = () => {
    const rows = parseTextLines(textInput);
    if (rows.length === 0) {
      setError(t.friends.noRowsFound);
      return;
    }
    setError('');
    setPreviewRows(rows);
  };

  const handleExcelFile = async (file: File) => {
    setError('');
    setProcessing(true);
    try {
      if (file.size > 10 * 1024 * 1024) {
        setError('File is too large (max 10 MB).');
        return;
      }
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: 'array' });
      const firstSheet = workbook.SheetNames[0];
      if (!firstSheet) {
        setError(t.friends.noRowsFound);
        return;
      }
      const sheet = workbook.Sheets[firstSheet];
      const matrix = XLSX.utils.sheet_to_json<Array<string | number>>(sheet, {
        header: 1,
        defval: '',
      });
      if (matrix.length === 0) {
        setError(t.friends.noRowsFound);
        return;
      }

      const headerRow = (matrix[0] || []).map((c) => String(c ?? ''));
      const colMap: Partial<Record<keyof Omit<FriendDraft, 'id'>, number>> = {};
      headerRow.forEach((h, i) => {
        const key = matchHeaderKey(h);
        if (key && colMap[key] === undefined) colMap[key] = i;
      });
      const hasHeaders = Object.keys(colMap).length >= 1;
      const startRow = hasHeaders ? 1 : 0;

      const parsed: FriendDraft[] = [];
      for (let r = startRow; r < matrix.length && parsed.length < 300; r++) {
        const row = matrix[r] || [];
        const draft = hasHeaders
          ? makeDraft(
              {
                name: colMap.name !== undefined ? String(row[colMap.name] ?? '') : '',
                phone: colMap.phone !== undefined ? String(row[colMap.phone] ?? '') : '',
                village: colMap.village !== undefined ? String(row[colMap.village] ?? '') : '',
                currentLocation:
                  colMap.currentLocation !== undefined ? String(row[colMap.currentLocation] ?? '') : '',
                school: colMap.school !== undefined ? String(row[colMap.school] ?? '') : '',
                birthDate: colMap.birthDate !== undefined ? sanitizeBirthDate(row[colMap.birthDate]) : '',
              },
              r
            )
          : makeDraft(
              {
                name: String(row[0] ?? ''),
                phone: String(row[1] ?? ''),
                village: String(row[2] ?? ''),
                currentLocation: String(row[3] ?? ''),
                school: String(row[4] ?? ''),
                birthDate: sanitizeBirthDate(row[5]),
              },
              r
            );
        if (draft.name || draft.phone) parsed.push(draft);
      }

      if (parsed.length === 0) {
        setError(t.friends.noRowsFound);
        return;
      }
      setPreviewRows(parsed);
    } catch {
      setError(t.friends.noRowsFound);
    } finally {
      setProcessing(false);
    }
  };

  const handleImageFile = async (file: File) => {
    setError('');
    setProcessing(true);
    try {
      const optimized = await optimizeImageFile(file, file.name, 0, 1600);
      const imageBase64 = await blobToBase64(optimized.blob);
      URL.revokeObjectURL(optimized.previewUrl);

      const authHeaders = await getAuthJsonHeaders();
      const res = await fetch('/api/extract-friends', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          imageBase64,
          mimeType: optimized.mimeType === 'image/webp' ? 'image/webp' : 'image/jpeg',
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        friends?: Array<Partial<FriendDraft>>;
        error?: string;
      };
      if (!res.ok) {
        setError(data.error || t.friends.noRowsFound);
        return;
      }
      const rows = (data.friends ?? [])
        .map((item, idx) => makeDraft(item, idx))
        .filter((r) => r.name || r.phone);

      if (rows.length === 0) {
        setError(t.friends.noRowsFound);
        return;
      }
      setPreviewRows(rows);
    } catch {
      setError(t.friends.noRowsFound);
    } finally {
      setProcessing(false);
    }
  };

  const updateDraft = (id: string, field: keyof Omit<FriendDraft, 'id'>, value: string) => {
    setPreviewRows((prev) =>
      prev.map((row) =>
        row.id === id
          ? {
              ...row,
              [field]: field === 'phone' ? sanitizePhoneDigits(value) : value,
            }
          : row
      )
    );
  };

  const removeDraft = (id: string) => {
    setPreviewRows((prev) => prev.filter((row) => row.id !== id));
  };

  const handleConfirmImport = () => {
    const valid = previewRows.filter((r) => r.name.trim() || r.phone.trim());
    if (valid.length === 0) {
      setError(t.friends.noRowsFound);
      return;
    }
    const now = Date.now();
    const contacts: FriendContact[] = valid.map((r, idx) => ({
      id: `friend-${now}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
      name: sanitizePlainText(r.name, 100) || r.phone,
      phone: sanitizePhoneDigits(r.phone),
      village: sanitizePlainText(r.village, 80),
      currentLocation: sanitizePlainText(r.currentLocation, 100),
      school: sanitizePlainText(r.school, 100),
      birthDate: sanitizeBirthDate(r.birthDate),
      isBlocked: false,
      canViewOthersPhones: true,
      hideMyPhone: false,
      approvalStatus: 'pending',
      createdAt: now - idx,
    }));
    onImport(contacts);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t.friends.importModalTitle}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#090412]/80 p-4 backdrop-blur-sm"
    >
      <div className="max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-2xl border border-[#E5B84B]/30 bg-[#1A0F30] p-6">
        <div className="mb-5 flex items-center justify-between border-b border-[#E5B84B]/15 pb-4">
          <h3 className="font-display text-2xl font-semibold text-[#FAF5E9]">
            {t.friends.importModalTitle}
          </h3>
          <button
            type="button"
            disabled={processing}
            onClick={onClose}
            aria-label={t.friends.closeBtn}
            className="rounded-lg p-2 text-[#C7BBD6] hover:bg-[#2B1A4D] hover:text-[#FAF5E9] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* 3 Import Source Tabs */}
        <div className="mb-5 flex flex-wrap gap-2 rounded-lg border border-[#E5B84B]/20 bg-[#140924] p-1">
          {([
            { id: 'text', label: t.friends.tabText, icon: FileText },
            { id: 'excel', label: t.friends.tabExcel, icon: FileSpreadsheet },
            { id: 'image', label: t.friends.tabImage, icon: ImageUp },
          ] as const).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setActiveTab(id);
                setError('');
              }}
              className={`flex flex-1 items-center justify-center gap-2 rounded-md px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === id
                  ? 'bg-[#E5B84B] text-[#140924]'
                  : 'text-[#C7BBD6] hover:text-[#FAF5E9]'
              }`}
            >
              <Icon className="h-4 w-4" />
              {label}
            </button>
          ))}
        </div>

        {activeTab === 'text' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs leading-relaxed text-[#C7BBD6]">{t.friends.textHint}</p>
              <VoiceInputButton
                language={language}
                onResult={(spoken) => setTextInput((prev) => (prev ? `${prev}\n${spoken}` : spoken))}
                onUnsupported={onNotify}
              />
            </div>
            <textarea
              rows={5}
              value={textInput}
              onChange={(e) => setTextInput(e.target.value)}
              placeholder={t.friends.textPlaceholder}
              className="w-full rounded-lg border border-[#E5B84B]/25 bg-[#140924] px-3.5 py-2.5 text-sm text-[#FAF5E9] placeholder-[#9B8CB3] outline-none focus:border-[#E5B84B]"
            />
            <button
              type="button"
              onClick={handleParseText}
              className="rounded-lg border border-[#E5B84B]/55 px-4 py-2 text-xs font-semibold text-[#F2CF73] hover:bg-[#E5B84B]/10 cursor-pointer"
            >
              {t.friends.parseBtn}
            </button>
          </div>
        )}

        {activeTab === 'excel' && (
          <div className="rounded-xl border border-dashed border-[#E5B84B]/35 bg-[#140924] p-8 text-center">
            <FileSpreadsheet className="mx-auto h-9 w-9 text-[#E5B84B]" />
            <p className="mx-auto mt-3 max-w-md text-xs leading-relaxed text-[#C7BBD6]">
              {t.friends.excelHint}
            </p>
            <input
              ref={excelRef}
              type="file"
              accept=".xlsx,.xls,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
              className="sr-only"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleExcelFile(f);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              disabled={processing}
              onClick={() => excelRef.current?.click()}
              className="mt-4 inline-flex items-center gap-2 rounded-lg border border-[#E5B84B]/55 px-5 py-2.5 text-xs font-semibold text-[#F2CF73] hover:bg-[#E5B84B]/10 disabled:opacity-50 cursor-pointer"
            >
              {processing && <Loader2 className="h-4 w-4 animate-spin" />}
              {t.friends.chooseExcelBtn}
            </button>
          </div>
        )}

        {activeTab === 'image' && (
          <div className="rounded-xl border border-dashed border-[#E5B84B]/35 bg-[#140924] p-8 text-center">
            <ImageUp className="mx-auto h-9 w-9 text-[#E5B84B]" />
            <p className="mx-auto mt-3 max-w-md text-xs leading-relaxed text-[#C7BBD6]">
              {processing ? t.friends.extractingLabel : t.friends.imageHint}
            </p>
            <input
              ref={imageRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleImageFile(f);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              disabled={processing}
              onClick={() => imageRef.current?.click()}
              className="mt-4 inline-flex items-center gap-2 rounded-lg border border-[#E5B84B]/55 px-5 py-2.5 text-xs font-semibold text-[#F2CF73] hover:bg-[#E5B84B]/10 disabled:opacity-50 cursor-pointer"
            >
              {processing && <Loader2 className="h-4 w-4 animate-spin" />}
              {processing ? t.friends.extractingLabel : t.friends.chooseImageBtn}
            </button>
          </div>
        )}

        {error && <p className="mt-4 text-xs text-rose-300">{error}</p>}

        {previewRows.length > 0 && (
          <div className="mt-6 space-y-3 border-t border-[#E5B84B]/15 pt-5">
            <p className="text-sm font-semibold text-[#F2CF73]">
              {t.friends.previewTitle(previewRows.length)}
            </p>
            <div className="max-h-72 overflow-auto rounded-lg border border-[#E5B84B]/20 bg-[#140924]">
              <table className="w-full min-w-[640px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#E5B84B]/15 text-[#9B8CB3]">
                    <th className="px-2.5 py-2 font-medium">{t.friends.nameLabel}</th>
                    <th className="px-2.5 py-2 font-medium">{t.friends.phoneLabel}</th>
                    <th className="px-2.5 py-2 font-medium">{t.friends.villageLabel}</th>
                    <th className="px-2.5 py-2 font-medium">{t.friends.locationLabel}</th>
                    <th className="px-2.5 py-2 font-medium">{t.friends.schoolLabel}</th>
                    <th className="px-2.5 py-2 font-medium">वाढदिवस</th>
                    <th className="w-10 px-2 py-2" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5B84B]/10">
                  {previewRows.map((row) => (
                    <tr key={row.id}>
                      <td className="p-1.5">
                        <input
                          value={row.name}
                          onChange={(e) => updateDraft(row.id, 'name', e.target.value)}
                          className="w-full rounded bg-[#1A0F30] px-2 py-1 text-[#FAF5E9] outline-none focus:ring-1 focus:ring-[#E5B84B]"
                        />
                      </td>
                      <td className="p-1.5">
                        <input
                          value={row.phone}
                          onChange={(e) => updateDraft(row.id, 'phone', e.target.value)}
                          className="w-full rounded bg-[#1A0F30] px-2 py-1 text-[#FAF5E9] tabular-nums outline-none focus:ring-1 focus:ring-[#E5B84B]"
                        />
                      </td>
                      <td className="p-1.5">
                        <input
                          value={row.village}
                          onChange={(e) => updateDraft(row.id, 'village', e.target.value)}
                          className="w-full rounded bg-[#1A0F30] px-2 py-1 text-[#FAF5E9] outline-none focus:ring-1 focus:ring-[#E5B84B]"
                        />
                      </td>
                      <td className="p-1.5">
                        <input
                          value={row.currentLocation}
                          onChange={(e) => updateDraft(row.id, 'currentLocation', e.target.value)}
                          className="w-full rounded bg-[#1A0F30] px-2 py-1 text-[#FAF5E9] outline-none focus:ring-1 focus:ring-[#E5B84B]"
                        />
                      </td>
                      <td className="p-1.5">
                        <input
                          value={row.school}
                          onChange={(e) => updateDraft(row.id, 'school', e.target.value)}
                          className="w-full rounded bg-[#1A0F30] px-2 py-1 text-[#FAF5E9] outline-none focus:ring-1 focus:ring-[#E5B84B]"
                        />
                      </td>
                      <td className="p-1.5">
                        <input
                          type="date"
                          value={row.birthDate}
                          onChange={(e) => updateDraft(row.id, 'birthDate', e.target.value)}
                          className="w-full rounded bg-[#1A0F30] px-2 py-1 text-[#FAF5E9] outline-none focus:ring-1 focus:ring-[#E5B84B] [color-scheme:dark]"
                        />
                      </td>
                      <td className="p-1.5 text-center">
                        <button
                          type="button"
                          onClick={() => removeDraft(row.id)}
                          aria-label={t.friends.removeRow}
                          className="rounded p-1 text-[#9B8CB3] hover:bg-rose-950/60 hover:text-rose-300 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        <div className="mt-6 flex items-center justify-end gap-3 border-t border-[#E5B84B]/15 pt-4">
          <button
            type="button"
            disabled={processing}
            onClick={onClose}
            className="rounded-lg border border-[#E5B84B]/25 px-4 py-2 text-sm text-[#C7BBD6] hover:bg-[#2B1A4D] hover:text-[#FAF5E9] cursor-pointer"
          >
            {t.friends.closeBtn}
          </button>
          {previewRows.length > 0 && (
            <button
              type="button"
              onClick={handleConfirmImport}
              className="gold-button rounded-lg px-5 py-2 text-sm font-semibold cursor-pointer"
            >
              {t.friends.importSelectedBtn(previewRows.length)}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
