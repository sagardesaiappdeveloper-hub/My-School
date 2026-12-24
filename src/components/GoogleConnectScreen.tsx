import { ShieldCheck, Users } from 'lucide-react';
import type { Language } from '../types';
import { BrandLogo } from './BrandLogo';
import { CreatorBadge } from './CreatorBadge';

export type LoginIntent = 'member' | 'admin';

interface GoogleConnectScreenProps {
  language: Language;
  onChangeLanguage: (lang: Language) => void;
  onSignIn: (intent: LoginIntent) => void;
  isSigningIn: boolean;
  signingInIntent: LoginIntent | null;
  notice: string | null;
}

const BANNER_SRC = '/assets/aistudio/Shala_48b8c024.jpeg';

const COPY: Record<
  Language,
  {
    tagline: string;
    heading: string;
    desc: string;
    memberTitle: string;
    memberDesc: string;
    memberBtn: string;
    adminTitle: string;
    adminDesc: string;
    adminBtn: string;
    signingIn: string;
    privacy: string;
    bannerAlt: string;
  }
> = {
  mr: {
    tagline: 'Memories That Last Forever',
    heading: 'आठवणींचे क्षण... मैत्रीचा अनमोल ठेवा!',
    desc: 'पुढे जाण्यासाठी तुमचा योग्य लॉगिन प्रकार निवडा.',
    memberTitle: 'सदस्य / मित्र लॉगिन',
    memberDesc: 'मंजूर फोटो, व्हिडिओ व मित्रांची यादी पहा, तसेच नवीन आठवणी व नावे मंजुरीसाठी जोडा.',
    memberBtn: 'सदस्य म्हणून लॉगिन करा',
    adminTitle: 'अ‍ॅडमिन लॉगिन',
    adminDesc: 'फक्त अधिकृत अ‍ॅडमिनसाठी — नवीन माहिती मंजूर/नामंजूर करणे, ब्लॉक करणे व व्यवस्थापन.',
    adminBtn: 'अ‍ॅडमिन म्हणून लॉगिन करा',
    signingIn: 'जोडत आहे...',
    privacy: 'आम्ही तुमच्या परवानगीने फक्त Magic Moment फोल्डरमधील फाईल्सच वापरतो.',
    bannerAlt: 'माजी विद्यार्थी स्नेह मेळावा — स्नेह मिलन बॅनर',
  },
  hi: {
    tagline: 'Memories That Last Forever',
    heading: 'यादों के पल... दोस्ती का अनमोल खजाना!',
    desc: 'आगे बढ़ने के लिए अपना लॉगिन प्रकार चुनें।',
    memberTitle: 'सदस्य / मित्र लॉगिन',
    memberDesc: 'स्वीकृत फोटो, वीडियो और मित्रों की सूची देखें, और नई यादें व नाम मंज़ूरी के लिए जोड़ें।',
    memberBtn: 'सदस्य के रूप में लॉगिन करें',
    adminTitle: 'एडमिन लॉगिन',
    adminDesc: 'केवल अधिकृत एडमिन के लिए — नई जानकारी स्वीकृत/अस्वीकृत करना, ब्लॉक और प्रबंधन।',
    adminBtn: 'एडमिन के रूप में लॉगिन करें',
    signingIn: 'कनेक्ट हो रहा है...',
    privacy: 'हम आपकी अनुमति से केवल Magic Moment फ़ोल्डर की फ़ाइलें ही उपयोग करते हैं।',
    bannerAlt: 'पूर्व छात्र स्नेह मिलन बैनर',
  },
  en: {
    tagline: 'Memories That Last Forever',
    heading: 'Moments of Memories, A Priceless Treasure of Friendship.',
    desc: 'Choose how you would like to sign in below.',
    memberTitle: 'Member / Friend Login',
    memberDesc: 'Browse approved photos, videos, and contacts, and submit new memories for review.',
    memberBtn: 'Sign in as Member',
    adminTitle: 'Admin Login',
    adminDesc: 'For authorized admins only — approve submissions, manage privacy, and moderate content.',
    adminBtn: 'Sign in as Admin',
    signingIn: 'Connecting...',
    privacy: 'With your permission, Magic Moment only accesses its own folder in Google Drive.',
    bannerAlt: 'Alumni Reunion — Sneh Milan Banner',
  },
};

const LANGS: Array<{ code: Language; label: string }> = [
  { code: 'mr', label: 'मराठी' },
  { code: 'hi', label: 'हिंदी' },
  { code: 'en', label: 'English' },
];

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true" className="shrink-0">
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </svg>
  );
}

