import {
  Bell,
  Cake,
  CalendarDays,
  CalendarPlus,
  Film,
  Home,
  Images,
  LogOut,
  MessageSquareHeart,
  Plus,
  ShieldCheck,
  SlidersHorizontal,
  Users,
  Video,
  X,
} from 'lucide-react';
import type { Language } from '../types';
import { BrandLogo } from './BrandLogo';
import { CreatorBadge } from './CreatorBadge';

export type AppPage =
  | 'home'
  | 'events'
  | 'calendar'
  | 'birthdays'
  | 'gallery'
  | 'videos'
  | 'studio'
  | 'slideshow'
  | 'friends'
  | 'notes'
  | 'admin';

interface SideMenuDrawerProps {
  open: boolean;
  activePage: AppPage;
  language: Language;
  isAdmin: boolean;
  userName: string;
  userEmail: string;
  upcomingBirthdayCount: number;
  pendingCount: number;
  photoCount: number;
  videoCount: number;
  hasPhotos: boolean;
  hasMemories: boolean;
  onClose: () => void;
  onNavigate: (page: AppPage) => void;
  onAddMemory: () => void;
  onAddEvent: () => void;
  onChangeLanguage: (lang: Language) => void;
  onLogout: () => void;
}

const LANGUAGES: Array<{ code: Language; label: string }> = [
  { code: 'mr', label: 'मराठी' },
  { code: 'hi', label: 'हिंदी' },
  { code: 'en', label: 'English' },
];

