import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Download,
  FileSpreadsheet,
  Loader2,
  Lock,
  Plus,
  Save,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import * as XLSX from 'xlsx';
import mammoth from 'mammoth';
import type { FamilyEvent, InviteeRecord, Language } from '../types';
import { fetchEventInvitees, replaceEventInvitees } from '../utils/eventsStore';
import { getAuthJsonHeaders } from '../utils/firebase';
import { sanitizePhoneDigits, sanitizePlainText } from '../utils/security';
import { MarathiInput } from './MarathiInput';

interface GuestListModalProps {
  event: FamilyEvent;
  language: Language;
  onClose: () => void;
  onUpdatedCount: (eventId: string, count: number) => void;
  onNotify: (msg: string) => void;
}

interface DraftInvitee {
  id: string;
  name: string;
  phone: string;
  village: string;
  address: string;
  familyCount: number;
  sourceFile: string;
}

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB

function safeExcelCell(val: string): string {
  if (!val) return '';
  return /^[=+\-@\t\r]/.test(val) ? `'${val}` : val;
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read file'));
    reader.readAsDataURL(file);
  });
}

function parseTextLines(rawText: string, sourceFile: string): DraftInvitee[] {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length >= 2);
  const out: DraftInvitee[] = [];

  lines.forEach((line, idx) => {
    const phoneMatch = line.match(/(?:\+91[\s-]?)?([6-9]\d{9}|\d{10,12})/);
    const phone = phoneMatch ? sanitizePhoneDigits(phoneMatch[1] || phoneMatch[0]) : '';
    const withoutPhone = phoneMatch ? line.replace(phoneMatch[0], ' ') : line;
    const parts = withoutPhone
      .split(/[,|\t;]+/)
      .map((p) => p.replace(/^[\d.)\s-]+/, '').trim())
      .filter(Boolean);

    const name = sanitizePlainText(parts[0] || '', 120);
    if (!name && !phone) return;
    const village = sanitizePlainText(parts[1] || '', 100);
    const address = sanitizePlainText(parts[2] || '', 300);
    const countNum = Number((parts[3] || '').replace(/\D/g, ''));
    const familyCount = Number.isFinite(countNum) && countNum >= 1 ? Math.min(100, countNum) : 1;

    out.push({
      id: `inv-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
      name: name || phone,
      phone,
      village,
      address,
      familyCount,
      sourceFile,
    });
  });

  return out;
}

function mapSpreadsheetRows(rows: Record<string, unknown>[], sourceFile: string): DraftInvitee[] {
  const out: DraftInvitee[] = [];
  rows.forEach((row, idx) => {
    const lowerEntries = Object.entries(row).map(([k, v]) => [k.toLowerCase().trim(), String(v ?? '').trim()] as const);
    const pick = (keys: string[]) => {
      for (const [k, v] of lowerEntries) {
        if (keys.some((needle) => k.includes(needle)) && v) return v;
      }
      return '';
    };
    const vals = lowerEntries.map((e) => e[1]).filter(Boolean);

    const name = sanitizePlainText(
      pick(['name', 'नाव', 'guest', 'invitee', 'निमंत्रित', 'व्यक्ती', 'full']) || vals[0] || '',
      120
    );
    const phone = sanitizePhoneDigits(
      pick(['phone', 'mobile', 'mob', 'contact', 'मोबाईल', 'मोबाइल', 'फोन', 'नंबर', 'क्रमांक']) ||
        vals.find((v) => /\d{7,}/.test(v.replace(/\D/g, ''))) ||
        ''
    );
    if (!name && !phone) return;

    const village = sanitizePlainText(pick(['village', 'गाव', 'town', 'city', 'शहर']), 100);
    const address = sanitizePlainText(pick(['address', 'पत्ता', 'addr', 'location', 'ठिकाण']), 300);
    const countRaw = pick(['count', 'family', 'member', 'संख्या', 'सदस्य', 'कुटुंब', 'qty', 'total']);
    const countNum = Number(countRaw.replace(/\D/g, ''));
    const familyCount = Number.isFinite(countNum) && countNum >= 1 ? Math.min(100, countNum) : 1;

    out.push({
      id: `inv-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
      name: name || phone,
      phone,
      village,
      address,
      familyCount,
      sourceFile,
    });
  });
  return out;
}

