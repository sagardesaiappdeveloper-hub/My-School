import type { EventType, FamilyEvent, PhoneVisibility } from '../types';

export interface EventTypeMeta {
  id: EventType;
  labelMr: string;
  labelEn: string;
  headingMr: string;
  blessingMr: string;
  themeId: 'wedding' | 'birthday' | 'traditional' | 'naamkaran' | 'royal';
  dotColor: string;
  badgeClass: string;
}

export const EVENT_TYPES: EventTypeMeta[] = [
  {
    id: 'birthday',
    labelMr: 'वाढदिवस',
    labelEn: 'Birthday',
    headingMr: 'वाढदिवस अभीष्टचिंतन सोहळा',
    blessingMr: 'आनंद, आरोग्य आणि दीर्घायुष्य लाभो हीच सदिच्छा!',
    themeId: 'birthday',
    dotColor: '#F472B6',
    badgeClass: 'bg-pink-950/50 text-pink-200 border-pink-400/40',
  },
  {
    id: 'wedding',
    labelMr: 'लग्न समारंभ',
    labelEn: 'Wedding',
    headingMr: 'शुभ विवाह निमंत्रण',
    blessingMr: '॥ श्री गणेशाय नमः ॥ वक्रतुंड महाकाय...',
    themeId: 'wedding',
    dotColor: '#EF4444',
    badgeClass: 'bg-red-950/60 text-red-200 border-red-400/40',
  },
  {
    id: 'anniversary',
    labelMr: 'लग्नाचा वाढदिवस',
    labelEn: 'Wedding Anniversary',
    headingMr: 'लग्न वाढदिवस स्नेहसोहळा',
    blessingMr: 'सहजीवनाचा आनंदमय प्रवास असाच अखंड बहरो!',
    themeId: 'royal',
    dotColor: '#E5B84B',
    badgeClass: 'bg-amber-950/55 text-amber-200 border-amber-400/40',
  },
  {
    id: 'puja',
    labelMr: 'पूजा',
    labelEn: 'Puja',
    headingMr: 'सस्नेह पूजा निमंत्रण',
    blessingMr: '॥ श्री गणेशाय नमः ॥ सुख, शांती व समृद्धीसाठी...',
    themeId: 'traditional',
    dotColor: '#F97316',
    badgeClass: 'bg-orange-950/55 text-orange-200 border-orange-400/40',
  },
  {
    id: 'vastushanti',
    labelMr: 'वास्तुशांती',
    labelEn: 'Vastushanti',
    headingMr: 'शुभ वास्तुशांती सोहळा',
    blessingMr: '॥ श्री गणेशाय नमः ॥ नूतन वास्तूत सुख-समृद्धी नांदो!',
    themeId: 'traditional',
    dotColor: '#FB923C',
    badgeClass: 'bg-orange-950/55 text-amber-200 border-orange-400/40',
  },
  {
    id: 'naamkaran',
    labelMr: 'नामकरण समारंभ',
    labelEn: 'Naming Ceremony',
    headingMr: 'बाळाचा नामकरण व पाळणा सोहळा',
    blessingMr: 'चिमुकल्या पाहुण्याचे मनःपूर्वक स्वागत आणि आशीर्वाद!',
    themeId: 'naamkaran',
    dotColor: '#F9A8D4',
    badgeClass: 'bg-fuchsia-950/50 text-pink-100 border-pink-300/40',
  },
  {
    id: 'munj',
    labelMr: 'मुंज',
    labelEn: 'Munj / Upanayan',
    headingMr: 'शुभ उपनयन (मुंज) समारंभ',
    blessingMr: '॥ श्री गणेशाय नमः ॥ शुभ आशीर्वादार्थ सस्नेह निमंत्रण!',
    themeId: 'traditional',
    dotColor: '#FBBF24',
    badgeClass: 'bg-amber-950/55 text-amber-100 border-amber-400/45',
  },
  {
    id: 'sakharpuda',
    labelMr: 'साखरपुडा',
    labelEn: 'Engagement',
    headingMr: 'शुभ साखरपुडा निमंत्रण',
    blessingMr: '॥ श्री गणेशाय नमः ॥ नव्या नात्याचा मंगल प्रारंभ!',
    themeId: 'wedding',
    dotColor: '#FB7185',
    badgeClass: 'bg-rose-950/55 text-rose-200 border-rose-400/40',
  },
  {
    id: 'gruhpravesh',
    labelMr: 'गृहप्रवेश',
    labelEn: 'Housewarming',
    headingMr: 'मंगल गृहप्रवेश सोहळा',
    blessingMr: '॥ श्री गणेशाय नमः ॥ नवीन घराच्या आनंदसोहळ्यासाठी...',
    themeId: 'traditional',
    dotColor: '#34D399',
    badgeClass: 'bg-emerald-950/50 text-emerald-200 border-emerald-400/40',
  },
  {
    id: 'other',
    labelMr: 'इतर कौटुंबिक कार्यक्रम',
    labelEn: 'Other Family Event',
    headingMr: 'कौटुंबिक स्नेहसोहळा निमंत्रण',
    blessingMr: 'आपली उपस्थिती हाच आमचा खरा आनंद!',
    themeId: 'royal',
    dotColor: '#A78BFA',
    badgeClass: 'bg-purple-950/55 text-purple-200 border-purple-400/40',
  },
];

