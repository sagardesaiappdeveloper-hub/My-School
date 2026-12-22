import { useMemo, useState, type FormEvent } from 'react';
import {
  Ban,
  Check,
  Download,
  Eye,
  EyeOff,
  MapPin,
  MessageCircle,
  Pencil,
  Phone,
  Search,
  ShieldCheck,
  Trash2,
  Upload,
  UserPlus,
  X,
} from 'lucide-react';
import * as XLSX from 'xlsx';
import type { Translations } from '../i18n';
import type { FriendContact, Language } from '../types';
import {
  buildTelUrl,
  buildWhatsAppUrl,
  formatPhoneDisplay,
  sanitizePhoneDigits,
  sanitizePlainText,
} from '../utils/security';
import { FriendImportModal } from './FriendImportModal';
import { VoiceInputButton } from './VoiceInputButton';

type PreviewRole = 'admin' | 'member' | 'blocked';

interface FriendsDirectoryProps {
  friends: FriendContact[];
  language: Language;
  t: Translations;
  previewRole: PreviewRole;
  canSwitchPreview?: boolean;
  onChangePreviewRole: (role: PreviewRole) => void;
  requireApproval: boolean;
  onAddFriendsBatch: (contacts: FriendContact[]) => void;
  onUpdateFriend: (contact: FriendContact) => void;
  onDeleteRequest: (contact: FriendContact) => void;
  onNotify?: (msg: string) => void;
}

function safeExcelCell(val: string): string {
  if (!val) return '';
  return /^[=+\-@\t\r]/.test(val) ? `'${val}` : val;
}

