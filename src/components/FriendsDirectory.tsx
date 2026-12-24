import { useMemo, useState, type FormEvent } from 'react';
import {
  Ban,
  Cake,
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
import type { FriendContact, Language, MemberProfile, PhoneVisibility } from '../types';
import { PHONE_VISIBILITY_OPTIONS } from '../utils/eventMeta';
import {
  buildBirthdayWhatsAppUrl,
  formatBirthdayMarathi,
  getDaysUntilBirthday,
} from '../utils/pushNotifications';
import {
  buildTelUrl,
  buildWhatsAppUrl,
  formatPhoneDisplay,
  sanitizeBirthDate,
  sanitizePhoneDigits,
  sanitizePlainText,
} from '../utils/security';
import { FriendImportModal } from './FriendImportModal';
import { MarathiInput } from './MarathiInput';
import { VoiceInputButton } from './VoiceInputButton';

type PreviewRole = 'admin' | 'member' | 'blocked';

interface FriendsDirectoryProps {
  friends: FriendContact[];
  members?: MemberProfile[];
  currentUid?: string;
  language: Language;
  t: Translations;
  previewRole: PreviewRole;
  canSwitchPreview?: boolean;
  onChangePreviewRole: (role: PreviewRole) => void;
  requireApproval: boolean;
  onAddFriendsBatch: (contacts: FriendContact[]) => void;
  onUpdateFriend: (contact: FriendContact) => void;
  onUpdateMyPhonePrivacy?: (friendId: string, visibility: PhoneVisibility) => void;
  onDeleteRequest: (contact: FriendContact) => void;
  onNotify?: (msg: string) => void;
}

function safeExcelCell(val: string): string {
  if (!val) return '';
  return /^[=+\-@\t\r]/.test(val) ? `'${val}` : val;
}

export function FriendsDirectory({
  friends,
  members = [],
  currentUid = '',
  language,
  t,
  previewRole,
  canSwitchPreview = false,
  onChangePreviewRole,
  requireApproval,
  onAddFriendsBatch,
  onUpdateFriend,
  onUpdateMyPhonePrivacy,
  onDeleteRequest,
  onNotify,
}: FriendsDirectoryProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [village, setVillage] = useState('');
  const [currentLocation, setCurrentLocation] = useState('');
  const [school, setSchool] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [phoneVisibility, setPhoneVisibility] = useState<PhoneVisibility>('all');
  const [visibilityEditorId, setVisibilityEditorId] = useState<string | null>(null);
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
    setBirthDate('');
    setPhoneVisibility('all');
    setError('');
  };

  const handleStartEdit = (contact: FriendContact) => {
    setEditingId(contact.id);
    setName(contact.name);
    setPhone(contact.phone);
    setVillage(contact.village);
    setCurrentLocation(contact.currentLocation);
    setSchool(contact.school);
    setBirthDate(sanitizeBirthDate(contact.birthDate));
    setPhoneVisibility(contact.phoneVisibility || (contact.hideMyPhone ? 'admin_only' : 'all'));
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
    const cleanBirthDate = sanitizeBirthDate(birthDate);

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
          birthDate: cleanBirthDate,
          hideMyPhone: phoneVisibility !== 'all',
          phoneVisibility,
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
      birthDate: cleanBirthDate,
      isBlocked: false,
      canViewOthersPhones: true,
      hideMyPhone: phoneVisibility !== 'all',
      phoneVisibility,
      allowedViewerUids: [],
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
      const textMatch = [
        f.name,
        f.village,
        f.currentLocation,
        f.school,
        f.birthDate || '',
        formatBirthdayMarathi(f.birthDate),
      ]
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
      BirthDate: safeExcelCell(f.birthDate || ''),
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
              <MarathiInput
                id="fr-name"
                language={language}
                value={name}
                onChange={setName}
                placeholder={t.friends.namePlaceholder}
                allowAiPolish
                onNotify={onNotify}
              />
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
              <MarathiInput
                id="fr-village"
                language={language}
                value={village}
                onChange={setVillage}
                placeholder={t.friends.villagePlaceholder}
                onNotify={onNotify}
              />
            </div>

            <div>
              <label htmlFor="fr-location" className="mb-1 block text-xs font-medium text-[#C7BBD6]">
                {t.friends.locationLabel}
              </label>
              <MarathiInput
                id="fr-location"
                language={language}
                value={currentLocation}
                onChange={setCurrentLocation}
                placeholder={t.friends.locationPlaceholder}
                onNotify={onNotify}
              />
            </div>

            <div>
              <label htmlFor="fr-school" className="mb-1 block text-xs font-medium text-[#C7BBD6]">
                {t.friends.schoolLabel}
              </label>
              <MarathiInput
                id="fr-school"
                language={language}
                value={school}
                onChange={setSchool}
                placeholder={t.friends.schoolPlaceholder}
                onNotify={onNotify}
              />
            </div>

            <div>
              <label htmlFor="fr-birthdate" className="mb-1 flex items-center gap-1.5 text-xs font-medium text-[#F2CF73]">
                <Cake className="h-3.5 w-3.5" />
                वाढदिवस (Birth Date) — ऐच्छिक
              </label>
              <input
                id="fr-birthdate"
                type="date"
                value={birthDate}
                onChange={(e) => setBirthDate(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-[#E5B84B]/25 bg-[#140924] px-3 py-2 text-sm text-[#FAF5E9] outline-none focus:border-[#E5B84B] [color-scheme:dark]"
              />
              <p className="mt-1 text-[10px] text-[#9B8CB3]">
                वाढदिवस टाकल्यावर अ‍ॅप बंद असतानाही सर्व सदस्यांना नोटिफिकेशन जाईल.
              </p>
            </div>

            <div>
              <label htmlFor="fr-visibility" className="mb-1 block text-xs font-medium text-[#F2CF73]">
                मोबाईल नंबर गोपनीयता (कोणाला दिसावा?)
              </label>
              <select
                id="fr-visibility"
                value={phoneVisibility}
                onChange={(e) => {
                  const next = e.target.value as PhoneVisibility;
                  setPhoneVisibility(next);
                }}
                className="min-h-[44px] w-full rounded-xl border border-[#E5B84B]/25 bg-[#140924] px-3 py-2 text-sm text-[#FAF5E9] outline-none"
              >
                <option value="all" className="bg-[#140924]">सर्व सदस्यांना दिसेल (सार्वजनिक)</option>
                <option value="admin_only" className="bg-[#140924]">फक्त अ‍ॅडमिनला दिसेल (खाजगी)</option>
                <option value="none" className="bg-[#140924]">कोणालाही दिसणार नाही (संपूर्ण गोपनीय)</option>
              </select>
            </div>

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
                  const bdayLabel = formatBirthdayMarathi(contact.birthDate);
                  const bdayDays = bdayLabel ? getDaysUntilBirthday(contact.birthDate) : null;
                  const bdayWishUrl = bdayLabel
                    ? buildBirthdayWhatsAppUrl(contact, !isPhoneMasked)
                    : null;

                  return (
                    <article
                      key={contact.id}
                      className={`p-5 transition-colors ${contact.isBlocked ? 'bg-rose-950/15' : bdayDays === 0 ? 'bg-pink-950/15' : ''}`}
                    >
                      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                        <div className="min-w-0 space-y-1.5">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                            <h4 className="font-display text-lg font-semibold text-[#FAF5E9]">
                              {contact.name}
                            </h4>
                            {bdayDays === 0 && (
                              <span className="inline-flex items-center gap-1 rounded-full border border-pink-400/50 bg-pink-950/60 px-2 py-0.5 text-[10px] font-semibold text-pink-200">
                                <Cake className="h-3 w-3" /> आज वाढदिवस!
                              </span>
                            )}
                            {bdayDays === 1 && (
                              <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/40 bg-amber-950/50 px-2 py-0.5 text-[10px] font-semibold text-amber-200">
                                <Cake className="h-3 w-3" /> उद्या वाढदिवस
                              </span>
                            )}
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
                            {bdayLabel && (
                              <>
                                {(contact.village || contact.currentLocation || contact.school) && (
                                  <span aria-hidden="true">·</span>
                                )}
                                <span className="inline-flex items-center gap-1 text-pink-200">
                                  <Cake className="h-3.5 w-3.5 text-pink-300" />
                                  {bdayLabel}
                                  {bdayDays !== null && bdayDays > 1 && bdayDays <= 30 && (
                                    <span className="text-[10px] text-[#C7BBD6]">({bdayDays} दि.)</span>
                                  )}
                                </span>
                              </>
                            )}
                          </div>

                          {contact.phone && (
                            <p className="text-sm font-medium text-[#F2CF73] tabular-nums">
                              {isPhoneMasked ? '••••••••••' : formatPhoneDisplay(contact.phone)}
                            </p>
                          )}
                        </div>

                        {/* One-tap Call, WhatsApp & Birthday Wish */}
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
                          {bdayWishUrl && bdayDays !== null && bdayDays <= 7 && (
                            <a
                              href={bdayWishUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 rounded-lg border border-pink-400/45 bg-pink-950/40 px-3 py-1.5 text-xs font-medium text-pink-200 hover:bg-pink-900/50 whitespace-nowrap"
                            >
                              <Cake className="h-3.5 w-3.5" />
                              शुभेच्छा
                            </a>
                          )}
                        </div>
                      </div>

                      {/* Member Own Phone Privacy Control */}
                      {previewRole !== 'admin' && currentUid && contact.ownerUid === currentUid && onUpdateMyPhonePrivacy && (
                        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[#E5B84B]/10 pt-3 text-xs">
                          <span className="text-[#9B8CB3]">माझा नंबर कोणास दिसावा:</span>
                          <select
                            value={contact.phoneVisibility || (contact.hideMyPhone ? 'admin_only' : 'all')}
                            onChange={(e) =>
                              onUpdateMyPhonePrivacy(contact.id, e.target.value as PhoneVisibility)
                            }
                            className="rounded-lg border border-[#E5B84B]/25 bg-[#140924] px-2.5 py-1 text-xs text-[#F2CF73] outline-none"
                          >
                            <option value="all" className="bg-[#140924]">सार्वजनिक (सर्व सदस्य)</option>
                            <option value="admin_only" className="bg-[#140924]">खाजगी (फक्त अ‍ॅडमिन)</option>
                            <option value="none" className="bg-[#140924]">कोणालाही नाही</option>
                          </select>
                        </div>
                      )}

                      {/* Admin Controls */}
                      {previewRole === 'admin' && (
                        <div className="mt-4 space-y-3 border-t border-[#E5B84B]/10 pt-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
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
                                  setVisibilityEditorId(visibilityEditorId === contact.id ? null : contact.id)
                                }
                                className="inline-flex items-center gap-1 rounded-md border border-[#E5B84B]/30 bg-[#140924] px-2.5 py-1 text-[11px] font-medium text-[#F2CF73] hover:bg-[#2B1A4D] cursor-pointer"
                              >
                                {(contact.phoneVisibility || (contact.hideMyPhone ? 'admin_only' : 'all')) === 'all' ? (
                                  <Eye className="h-3.5 w-3.5" />
                                ) : (
                                  <EyeOff className="h-3.5 w-3.5 text-amber-300" />
                                )}
                                {PHONE_VISIBILITY_OPTIONS.find(
                                  (o) => o.id === (contact.phoneVisibility || (contact.hideMyPhone ? 'admin_only' : 'all'))
                                )?.labelMr || 'नंबर नियंत्रण'}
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

                          {/* 4-Mode Admin Visibility Panel (enforced in Firestore Rules) */}
                          {visibilityEditorId === contact.id && (
                            <div className="space-y-3 rounded-xl border border-[#E5B84B]/25 bg-[#140924] p-3.5">
                              <p className="text-xs font-semibold text-[#F2CF73]">
                                नंबर Visibility निवडा (Database स्तरावर सुरक्षित):
                              </p>
                              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                                {PHONE_VISIBILITY_OPTIONS.map((opt) => {
                                  const activeVis =
                                    contact.phoneVisibility || (contact.hideMyPhone ? 'admin_only' : 'all');
                                  const isSelected = activeVis === opt.id;
                                  return (
                                    <button
                                      key={opt.id}
                                      type="button"
                                      onClick={() =>
                                        onUpdateFriend({
                                          ...contact,
                                          phoneVisibility: opt.id,
                                          hideMyPhone: opt.id !== 'all',
                                        })
                                      }
                                      className={`rounded-lg border p-2.5 text-left transition-colors cursor-pointer ${
                                        isSelected
                                          ? 'border-[#E5B84B] bg-[#2B1A4D] text-[#FAF5E9]'
                                          : 'border-[#E5B84B]/15 text-[#C7BBD6] hover:border-[#E5B84B]/40'
                                      }`}
                                    >
                                      <p className="text-xs font-semibold">{opt.labelMr}</p>
                                      <p className="mt-0.5 text-[10px] text-[#9B8CB3]">{opt.descMr}</p>
                                    </button>
                                  );
                                })}
                              </div>

                              {(contact.phoneVisibility === 'selected') && (
                                <div className="border-t border-[#E5B84B]/15 pt-2.5">
                                  <p className="mb-2 text-[11px] font-medium text-[#F2CF73]">
                                    नंबर पाहण्याची परवानगी असलेले सदस्य निवडा:
                                  </p>
                                  {members.length === 0 ? (
                                    <p className="text-[11px] text-[#9B8CB3]">नोंदणीकृत सदस्य उपलब्ध नाहीत.</p>
                                  ) : (
                                    <div className="grid max-h-36 grid-cols-1 gap-1.5 overflow-y-auto sm:grid-cols-2">
                                      {members.map((m) => {
                                        const currentList = contact.allowedViewerUids || [];
                                        const checked = currentList.includes(m.uid);
                                        return (
                                          <label
                                            key={m.uid}
                                            className="flex items-center gap-2 rounded-lg bg-[#1A0F30] px-2.5 py-1.5 text-xs text-[#FAF5E9] cursor-pointer"
                                          >
                                            <input
                                              type="checkbox"
                                              checked={checked}
                                              onChange={() => {
                                                const nextList = checked
                                                  ? currentList.filter((id) => id !== m.uid)
                                                  : [...currentList, m.uid].slice(0, 50);
                                                onUpdateFriend({
                                                  ...contact,
                                                  phoneVisibility: 'selected',
                                                  hideMyPhone: true,
                                                  allowedViewerUids: nextList,
                                                });
                                              }}
                                              className="h-3.5 w-3.5 accent-[#E5B84B]"
                                            />
                                            <span className="truncate">{m.displayName}</span>
                                          </label>
                                        );
                                      })}
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>
                          )}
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