export const MARATHI_DAYS = [
  'रविवार',
  'सोमवार',
  'मंगळवार',
  'बुधवार',
  'गुरुवार',
  'शुक्रवार',
  'शनिवार',
];

export const MARATHI_MONTHS = [
  'जानेवारी',
  'फेब्रुवारी',
  'मार्च',
  'एप्रिल',
  'मे',
  'जून',
  'जुलै',
  'ऑगस्ट',
  'सप्टेंबर',
  'ऑक्टोबर',
  'नोव्हेंबर',
  'डिसेंबर',
];

export const PHONE_VISIBILITY_OPTIONS: Array<{
  id: PhoneVisibility;
  labelMr: string;
  descMr: string;
}> = [
  { id: 'all', labelMr: 'सर्व सदस्यांना दिसेल', descMr: 'मंजूर झालेले सर्व सदस्य नंबर पाहू शकतील.' },
  { id: 'admin_only', labelMr: 'फक्त अ‍ॅडमिनला दिसेल', descMr: 'इतर सदस्यांना नंबर डेटाबेस स्तरावर ब्लॉक राहील.' },
  { id: 'selected', labelMr: 'निवडक सदस्यांना दिसेल', descMr: 'फक्त निवडलेले सदस्यच नंबर पाहू शकतील.' },
  { id: 'none', labelMr: 'कोणालाही दिसणार नाही', descMr: 'संपूर्ण गोपनीय — कोणीही वाचू शकणार नाही.' },
];

export function getEventMeta(type: EventType): EventTypeMeta {
  return EVENT_TYPES.find((e) => e.id === type) ?? EVENT_TYPES[EVENT_TYPES.length - 1];
}

export function getMarathiDayFromDate(isoDate: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return '';
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  if (Number.isNaN(dt.getTime())) return '';
  return MARATHI_DAYS[dt.getDay()] || '';
}

export function formatMarathiDate(isoDate: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate;
  const [y, m, d] = isoDate.split('-').map(Number);
  const monthName = MARATHI_MONTHS[m - 1] || '';
  return `${d} ${monthName} ${y}`;
}

export function daysUntilEvent(isoDate: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return null;
  const [y, m, d] = isoDate.split('-').map(Number);
  const target = new Date(y, m - 1, d);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffMs = target.getTime() - today.getTime();
  return Math.round(diffMs / (1000 * 60 * 60 * 24));
}

export function buildEventWhatsAppMessage(event: FamilyEvent): string {
  const meta = getEventMeta(event.eventType);
  const lines = [
    `॥ श्री गणेशाय नमः ॥`,
    `*${event.cardTitle || meta.headingMr}*`,
    ``,
    `सप्रेम नमस्कार!`,
    event.honoreeName
      ? `${event.hostName} यांच्या परिवाराकडून *${event.honoreeName}* निमित्त आपणास सस्नेह निमंत्रण.`
      : `${event.hostName} यांच्या परिवाराकडून आपणास सस्नेह निमंत्रण.`,
    ``,
    `📅 *तारीख:* ${formatMarathiDate(event.eventDate)}${event.eventDay ? ` (${event.eventDay})` : ''}`,
    event.eventTime ? `⏰ *वेळ:* ${event.eventTime}` : '',
    event.venue ? `📍 *ठिकाण:* ${event.venue}` : '',
    event.fullAddress ? `🏠 *पत्ता:* ${event.fullAddress}` : '',
    event.specialInfo ? `\n✨ *विशेष माहिती:* ${event.specialInfo}` : '',
    ``,
    event.inviterName ? `🙏 *निमंत्रक:* ${event.inviterName}` : '',
    event.contactPhone ? `📞 *संपर्क:* ${event.contactPhone}` : '',
    ``,
    `आपली उपस्थिती हाच आमचा खरा आनंद! — *Magic Moment*`,
  ];
  return lines.filter((l, idx) => l !== '' || lines[idx - 1] !== '').join('\n');
}
