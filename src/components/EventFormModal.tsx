import { useRef, useState, type FormEvent } from 'react';
import { Eye, Loader2, Save, Upload, X } from 'lucide-react';
import type { EventType, FamilyEvent, Language } from '../types';
import {
  EVENT_TYPES,
  getEventMeta,
  getMarathiDayFromDate,
} from '../utils/eventMeta';
import { sanitizePhoneDigits, sanitizePlainText } from '../utils/security';
import { InvitationCard } from './InvitationCard';
import { MarathiInput, MarathiTextarea } from './MarathiInput';
import { VoiceInputButton } from './VoiceInputButton';

interface EventFormModalProps {
  language: Language;
  initialEvent?: FamilyEvent | null;
  isAdmin: boolean;
  onSave: (
    draft: Omit<
      FamilyEvent,
      'id' | 'ownerUid' | 'createdAt' | 'updatedAt' | 'approvalStatus' | 'rejectionReason' | 'guestCount'
    >,
    photoFile: File | null,
    existingId?: string
  ) => Promise<void>;
  onClose: () => void;
  onNotify: (msg: string) => void;
}

export function EventFormModal({
  language,
  initialEvent,
  isAdmin,
  onSave,
  onClose,
  onNotify,
}: EventFormModalProps) {
  const initialType: EventType = initialEvent?.eventType || 'birthday';
  const initialMeta = getEventMeta(initialType);

  const [eventType, setEventType] = useState<EventType>(initialType);
  const [hostName, setHostName] = useState(initialEvent?.hostName || '');
  const [honoreeName, setHonoreeName] = useState(initialEvent?.honoreeName || '');
  const [eventDate, setEventDate] = useState(initialEvent?.eventDate || '');
  const [eventDay, setEventDay] = useState(initialEvent?.eventDay || '');
  const [eventTime, setEventTime] = useState(initialEvent?.eventTime || '');
  const [venue, setVenue] = useState(initialEvent?.venue || '');
  const [fullAddress, setFullAddress] = useState(initialEvent?.fullAddress || '');
  const [inviterName, setInviterName] = useState(initialEvent?.inviterName || '');
  const [contactPhone, setContactPhone] = useState(initialEvent?.contactPhone || '');
  const [specialInfo, setSpecialInfo] = useState(initialEvent?.specialInfo || '');
  const [cardTitle, setCardTitle] = useState(initialEvent?.cardTitle || initialMeta.headingMr);
  const [cardBlessing, setCardBlessing] = useState(initialEvent?.cardBlessing || initialMeta.blessingMr);
  const [cardTheme, setCardTheme] = useState(initialEvent?.cardTheme || initialMeta.themeId);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState(initialEvent?.photoUrl || '');
  const [showPreview, setShowPreview] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  const handleEventTypeChange = (nextType: EventType) => {
    setEventType(nextType);
    const meta = getEventMeta(nextType);
    if (!initialEvent) {
      setCardTitle(meta.headingMr);
      setCardBlessing(meta.blessingMr);
      setCardTheme(meta.themeId);
    }
  };

  const handleDateChange = (nextDate: string) => {
    setEventDate(nextDate);
    const marathiDay = getMarathiDayFromDate(nextDate);
    if (marathiDay) setEventDay(marathiDay);
  };

  const handlePhotoSelect = (file: File) => {
    if (!/^image\/(jpeg|jpg|png|webp)$/i.test(file.type)) {
      setError('कृपया फक्त JPG, PNG किंवा WebP फोटो निवडा.');
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      setError('फोटो 8 MB पेक्षा लहान असावा.');
      return;
    }
    setError('');
    setPhotoFile(file);
    setPhotoPreviewUrl(URL.createObjectURL(file));
  };

  const previewEvent: FamilyEvent = {
    id: initialEvent?.id || 'preview',
    ownerUid: initialEvent?.ownerUid || '',
    eventType,
    hostName: hostName || 'आपले कुटुंब',
    honoreeName,
    eventDate: eventDate || new Date().toISOString().slice(0, 10),
    eventDay: eventDay || getMarathiDayFromDate(new Date().toISOString().slice(0, 10)),
    eventTime: eventTime || 'सायंकाळी ६:०० वाजता',
    venue: venue || 'कार्यक्रमाचे ठिकाण',
    fullAddress,
    inviterName: inviterName || hostName,
    contactPhone,
    specialInfo,
    cardTitle,
    cardBlessing,
    cardTheme,
    photoUrl: photoPreviewUrl || undefined,
    approvalStatus: initialEvent?.approvalStatus || (isAdmin ? 'approved' : 'pending'),
    rejectionReason: '',
    guestCount: 0,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (!hostName.trim()) {
      setError('कृपया यजमानाचे नाव भरा.');
      return;
    }
    if (!eventDate) {
      setError('कृपया कार्यक्रमाची तारीख निवडा.');
      return;
    }
    setSaving(true);
    try {
      await onSave(
        {
          eventType,
          hostName: sanitizePlainText(hostName, 120),
          honoreeName: sanitizePlainText(honoreeName, 180),
          eventDate: sanitizePlainText(eventDate, 12),
          eventDay: sanitizePlainText(eventDay || getMarathiDayFromDate(eventDate), 30),
          eventTime: sanitizePlainText(eventTime, 60),
          venue: sanitizePlainText(venue, 180),
          fullAddress: sanitizePlainText(fullAddress, 400),
          inviterName: sanitizePlainText(inviterName, 150),
          contactPhone: sanitizePhoneDigits(contactPhone).slice(0, 20),
          specialInfo: sanitizePlainText(specialInfo, 1000),
          cardTitle: sanitizePlainText(cardTitle || getEventMeta(eventType).headingMr, 150),
          cardBlessing: sanitizePlainText(cardBlessing || getEventMeta(eventType).blessingMr, 200),
          cardTheme,
          photoDriveFileId: initialEvent?.photoDriveFileId,
          photoUrl: photoFile ? undefined : initialEvent?.photoUrl,
        },
        photoFile,
        initialEvent?.id
      );
      onClose();
    } catch {
      setError('कार्यक्रम सेव्ह करताना अडचण आली. कृपया पुन्हा प्रयत्न करा.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/80 p-3 backdrop-blur-sm sm:p-6"
    >
      <div className="my-4 w-full max-w-5xl rounded-2xl border border-[#E5B84B]/35 bg-[#160C2A] p-5 shadow-2xl sm:p-6">
        <div className="mb-5 flex items-center justify-between gap-3 border-b border-[#E5B84B]/15 pb-4">
          <div>
            <h3 className="font-display text-2xl font-semibold text-[#F7E19C]">
              {initialEvent ? 'कार्यक्रमाची माहिती दुरुस्त करा' : 'नवीन कौटुंबिक कार्यक्रम जोडा'}
            </h3>
            <p className="mt-0.5 text-xs text-[#C7BBD6]">
              {isAdmin
                ? 'ॲडमिनने जोडलेला कार्यक्रम थेट मंजूर होऊन सर्वांना दिसेल.'
                : 'माहिती भरल्यानंतर कार्यक्रम मंजुरीसाठी (Pending) जाईल. ॲडमिन मंजुरीनंतरच सर्वांना दिसेल.'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowPreview((v) => !v)}
              className="flex items-center gap-1.5 rounded-lg border border-[#E5B84B]/35 px-3 py-2 text-xs font-medium text-[#F2CF73] hover:bg-[#E5B84B]/10 lg:hidden cursor-pointer"
            >
              <Eye className="h-4 w-4" />
              {showPreview ? 'फॉर्म' : 'पत्रिका प्रीव्ह्यू'}
            </button>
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

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.25fr_0.75fr]">
          {/* Form */}
          <form onSubmit={handleSubmit} className={`space-y-4 ${showPreview ? 'hidden lg:block' : 'block'}`}>
            <div>
              <label htmlFor="ev-type" className="mb-1 block text-xs font-semibold text-[#F2CF73]">
                कार्यक्रमाचा प्रकार *
              </label>
              <select
                id="ev-type"
                value={eventType}
                onChange={(e) => handleEventTypeChange(e.target.value as EventType)}
                className="min-h-[46px] w-full rounded-xl border border-[#E5B84B]/30 bg-[#140924] px-3.5 py-2.5 text-base text-[#FAF5E9] outline-none focus:border-[#E5B84B] sm:text-sm"
              >
                {EVENT_TYPES.map((et) => (
                  <option key={et.id} value={et.id} className="bg-[#140924]">
                    {et.labelMr} ({et.labelEn})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="ev-host" className="mb-1 block text-xs font-medium text-[#C7BBD6]">
                  यजमानाचे नाव *
                </label>
                <MarathiInput
                  id="ev-host"
                  language={language}
                  value={hostName}
                  onChange={setHostName}
                  placeholder="उदा. श्री. सागर देसाई"
                  allowAiPolish
                  onNotify={onNotify}
                />
              </div>

              <div>
                <label htmlFor="ev-honoree" className="mb-1 block text-xs font-medium text-[#C7BBD6]">
                  कार्यक्रम कोणाच्या निमित्ताने आहे
                </label>
                <MarathiInput
                  id="ev-honoree"
                  language={language}
                  value={honoreeName}
                  onChange={setHonoreeName}
                  placeholder="उदा. चि. आरवचा वाढदिवस / शुभ विवाह"
                  allowAiPolish
                  onNotify={onNotify}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label htmlFor="ev-date" className="mb-1 block text-xs font-medium text-[#C7BBD6]">
                  तारीख *
                </label>
                <input
                  id="ev-date"
                  type="date"
                  required
                  value={eventDate}
                  onChange={(e) => handleDateChange(e.target.value)}
                  className="min-h-[46px] w-full rounded-xl border border-[#E5B84B]/25 bg-[#140924] px-3 py-2.5 text-sm text-[#FAF5E9] outline-none focus:border-[#E5B84B]"
                />
              </div>
              <div>
                <label htmlFor="ev-day" className="mb-1 block text-xs font-medium text-[#C7BBD6]">
                  वार (आपोआप येतो)
                </label>
                <MarathiInput
                  id="ev-day"
                  language={language}
                  value={eventDay}
                  onChange={setEventDay}
                  placeholder="उदा. रविवार"
                  onNotify={onNotify}
                />
              </div>
              <div>
                <label htmlFor="ev-time" className="mb-1 block text-xs font-medium text-[#C7BBD6]">
                  वेळ
                </label>
                <MarathiInput
                  id="ev-time"
                  language={language}
                  value={eventTime}
                  onChange={setEventTime}
                  placeholder="उदा. सायं. ६:०० वाजता"
                  onNotify={onNotify}
                />
              </div>
            </div>

            <div>
              <label htmlFor="ev-venue" className="mb-1 block text-xs font-medium text-[#C7BBD6]">
                कार्यक्रमाचे ठिकाण (हॉल / घर / मंदिर)
              </label>
              <MarathiInput
                id="ev-venue"
                language={language}
                value={venue}
                onChange={setVenue}
                placeholder="उदा. मंगल कार्यालय / आमचे निवासस्थान"
                onNotify={onNotify}
              />
            </div>

            <div>
              <label htmlFor="ev-address" className="mb-1 block text-xs font-medium text-[#C7BBD6]">
                संपूर्ण पत्ता
              </label>
              <MarathiTextarea
                id="ev-address"
                language={language}
                rows={2}
                value={fullAddress}
                onChange={setFullAddress}
                placeholder="रस्ता, गाव/शहर, तालुका, जिल्हा, पिनकोड..."
                onNotify={onNotify}
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="ev-inviter" className="mb-1 block text-xs font-medium text-[#C7BBD6]">
                  निमंत्रण देणाऱ्याचे नाव
                </label>
                <MarathiInput
                  id="ev-inviter"
                  language={language}
                  value={inviterName}
                  onChange={setInviterName}
                  placeholder="उदा. समस्त देसाई परिवार"
                  onNotify={onNotify}
                />
              </div>
              <div>
                <label htmlFor="ev-phone" className="mb-1 block text-xs font-medium text-[#C7BBD6]">
                  संपर्क क्रमांक
                </label>
                <div className="flex items-center gap-1 rounded-xl border border-[#E5B84B]/25 bg-[#140924] pr-1.5 focus-within:border-[#E5B84B]">
                  <input
                    id="ev-phone"
                    type="tel"
                    inputMode="tel"
                    value={contactPhone}
                    onChange={(e) => setContactPhone(sanitizePhoneDigits(e.target.value))}
                    placeholder="98XXXXXXXX"
                    className="min-w-0 flex-1 bg-transparent px-3.5 py-3 text-sm text-[#FAF5E9] placeholder-[#9B8CB3] outline-none tabular-nums"
                  />
                  <VoiceInputButton
                    language={language}
                    digitsOnly
                    onResult={(d) => setContactPhone((p) => `${p}${d}`.slice(0, 15))}
                    onUnsupported={onNotify}
                  />
                </div>
              </div>
            </div>

            <div>
              <label htmlFor="ev-special" className="mb-1 block text-xs font-medium text-[#C7BBD6]">
                कार्यक्रमाबद्दल विशेष माहिती / स्नेहभोजन / कार्यक्रम रूपरेषा
              </label>
              <MarathiTextarea
                id="ev-special"
                language={language}
                rows={3}
                value={specialInfo}
                onChange={setSpecialInfo}
                placeholder="उदा. कार्यक्रमानंतर स्नेहभोजनाची व्यवस्था केली आहे. कृपया सहपरिवार उपस्थित राहावे."
                onNotify={onNotify}
              />
            </div>

            {/* Optional Event Photo */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E5B84B]/20 bg-[#1A0F30] p-3.5">
              <div>
                <p className="text-xs font-semibold text-[#F2CF73]">कार्यक्रमासाठी फोटो (ऐच्छिक)</p>
                <p className="text-[11px] text-[#9B8CB3]">हा फोटो पत्रिकेवर सुंदर गोलाकार फ्रेममध्ये दिसेल.</p>
              </div>
              <div className="flex items-center gap-2">
                {photoPreviewUrl && (
                  <img
                    src={photoPreviewUrl}
                    alt="Preview"
                    className="h-10 w-10 rounded-full border border-[#E5B84B]/40 object-cover"
                  />
                )}
                <button
                  type="button"
                  onClick={() => photoInputRef.current?.click()}
                  className="flex items-center gap-1.5 rounded-lg border border-[#E5B84B]/35 px-3 py-2 text-xs font-medium text-[#F2CF73] hover:bg-[#E5B84B]/10 cursor-pointer"
                >
                  <Upload className="h-3.5 w-3.5" />
                  फोटो निवडा
                </button>
                <input
                  ref={photoInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="sr-only"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handlePhotoSelect(f);
                    e.target.value = '';
                  }}
                />
              </div>
            </div>

            {error && <p className="rounded-lg bg-rose-950/50 px-3 py-2 text-xs text-rose-200">{error}</p>}

            <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-[#E5B84B]/25 px-5 py-2.5 text-sm text-[#C7BBD6] hover:bg-[#2B1A4D] cursor-pointer"
              >
                रद्द करा
              </button>
              <button
                type="submit"
                disabled={saving}
                className="gold-button flex min-h-[46px] items-center gap-2 rounded-xl px-6 py-2.5 text-sm font-semibold cursor-pointer disabled:opacity-50"
              >
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                {initialEvent ? 'बदल सेव्ह करा' : isAdmin ? 'कार्यक्रम प्रकाशित करा' : 'मंजुरीसाठी पाठवा'}
              </button>
            </div>
          </form>

          {/* Live Compact Invitation Card Preview */}
          <div className={`space-y-3 ${showPreview ? 'block' : 'hidden lg:block'}`}>
            <p className="text-center text-xs font-semibold text-[#F2CF73]">
              तयार होणाऱ्या निमंत्रण पत्रिकेचा प्रीव्ह्यू
            </p>
            <div className="sticky top-4 rounded-xl bg-[#0D0619] p-3">
              <InvitationCard event={previewEvent} compact />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