export function GuestListModal({
  event,
  language,
  onClose,
  onUpdatedCount,
  onNotify,
}: GuestListModalProps) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [loading, setLoading] = useState(true);
  const [parsing, setParsing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [rows, setRows] = useState<DraftInvitee[]>([]);
  const [existingIds, setExistingIds] = useState<string[]>([]);
  const [error, setError] = useState('');

  // Quick manual add row
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newVillage, setNewVillage] = useState('');
  const [newAddress, setNewAddress] = useState('');
  const [newCount, setNewCount] = useState(1);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    fetchEventInvitees(event.id)
      .then((list: InviteeRecord[]) => {
        if (!active) return;
        setExistingIds(list.map((i) => i.id));
        setRows(
          list.map((i) => ({
            id: i.id,
            name: i.name,
            phone: i.phone,
            village: i.village,
            address: i.address,
            familyCount: i.familyCount,
            sourceFile: i.sourceFile || 'manual',
          }))
        );
      })
      .catch(() => {
        if (!active) return;
        setError('ही निमंत्रितांची यादी पाहण्याची परवानगी फक्त कार्यक्रमाचे यजमान आणि ॲडमिनलाच आहे.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [event.id]);

  // Duplicate detection (matching phone OR matching normalized name)
  const duplicateIds = useMemo(() => {
    const seenPhones = new Set<string>();
    const seenNames = new Set<string>();
    const dups = new Set<string>();
    rows.forEach((r) => {
      const p = sanitizePhoneDigits(r.phone);
      const n = r.name.trim().toLowerCase();
      if ((p && p.length >= 7 && seenPhones.has(p)) || (n && seenNames.has(n))) {
        dups.add(r.id);
      }
      if (p && p.length >= 7) seenPhones.add(p);
      if (n) seenNames.add(n);
    });
    return dups;
  }, [rows]);

  const totalMembersCount = useMemo(
    () => rows.reduce((sum, r) => sum + Math.max(1, Number(r.familyCount) || 1), 0),
    [rows]
  );

  const handleFileUpload = async (file: File) => {
    setError('');
    if (file.size > MAX_UPLOAD_BYTES) {
      setError('फाईल खूप मोठी आहे. कृपया 10 MB पेक्षा लहान फाईल अपलोड करा.');
      return;
    }

    const ext = (file.name.split('.').pop() || '').toLowerCase();
    setParsing(true);
    try {
      let extracted: DraftInvitee[] = [];
      const srcName = sanitizePlainText(file.name, 120);

      if (ext === 'xlsx' || ext === 'xls' || ext === 'csv') {
        const buffer = await file.arrayBuffer();
        const wb = XLSX.read(buffer, { type: 'array' });
        const firstSheet = wb.Sheets[wb.SheetNames[0]];
        const jsonRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(firstSheet, { defval: '' });
        extracted = mapSpreadsheetRows(jsonRows, srcName);
      } else if (ext === 'txt') {
        const text = await file.text();
        extracted = parseTextLines(text, srcName);
      } else if (ext === 'docx') {
        const buffer = await file.arrayBuffer();
        const result = await mammoth.extractRawText({ arrayBuffer: buffer });
        extracted = parseTextLines(result.value || '', srcName);
      } else if (ext === 'pdf' || ext === 'jpg' || ext === 'jpeg' || ext === 'png' || ext === 'webp') {
        const base64 = await fileToBase64(file);
        const mimeType =
          ext === 'pdf'
            ? 'application/pdf'
            : ext === 'jpg' || ext === 'jpeg'
              ? 'image/jpeg'
              : ext === 'png'
                ? 'image/png'
                : 'image/webp';
        const authHeaders = await getAuthJsonHeaders();
        const res = await fetch('/api/extract-invitees', {
          method: 'POST',
          headers: authHeaders,
          body: JSON.stringify({ fileBase64: base64, mimeType }),
        });
        const ct = res.headers.get('content-type') || '';
        if (!ct.includes('application/json')) {
          throw new Error('PDF / फोटो OCR साठी सर्व्हर कनेक्शन आवश्यक आहे. कृपया Excel/CSV वापरा किंवा Publish करा.');
        }
        const data = (await res.json()) as { invitees?: Array<Partial<DraftInvitee>>; error?: string };
        if (!res.ok) throw new Error(data.error || 'फाईल वाचता आली नाही.');
        extracted = (data.invitees || []).map((row, idx) => ({
          id: `inv-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
          name: sanitizePlainText(row.name || '', 120),
          phone: sanitizePhoneDigits(row.phone || '').slice(0, 20),
          village: sanitizePlainText(row.village || '', 100),
          address: sanitizePlainText(row.address || '', 300),
          familyCount: Math.max(1, Math.min(100, Number(row.familyCount) || 1)),
          sourceFile: srcName,
        }));
      } else {
        throw new Error('असमर्थित फाईल प्रकार. कृपया .xlsx, .xls, .csv, .pdf, .docx, .txt किंवा फोटो अपलोड करा.');
      }

      if (extracted.length === 0) {
        setError('या फाईलमधून निमंत्रितांची स्पष्ट नावे/नंबर सापडले नाहीत.');
      } else {
        setRows((prev) => [...prev, ...extracted].slice(0, 500));
        onNotify(`${extracted.length} निमंत्रित यादीत जोडले गेले! तपासून "यादी सेव्ह करा" दाबा.`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'फाईल वाचताना अडचण आली.');
    } finally {
      setParsing(false);
    }
  };

  const handleAddManual = () => {
    const cleanName = sanitizePlainText(newName, 120);
    const cleanPhone = sanitizePhoneDigits(newPhone).slice(0, 20);
    if (!cleanName && !cleanPhone) return;
    setRows((prev) => [
      {
        id: `inv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: cleanName || cleanPhone,
        phone: cleanPhone,
        village: sanitizePlainText(newVillage, 100),
        address: sanitizePlainText(newAddress, 300),
        familyCount: Math.max(1, Math.min(100, Number(newCount) || 1)),
        sourceFile: 'manual',
      },
      ...prev,
    ]);
    setNewName('');
    setNewPhone('');
    setNewVillage('');
    setNewAddress('');
    setNewCount(1);
  };

  const handleRemoveDuplicates = () => {
    const count = duplicateIds.size;
    setRows((prev) => prev.filter((r) => !duplicateIds.has(r.id)));
    onNotify(`${count} डुप्लिकेट नोंदी काढून टाकल्या.`);
  };

  const handleSave = async () => {
    setSaving(true);
    setError('');
    try {
      const saved = await replaceEventInvitees(event.id, event.ownerUid, rows, existingIds);
      setExistingIds(saved.map((s) => s.id));
      onUpdatedCount(event.id, saved.length);
      onNotify(`निमंत्रितांची यादी सुरक्षितपणे सेव्ह झाली (${saved.length} कुटुंबे)!`);
      onClose();
    } catch {
      setError('यादी सेव्ह करताना अडचण आली. कृपया पुन्हा प्रयत्न करा.');
    } finally {
      setSaving(false);
    }
  };

  const handleExport = (format: 'xlsx' | 'csv') => {
    if (rows.length === 0) return;
    const sheetRows = rows.map((r) => ({
      'निमंत्रित व्यक्तीचे नाव': safeExcelCell(r.name),
      'मोबाईल नंबर': safeExcelCell(r.phone),
      गाव: safeExcelCell(r.village),
      पत्ता: safeExcelCell(r.address),
      'कुटुंबातील सदस्य': Math.max(1, Number(r.familyCount) || 1),
    }));
    const sheet = XLSX.utils.json_to_sheet(sheetRows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, sheet, 'Invitees');
    const fileName = `Nimantrit_${event.hostName.replace(/\s+/g, '_')}_${event.eventDate}.${format}`;
    if (format === 'csv') {
      XLSX.writeFile(wb, fileName, { bookType: 'csv' });
    } else {
      XLSX.writeFile(wb, fileName);
    }
    onNotify(`यादी ${format.toUpperCase()} स्वरूपात डाउनलोड झाली!`);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/80 p-3 backdrop-blur-sm sm:p-6"
    >
      <div className="my-4 w-full max-w-5xl rounded-2xl border border-[#E5B84B]/35 bg-[#160C2A] p-5 shadow-2xl sm:p-6">
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3 border-b border-[#E5B84B]/15 pb-4">
          <div>
            <div className="flex items-center gap-2">
              <Lock className="h-4 w-4 text-[#E5B84B]" />
              <h3 className="font-display text-2xl font-semibold text-[#F7E19C]">
                निमंत्रितांची यादी (खाजगी)
              </h3>
            </div>
            <p className="mt-1 text-xs text-[#C7BBD6]">
              {event.hostName} · ही यादी फक्त कार्यक्रमाचे यजमान आणि अ‍ॅडमिनलाच दिसते.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="बंद करा"
            className="rounded-lg border border-[#E5B84B]/25 p-2 text-[#C7BBD6] hover:text-[#FAF5E9] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Upload & Export Bar */}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E5B84B]/20 bg-[#1A0F30] p-4">
          <div>
            <p className="text-sm font-semibold text-[#FAF5E9]">फाईलमधून यादी अपलोड करा</p>
            <p className="text-[11px] text-[#9B8CB3]">
              समर्थित प्रकार: .xlsx, .xls, .csv, .pdf (OCR), .docx, .txt, JPG/PNG फोटो (कमाल 10 MB)
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={parsing}
              onClick={() => fileRef.current?.click()}
              className="gold-button flex min-h-[42px] items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              {parsing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
              {parsing ? 'वाचत आहे...' : 'यादी अपलोड करा'}
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".xlsx,.xls,.csv,.pdf,.docx,.txt,image/jpeg,image/png,image/webp"
              className="sr-only"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleFileUpload(f);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              disabled={rows.length === 0}
              onClick={() => handleExport('xlsx')}
              className="flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#E5B84B]/30 px-3 py-2 text-xs font-medium text-[#F2CF73] hover:bg-[#E5B84B]/10 disabled:opacity-40 cursor-pointer"
            >
              <FileSpreadsheet className="h-4 w-4" />
              Excel
            </button>
            <button
              type="button"
              disabled={rows.length === 0}
              onClick={() => handleExport('csv')}
              className="flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#E5B84B]/30 px-3 py-2 text-xs font-medium text-[#C7BBD6] hover:text-[#FAF5E9] disabled:opacity-40 cursor-pointer"
            >
              <Download className="h-4 w-4" />
              CSV
            </button>
          </div>
        </div>

        {/* Summary & Duplicate Alert */}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-4 text-[#C7BBD6]">
            <span>
              एकूण कुटुंबे: <strong className="text-base text-[#F2CF73] tabular-nums">{rows.length}</strong>
            </span>
            <span>
              एकूण सदस्य अंदाज: <strong className="text-base text-[#FAF5E9] tabular-nums">{totalMembersCount}</strong>
            </span>
          </div>
          {duplicateIds.size > 0 && (
            <button
              type="button"
              onClick={handleRemoveDuplicates}
              className="flex items-center gap-1.5 rounded-lg border border-amber-400/50 bg-amber-950/40 px-3 py-1.5 font-medium text-amber-200 hover:bg-amber-900/45 cursor-pointer"
            >
              <AlertTriangle className="h-3.5 w-3.5" />
              {duplicateIds.size} डुप्लिकेट नोंदी आढळल्या — काढून टाका
            </button>
          )}
        </div>

        {error && (
          <div className="mb-4 rounded-xl border border-rose-500/40 bg-rose-950/35 px-4 py-2.5 text-xs text-rose-200">
            {error}
          </div>
        )}

        {/* Quick Manual Add Row */}
        <div className="mb-4 grid grid-cols-1 gap-2 rounded-xl border border-[#E5B84B]/15 bg-[#140924] p-3 sm:grid-cols-6">
          <div className="sm:col-span-2">
            <MarathiInput
              language={language}
              value={newName}
              onChange={setNewName}
              placeholder="निमंत्रिताचे नाव"
              onNotify={onNotify}
            />
          </div>
          <input
            type="tel"
            inputMode="tel"
            value={newPhone}
            onChange={(e) => setNewPhone(sanitizePhoneDigits(e.target.value))}
            placeholder="मोबाईल नंबर"
            className="rounded-xl border border-[#E5B84B]/25 bg-[#1A0F30] px-3 py-2.5 text-sm text-[#FAF5E9] placeholder-[#9B8CB3] outline-none tabular-nums"
          />
          <input
            type="text"
            value={newVillage}
            onChange={(e) => setNewVillage(e.target.value)}
            placeholder="गाव"
            className="rounded-xl border border-[#E5B84B]/25 bg-[#1A0F30] px-3 py-2.5 text-sm text-[#FAF5E9] placeholder-[#9B8CB3] outline-none"
          />
          <input
            type="number"
            min={1}
            max={100}
            value={newCount}
            onChange={(e) => setNewCount(Math.max(1, Math.min(100, Number(e.target.value) || 1)))}
            placeholder="सदस्य"
            className="rounded-xl border border-[#E5B84B]/25 bg-[#1A0F30] px-3 py-2.5 text-sm text-[#FAF5E9] outline-none tabular-nums"
          />
          <button
            type="button"
            onClick={handleAddManual}
            className="flex min-h-[42px] items-center justify-center gap-1 rounded-xl border border-[#E5B84B]/40 bg-[#2B1A4D] px-3 py-2 text-xs font-semibold text-[#F7E19C] hover:bg-[#3A2465] cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            जोडा
          </button>
          <input
            type="text"
            value={newAddress}
            onChange={(e) => setNewAddress(e.target.value)}
            placeholder="संपूर्ण पत्ता (ऐच्छिक)"
            className="rounded-xl border border-[#E5B84B]/25 bg-[#1A0F30] px-3 py-2 text-xs text-[#FAF5E9] placeholder-[#9B8CB3] outline-none sm:col-span-6"
          />
        </div>

        {/* Editable Table */}
        {loading ? (
          <div className="flex items-center justify-center gap-2 py-12 text-sm text-[#F2CF73]">
            <Loader2 className="h-5 w-5 animate-spin" />
            यादी लोड होत आहे...
          </div>
        ) : rows.length === 0 ? (
          <div className="rounded-xl border border-[#E5B84B]/15 bg-[#1A0F30]/50 py-10 text-center text-sm text-[#9B8CB3]">
            अद्याप कोणतेही निमंत्रित जोडलेले नाहीत. वरील बटनाने फाईल अपलोड करा किंवा नाव जोडा.
          </div>
        ) : (
          <div className="max-h-80 overflow-auto rounded-xl border border-[#E5B84B]/20 bg-[#1A0F30]">
            <table className="w-full min-w-[680px] text-left text-xs">
              <thead className="sticky top-0 bg-[#241442] text-[#F2CF73]">
                <tr>
                  <th className="px-3 py-2.5">#</th>
                  <th className="px-3 py-2.5">नाव</th>
                  <th className="px-3 py-2.5">मोबाईल नंबर</th>
                  <th className="px-3 py-2.5">गाव</th>
                  <th className="px-3 py-2.5">पत्ता</th>
                  <th className="px-3 py-2.5">सदस्य</th>
                  <th className="px-3 py-2.5 text-right">क्रिया</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5B84B]/10">
                {rows.map((r, i) => {
                  const isDup = duplicateIds.has(r.id);
                  return (
                    <tr key={r.id} className={isDup ? 'bg-amber-950/25' : ''}>
                      <td className="px-3 py-2 text-[#9B8CB3] tabular-nums">{i + 1}</td>
                      <td className="px-2 py-1.5">
                        <input
                          value={r.name}
                          onChange={(e) =>
                            setRows((prev) =>
                              prev.map((x) => (x.id === r.id ? { ...x, name: e.target.value } : x))
                            )
                          }
                          className="w-full rounded bg-[#140924] px-2 py-1 text-[#FAF5E9] outline-none"
                        />
                      </td>
                      <td className="px-2 py-1.5">
                        <input
                          value={r.phone}
                          onChange={(e) =>
                            setRows((prev) =>
                              prev.map((x) =>
                                x.id === r.id ? { ...x, phone: sanitizePhoneDigits(e.target.value) } : x
                              )
                            )
                          }
                          className="w-32 rounded bg-[#140924] px-2 py-1 text-[#F2CF73] outline-none tabular-nums"
                        />
                      </td>
                      <td className="px-2 py-1.5">
                        <input
                          value={r.village}
                          onChange={(e) =>
                            setRows((prev) =>
                              prev.map((x) => (x.id === r.id ? { ...x, village: e.target.value } : x))
                            )
                          }
                          className="w-28 rounded bg-[#140924] px-2 py-1 text-[#FAF5E9] outline-none"
                        />
                      </td>
                      <td className="px-2 py-1.5">
                        <input
                          value={r.address}
                          onChange={(e) =>
                            setRows((prev) =>
                              prev.map((x) => (x.id === r.id ? { ...x, address: e.target.value } : x))
                            )
                          }
                          className="w-full rounded bg-[#140924] px-2 py-1 text-[#FAF5E9] outline-none"
                        />
                      </td>
                      <td className="px-2 py-1.5">
                        <input
                          type="number"
                          min={1}
                          max={100}
                          value={r.familyCount}
                          onChange={(e) =>
                            setRows((prev) =>
                              prev.map((x) =>
                                x.id === r.id
                                  ? { ...x, familyCount: Math.max(1, Math.min(100, Number(e.target.value) || 1)) }
                                  : x
                              )
                            )
                          }
                          className="w-16 rounded bg-[#140924] px-2 py-1 text-[#FAF5E9] outline-none tabular-nums"
                        />
                      </td>
                      <td className="px-3 py-2 text-right">
                        <button
                          type="button"
                          onClick={() => setRows((prev) => prev.filter((x) => x.id !== r.id))}
                          className="rounded p-1 text-[#9B8CB3] hover:text-rose-300 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Footer Save */}
        <div className="mt-5 flex flex-wrap items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-[#E5B84B]/25 px-5 py-2.5 text-sm text-[#C7BBD6] hover:bg-[#2B1A4D] cursor-pointer"
          >
            रद्द करा
          </button>
          <button
            type="button"
            disabled={saving || loading}
            onClick={() => void handleSave()}
            className="gold-button flex min-h-[44px] items-center gap-2 rounded-xl px-6 py-2.5 text-sm font-semibold cursor-pointer disabled:opacity-50"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            यादी सुरक्षित सेव्ह करा
          </button>
        </div>
      </div>
    </div>
  );
}