export function SideMenuDrawer({
  open,
  activePage,
  language,
  isAdmin,
  userName,
  userEmail,
  upcomingBirthdayCount,
  pendingCount,
  photoCount,
  videoCount,
  hasPhotos,
  hasMemories,
  onClose,
  onNavigate,
  onAddMemory,
  onAddEvent,
  onChangeLanguage,
  onLogout,
}: SideMenuDrawerProps) {
  if (!open) return null;

  const navItems: Array<{
    id: AppPage;
    label: string;
    icon: typeof Home;
    badge?: number;
    badgeClass?: string;
    show?: boolean;
  }> = [
    {
      id: 'home',
      label: language === 'mr' ? 'मुख्य पान' : language === 'hi' ? 'मुख्य पृष्ठ' : 'Home',
      icon: Home,
    },
    {
      id: 'events',
      label:
        language === 'mr'
          ? 'कौटुंबिक कार्यक्रम व निमंत्रण'
          : language === 'hi'
            ? 'पारिवारिक कार्यक्रम व निमंत्रण'
            : 'Family Events & Cards',
      icon: CalendarDays,
    },
    {
      id: 'calendar',
      label:
        language === 'mr'
          ? 'कार्यक्रम व वाढदिवस कॅलेंडर'
          : language === 'hi'
            ? 'कार्यक्रम व जन्मदिन कैलेंडर'
            : 'Events & Birthday Calendar',
      icon: CalendarDays,
    },
    {
      id: 'birthdays',
      label:
        language === 'mr'
          ? 'वाढदिवस आठवण व नोटिफिकेशन'
          : language === 'hi'
            ? 'जन्मदिन रिमाइंडर व नोटिफिकेशन'
            : 'Birthdays & Notifications',
      icon: upcomingBirthdayCount > 0 ? Cake : Bell,
      badge: upcomingBirthdayCount > 0 ? upcomingBirthdayCount : undefined,
      badgeClass: 'bg-pink-500/25 text-pink-200 border border-pink-400/40',
    },
    {
      id: 'gallery',
      label:
        language === 'mr'
          ? 'फोटो गॅलरी'
          : language === 'hi'
            ? 'फोटो गैलरी'
            : 'Photo Gallery',
      icon: Images,
      badge: photoCount > 0 ? photoCount : undefined,
      badgeClass: 'bg-[#E5B84B]/15 text-[#F7E19C] border border-[#E5B84B]/35',
    },
    {
      id: 'videos',
      label:
        language === 'mr'
          ? 'व्हिडिओ गॅलरी'
          : language === 'hi'
            ? 'वीडियो गैलरी'
            : 'Video Gallery',
      icon: Video,
      badge: videoCount > 0 ? videoCount : undefined,
      badgeClass: 'bg-purple-500/20 text-purple-200 border border-purple-400/35',
    },
    {
      id: 'friends',
      label:
        language === 'mr'
          ? 'मित्रांची यादी'
          : language === 'hi'
            ? 'दोस्तों की सूची'
            : 'Friends Directory',
      icon: Users,
    },
    {
      id: 'notes',
      label:
        language === 'mr'
          ? 'मैत्रीची भिंत'
          : language === 'hi'
            ? 'दोस्ती की दीवार'
            : 'Friendship Wall',
      icon: MessageSquareHeart,
    },
    {
      id: 'studio',
      label:
        language === 'mr'
          ? 'फोटो रिफ्रेश स्टुडिओ'
          : language === 'hi'
            ? 'फोटो रिफ्रेश स्टूडियो'
            : 'Photo Refresh Studio',
      icon: SlidersHorizontal,
      show: hasPhotos,
    },
    {
      id: 'slideshow',
      label:
        language === 'mr'
          ? 'संगीतमय स्लाईडशो'
          : language === 'hi'
            ? 'संगीतमय स्लाइडशो'
            : 'Musical Slideshow',
      icon: Film,
      show: hasMemories,
    },
    {
      id: 'admin',
      label:
        language === 'mr'
          ? 'अ‍ॅडमिन डॅशबोर्ड'
          : language === 'hi'
            ? 'एडमिन डैशबोर्ड'
            : 'Admin Dashboard',
      icon: ShieldCheck,
      badge: isAdmin && pendingCount > 0 ? pendingCount : undefined,
      badgeClass: 'bg-amber-500/25 text-amber-200 border border-amber-400/40',
      show: isAdmin,
    },
  ];

  return (
    <div className="fixed inset-0 z-50 flex" role="dialog" aria-modal="true" aria-label="Menu">
      {/* Backdrop */}
      <div
        onClick={onClose}
        className="fixed inset-0 bg-[#080312]/75 backdrop-blur-sm transition-opacity"
      />

      {/* Drawer Panel */}
      <aside className="relative z-10 flex h-full w-[82vw] max-w-xs flex-col border-r border-[#E5B84B]/25 bg-[#160B2B] shadow-2xl">
        {/* Top Brand Header */}
        <div className="flex items-center justify-between border-b border-[#E5B84B]/20 px-5 py-4">
          <button
            type="button"
            onClick={() => {
              onNavigate('home');
              onClose();
            }}
            className="flex items-center gap-2.5 text-left cursor-pointer"
          >
            <BrandLogo size={32} />
            <div>
              <p className="font-display text-lg font-semibold leading-tight text-[#F7E19C]">
                Magic Moment
              </p>
              <div className="mt-1">
                <CreatorBadge size="xs" />
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="मेन्यू बंद करा"
            className="rounded-lg border border-[#E5B84B]/20 p-2 text-[#C7BBD6] hover:bg-[#2B1A4D] hover:text-[#FAF5E9] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* User Identity Card */}
        <div className="border-b border-[#E5B84B]/15 bg-[#1D0F38] px-5 py-3.5">
          <p className="truncate text-sm font-semibold text-[#FAF5E9]">
            {userName || (isAdmin ? 'Admin' : 'सदस्य')}
          </p>
          <p className="truncate text-[11px] text-[#C7BBD6]">{userEmail}</p>
        </div>

        {/* Quick Actions */}
        <div className="grid grid-cols-2 gap-2 border-b border-[#E5B84B]/15 px-4 py-3">
          <button
            type="button"
            onClick={() => {
              onClose();
              onAddMemory();
            }}
            className="gold-button flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 text-[11px] font-semibold cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            नवीन आठवण
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onAddEvent();
            }}
            className="flex items-center justify-center gap-1.5 rounded-lg border border-[#E5B84B]/40 bg-[#140924] px-2.5 py-2 text-[11px] font-semibold text-[#F2CF73] hover:bg-[#2B1A4D] cursor-pointer"
          >
            <CalendarPlus className="h-3.5 w-3.5" />
            नवीन कार्यक्रम
          </button>
        </div>

        {/* All Page Buttons */}
        <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-1">
          {navItems
            .filter((item) => item.show !== false)
            .map(({ id, label, icon: Icon, badge, badgeClass }) => {
              const isActive = activePage === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    onNavigate(id);
                    onClose();
                  }}
                  className={`flex w-full items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-left text-sm font-medium transition-colors cursor-pointer ${
                    isActive
                      ? 'border border-[#E5B84B]/50 bg-[#E5B84B]/15 text-[#F7E19C]'
                      : 'border border-transparent text-[#E5DBF2] hover:bg-[#241345] hover:text-[#F7E19C]'
                  }`}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <Icon className={`h-4 w-4 shrink-0 ${isActive ? 'text-[#F2CF73]' : 'text-[#C7BBD6]'}`} />
                    <span className="truncate">{label}</span>
                  </span>
                  {typeof badge === 'number' && badge > 0 && (
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold shrink-0 ${badgeClass}`}>
                      {badge}
                    </span>
                  )}
                </button>
              );
            })}
        </nav>

        {/* Bottom Language Switcher & Sign Out */}
        <div className="space-y-3 border-t border-[#E5B84B]/20 bg-[#120822] px-4 py-4">
          <div className="flex items-center gap-1 rounded-lg border border-[#E5B84B]/20 bg-[#1A0F30] p-1">
            {LANGUAGES.map((item) => (
              <button
                key={item.code}
                type="button"
                onClick={() => onChangeLanguage(item.code)}
                className={`flex-1 rounded-md py-1.5 text-[11px] font-semibold cursor-pointer ${
                  language === item.code
                    ? 'bg-[#E5B84B] text-[#140924]'
                    : 'text-[#C7BBD6] hover:text-[#FAF5E9]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => {
              onClose();
              onLogout();
            }}
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-rose-500/35 bg-rose-950/25 px-3 py-2.5 text-xs font-semibold text-rose-200 hover:bg-rose-900/40 cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
            {language === 'mr' ? 'अ‍ॅपमधून बाहेर पडा (Sign Out)' : language === 'hi' ? 'लॉग आउट' : 'Sign out'}
          </button>
        </div>
      </aside>
    </div>
  );
}