export function FriendsDirectory({
  friends,
  language,
  t,
  previewRole,
  canSwitchPreview = false,
  onChangePreviewRole,
  requireApproval,
  onAddFriendsBatch,
  onUpdateFriend,
  onDeleteRequest,
  onNotify,
}: FriendsDirectoryProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [village, setVillage] = useState('');
  const [currentLocation, setCurrentLocation] = useState('');
  const [school, setSchool] = useState('');
  const [hideMyPhone, setHideMyPhone] = useState(false);
  const [error, setError] = useState('');

  const [searchQuery, setSearchQuery] = useState('');
  const [importOpen, setImportOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'approved'>('all');

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setPhone('');
    setVillage('');
    setCurrentLocation('');
    setSchool('');
    setHideMyPhone(false);
    setError('');
  };

  const handleStartEdit = (contact: FriendContact) => {
    setEditingId(contact.id);
    setName(contact.name);
    setPhone(contact.phone);
    setVillage(contact.village);
    setCurrentLocation(contact.currentLocation);
    setSchool(contact.school);
    setHideMyPhone(contact.hideMyPhone);
    setError('');
    document.getElementById('friend-form')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleanName = sanitizePlainText(name, 100);
    const cleanPhone = sanitizePhoneDigits(phone);
    if (!cleanName && !cleanPhone) {
      setError(t.friends.validationNameOrPhone);
      return;
    }
    const cleanVillage = sanitizePlainText(village, 80);
    const cleanLoc = sanitizePlainText(currentLocation, 100);
    const cleanSchool = sanitizePlainText(school, 100);

    if (editingId) {
      const existing = friends.find((f) => f.id === editingId);
      if (existing) {
        onUpdateFriend({
          ...existing,
          name: cleanName || cleanPhone,
          phone: cleanPhone,
          village: cleanVillage,
          currentLocation: cleanLoc,
          school: cleanSchool,
          hideMyPhone,
        });
      }
      resetForm();
      return;
    }

    const newFriend: FriendContact = {
      id: `friend-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: cleanName || cleanPhone,
      phone: cleanPhone,
      village: cleanVillage,
      currentLocation: cleanLoc,
      school: cleanSchool,
      isBlocked: false,
      canViewOthersPhones: true,
      hideMyPhone,
      approvalStatus: requireApproval ? 'pending' : 'approved',
      createdAt: Date.now(),
    };
    onAddFriendsBatch([newFriend]);
    resetForm();
  };

  const pendingCount = useMemo(
    () => friends.filter((f) => f.approvalStatus === 'pending').length,
    [friends]
  );

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const qDigits = searchQuery.replace(/\D/g, '');
    return friends.filter((f) => {
      if (previewRole !== 'admin' && f.approvalStatus !== 'approved') return false;
      if (previewRole === 'admin' && statusFilter !== 'all' && f.approvalStatus !== statusFilter) {
        return false;
      }
      if (!q) return true;
      const textMatch = [f.name, f.village, f.currentLocation, f.school]
        .join(' ')
        .toLowerCase()
        .includes(q);
      const phoneAllowedInSearch =
        previewRole === 'admin' || (previewRole === 'member' && !f.hideMyPhone);
      const phoneMatch = phoneAllowedInSearch && qDigits.length > 0 && f.phone.includes(qDigits);
      return textMatch || phoneMatch;
    });
  }, [friends, searchQuery, previewRole, statusFilter]);

  const blockedCount = useMemo(
    () => friends.filter((f) => f.isBlocked || !f.canViewOthersPhones).length,
    [friends]
  );

  const handleExportExcel = () => {
    if (friends.length === 0) return;
    const rows = friends.map((f) => ({
      Name: safeExcelCell(f.name),
      Phone: safeExcelCell(f.phone),
      Village: safeExcelCell(f.village),
      CurrentLocation: safeExcelCell(f.currentLocation),
      School: safeExcelCell(f.school),
      Blocked: f.isBlocked ? 'Yes' : 'No',
      CanViewPhones: f.canViewOthersPhones ? 'Yes' : 'No',
      HideOwnPhone: f.hideMyPhone ? 'Yes' : 'No',
    }));
    const sheet = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, sheet, 'Friends');
    XLSX.writeFile(wb, `Magic_Moment_Friends_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  return (
    <section id="friends" className="border-t border-[#E5B84B]/15 bg-[#120822]">
      <div className="mx-auto max-w-6xl px-5 py-20 md:px-8">
        {/* Header & Bulk Actions */}
        <div className="mb-8 flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
          <div className="max-w-2xl">
            <h2 className="font-display text-3xl font-semibold tracking-tight text-[#FAF5E9] md:text-4xl">
              {t.friends.title}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#C7BBD6] md:text-base">
              {t.friends.subtitle}
            </p>
            <p className="mt-1.5 text-xs text-[#9B8CB3]">{t.friends.drivePrivacyNote}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setImportOpen(true)}
              className="gold-button flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold whitespace-nowrap cursor-pointer"
            >
              <Upload className="h-3.5 w-3.5" />
              {t.friends.importBtn}
            </button>
            <button
              type="button"
              disabled={friends.length === 0}
              onClick={handleExportExcel}
              className="flex items-center gap-1.5 rounded-lg border border-[#E5B84B]/35 px-4 py-2 text-xs font-medium text-[#F2CF73] hover:bg-[#E5B84B]/10 disabled:opacity-40 whitespace-nowrap cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              {t.friends.exportBtn}
            </button>
          </div>
        </div>

        {/* Summary Numbers */}
        <div className="mb-8 flex flex-wrap items-center gap-x-8 gap-y-3 border-y border-[#E5B84B]/15 py-4 text-xs text-[#C7BBD6]">
          <div className="flex items-baseline gap-2">
            <span className="font-display text-2xl font-semibold text-[#F2CF73] tabular-nums">
              {friends.length}
            </span>
            <span>{t.friends.statTotal}</span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="font-display text-2xl font-semibold text-[#FAF5E9] tabular-nums">
              {friends.length - blockedCount}
            </span>
            <span>{t.friends.statVisible}</span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="font-display text-2xl font-semibold text-rose-300 tabular-nums">
              {blockedCount}
            </span>
            <span>{t.friends.statBlocked}</span>
          </div>
          {previewRole === 'admin' && (
            <div className="flex items-baseline gap-2">
              <span className="font-display text-2xl font-semibold text-amber-300 tabular-nums">
                {pendingCount}
              </span>
              <span>{t.approval.pendingLabel}</span>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[0.82fr_1.48fr]">
          {/* Add / Edit Friend Form */}
          <form
            id="friend-form"
            onSubmit={handleSubmit}
            className="space-y-4 rounded-2xl border border-[#E5B84B]/20 bg-[#1A0F30] p-6"
          >
            <h3 className="font-display text-xl font-semibold text-[#FAF5E9]">
              {editingId ? t.friends.editTitle : t.friends.addTitle}
            </h3>

            <div>
              <label htmlFor="fr-name" className="mb-1 block text-xs font-medium text-[#C7BBD6]">
                {t.friends.nameLabel}
              </label>
              <div className="flex items-center gap-1.5 rounded-lg border border-[#E5B84B]/25 bg-[#140924] pr-1.5 focus-within:border-[#E5B84B]">
                <input
                  id="fr-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={t.friends.namePlaceholder}
                  className="min-w-0 flex-1 bg-transparent px-3.5 py-2.5 text-sm text-[#FAF5E9] placeholder-[#9B8CB3] outline-none"
                />
                <VoiceInputButton
                  language={language}
                  onResult={(text) => setName((prev) => (prev ? `${prev} ${text}` : text))}
                  onUnsupported={onNotify}
                />
              </div>
            </div>

            <div>
              <label htmlFor="fr-phone" className="mb-1 block text-xs font-medium text-[#C7BBD6]">
                {t.friends.phoneLabel}
              </label>
              <div className="flex items-center gap-1.5 rounded-lg border border-[#E5B84B]/25 bg-[#140924] pr-1.5 focus-within:border-[#E5B84B]">
                <input
                  id="fr-phone"
                  type="tel"
                  inputMode="tel"
                  value={phone}
                  onChange={(e) => setPhone(sanitizePhoneDigits(e.target.value))}
                  placeholder={t.friends.phonePlaceholder}
                  className="min-w-0 flex-1 bg-transparent px-3.5 py-2.5 text-sm text-[#FAF5E9] placeholder-[#9B8CB3] tabular-nums outline-none"
                />
                <VoiceInputButton
                  language={language}
                  digitsOnly
                  onResult={(digits) => setPhone((prev) => `${prev}${digits}`.slice(0, 15))}
                  onUnsupported={onNotify}
                />
              </div>
            </div>

            <div>
              <label htmlFor="fr-village" className="mb-1 block text-xs font-medium text-[#C7BBD6]">
                {t.friends.villageLabel}
              </label>
              <div className="flex items-center gap-1.5 rounded-lg border border-[#E5B84B]/25 bg-[#140924] pr-1.5 focus-within:border-[#E5B84B]">
                <input
                  id="fr-village"
                  type="text"
                  value={village}
                  onChange={(e) => setVillage(e.target.value)}
                  placeholder={t.friends.villagePlaceholder}
                  className="min-w-0 flex-1 bg-transparent px-3.5 py-2.5 text-sm text-[#FAF5E9] placeholder-[#9B8CB3] outline-none"
                />
                <VoiceInputButton
                  language={language}
                  onResult={(text) => setVillage((prev) => (prev ? `${prev} ${text}` : text))}
                  onUnsupported={onNotify}
                />
              </div>
            </div>

            <div>
              <label htmlFor="fr-location" className="mb-1 block text-xs font-medium text-[#C7BBD6]">
                {t.friends.locationLabel}
              </label>
              <div className="flex items-center gap-1.5 rounded-lg border border-[#E5B84B]/25 bg-[#140924] pr-1.5 focus-within:border-[#E5B84B]">
                <input
                  id="fr-location"
                  type="text"
                  value={currentLocation}
                  onChange={(e) => setCurrentLocation(e.target.value)}
                  placeholder={t.friends.locationPlaceholder}
                  className="min-w-0 flex-1 bg-transparent px-3.5 py-2.5 text-sm text-[#FAF5E9] placeholder-[#9B8CB3] outline-none"
                />
                <VoiceInputButton
                  language={language}
                  onResult={(text) => setCurrentLocation((prev) => (prev ? `${prev} ${text}` : text))}
                  onUnsupported={onNotify}
                />
              </div>
            </div>

            <div>
              <label htmlFor="fr-school" className="mb-1 block text-xs font-medium text-[#C7BBD6]">
                {t.friends.schoolLabel}
              </label>
              <div className="flex items-center gap-1.5 rounded-lg border border-[#E5B84B]/25 bg-[#140924] pr-1.5 focus-within:border-[#E5B84B]">
                <input
                  id="fr-school"
                  type="text"
                  value={school}
                  onChange={(e) => setSchool(e.target.value)}
                  placeholder={t.friends.schoolPlaceholder}
                  className="min-w-0 flex-1 bg-transparent px-3.5 py-2.5 text-sm text-[#FAF5E9] placeholder-[#9B8CB3] outline-none"
                />
                <VoiceInputButton
                  language={language}
                  onResult={(text) => setSchool((prev) => (prev ? `${prev} ${text}` : text))}
                  onUnsupported={onNotify}
                />
              </div>
            </div>

            <label className="flex items-center gap-2.5 pt-1 text-xs text-[#C7BBD6] cursor-pointer">
              <input
                type="checkbox"
                checked={hideMyPhone}
                onChange={(e) => setHideMyPhone(e.target.checked)}
                className="h-4 w-4 rounded accent-[#E5B84B]"
              />
              <span>{t.friends.hideMyPhoneLabel}</span>
            </label>

            {error && <p className="text-xs text-rose-300">{error}</p>}

            <div className="flex items-center gap-2.5 pt-1">
              <button
                type="submit"
                className="gold-button flex flex-1 items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold cursor-pointer"
              >
                <UserPlus className="h-4 w-4" />
                {editingId ? t.friends.updateBtn : t.friends.saveBtn}
              </button>
              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="rounded-lg border border-[#E5B84B]/25 px-3.5 py-2.5 text-xs text-[#C7BBD6] hover:bg-[#2B1A4D] cursor-pointer"
                >
                  {t.friends.cancelEditBtn}
                </button>
              )}
            </div>
          </form>

          {/* Directory Search, Role Preview, and Contact List */}
          <div className="space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-1 items-center rounded-lg border border-[#E5B84B]/25 bg-[#1A0F30] pr-1.5 focus-within:border-[#E5B84B]">
                <Search className="ml-3 h-4 w-4 shrink-0 text-[#9B8CB3]" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t.friends.searchPlaceholder}
                  className="min-w-0 flex-1 bg-transparent px-2.5 py-2.5 text-sm text-[#FAF5E9] placeholder-[#9B8CB3] outline-none"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Clear search"
                    className="p-1 text-[#9B8CB3] hover:text-[#FAF5E9] cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
                <VoiceInputButton
                  language={language}
                  onResult={(text) => setSearchQuery(text)}
                  onUnsupported={onNotify}
                />
              </div>

              {canSwitchPreview && (
                <div
                  role="group"
                  aria-label={t.friends.viewModeLabel}
                  className="flex items-center gap-1 rounded-lg border border-[#E5B84B]/20 bg-[#1A0F30] p-1 shrink-0"
                >
                  {([
                    { id: 'admin', label: t.friends.adminView },
                    { id: 'member', label: t.friends.memberView },
                    { id: 'blocked', label: t.friends.blockedView },
                  ] as const).map((mode) => (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => onChangePreviewRole(mode.id)}
                      className={`rounded-md px-2.5 py-1.5 text-[11px] font-semibold whitespace-nowrap cursor-pointer ${
                        previewRole === mode.id
                          ? 'bg-[#E5B84B] text-[#140924]'
                          : 'text-[#C7BBD6] hover:text-[#FAF5E9]'
                      }`}
                    >
                      {mode.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {previewRole === 'admin' && pendingCount > 0 && (
              <div className="flex flex-wrap items-center gap-2 text-xs">
                {([
                  { id: 'all', label: t.mediaAll },
                  { id: 'pending', label: `${t.approval.pendingTab} (${pendingCount})` },
                  { id: 'approved', label: t.approval.approvedLabel },
                ] as const).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setStatusFilter(tab.id)}
                    className={`rounded-md px-3 py-1.5 font-medium cursor-pointer whitespace-nowrap ${
                      statusFilter === tab.id
                        ? 'bg-[#E5B84B] text-[#140924]'
                        : 'bg-[#1A0F30] text-[#C7BBD6] hover:text-[#FAF5E9]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            )}

            {previewRole !== 'admin' && requireApproval && (
              <p className="text-xs text-[#9B8CB3]">{t.approval.viewPendingNotice}</p>
            )}

            {previewRole === 'blocked' && (
              <div className="rounded-xl border border-rose-500/30 bg-rose-950/25 px-4 py-2.5 text-xs text-rose-200">
                {t.friends.blockedMemberNotice}
              </div>
            )}

            {friends.length === 0 ? (
              <div className="rounded-2xl border border-[#E5B84B]/20 bg-[#1A0F30]/60 px-6 py-14 text-center text-sm text-[#C7BBD6]">
                {t.friends.emptyState}
              </div>
            ) : filtered.length === 0 ? (
              <div className="rounded-2xl border border-[#E5B84B]/20 bg-[#1A0F30]/60 px-6 py-14 text-center text-sm text-[#C7BBD6]">
                {t.friends.noResults}
              </div>
            ) : (
              <div className="divide-y divide-[#E5B84B]/15 rounded-2xl border border-[#E5B84B]/20 bg-[#1A0F30]">
                {filtered.map((contact) => {
                  const isPhoneMasked =
                    previewRole === 'blocked' ||
                    (previewRole === 'member' && contact.hideMyPhone);
                  const telUrl = !isPhoneMasked ? buildTelUrl(contact.phone) : null;
                  const waUrl = !isPhoneMasked ? buildWhatsAppUrl(contact.phone) : null;

                  return (
                    <article
                      key={contact.id}
                      className={`p-5 transition-colors ${contact.isBlocked ? 'bg-rose-950/15' : ''}`}
                    >
                      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                        <div className="min-w-0 space-y-1.5">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                            <h4 className="font-display text-lg font-semibold text-[#FAF5E9]">
                              {contact.name}
                            </h4>
                            {contact.approvalStatus === 'pending' && (
                              <span className="text-[11px] font-medium text-amber-300">
                                · {t.approval.pendingLabel}
                              </span>
                            )}
                            {contact.approvalStatus === 'rejected' && (
                              <span className="text-[11px] font-medium text-rose-300">
                                · {t.approval.rejectedLabel}
                              </span>
                            )}
                            {contact.isBlocked && (
                              <span className="text-[11px] font-medium text-rose-300">
                                · {t.friends.blockBtn}
                              </span>
                            )}
                            {!contact.isBlocked && !contact.canViewOthersPhones && (
                              <span className="text-[11px] font-medium text-amber-300">
                                · {t.friends.phonesHiddenForMember}
                              </span>
                            )}
                            {contact.hideMyPhone && (
                              <span className="text-[11px] text-[#9B8CB3]">
                                · {t.friends.hiddenPhoneLabel}
                              </span>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#C7BBD6]">
                            {contact.village && (
                              <span className="inline-flex items-center gap-1">
                                <MapPin className="h-3.5 w-3.5 text-[#E5B84B]/80" />
                                {contact.village}
                              </span>
                            )}
                            {contact.village && contact.currentLocation && (
                              <span aria-hidden="true">·</span>
                            )}
                            {contact.currentLocation && <span>{contact.currentLocation}</span>}
                            {(contact.village || contact.currentLocation) && contact.school && (
                              <span aria-hidden="true">·</span>
                            )}
                            {contact.school && <span className="text-[#9B8CB3]">{contact.school}</span>}
                          </div>

                          {contact.phone && (
                            <p className="text-sm font-medium text-[#F2CF73] tabular-nums">
                              {isPhoneMasked ? '••••••••••' : formatPhoneDisplay(contact.phone)}
                            </p>
                          )}
                        </div>

                        {/* One-tap Call & WhatsApp */}
                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          {telUrl && (
                            <a
                              href={telUrl}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5B84B]/40 bg-[#140924] px-3 py-1.5 text-xs font-medium text-[#F2CF73] hover:bg-[#E5B84B]/15 whitespace-nowrap"
                            >
                              <Phone className="h-3.5 w-3.5" />
                              {t.friends.callBtn}
                            </a>
                          )}
                          {waUrl && (
                            <a
                              href={waUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-950/35 px-3 py-1.5 text-xs font-medium text-emerald-300 hover:bg-emerald-900/45 whitespace-nowrap"
                            >
                              <MessageCircle className="h-3.5 w-3.5" />
                              {t.friends.whatsappBtn}
                            </a>
                          )}
                        </div>
                      </div>

                      {/* Admin Controls */}
                      {previewRole === 'admin' && (
                        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#E5B84B]/10 pt-3">
                          <div className="flex flex-wrap items-center gap-2">
                            {contact.approvalStatus !== 'approved' && (
                              <button
                                type="button"
                                onClick={() =>
                                  onUpdateFriend({ ...contact, approvalStatus: 'approved' })
                                }
                                className="inline-flex items-center gap-1 rounded-md border border-emerald-500/45 bg-emerald-950/45 px-2.5 py-1 text-[11px] font-medium text-emerald-300 hover:bg-emerald-900/50 cursor-pointer"
                              >
                                <Check className="h-3.5 w-3.5" />
                                {t.approval.approveBtn}
                              </button>
                            )}
                            {contact.approvalStatus === 'pending' && (
                              <button
                                type="button"
                                onClick={() =>
                                  onUpdateFriend({ ...contact, approvalStatus: 'rejected' })
                                }
                                className="inline-flex items-center gap-1 rounded-md border border-rose-500/35 bg-rose-950/40 px-2.5 py-1 text-[11px] font-medium text-rose-300 hover:bg-rose-900/50 cursor-pointer"
                              >
                                <X className="h-3.5 w-3.5" />
                                {t.approval.rejectBtn}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateFriend({ ...contact, isBlocked: !contact.isBlocked })
                              }
                              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-medium cursor-pointer ${
                                contact.isBlocked
                                  ? 'bg-emerald-950/45 text-emerald-300 hover:bg-emerald-900/50'
                                  : 'bg-rose-950/40 text-rose-300 hover:bg-rose-900/50'
                              }`}
                            >
                              {contact.isBlocked ? (
                                <ShieldCheck className="h-3.5 w-3.5" />
                              ) : (
                                <Ban className="h-3.5 w-3.5" />
                              )}
                              {contact.isBlocked ? t.friends.unblockBtn : t.friends.blockBtn}
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                onUpdateFriend({
                                  ...contact,
                                  canViewOthersPhones: !contact.canViewOthersPhones,
                                })
                              }
                              className="inline-flex items-center gap-1 rounded-md border border-[#E5B84B]/20 bg-[#140924] px-2.5 py-1 text-[11px] text-[#C7BBD6] hover:text-[#F2CF73] cursor-pointer"
                            >
                              {contact.canViewOthersPhones ? (
                                <Eye className="h-3.5 w-3.5 text-[#E5B84B]" />
                              ) : (
                                <EyeOff className="h-3.5 w-3.5 text-amber-300" />
                              )}
                              {contact.canViewOthersPhones
                                ? t.friends.canViewPhones
                                : t.friends.phonesHiddenForMember}
                            </button>
                          </div>

                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleStartEdit(contact)}
                              aria-label={t.cardActions.edit}
                              className="rounded-md p-1.5 text-[#C7BBD6] hover:bg-[#2B1A4D] hover:text-[#FAF5E9] cursor-pointer"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteRequest(contact)}
                              aria-label={t.cardActions.delete}
                              className="rounded-md p-1.5 text-[#C7BBD6] hover:bg-rose-950/60 hover:text-rose-300 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {importOpen && (
        <FriendImportModal
          language={language}
          t={t}
          onImport={onAddFriendsBatch}
          onClose={() => setImportOpen(false)}
          onNotify={onNotify}
        />
      )}
    </section>
  );
}
