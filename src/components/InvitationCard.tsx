import type { RefObject } from 'react';
import type { FamilyEvent } from '../types';
import { formatMarathiDate, getEventMeta } from '../utils/eventMeta';

interface InvitationCardProps {
  event: FamilyEvent;
  cardRef?: RefObject<HTMLDivElement | null>;
  compact?: boolean;
}

const THEMES = {
  wedding: {
    bg: 'linear-gradient(160deg, #5C0F1E 0%, #3E0812 52%, #28040C 100%)',
    innerBg: 'linear-gradient(180deg, #FFF6E5 0%, #FCEBD0 100%)',
    border: '#D4A238',
    accent: '#8B1A2B',
    titleColor: '#7A1020',
    textColor: '#3B1E12',
    subColor: '#6B3B28',
    pillBg: '#7A1020',
    pillText: '#FDE8B0',
    ornament: '#C8922A',
  },
  birthday: {
    bg: 'linear-gradient(155deg, #2E1256 0%, #4C1D73 50%, #240D42 100%)',
    innerBg: 'linear-gradient(180deg, #FFF9F2 0%, #FBEFF8 100%)',
    border: '#E5B84B',
    accent: '#7E22CE',
    titleColor: '#581C87',
    textColor: '#2E1045',
    subColor: '#6B21A8',
    pillBg: '#6B21A8',
    pillText: '#FEF3C7',
    ornament: '#D97706',
  },
  traditional: {
    bg: 'linear-gradient(160deg, #7C2D12 0%, #5B1E0B 50%, #3A1206 100%)',
    innerBg: 'linear-gradient(180deg, #FFF9EB 0%, #FDECC8 100%)',
    border: '#D99B26',
    accent: '#9A3412',
    titleColor: '#7C2D12',
    textColor: '#3E1C0C',
    subColor: '#7C3E1F',
    pillBg: '#9A3412',
    pillText: '#FEF3C7',
    ornament: '#C2410C',
  },
  naamkaran: {
    bg: 'linear-gradient(160deg, #831843 0%, #500724 100%)',
    innerBg: 'linear-gradient(180deg, #FFF6FA 0%, #FCE7F3 100%)',
    border: '#D4A238',
    accent: '#9D174D',
    titleColor: '#831843',
    textColor: '#4A1229',
    subColor: '#831843',
    pillBg: '#9D174D',
    pillText: '#FDF2F8',
    ornament: '#BE185D',
  },
  royal: {
    bg: 'linear-gradient(160deg, #1E1038 0%, #2D1854 55%, #160A2B 100%)',
    innerBg: 'linear-gradient(180deg, #FFFBF0 0%, #F7ECCD 100%)',
    border: '#D4A238',
    accent: '#4C1D95',
    titleColor: '#3B0764',
    textColor: '#25143E',
    subColor: '#5B21B6',
    pillBg: '#3B0764',
    pillText: '#FDE68A',
    ornament: '#B45309',
  },
} as const;