export function GoogleConnectScreen({
  language,
  onChangeLanguage,
  onSignIn,
  isSigningIn,
  signingInIntent,
  notice,
}: GoogleConnectScreenProps) {
  const c = COPY[language];

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-x-hidden bg-[#110920] px-4 py-8 text-[#FAF5E9] md:px-6 md:py-10">
      {/* Subtle royal purple & golden atmospheric glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 left-1/3 h-[380px] w-[520px] rounded-full opacity-25 blur-[120px]"
        style={{ background: 'radial-gradient(circle, #5C32A8 0%, transparent 70%)' }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-0 right-1/4 h-[320px] w-[380px] rounded-full opacity-15 blur-[120px]"
        style={{ background: 'radial-gradient(circle, #E5B84B 0%, transparent 70%)' }}
      />

      {/* Top row: compact brand mark + language switch */}
      <div className="relative z-10 mb-5 flex w-full max-w-4xl flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <BrandLogo size={36} />
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-display text-xl font-semibold gold-text-gradient leading-tight">
                Magic Moment
              </p>
              <CreatorBadge size="sm" />
            </div>
            <p className="mt-0.5 text-[11px] text-[#F2CF73]">{c.tagline}</p>
          </div>
        </div>

        <div className="flex items-center gap-1 rounded-lg border border-[#E5B84B]/20 bg-[#1A0F30] p-1">
          {LANGS.map((l) => (
            <button
              key={l.code}
              type="button"
              onClick={() => onChangeLanguage(l.code)}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                language === l.code
                  ? 'bg-[#E5B84B] text-[#140924]'
                  : 'text-[#C7BBD6] hover:text-[#FAF5E9]'
              }`}
            >
              {l.label}
            </button>
          ))}
        </div>
      </div>

      {/* Main Reunion Banner Card (full uncropped image) */}
      <div className="relative z-10 w-full max-w-4xl overflow-hidden rounded-2xl border border-[#E5B84B]/45 bg-[#1A0F30] p-2 shadow-2xl md:p-3">
        <div className="overflow-hidden rounded-xl bg-[#FAF5E9]">
          <img
            src={BANNER_SRC}
            alt={c.bannerAlt}
            className="block h-auto w-full object-contain"
          />
        </div>

        {/* Separate User & Admin Login Options */}
        <div className="px-3 pb-5 pt-6 md:px-6">
          <div className="mb-5 text-center">
            <h1 className="font-display text-xl font-semibold text-[#FAF5E9] md:text-2xl">
              {c.heading}
            </h1>
            <p className="mt-1 text-xs text-[#C7BBD6] md:text-sm">{c.desc}</p>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {/* Member / User Login */}
            <div className="flex flex-col rounded-xl border border-[#E5B84B]/25 bg-[#140924]/90 p-5">
              <div className="flex items-center gap-2.5 text-[#FAF5E9]">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#2B1A4D] text-[#F2CF73]">
                  <Users className="h-4.5 w-4.5" />
                </span>
                <h2 className="font-display text-lg font-semibold">{c.memberTitle}</h2>
              </div>
              <p className="mt-2.5 flex-1 text-xs leading-relaxed text-[#C7BBD6]">
                {c.memberDesc}
              </p>
              <button
                type="button"
                onClick={() => onSignIn('member')}
                disabled={isSigningIn}
                className="mt-4 flex h-11 w-full items-center justify-center gap-2.5 rounded-lg bg-white px-4 text-sm font-medium text-[#1F1F1F] shadow-sm transition-all hover:bg-[#F7F8FA] disabled:opacity-65 cursor-pointer whitespace-nowrap"
              >
                <GoogleIcon />
                <span>
                  {isSigningIn && signingInIntent === 'member' ? c.signingIn : c.memberBtn}
                </span>
              </button>
            </div>

            {/* Admin Login */}
            <div className="flex flex-col rounded-xl border border-[#E5B84B]/55 bg-gradient-to-br from-[#23143F] to-[#140924] p-5">
              <div className="flex items-center gap-2.5 text-[#F7E19C]">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#E5B84B]/40 bg-[#E5B84B]/15 text-[#F2CF73]">
                  <ShieldCheck className="h-4.5 w-4.5" />
                </span>
                <h2 className="font-display text-lg font-semibold">{c.adminTitle}</h2>
              </div>
              <p className="mt-2.5 flex-1 text-xs leading-relaxed text-[#C7BBD6]">
                {c.adminDesc}
              </p>
              <button
                type="button"
                onClick={() => onSignIn('admin')}
                disabled={isSigningIn}
                className="gold-button mt-4 flex h-11 w-full items-center justify-center gap-2.5 rounded-lg px-4 text-sm font-semibold transition-all disabled:opacity-65 cursor-pointer whitespace-nowrap"
              >
                <ShieldCheck className="h-4 w-4 shrink-0" />
                <span>
                  {isSigningIn && signingInIntent === 'admin' ? c.signingIn : c.adminBtn}
                </span>
              </button>
            </div>
          </div>

          {notice && (
            <p className="mt-4 rounded-lg border border-rose-500/35 bg-rose-950/35 px-4 py-2.5 text-center text-xs text-rose-200">
              {notice}
            </p>
          )}

          <p className="mt-4 text-center text-[11px] text-[#9B8CB3]">{c.privacy}</p>
        </div>
      </div>
    </div>
  );
}