function GanpatiEmblem({ color }: { color: string }) {
  return (
    <svg
      viewBox="0 0 120 110"
      className="mx-auto h-14 w-16"
      aria-hidden="true"
      fill="none"
    >
      {/* Aura arch */}
      <path
        d="M22 86 C18 42, 34 14, 60 12 C86 14, 102 42, 98 86"
        stroke={color}
        strokeWidth="2.5"
        strokeDasharray="4 3"
        opacity="0.7"
      />
      {/* Mukut / Crown */}
      <path
        d="M44 36 L52 20 L60 28 L68 20 L76 36 Z"
        fill={color}
        opacity="0.92"
      />
      <circle cx="60" cy="15" r="4" fill={color} />
      {/* Ears */}
      <path
        d="M42 42 C24 38, 18 62, 32 72 C39 76, 44 68, 45 58"
        fill={color}
        opacity="0.22"
        stroke={color}
        strokeWidth="2.5"
      />
      <path
        d="M78 42 C96 38, 102 62, 88 72 C81 76, 76 68, 75 58"
        fill={color}
        opacity="0.22"
        stroke={color}
        strokeWidth="2.5"
      />
      {/* Head & Trunk */}
      <path
        d="M44 40 C44 34, 76 34, 76 40 C78 55, 74 68, 63 72 C61 84, 69 92, 56 96 C48 98, 44 91, 49 87"
        fill={color}
        opacity="0.16"
        stroke={color}
        strokeWidth="3.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Tilak */}
      <path d="M56 44 L60 39 L64 44" stroke={color} strokeWidth="2.5" strokeLinecap="round" />
      <circle cx="60" cy="48" r="2.2" fill={color} />
      {/* Eyes */}
      <circle cx="51" cy="54" r="2" fill={color} />
      <circle cx="69" cy="54" r="2" fill={color} />
      {/* Base lotus petal */}
      <path
        d="M28 100 Q60 108 92 100"
        stroke={color}
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

function CornerMandala({ color, className }: { color: string; className: string }) {
  return (
    <svg viewBox="0 0 48 48" className={`h-9 w-9 ${className}`} aria-hidden="true" fill="none">
      <path d="M2 2 L32 2 M2 2 L2 32" stroke={color} strokeWidth="2.5" />
      <path d="M2 14 C14 14, 14 2, 14 2" stroke={color} strokeWidth="1.8" />
      <path d="M2 24 C24 24, 24 2, 24 2" stroke={color} strokeWidth="1.3" opacity="0.7" />
      <circle cx="10" cy="10" r="2.5" fill={color} />
    </svg>
  );
}

export function InvitationCard({ event, cardRef, compact = false }: InvitationCardProps) {
  const meta = getEventMeta(event.eventType);
  const themeKey =
    (event.cardTheme && event.cardTheme in THEMES
      ? event.cardTheme
      : meta.themeId) as keyof typeof THEMES;
  const theme = THEMES[themeKey];

  const heading = event.cardTitle || meta.headingMr;
  const blessing = event.cardBlessing || meta.blessingMr;

  return (
    <div
      ref={cardRef}
      style={{
        background: theme.bg,
        fontFamily: "'Tiro Devanagari Marathi', 'Noto Sans Devanagari', serif",
      }}
      className={`relative mx-auto w-full overflow-hidden rounded-2xl shadow-2xl ${
        compact ? 'max-w-sm p-2.5' : 'max-w-lg p-4 sm:p-5'
      }`}
    >
      {/* Decorative Toran Dots Top */}
      <div
        aria-hidden="true"
        className="mb-2 flex items-center justify-around px-4 opacity-80"
      >
        {Array.from({ length: 11 }).map((_, idx) => (
          <span
            key={idx}
            style={{ backgroundColor: theme.border }}
            className="h-2 w-2 rounded-full"
          />
        ))}
      </div>

      {/* Inner Cream Parchment Card */}
      <div
        style={{
          background: theme.innerBg,
          borderColor: theme.border,
          color: theme.textColor,
        }}
        className={`relative rounded-xl border-2 text-center ${
          compact ? 'px-4 py-5' : 'px-6 py-7 sm:px-8 sm:py-9'
        }`}
      >
        {/* 4 Corner Ornaments */}
        <CornerMandala color={theme.ornament} className="pointer-events-none absolute left-1.5 top-1.5" />
        <CornerMandala color={theme.ornament} className="pointer-events-none absolute right-1.5 top-1.5 -scale-x-100" />
        <CornerMandala color={theme.ornament} className="pointer-events-none absolute bottom-1.5 left-1.5 -scale-y-100" />
        <CornerMandala color={theme.ornament} className="pointer-events-none absolute bottom-1.5 right-1.5 -scale-x-100 -scale-y-100" />

        {/* Blessing & Ganpati */}
        <p style={{ color: theme.accent }} className={compact ? 'text-[11px] font-semibold' : 'text-xs font-semibold tracking-wide'}>
          ॥ श्री गणेशाय नमः ॥
        </p>

        <div className={compact ? 'my-1.5 scale-90' : 'my-2.5'}>
          <GanpatiEmblem color={theme.ornament} />
        </div>

        {/* Event Type Pill */}
        <div className="mt-1 flex justify-center">
          <span
            style={{ backgroundColor: theme.pillBg, color: theme.pillText }}
            className="inline-block rounded-full px-4 py-1 text-xs font-semibold tracking-wide"
          >
            {meta.labelMr}
          </span>
        </div>

        {/* Main Title */}
        <h3
          style={{ color: theme.titleColor }}
          className={`mt-3 font-bold leading-snug ${compact ? 'text-xl' : 'text-2xl sm:text-3xl'}`}
        >
          {heading}
        </h3>

        {/* Blessing line */}
        <p
          style={{ color: theme.subColor }}
          className={`mx-auto mt-1.5 max-w-sm leading-relaxed ${compact ? 'text-xs' : 'text-sm'}`}
        >
          {blessing}
        </p>

        {/* Decorative Divider */}
        <div className="mx-auto my-3.5 flex max-w-[200px] items-center gap-2">
          <span style={{ backgroundColor: theme.border }} className="h-[1px] flex-1" />
          <span style={{ color: theme.ornament }} className="text-sm">❖</span>
          <span style={{ backgroundColor: theme.border }} className="h-[1px] flex-1" />
        </div>

        {/* Optional Photo */}
        {event.photoUrl && (
          <div className="mx-auto mb-4 w-fit overflow-hidden rounded-full border-2 p-1" style={{ borderColor: theme.border }}>
            <img
              src={event.photoUrl}
              alt={event.honoreeName || event.hostName}
              crossOrigin="anonymous"
              className={`rounded-full object-cover ${compact ? 'h-20 w-20' : 'h-28 w-28'}`}
            />
          </div>
        )}

        {/* Host & Honoree */}
        <p className={`leading-relaxed ${compact ? 'text-xs' : 'text-sm sm:text-base'}`}>
          <span className="font-semibold">{event.hostName}</span> परिवाराकडून सस्नेह निमंत्रण
        </p>

        {event.honoreeName && (
          <p
            style={{ color: theme.titleColor }}
            className={`mt-2 font-bold leading-snug ${compact ? 'text-lg' : 'text-xl sm:text-2xl'}`}
          >
            {event.honoreeName}
          </p>
        )}

        {/* Date, Day, Time, Venue Box */}
        <div
          style={{ borderColor: `${theme.border}88`, backgroundColor: 'rgba(255,255,255,0.58)' }}
          className={`mx-auto mt-4 space-y-1.5 rounded-xl border p-3.5 text-center ${
            compact ? 'text-xs' : 'text-sm'
          }`}
        >
          {event.eventDate && (
            <p className="font-bold" style={{ color: theme.titleColor }}>
              {formatMarathiDate(event.eventDate)}
              {event.eventDay ? ` · ${event.eventDay}` : ''}
            </p>
          )}
          {event.eventTime && (
            <p>
              <span className="font-semibold">वेळ:</span> {event.eventTime}
            </p>
          )}
          {event.venue && (
            <p className="font-semibold" style={{ color: theme.accent }}>
              ठिकाण: {event.venue}
            </p>
          )}
          {event.fullAddress && (
            <p style={{ color: theme.subColor }} className={compact ? 'text-[11px]' : 'text-xs'}>
              {event.fullAddress}
            </p>
          )}
        </div>

        {/* Special Note */}
        {event.specialInfo && !compact && (
          <p
            style={{ color: theme.subColor }}
            className="mx-auto mt-3.5 max-w-md whitespace-pre-line text-xs leading-relaxed sm:text-sm"
          >
            {event.specialInfo}
          </p>
        )}

        {/* Inviter Footer */}
        <div
          style={{ borderColor: `${theme.border}66` }}
          className={`mt-4 border-t pt-3 ${compact ? 'text-[11px]' : 'text-xs sm:text-sm'}`}
        >
          {event.inviterName && (
            <p className="font-semibold" style={{ color: theme.titleColor }}>
              निमंत्रक: {event.inviterName}
            </p>
          )}
          {event.contactPhone && (
            <p className="mt-0.5 tabular-nums" style={{ color: theme.subColor }}>
              संपर्क: {event.contactPhone}
            </p>
          )}
          <p className="mt-2 text-[10px] opacity-65">Magic Moment · सस्नेह निमंत्रण</p>
        </div>
      </div>
    </div>
  );
}
