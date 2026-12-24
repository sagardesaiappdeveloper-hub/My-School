import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  ArrowLeft,
  Cloud,
  Download,
  Loader2,
  LogOut,
  Menu,
  Play,
  Plus,
  RefreshCw,
  ShieldCheck,
  SlidersHorizontal,
  Upload,
  Users,
} from 'lucide-react';
import { AdminApprovalQueue } from './components/AdminApprovalQueue';
import { BirthdayRemindersBanner } from './components/BirthdayRemindersBanner';
import { BrandLogo } from './components/BrandLogo';
import { CreatorBadge } from './components/CreatorBadge';
import { ConfirmModal } from './components/ConfirmModal';
import { EventCalendar } from './components/EventCalendar';
import { EventRemindersBanner } from './components/EventRemindersBanner';
import { FamilyEventsSection } from './components/FamilyEventsSection';
import { FriendsDirectory } from './components/FriendsDirectory';
import { SideMenuDrawer, type AppPage } from './components/SideMenuDrawer';
import { FriendshipWall } from './components/FriendshipWall';
import { GoogleConnectScreen, type LoginIntent } from './components/GoogleConnectScreen';
import type { UploadQueuePayload } from './components/MemoryFormModal';
import { MemoryGallery } from './components/MemoryGallery';
import { MemoryImage } from './components/MemoryImage';
import { PhotoRefreshStudio } from './components/PhotoRefreshStudio';
import { SlideshowSection } from './components/SlideshowSection';

const AdminDashboard = lazy(() =>
  import('./components/AdminDashboard').then((m) => ({ default: m.AdminDashboard }))
);
const EventFormModal = lazy(() =>
  import('./components/EventFormModal').then((m) => ({ default: m.EventFormModal }))
);
const GuestListModal = lazy(() =>
  import('./components/GuestListModal').then((m) => ({ default: m.GuestListModal }))
);
const InvitationPreviewModal = lazy(() =>
  import('./components/InvitationPreviewModal').then((m) => ({ default: m.InvitationPreviewModal }))
);
const LightboxModal = lazy(() =>
  import('./components/LightboxModal').then((m) => ({ default: m.LightboxModal }))
);
const MemoryFormModal = lazy(() =>
  import('./components/MemoryFormModal').then((m) => ({ default: m.MemoryFormModal }))
);
const SlideshowModal = lazy(() =>
  import('./components/SlideshowModal').then((m) => ({ default: m.SlideshowModal }))
);
import { HERO_IMAGE } from './data/seed';
import { TRANSLATIONS } from './i18n';
import {
  DEFAULT_ADJUSTMENTS,
  type FamilyEvent,
  type FrameStyle,
  type FriendContact,
  type FriendshipNote,
  type Language,
  type MemberProfile,
  type MemoryItem,
  type MusicTrackId,
  type PhoneVisibility,
  type PhotoAdjustments,
  type SlideshowTransition,
} from './types';
import {
  createSharedEvent,
  deleteSharedEvent,
  fetchAllMembers,
  fetchSharedEvents,
  updateMemberAccess,
  updateMyFriendPhonePrivacy,
  updateSharedEvent,
  upsertMyMemberProfile,
} from './utils/eventsStore';
import { testFirestoreConnection } from './utils/firebase';
import {
  clearCachedToken,
  ensureDriveAccessToken,
  googleSignIn,
  initAuth,
  loadPreferredSessionMode,
  logout,
  savePreferredSessionMode,
} from './utils/googleAuth';
import {
  DriveAuthError,
  deleteDriveMemory,
  fetchDriveMediaBlobUrl,
  getSharedDriveImageUrl,
  listDriveMemories,
  loadDriveFriends,
  loadDriveNotes,
  resetDriveCaches,
  saveDriveNotes,
  updateDriveMemoryMetadata,
  uploadMemoryToDrive,
} from './utils/googleDrive';
import {
  createSharedFriendsBatch,
  createSharedMemory,
  createSharedNote,
  deleteSharedFriend,
  deleteSharedMemory,
  deleteSharedNote,
  fetchAppSettings,
  fetchSharedFriends,
  fetchSharedMemories,
  fetchSharedNotes,
  saveRequireApprovalSetting,
  syncAdminDriveToShared,
  updateSharedFriend,
  updateSharedMemory,
  updateSharedNoteApproval,
} from './utils/sharedStore';
import {
  clearCheckedOrientIds,
  detectMemoryRotation,
  getCheckedOrientIds,
  getManualOrientIds,
  loadAutoOrientEnabled,
  markManualOrientLocked,
  markOrientChecked,
  saveAutoOrientEnabled,
} from './utils/autoOrient';
import { sanitizeImportedFriends, sanitizeImportedNotes, sanitizePlainText } from './utils/security';
import { getUpcomingBirthdays, syncBirthdaysToServer } from './utils/pushNotifications';
import { loadLanguage, saveLanguage } from './utils/storage';

const LANGUAGES: Array<{ code: Language; label: string }> = [
  { code: 'mr', label: 'मराठी' },
  { code: 'hi', label: 'हिंदी' },
  { code: 'en', label: 'English' },
];

export default function App() {
  const [language, setLanguage] = useState<Language>(() => loadLanguage());

  // Google Auth State (strictly gated, no fake Drive data before sign-in)
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [signingInIntent, setSigningInIntent] = useState<LoginIntent | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [isVerifiedAdmin, setIsVerifiedAdmin] = useState(false);
  const [sessionMode, setSessionMode] = useState<LoginIntent>('member');

  // Live Google Drive Data
  const [memories, setMemories] = useState<MemoryItem[]>([]);
  const [notes, setNotes] = useState<FriendshipNote[]>([]);
  const [friends, setFriends] = useState<FriendContact[]>([]);
  const [loadingDrive, setLoadingDrive] = useState(false);
  const [driveError, setDriveError] = useState<string | null>(null);
  const [studioMemoryId, setStudioMemoryId] = useState<string>('');

  // Admin approval & preview role
  const [viewRole, setViewRole] = useState<'admin' | 'member' | 'blocked'>('member');
  const [requireApproval, setRequireApproval] = useState(true);

  // Members & Family Events state
  const [myProfile, setMyProfile] = useState<MemberProfile | null>(null);
  const [members, setMembers] = useState<MemberProfile[]>([]);
  const [events, setEvents] = useState<FamilyEvent[]>([]);
  const [eventFormOpen, setEventFormOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<FamilyEvent | null>(null);
  const [previewEvent, setPreviewEvent] = useState<FamilyEvent | null>(null);
  const [guestListEvent, setGuestListEvent] = useState<FamilyEvent | null>(null);
  const [deleteEventTarget, setDeleteEventTarget] = useState<FamilyEvent | null>(null);

  // Modals
  const [formOpen, setFormOpen] = useState(false);
  const [editingMemory, setEditingMemory] = useState<MemoryItem | null>(null);
  const [lightboxId, setLightboxId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<MemoryItem | null>(null);
  const [deleteFriendTarget, setDeleteFriendTarget] = useState<FriendContact | null>(null);
  const [slideshowOpen, setSlideshowOpen] = useState(false);
  const [slideshowStartIndex, setSlideshowStartIndex] = useState(0);
  const [sideMenuOpen, setSideMenuOpen] = useState(false);
  const [activePage, setActivePage] = useState<AppPage>('home');
  const backPressRef = useRef<{ count: number; lastAt: number }>({ count: 0, lastAt: 0 });
  const exitAllowedRef = useRef(false);

  // Slideshow Preferences
  const [track, setTrack] = useState<MusicTrackId>('golden_nostalgia');
  const [durationSec, setDurationSec] = useState<number>(5);
  const [transition, setTransition] = useState<SlideshowTransition>('zoom');
  const [volume, setVolume] = useState<number>(0.45);
  const [shuffle, setShuffle] = useState<boolean>(false);
  const [showCaptions, setShowCaptions] = useState<boolean>(true);
  const [showGoldFrame, setShowGoldFrame] = useState<boolean>(true);

  // Auto-straighten sideways photos preference & scan progress
  const [autoStraighten, setAutoStraighten] = useState<boolean>(() => loadAutoOrientEnabled());
  const [autoOrientProgress, setAutoOrientProgress] = useState<{ done: number; total: number } | null>(null);
  const autoOrientRunningRef = useRef(false);

  // Toast & backup input
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<number | null>(null);
  const importInputRef = useRef<HTMLInputElement | null>(null);

  const t = TRANSLATIONS[language];

  useEffect(() => {
    document.documentElement.lang = language;
    saveLanguage(language);
  }, [language]);

  const notify = useCallback((message: string) => {
    setToast(message);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  const handleSessionExpired = useCallback(() => {
    clearCachedToken();
    setToken(null);
    setUser(null);
    setNeedsAuth(true);
    setAuthNotice(
      language === 'mr'
        ? 'तुमचे Google Drive सेशन संपले आहे. कृपया पुन्हा साइन इन करा.'
        : language === 'hi'
          ? 'आपका Google Drive सेशन समाप्त हो गया है। कृपया फिर से साइन इन करें।'
          : 'Your Google Drive session expired. Please sign in again.'
    );
  }, [language]);

  const fetchDriveWorkspace = useCallback(
    async (accessToken: string, currentUser: User | null = user, adminFlag = isVerifiedAdmin && sessionMode === 'admin') => {
      const uid = currentUser?.uid || '';
      if (!uid) return;
      setLoadingDrive(true);
      setDriveError(null);
      try {
        void testFirestoreConnection();
        const [sharedMemories, sharedNotes, sharedFriends, appSettings, sharedEvents, profile, memberList] =
          await Promise.all([
            fetchSharedMemories(adminFlag, uid),
            fetchSharedNotes(adminFlag, uid),
            fetchSharedFriends(adminFlag, uid),
            fetchAppSettings(),
            fetchSharedEvents(adminFlag, uid).catch(() => [] as FamilyEvent[]),
            upsertMyMemberProfile(
              uid,
              currentUser?.displayName || '',
              currentUser?.email || '',
              Boolean(
                currentUser?.emailVerified &&
                  currentUser?.email?.toLowerCase() === 'sagardesaiappdeveloper@gmail.com'
              )
            ),
            adminFlag ? fetchAllMembers(true).catch(() => [] as MemberProfile[]) : Promise.resolve([] as MemberProfile[]),
          ]);

        let finalMemories = sharedMemories;
        let finalNotes = sharedNotes;
        let finalFriends = sharedFriends;
        setEvents(sharedEvents);
        setMyProfile(profile);
        setMembers(memberList);
        setRequireApproval(appSettings.requireApproval);

        // Admin auto-sync: share & register any existing Google Drive items into shared Firestore
        if (adminFlag && accessToken) {
          try {
            const [driveMemories, driveNotes, driveFriends] = await Promise.all([
              listDriveMemories(accessToken),
              loadDriveNotes(accessToken),
              loadDriveFriends(accessToken),
            ]);
            const syncedCount = await syncAdminDriveToShared(
              accessToken,
              driveMemories,
              sharedMemories,
              driveNotes,
              sharedNotes,
              driveFriends,
              sharedFriends
            );
            if (syncedCount > 0) {
              const [freshMems, freshNotes, freshFriends] = await Promise.all([
                fetchSharedMemories(true, uid),
                fetchSharedNotes(true, uid),
                fetchSharedFriends(true, uid),
              ]);
              finalMemories = freshMems;
              finalNotes = freshNotes;
              finalFriends = freshFriends;
              notify(
                language === 'mr'
                  ? `${syncedCount} जुन्या फाईल्स शेअर्ड अल्बममध्ये जोडल्या गेल्या!`
                  : language === 'hi'
                    ? `${syncedCount} पुरानी फ़ाइलें शेयर्ड एल्बम में जोड़ी गईं!`
                    : `${syncedCount} items synced to the shared album.`
              );
            }
          } catch (driveErr) {
            if (driveErr instanceof DriveAuthError) {
              handleSessionExpired();
              if (driveErr.message && driveErr.message !== 'Google Drive session expired') {
                setAuthNotice(driveErr.message);
              }
              return;
            }
          }
        }

        setMemories(finalMemories);
        setNotes(finalNotes);
        setFriends(finalFriends);
        const firstPhoto = finalMemories.find((m) => m.mediaType !== 'video');
        if (firstPhoto) setStudioMemoryId(firstPhoto.id);
      } catch (err) {
        if (err instanceof DriveAuthError) {
          handleSessionExpired();
          if (err.message && err.message !== 'Google Drive session expired') {
            setAuthNotice(err.message);
          }
        } else {
          const detail = err instanceof Error && err.message ? ` (${err.message.slice(0, 140)})` : '';
          setDriveError(
            language === 'mr'
              ? `शेअर्ड अल्बम लोड करताना अडचण आली.${detail}`
              : language === 'hi'
                ? `शेयर्ड एल्बम लोड करने में समस्या आई।${detail}`
                : `Could not load shared memories.${detail}`
          );
        }
      } finally {
        setLoadingDrive(false);
      }
    },
    [handleSessionExpired, isVerifiedAdmin, language, notify, sessionMode, user]
  );

  useEffect(() => {
    let resolved = false;
    const fallbackTimer = window.setTimeout(() => {
      if (!resolved) {
        resolved = true;
        setIsCheckingAuth(false);
      }
    }, 2500);

    const unsubscribe = initAuth(
      (signedInUser, accessToken) => {
        resolved = true;
        window.clearTimeout(fallbackTimer);
        setUser(signedInUser);
        setToken(accessToken || null);
        setNeedsAuth(false);
        setIsCheckingAuth(false);

        // Silently verify Admin role using persistent Firebase ID token (never forces re-login)
        void (async () => {
          const preferredMode = loadPreferredSessionMode();
          let verifiedAdmin = false;
          let checkedOnServer = false;
          try {
            const firebaseIdToken = await signedInUser.getIdToken().catch(() => '');
            if (firebaseIdToken) {
              const roleRes = await fetch('/api/auth/verify-role', {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
                },
                body: JSON.stringify({ firebaseIdToken }),
              });
              const ct = roleRes.headers.get('content-type') || '';
              if (roleRes.ok && ct.includes('application/json')) {
                const data = (await roleRes.json()) as { email?: unknown; isAdmin?: unknown };
                if (typeof data.email === 'string' && data.email.trim()) {
                  verifiedAdmin = data.isAdmin === true;
                  checkedOnServer = true;
                }
              }
            }
          } catch {
            checkedOnServer = false;
          }
          if (!checkedOnServer) {
            verifiedAdmin = Boolean(
              signedInUser.emailVerified &&
                signedInUser.email?.toLowerCase() === 'sagardesaiappdeveloper@gmail.com'
            );
          }
          const activeMode = verifiedAdmin && preferredMode !== 'member' ? 'admin' : 'member';
          setIsVerifiedAdmin(verifiedAdmin);
          setSessionMode(activeMode);
          setViewRole(activeMode === 'admin' ? 'admin' : 'member');
        })();
      },
      () => {
        resolved = true;
        window.clearTimeout(fallbackTimer);
        setUser(null);
        setToken(null);
        setNeedsAuth(true);
        setIsCheckingAuth(false);
      }
    );
    return () => {
      resolved = true;
      window.clearTimeout(fallbackTimer);
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (user && !needsAuth) {
      void fetchDriveWorkspace(token || '', user, isVerifiedAdmin && sessionMode === 'admin');
    }
  }, [token, user, needsAuth, isVerifiedAdmin, sessionMode]);

  // Keep server-side birthday & event snapshot fresh for background Web Push reminders (Admin authoritative sync)
  useEffect(() => {
    if (!user || needsAuth || !isVerifiedAdmin || (friends.length === 0 && events.length === 0)) return;
    const timer = window.setTimeout(() => {
      void syncBirthdaysToServer(friends, events);
    }, 800);
    return () => window.clearTimeout(timer);
  }, [user, needsAuth, isVerifiedAdmin, friends, events]);

  const handleGoogleLogin = async (intent: LoginIntent) => {
    setIsLoggingIn(true);
    setSigningInIntent(intent);
    setAuthNotice(null);
    try {
      const result = await googleSignIn();
      let verifiedAdmin = false;
      let checkedOnServer = false;
      try {
        const firebaseIdToken = await result.user.getIdToken().catch(() => '');
        const roleRes = await fetch('/api/auth/verify-role', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${result.accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ firebaseIdToken }),
        });
        const contentType = roleRes.headers.get('content-type') || '';
        if (roleRes.ok && contentType.includes('application/json')) {
          const data = (await roleRes.json()) as { email?: unknown; isAdmin?: unknown };
          if (typeof data.email === 'string' && data.email.trim().length > 0) {
            verifiedAdmin = data.isAdmin === true;
            checkedOnServer = true;
          }
        }
      } catch {
        checkedOnServer = false;
      }

      // Fallback on static Firebase Hosting or if OAuth token lacked email scope.
      // Firestore Security Rules independently enforce email + email_verified on every write.
      if (!checkedOnServer) {
        verifiedAdmin = Boolean(
          result.user.emailVerified &&
            result.user.email?.toLowerCase() === 'sagardesaiappdeveloper@gmail.com'
        );
      }

      if (intent === 'admin' && !verifiedAdmin) {
        const signedInEmail = result.user.email || '';
        await logout();
        clearCachedToken();
        setUser(null);
        setToken(null);
        setIsVerifiedAdmin(false);
        setSessionMode('member');
        setViewRole('member');
        setNeedsAuth(true);
        const emailNote = signedInEmail ? ` (${signedInEmail})` : '';
        setAuthNotice(
          language === 'mr'
            ? `हा ईमेल${emailNote} अ‍ॅडमिनसाठी अधिकृत नाही. कृपया sagardesaiappdeveloper@gmail.com या खात्याने किंवा सदस्य लॉगिनने प्रवेश करा.`
            : language === 'hi'
              ? `यह ईमेल${emailNote} एडमिन के लिए अधिकृत नहीं है। कृपया sagardesaiappdeveloper@gmail.com या सदस्य लॉगिन से प्रवेश करें।`
              : `This Google account${emailNote} is not authorized for Admin login. Please use sagardesaiappdeveloper@gmail.com or Member login.`
        );
        return;
      }

      const activeMode: LoginIntent = intent === 'admin' && verifiedAdmin ? 'admin' : 'member';
      savePreferredSessionMode(activeMode);
      setIsVerifiedAdmin(verifiedAdmin);
      setSessionMode(activeMode);
      setViewRole(activeMode === 'admin' ? 'admin' : 'member');
      setUser(result.user);
      setToken(result.accessToken);
      setNeedsAuth(false);
    } catch {
      setAuthNotice(
        language === 'mr'
          ? 'साइन इन रद्द झाले किंवा ब्लॉक झाले. कृपया पॉप-अप परवानगी देऊन पुन्हा प्रयत्न करा.'
          : language === 'hi'
            ? 'साइन इन रद्द या ब्लॉक हो गया। कृपया पॉप-अप की अनुमति देकर फिर से प्रयास करें।'
            : 'Sign-in was cancelled or blocked. Please allow pop-ups and try again.'
      );
    } finally {
      setIsLoggingIn(false);
      setSigningInIntent(null);
    }
  };

  const handleLogout = async () => {
    await logout();
    resetDriveCaches();
    setMemories([]);
    setNotes([]);
    setFriends([]);
    setEvents([]);
    setMembers([]);
    setMyProfile(null);
    setStudioMemoryId('');
    setUser(null);
    setToken(null);
    setIsVerifiedAdmin(false);
    setSessionMode('member');
    setViewRole('member');
    setNeedsAuth(true);
  };

  const handleEnsureFullMedia = useCallback(
    async (memory: MemoryItem): Promise<string | null> => {
      if (!memory.driveFileId) return memory.imageSrc || null;
      if (memory.imageSrc.startsWith('blob:')) return memory.imageSrc;
      const isOwner = Boolean(user?.uid && memory.ownerUid && memory.ownerUid === user.uid);
      if (!isOwner || !token) {
        return getSharedDriveImageUrl(memory.driveFileId);
      }
      try {
        const blobUrl = await fetchDriveMediaBlobUrl(token, memory.driveFileId);
        setMemories((prev) =>
          prev.map((m) => (m.id === memory.id ? { ...m, imageSrc: blobUrl } : m))
        );
        return blobUrl;
      } catch (err) {
        if (err instanceof DriveAuthError) handleSessionExpired();
        return getSharedDriveImageUrl(memory.driveFileId);
      }
    },
    [token, user?.uid, handleSessionExpired]
  );

  const isActiveAdmin = isVerifiedAdmin && sessionMode === 'admin';
  const effectiveRole: 'admin' | 'member' | 'blocked' = isActiveAdmin ? viewRole : 'member';

  const visibleMemories = useMemo(
    () =>
      effectiveRole === 'admin'
        ? memories
        : memories.filter((m) => (m.approvalStatus || 'approved') === 'approved'),
    [memories, effectiveRole]
  );

  const visibleNotes = useMemo(
    () =>
      effectiveRole === 'admin'
        ? notes
        : notes.filter((n) => (n.approvalStatus || 'approved') === 'approved'),
    [notes, effectiveRole]
  );

  // Stats
  const stats = useMemo(() => {
    const years = new Set(visibleMemories.map((m) => m.year).filter(Boolean));
    const favCount = visibleMemories.filter((m) => m.isFavorite).length;
    return {
      photos: visibleMemories.length,
      years: years.size,
      notes: visibleNotes.length,
      favorites: favCount,
    };
  }, [visibleMemories, visibleNotes]);

  const photoMemories = useMemo(
    () => visibleMemories.filter((m) => m.mediaType !== 'video'),
    [visibleMemories]
  );

  const videoMemories = useMemo(
    () => visibleMemories.filter((m) => m.mediaType === 'video'),
    [visibleMemories]
  );

  const [galleryMediaTab, setGalleryMediaTab] = useState<'image' | 'video'>('image');

  const heroImageSrc = photoMemories[0]?.imageSrc || HERO_IMAGE;

  const navigateToPage = useCallback((page: AppPage) => {
    setActivePage(page);
    if (page === 'gallery') setGalleryMediaTab('image');
    if (page === 'videos') setGalleryMediaTab('video');
    setSideMenuOpen(false);
    backPressRef.current = { count: 0, lastAt: 0 };
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const uiGuardRef = useRef({
    hasOpenModal: false,
    sideMenuOpen: false,
    activePage: 'home' as AppPage,
    language: 'mr' as Language,
    notify,
  });
  uiGuardRef.current = {
    hasOpenModal: Boolean(
      formOpen ||
        lightboxId ||
        slideshowOpen ||
        eventFormOpen ||
        previewEvent ||
        guestListEvent ||
        deleteTarget ||
        deleteFriendTarget ||
        deleteEventTarget
    ),
    sideMenuOpen,
    activePage,
    language,
    notify,
  };

  // Require pressing Back button 3 times from Home page before exiting the app (mobile / PWA friendly)
  useEffect(() => {
    if (needsAuth || isCheckingAuth) return;
    exitAllowedRef.current = false;
    window.history.pushState({ mmGuard: true }, '');

    const onPopState = () => {
      if (exitAllowedRef.current) return;
      const state = uiGuardRef.current;

      // 1. Close open modals first
      if (state.hasOpenModal) {
        setFormOpen(false);
        setEditingMemory(null);
        setLightboxId(null);
        setSlideshowOpen(false);
        setEventFormOpen(false);
        setEditingEvent(null);
        setPreviewEvent(null);
        setGuestListEvent(null);
        setDeleteTarget(null);
        setDeleteFriendTarget(null);
        setDeleteEventTarget(null);
        backPressRef.current = { count: 0, lastAt: 0 };
        window.history.pushState({ mmGuard: true }, '');
        return;
      }

      // 2. Close side menu drawer
      if (state.sideMenuOpen) {
        setSideMenuOpen(false);
        backPressRef.current = { count: 0, lastAt: 0 };
        window.history.pushState({ mmGuard: true }, '');
        return;
      }

      // 3. Return from sub-page to Home
      if (state.activePage !== 'home') {
        setActivePage('home');
        backPressRef.current = { count: 0, lastAt: 0 };
        window.scrollTo({ top: 0, behavior: 'smooth' });
        window.history.pushState({ mmGuard: true }, '');
        return;
      }

      // 4. Require minimum 3 Back presses within 3.5 seconds to exit
      const now = Date.now();
      const prev = backPressRef.current;
      const nextCount = now - prev.lastAt > 3500 ? 1 : prev.count + 1;
      backPressRef.current = { count: nextCount, lastAt: now };

      if (nextCount < 3) {
        const left = 3 - nextCount;
        state.notify(
          state.language === 'mr'
            ? `अ‍ॅपमधून बाहेर पडण्यासाठी अजून ${left} वेळा Back दाबा.`
            : state.language === 'hi'
              ? `ऐप से बाहर निकलने के लिए ${left} बार और Back दबाएं।`
              : `Press Back ${left} more time${left > 1 ? 's' : ''} to exit.`
        );
        window.history.pushState({ mmGuard: true }, '');
      } else {
        exitAllowedRef.current = true;
        window.history.back();
      }
    };

    window.addEventListener('popstate', onPopState);
    return () => {
      window.removeEventListener('popstate', onPopState);
    };
  }, [needsAuth, isCheckingAuth]);

  const handleUploadBatch = async (
    payloads: UploadQueuePayload[],
    onProgress: (completed: number, total: number, currentTitle: string) => void
  ) => {
    let activeToken = token;
    if (!activeToken) {
      try {
        activeToken = await ensureDriveAccessToken();
        setToken(activeToken);
      } catch {
        notify('फोटो Google Drive वर अपलोड करण्यासाठी एकदा परवानगी द्या.');
        return;
      }
    }
    const uploaded: MemoryItem[] = [];
    for (let i = 0; i < payloads.length; i++) {
      const p = payloads[i];
      onProgress(i, payloads.length, p.memory.title[language]);
      try {
        const approvalStatus = isActiveAdmin || !requireApproval ? 'approved' : 'pending';
        const memToSave: MemoryItem = {
          ...p.memory,
          approvalStatus,
        };
        const saved = await uploadMemoryToDrive(activeToken, memToSave, p.blob, p.fileName, p.mimeType);
        const sharedSaved = await createSharedMemory(saved, isActiveAdmin);
        uploaded.push(sharedSaved);
      } catch (err) {
        if (err instanceof DriveAuthError) {
          clearCachedToken();
          setToken(null);
          notify('Google Drive परवानगी पुन्हा द्या आणि परत प्रयत्न करा.');
          return;
        }
        throw err;
      }
      onProgress(i + 1, payloads.length, p.memory.title[language]);
    }

    if (uploaded.length > 0) {
      setMemories((prev) => [...uploaded, ...prev]);
      const firstPhoto = uploaded.find((m) => m.mediaType !== 'video');
      if (firstPhoto) setStudioMemoryId(firstPhoto.id);
      setFormOpen(false);
      setEditingMemory(null);
      notify(
        !isActiveAdmin && requireApproval
          ? t.approval.submittedToast
          : language === 'mr'
            ? `${uploaded.length} आठवणी शेअर्ड अल्बममध्ये सेव्ह झाल्या!`
            : language === 'hi'
              ? `${uploaded.length} यादें शेयर्ड एल्बम में सेव हुईं!`
              : `${uploaded.length} memories saved to the shared album.`
      );
    }
  };

  const handleUpdateMetadata = async (updated: MemoryItem) => {
    if (!user) return;
    try {
      await updateSharedMemory(updated, isActiveAdmin);
      if (token && updated.ownerUid === user.uid) {
        await updateDriveMemoryMetadata(token, updated).catch(() => undefined);
      }
      setMemories((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
      setFormOpen(false);
      setEditingMemory(null);
      notify(language === 'mr' ? 'आठवण अपडेट झाली!' : language === 'hi' ? 'याद अपडेट हुई!' : 'Memory updated.');
    } catch (err) {
      if (err instanceof DriveAuthError) handleSessionExpired();
    }
  };

  const handleToggleFavorite = async (id: string) => {
    if (!user) return;
    const target = memories.find((m) => m.id === id);
    if (!target) return;
    const updated = { ...target, isFavorite: !target.isFavorite };
    setMemories((prev) => prev.map((m) => (m.id === id ? updated : m)));
    if (isActiveAdmin || target.ownerUid === user.uid) {
      try {
        await updateSharedMemory(updated, isActiveAdmin);
      } catch (err) {
        if (err instanceof DriveAuthError) handleSessionExpired();
      }
    }
  };

  const handleRotateMemory = async (memory: MemoryItem) => {
    if (!user || (!isActiveAdmin && memory.ownerUid !== user.uid)) return;
    const prevRotation = memory.rotation ?? 0;
    const nextRotation = (prevRotation + 90) % 360;
    const updated: MemoryItem = { ...memory, rotation: nextRotation };
    markManualOrientLocked(memory.id);
    markOrientChecked([memory.id]);
    setMemories((prev) => prev.map((m) => (m.id === memory.id ? updated : m)));
    try {
      await updateSharedMemory(updated, isActiveAdmin);
      if (token && memory.ownerUid === user.uid) {
        await updateDriveMemoryMetadata(token, updated).catch(() => undefined);
      }
      notify(
        language === 'mr'
          ? `फोटो ${nextRotation}° फिरवून कायमचा सेव्ह केला! आता तो असाच राहील.`
          : language === 'hi'
            ? `फोटो ${nextRotation}° घुमाकर स्थायी रूप से सेव किया गया!`
            : `Rotated to ${nextRotation}° and saved permanently.`
      );
    } catch (err) {
      setMemories((prev) => prev.map((m) => (m.id === memory.id ? { ...m, rotation: prevRotation } : m)));
      if (err instanceof DriveAuthError) handleSessionExpired();
      else {
        notify(
          language === 'mr'
            ? 'फोटो फिरवलेला बदल सेव्ह करताना अडचण आली. कृपया पुन्हा प्रयत्न करा.'
            : 'Could not save rotation. Please try again.'
        );
      }
    }
  };

  const handleToggleAutoStraighten = useCallback(() => {
    setAutoStraighten((prev) => {
      const next = !prev;
      saveAutoOrientEnabled(next);
      notify(
        language === 'mr'
          ? next
            ? 'आडवे फोटो आपोआप सरळ दिसण्याचे सेटिंग चालू केले!'
            : 'आडवे फोटो आपोआप सरळ करण्याचे सेटिंग बंद केले.'
          : language === 'hi'
            ? next
              ? 'टेढ़े फोटो अपने आप सीधे करने की सेटिंग चालू की!'
              : 'टेढ़े फोटो अपने आप सीधे करने की सेटिंग बंद की।'
            : next
              ? 'Auto-straighten sideways photos turned ON.'
              : 'Auto-straighten sideways photos turned OFF.'
      );
      return next;
    });
  }, [language, notify]);

  const handleAutoStraightenPhotos = useCallback(
    async (forceAll = false) => {
      if (!isActiveAdmin || autoOrientRunningRef.current) return;
      const photoList = memories.filter((m) => m.mediaType !== 'video');
      if (photoList.length === 0) return;

      const checked = forceAll ? new Set<string>() : getCheckedOrientIds();
      const manualLocked = getManualOrientIds();
      if (forceAll) clearCheckedOrientIds();

      // Never overwrite photos that are already straightened manually or already rotated in Firestore
      const targets = photoList.filter(
        (m) => !manualLocked.has(m.id) && (m.rotation ?? 0) === 0 && !checked.has(m.id)
      );
      if (targets.length === 0) {
        if (forceAll) {
          notify(
            language === 'mr'
              ? 'सर्व फोटो आधीच तपासले आहेत किंवा सरळ करून सेव्ह केले आहेत!'
              : language === 'hi'
                ? 'सभी फोटो पहले से सीधे और सेव हैं!'
                : 'All photos are already checked or saved upright.'
          );
        }
        return;
      }

      autoOrientRunningRef.current = true;
      setAutoOrientProgress({ done: 0, total: targets.length });
      let fixedCount = 0;
      const checkedNow: string[] = [];

      try {
        for (let i = 0; i < targets.length; i++) {
          const mem = targets[i];
          setAutoOrientProgress({ done: i + 1, total: targets.length });
          const isOwner = Boolean(user?.uid && mem.ownerUid && mem.ownerUid === user.uid);
          const detected = await detectMemoryRotation(mem, token || null, isOwner);
          if (detected === null) continue;
          checkedNow.push(mem.id);
          if (detected !== 0 && detected !== (mem.rotation ?? 0)) {
            const nextRotation = detected;
            const updated: MemoryItem = { ...mem, rotation: nextRotation };
            setMemories((prev) => prev.map((m) => (m.id === mem.id ? updated : m)));
            try {
              await updateSharedMemory(updated, true);
              if (token && isOwner) {
                await updateDriveMemoryMetadata(token, updated).catch(() => undefined);
              }
              fixedCount += 1;
            } catch {
              // Keep going for remaining photos
            }
          }
        }
        if (checkedNow.length > 0) markOrientChecked(checkedNow);
        if (fixedCount > 0 || forceAll) {
          notify(
            fixedCount > 0
              ? language === 'mr'
                ? `${fixedCount} आडवे फोटो आपोआप सरळ करून कायमचे सेव्ह केले!`
                : language === 'hi'
                  ? `${fixedCount} टेढ़े फोटो अपने आप सीधे करके स्थायी रूप से सेव किए!`
                  : `Automatically straightened and saved ${fixedCount} photo(s).`
              : language === 'mr'
                ? 'सर्व फोटो आधीच सरळ आहेत!'
                : language === 'hi'
                  ? 'सभी फोटो पहले से सीधे हैं!'
                  : 'All photos are already upright.'
          );
        }
      } finally {
        autoOrientRunningRef.current = false;
        setAutoOrientProgress(null);
      }
    },
    [isActiveAdmin, language, memories, notify, token, user?.uid]
  );

  // Gently scan unchecked upright-unknown photos in the background when Admin opens the gallery with auto-straighten ON
  useEffect(() => {
    if (!autoStraighten || !isActiveAdmin || loadingDrive || memories.length === 0) return;
    const checked = getCheckedOrientIds();
    const manualLocked = getManualOrientIds();
    const hasUnchecked = memories.some(
      (m) =>
        m.mediaType !== 'video' &&
        (m.rotation ?? 0) === 0 &&
        !manualLocked.has(m.id) &&
        !checked.has(m.id)
    );
    if (!hasUnchecked || autoOrientRunningRef.current) return;
    const timer = window.setTimeout(() => {
      void handleAutoStraightenPhotos(false);
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [autoStraighten, handleAutoStraightenPhotos, isActiveAdmin, loadingDrive, memories]);

  const handleConfirmDelete = async () => {
    if (!deleteTarget || !user || !isActiveAdmin) return;
    const target = deleteTarget;
    setDeleteTarget(null);
    try {
      await deleteSharedMemory(target.id);
      if (token && target.driveFileId && target.ownerUid === user.uid) {
        await deleteDriveMemory(token, target.driveFileId).catch(() => undefined);
      }
      const remaining = memories.filter((m) => m.id !== target.id);
      setMemories(remaining);
      const nextPhoto = remaining.find((m) => m.mediaType !== 'video');
      if (studioMemoryId === target.id) setStudioMemoryId(nextPhoto?.id ?? '');
      if (lightboxId === target.id) setLightboxId(null);
      notify(
        language === 'mr'
          ? 'आठवण शेअर्ड अल्बममधून हटवली गेली.'
          : language === 'hi'
            ? 'याद शेयर्ड एल्बम से हटा दी गई।'
            : 'Deleted from the shared album.'
      );
    } catch (err) {
      if (err instanceof DriveAuthError) handleSessionExpired();
    }
  };

  const handleSaveAdjustments = async (
    id: string,
    adjustments: PhotoAdjustments,
    frame: FrameStyle
  ) => {
    if (!user) return;
    const target = memories.find((m) => m.id === id);
    if (!target) return;
    const updated = { ...target, adjustments, frame };
    setMemories((prev) => prev.map((m) => (m.id === id ? updated : m)));
    if (isActiveAdmin || target.ownerUid === user.uid) {
      try {
        await updateSharedMemory(updated, isActiveAdmin);
      } catch (err) {
        if (err instanceof DriveAuthError) handleSessionExpired();
      }
    }
  };

  const handleAddNote = async (author: string, batch: string, message: string) => {
    if (!user) return;
    const cleanAuthor = sanitizePlainText(author, 80);
    const cleanBatch = sanitizePlainText(batch, 40) || 'Friends';
    const cleanMsg = sanitizePlainText(message, 800);
    if (!cleanAuthor || !cleanMsg) return;
    const draftNote: FriendshipNote = {
      id: `note-${Date.now()}`,
      author: cleanAuthor,
      batch: cleanBatch,
      message: { mr: cleanMsg, hi: cleanMsg, en: cleanMsg },
      createdAt: Date.now(),
      isCustom: true,
      approvalStatus: isActiveAdmin || !requireApproval ? 'approved' : 'pending',
    };
    try {
      const saved = await createSharedNote(draftNote, isActiveAdmin);
      setNotes((prev) => [saved, ...prev]);
      notify(!isActiveAdmin && requireApproval ? t.approval.submittedToast : t.notes.noteAddedToast);
    } catch (err) {
      if (err instanceof DriveAuthError) handleSessionExpired();
    }
  };

  const handleDeleteNote = async (id: string) => {
    if (!user || !isActiveAdmin) return;
    setNotes((prev) => prev.filter((n) => n.id !== id));
    try {
      await deleteSharedNote(id);
    } catch (err) {
      if (err instanceof DriveAuthError) handleSessionExpired();
    }
  };

  const handleAddFriendsBatch = async (incoming: FriendContact[]) => {
    if (!user) return;
    const status = isActiveAdmin || !requireApproval ? 'approved' : 'pending';
    const cleanIncoming = sanitizeImportedFriends(
      incoming.map((f) => ({
        ...f,
        approvalStatus: status,
      }))
    );
    if (cleanIncoming.length === 0) return;
    try {
      const created = await createSharedFriendsBatch(cleanIncoming, isActiveAdmin);
      setFriends((prev) => [...created, ...prev]);
      notify(
        !isActiveAdmin && requireApproval
          ? t.approval.submittedToast
          : created.length === 1
            ? t.friends.addedToast
            : t.friends.importedToast(created.length)
      );
    } catch (err) {
      if (err instanceof DriveAuthError) handleSessionExpired();
    }
  };

  const handleSetMemoryApproval = async (id: string, status: 'approved' | 'rejected') => {
    if (!user || !isActiveAdmin) return;
    const target = memories.find((m) => m.id === id);
    if (!target) return;
    const updated: MemoryItem = { ...target, approvalStatus: status };
    setMemories((prev) => prev.map((m) => (m.id === id ? updated : m)));
    try {
      await updateSharedMemory(updated, true);
      notify(status === 'approved' ? t.approval.approvedToast : t.approval.rejectedToast);
    } catch (err) {
      if (err instanceof DriveAuthError) handleSessionExpired();
    }
  };

  const handleSetNoteApproval = async (id: string, status: 'approved' | 'rejected') => {
    if (!user || !isActiveAdmin) return;
    setNotes((prev) => prev.map((n) => (n.id === id ? { ...n, approvalStatus: status } : n)));
    try {
      await updateSharedNoteApproval(id, status);
      notify(status === 'approved' ? t.approval.approvedToast : t.approval.rejectedToast);
    } catch (err) {
      if (err instanceof DriveAuthError) handleSessionExpired();
    }
  };

  const handleSetFriendApproval = async (id: string, status: 'approved' | 'rejected') => {
    if (!user || !isActiveAdmin) return;
    const target = friends.find((f) => f.id === id);
    if (!target) return;
    const updated = { ...target, approvalStatus: status };
    setFriends((prev) => prev.map((f) => (f.id === id ? updated : f)));
    try {
      await updateSharedFriend(updated);
      notify(status === 'approved' ? t.approval.approvedToast : t.approval.rejectedToast);
    } catch (err) {
      if (err instanceof DriveAuthError) handleSessionExpired();
    }
  };

  const handleApproveAllPending = async () => {
    if (!user || !isActiveAdmin) return;
    const pendingMems = memories.filter((m) => m.approvalStatus === 'pending');
    const pendingNotes = notes.filter((n) => n.approvalStatus === 'pending');
    const pendingFriends = friends.filter((f) => f.approvalStatus === 'pending');

    setFriends((prev) =>
      prev.map((f) => (f.approvalStatus === 'pending' ? { ...f, approvalStatus: 'approved' as const } : f))
    );
    setNotes((prev) =>
      prev.map((n) => (n.approvalStatus === 'pending' ? { ...n, approvalStatus: 'approved' as const } : n))
    );
    setMemories((prev) =>
      prev.map((m) => (m.approvalStatus === 'pending' ? { ...m, approvalStatus: 'approved' as const } : m))
    );
    try {
      await Promise.all([
        ...pendingMems.map((m) => updateSharedMemory({ ...m, approvalStatus: 'approved' }, true)),
        ...pendingNotes.map((n) => updateSharedNoteApproval(n.id, 'approved')),
        ...pendingFriends.map((f) => updateSharedFriend({ ...f, approvalStatus: 'approved' })),
      ]);
      notify(t.approval.allApprovedToast);
    } catch (err) {
      if (err instanceof DriveAuthError) handleSessionExpired();
    }
  };

  const handleUpdateFriend = async (updated: FriendContact) => {
    if (!user || !isActiveAdmin) return;
    setFriends((prev) => prev.map((f) => (f.id === updated.id ? updated : f)));
    try {
      await updateSharedFriend(updated);
      notify(t.friends.updatedToast);
    } catch (err) {
      if (err instanceof DriveAuthError) handleSessionExpired();
    }
  };

  const handleConfirmDeleteFriend = async () => {
    if (!deleteFriendTarget || !user || !isActiveAdmin) return;
    const targetId = deleteFriendTarget.id;
    setDeleteFriendTarget(null);
    setFriends((prev) => prev.filter((f) => f.id !== targetId));
    try {
      await deleteSharedFriend(targetId);
      notify(t.friends.deletedToast);
    } catch (err) {
      if (err instanceof DriveAuthError) handleSessionExpired();
    }
  };

  const handleUpdateMyPhonePrivacy = async (friendId: string, visibility: PhoneVisibility) => {
    setFriends((prev) =>
      prev.map((f) =>
        f.id === friendId
          ? { ...f, phoneVisibility: visibility, hideMyPhone: visibility !== 'all' }
          : f
      )
    );
    try {
      await updateMyFriendPhonePrivacy(friendId, visibility);
      notify('तुमच्या मोबाईल नंबरची गोपनीयता अपडेट झाली!');
    } catch {
      notify('गोपनीयता बदलताना अडचण आली.');
    }
  };

  const handleSaveEvent = async (
    draft: Omit<
      FamilyEvent,
      'id' | 'ownerUid' | 'createdAt' | 'updatedAt' | 'approvalStatus' | 'rejectionReason' | 'guestCount'
    >,
    photoFile: File | null,
    existingId?: string
  ) => {
    if (!user) return;
    let photoDriveFileId = draft.photoDriveFileId;
    let photoUrl = draft.photoUrl;

    if (photoFile) {
      let activeToken = token;
      if (!activeToken) {
        try {
          activeToken = await ensureDriveAccessToken();
          setToken(activeToken);
        } catch {
          notify('फोटो Google Drive वर अपलोड करण्यासाठी परवानगी मिळाली नाही; कार्यक्रम फोटोशिवाय सेव्ह करत आहोत.');
        }
      }
      if (activeToken) {
        try {
          const tempMem: MemoryItem = {
            id: `evphoto-${Date.now()}`,
            title: { mr: draft.hostName, hi: draft.hostName, en: draft.hostName },
            story: { mr: '', hi: '', en: '' },
            year: draft.eventDate.slice(0, 4) || String(new Date().getFullYear()),
            location: { mr: draft.venue, hi: draft.venue, en: draft.venue },
            category: 'festivals',
            friends: [],
            imageSrc: '',
            isFavorite: false,
            frame: 'none',
            adjustments: DEFAULT_ADJUSTMENTS,
            createdAt: Date.now(),
            approvalStatus: isActiveAdmin ? 'approved' : 'pending',
          };
          const uploaded = await uploadMemoryToDrive(activeToken, tempMem, photoFile, photoFile.name, photoFile.type);
          photoDriveFileId = uploaded.driveFileId;
          photoUrl = uploaded.driveFileId ? getSharedDriveImageUrl(uploaded.driveFileId) : undefined;
        } catch {
          notify('फोटो Google Drive वर अपलोड झाला नाही, पण कार्यक्रम सेव्ह करत आहोत.');
        }
      }
    }

    if (existingId) {
      const existing = events.find((e) => e.id === existingId);
      if (!existing) return;
      const updated = await updateSharedEvent(
        {
          ...existing,
          ...draft,
          photoDriveFileId,
          photoUrl,
        },
        isActiveAdmin
      );
      setEvents((prev) => prev.map((e) => (e.id === existingId ? updated : e)));
      notify(isActiveAdmin ? 'कार्यक्रम अपडेट झाला!' : 'बदल सेव्ह झाले व पुन्हा मंजुरीसाठी पाठवले गेले.');
      return;
    }

    const created = await createSharedEvent(
      {
        ...draft,
        photoDriveFileId,
        photoUrl,
      },
      isActiveAdmin
    );
    setEvents((prev) => [created, ...prev]);
    notify(
      isActiveAdmin
        ? 'कार्यक्रम प्रकाशित झाला आणि सर्व सदस्यांना दिसत आहे!'
        : 'कार्यक्रम मंजुरीसाठी (Pending) पाठवला गेला! ॲडमिन मंजुरीनंतर सर्वांना दिसेल.'
    );
  };

  const handleSaveCardEdits = async (updated: FamilyEvent) => {
    const saved = await updateSharedEvent(updated, isActiveAdmin);
    setEvents((prev) => prev.map((e) => (e.id === saved.id ? saved : e)));
    setPreviewEvent(saved);
  };

  const handleApproveEvent = async (ev: FamilyEvent) => {
    if (!isActiveAdmin) return;
    const saved = await updateSharedEvent(
      { ...ev, approvalStatus: 'approved', rejectionReason: '' },
      true
    );
    setEvents((prev) => prev.map((e) => (e.id === saved.id ? saved : e)));
    notify('कार्यक्रम मंजूर केला गेला! आता तो कॅलेंडर आणि WhatsApp शेअरसाठी खुला आहे.');
  };

  const handleRejectEvent = async (ev: FamilyEvent, reason: string) => {
    if (!isActiveAdmin) return;
    const saved = await updateSharedEvent(
      { ...ev, approvalStatus: 'rejected', rejectionReason: reason },
      true
    );
    setEvents((prev) => prev.map((e) => (e.id === saved.id ? saved : e)));
    notify('कार्यक्रम नाकारला गेला व कारण सदस्याला कळवले जाईल.');
  };

  const handleConfirmDeleteEvent = async () => {
    if (!deleteEventTarget) return;
    const targetId = deleteEventTarget.id;
    setDeleteEventTarget(null);
    setEvents((prev) => prev.filter((e) => e.id !== targetId));
    try {
      await deleteSharedEvent(targetId);
      notify('कार्यक्रम हटवला गेला.');
    } catch {
      notify('कार्यक्रम हटवताना अडचण आली.');
    }
  };

  const handleToggleBlockMember = async (member: MemberProfile) => {
    if (!isActiveAdmin) return;
    const nextBlocked = !member.isBlocked;
    const nextCanPost = nextBlocked ? false : true;
    setMembers((prev) =>
      prev.map((m) =>
        m.uid === member.uid ? { ...m, isBlocked: nextBlocked, canPost: nextCanPost } : m
      )
    );
    await updateMemberAccess(member.uid, { isBlocked: nextBlocked, canPost: nextCanPost });
    notify(nextBlocked ? `${member.displayName} यांना ब्लॉक केले.` : `${member.displayName} यांना अनब्लॉक केले.`);
  };

  const handleToggleCanPostMember = async (member: MemberProfile) => {
    if (!isActiveAdmin) return;
    const nextCanPost = !member.canPost;
    setMembers((prev) =>
      prev.map((m) => (m.uid === member.uid ? { ...m, canPost: nextCanPost } : m))
    );
    await updateMemberAccess(member.uid, { isBlocked: member.isBlocked, canPost: nextCanPost });
    notify(nextCanPost ? 'पोस्ट करण्याची परवानगी सुरू केली.' : 'पोस्ट करण्याची परवानगी बंद केली.');
  };

  const handleOpenInStudio = async (memory: MemoryItem) => {
    await handleEnsureFullMedia(memory);
    setStudioMemoryId(memory.id);
    document.getElementById('studio')?.scrollIntoView({ behavior: 'smooth' });
  };

  const handlePlayFromMemory = (memory: MemoryItem) => {
    const idx = photoMemories.findIndex((m) => m.id === memory.id);
    setSlideshowStartIndex(Math.max(0, idx));
    setSlideshowOpen(true);
  };

  const handleExportBackup = () => {
    try {
      const payload = JSON.stringify({ version: 1, exportedAt: Date.now(), notes }, null, 2);
      const blob = new Blob([payload], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Magic_Moment_Notes_${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      notify(t.backup.exportedToast);
    } catch {
      notify(t.backup.importError);
    }
  };

  const handleImportBackup = (file: File) => {
    if (!token) return;
    if (file.size > 2 * 1024 * 1024) {
      notify(t.backup.importError);
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as { notes?: unknown };
        const cleanNotes = sanitizeImportedNotes(parsed.notes);
        if (cleanNotes.length > 0) {
          setNotes(cleanNotes);
          await saveDriveNotes(token, cleanNotes);
          notify(t.backup.importedToast);
        } else {
          notify(t.backup.importError);
        }
      } catch {
        notify(t.backup.importError);
      }
    };
    reader.readAsText(file);
  };

  const upcomingBirthdayCount = useMemo(
    () => getUpcomingBirthdays(friends, 14).length,
    [friends]
  );
  const totalPendingCount = useMemo(
    () =>
      memories.filter((m) => m.approvalStatus === 'pending').length +
      notes.filter((n) => n.approvalStatus === 'pending').length +
      friends.filter((f) => f.approvalStatus === 'pending').length +
      events.filter((e) => e.approvalStatus === 'pending').length,
    [events, friends, memories, notes]
  );

  // Auth Loading Gate
  if (isCheckingAuth) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-[#110920] text-[#F2CF73]">
        <Loader2 className="h-8 w-8 animate-spin" />
        <span className="font-display text-lg">Magic Moment</span>
      </div>
    );
  }

  // Signed-Out Gate (Separate Member & Admin Google Sign-In)
  if (needsAuth) {
    return (
      <GoogleConnectScreen
        language={language}
        onChangeLanguage={setLanguage}
        onSignIn={(intent) => void handleGoogleLogin(intent)}
        isSigningIn={isLoggingIn}
        signingInIntent={signingInIntent}
        notice={authNotice}
      />
    );
  }

  const rawLightboxItem = lightboxId ? visibleMemories.find((m) => m.id === lightboxId) ?? null : null;
  const lightboxList = rawLightboxItem?.mediaType === 'video' ? videoMemories : photoMemories;
  const lightboxIndex = rawLightboxItem ? lightboxList.findIndex((m) => m.id === rawLightboxItem.id) : -1;
  const activeLightbox = lightboxIndex >= 0 ? lightboxList[lightboxIndex] : null;
  const prevLightbox =
    lightboxIndex >= 0 && lightboxList.length > 1
      ? lightboxList[(lightboxIndex - 1 + lightboxList.length) % lightboxList.length]
      : null;
  const nextLightbox =
    lightboxIndex >= 0 && lightboxList.length > 1
      ? lightboxList[(lightboxIndex + 1) % lightboxList.length]
      : null;

  const deleteDriveNote =
    language === 'mr'
      ? 'ही फाईल तुमच्या Google Drive मधील Magic Moment फोल्डरमधून कायमची हटवली जाईल. ही कृती पूर्ववत करता येणार नाही.'
      : language === 'hi'
        ? 'यह फ़ाइल आपके Google Drive के Magic Moment फ़ोल्डर से स्थायी रूप से हट जाएगी।'
        : 'This will permanently delete the file from your Magic Moment folder in Google Drive.';

  return (
    <div className="min-h-screen bg-[#110920] text-[#FAF5E9]">
      {/* Strict 3-Zone Top Bar with Prominent Side Menu Button */}
      <header className="sticky top-0 z-40 border-b border-[#E5B84B]/20 bg-[#110920]/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 md:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSideMenuOpen(true)}
              aria-label="मेन्यू उघडा"
              className="flex items-center gap-1.5 rounded-lg border border-[#E5B84B]/35 bg-[#1A0F30] px-3 py-2 text-xs font-semibold text-[#F7E19C] hover:bg-[#2B1A4D] cursor-pointer shrink-0"
            >
              <Menu className="h-4 w-4 text-[#F2CF73]" />
              <span>{language === 'mr' ? 'मेन्यू' : language === 'hi' ? 'मेन्यू' : 'Menu'}</span>
            </button>

            <button
              type="button"
              onClick={() => navigateToPage('home')}
              className="flex items-center gap-2 min-w-0 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5B84B]"
            >
              <BrandLogo size={28} />
              <div className="flex flex-col items-start leading-tight sm:flex-row sm:items-center sm:gap-2">
                <span className="font-display text-base font-semibold tracking-tight text-[#F7E19C] sm:text-xl">
                  Magic Moment
                </span>
                <CreatorBadge size="xs" />
              </div>
            </button>
          </div>

          <nav className="hidden items-center gap-5 text-sm font-medium text-[#C7BBD6] lg:flex">
            <button
              type="button"
              onClick={() => navigateToPage('events')}
              className={`transition-colors hover:text-[#F2CF73] whitespace-nowrap cursor-pointer ${activePage === 'events' ? 'text-[#F2CF73]' : ''}`}
            >
              कार्यक्रम
            </button>
            <button
              type="button"
              onClick={() => navigateToPage('calendar')}
              className={`transition-colors hover:text-[#F2CF73] whitespace-nowrap cursor-pointer ${activePage === 'calendar' ? 'text-[#F2CF73]' : ''}`}
            >
              कॅलेंडर
            </button>
            <button
              type="button"
              onClick={() => navigateToPage('gallery')}
              className={`transition-colors hover:text-[#F2CF73] whitespace-nowrap cursor-pointer ${activePage === 'gallery' ? 'text-[#F2CF73]' : ''}`}
            >
              {t.mediaPhotos}
            </button>
            <button
              type="button"
              onClick={() => navigateToPage('videos')}
              className={`transition-colors hover:text-[#F2CF73] whitespace-nowrap cursor-pointer ${activePage === 'videos' ? 'text-[#F2CF73]' : ''}`}
            >
              {t.mediaVideos}
            </button>
            <button
              type="button"
              onClick={() => navigateToPage('friends')}
              className={`transition-colors hover:text-[#F2CF73] whitespace-nowrap cursor-pointer ${activePage === 'friends' ? 'text-[#F2CF73]' : ''}`}
            >
              {t.navFriends}
            </button>
            <button
              type="button"
              onClick={() => navigateToPage('notes')}
              className={`transition-colors hover:text-[#F2CF73] whitespace-nowrap cursor-pointer ${activePage === 'notes' ? 'text-[#F2CF73]' : ''}`}
            >
              {t.navNotes}
            </button>
            {isActiveAdmin && (
              <button
                type="button"
                onClick={() => navigateToPage('admin')}
                className={`text-[#F2CF73] transition-colors hover:text-[#F7E19C] whitespace-nowrap cursor-pointer ${activePage === 'admin' ? 'underline underline-offset-4' : ''}`}
              >
                अ‍ॅडमिन
              </button>
            )}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setEditingMemory(null);
                setFormOpen(true);
              }}
              className="gold-button flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span className="hidden sm:inline">{t.addMemoryBtn}</span>
              <span className="sm:hidden">जोडा</span>
            </button>
          </div>
        </div>
      </header>

      <SideMenuDrawer
        open={sideMenuOpen}
        activePage={activePage}
        language={language}
        isAdmin={isActiveAdmin}
        userName={user?.displayName || ''}
        userEmail={user?.email || ''}
        upcomingBirthdayCount={upcomingBirthdayCount}
        pendingCount={totalPendingCount}
        photoCount={photoMemories.length}
        videoCount={videoMemories.length}
        hasPhotos={photoMemories.length > 0}
        hasMemories={photoMemories.length > 0}
        onClose={() => setSideMenuOpen(false)}
        onNavigate={navigateToPage}
        onAddMemory={() => {
          setEditingMemory(null);
          setFormOpen(true);
        }}
        onAddEvent={() => {
          setEditingEvent(null);
          setEventFormOpen(true);
        }}
        onChangeLanguage={setLanguage}
        onLogout={() => void handleLogout()}
      />

      <main id="top">
        {activePage !== 'home' && (
          <div className="border-b border-[#E5B84B]/15 bg-[#160B2B]">
            <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-5 py-3 md:px-8">
              <button
                type="button"
                onClick={() => navigateToPage('home')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5B84B]/30 bg-[#1A0F30] px-3 py-1.5 text-xs font-semibold text-[#F2CF73] hover:bg-[#2B1A4D] cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                {language === 'mr' ? 'मुख्य पानावर परत' : language === 'hi' ? 'मुख्य पृष्ठ पर वापस' : 'Back to Home'}
              </button>
              <button
                type="button"
                onClick={() => setSideMenuOpen(true)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#C7BBD6] hover:text-[#F2CF73] cursor-pointer"
              >
                <Menu className="h-3.5 w-3.5" />
                सर्व पर्याय
              </button>
            </div>
          </div>
        )}

        {activePage === 'home' && (
        <section className="relative overflow-hidden">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 left-1/4 h-[420px] w-[520px] rounded-full opacity-25 blur-[110px]"
            style={{ background: 'radial-gradient(circle, #5C32A8 0%, transparent 70%)' }}
          />

          <div className="relative mx-auto max-w-6xl px-5 pb-16 pt-8 md:px-8 md:pt-10 lg:pb-20">
            {/* Workspace Control Strip: Connected Drive Account + Language Switcher */}
            <div className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-[#E5B84B]/15 pb-5">
              <div className="flex flex-wrap items-center gap-3 text-xs text-[#C7BBD6]">
                <span className="flex items-center gap-1.5 text-[#F2CF73]">
                  <Cloud className="h-4 w-4" />
                  <span>Google Drive</span>
                </span>
                <span aria-hidden="true">·</span>
                <span className="truncate max-w-[200px] sm:max-w-xs">{user?.email}</span>
                <span aria-hidden="true">·</span>
                <span
                  className={`inline-flex items-center gap-1 font-medium whitespace-nowrap ${
                    isActiveAdmin ? 'text-[#F2CF73]' : 'text-[#C7BBD6]'
                  }`}
                >
                  {isActiveAdmin ? (
                    <>
                      <ShieldCheck className="h-3.5 w-3.5" />
                      {language === 'mr' ? 'अ‍ॅडमिन लॉगिन' : language === 'hi' ? 'एडमिन लॉगिन' : 'Admin Login'}
                    </>
                  ) : (
                    <>
                      <Users className="h-3.5 w-3.5" />
                      {language === 'mr' ? 'सदस्य लॉगिन' : language === 'hi' ? 'सदस्य लॉगिन' : 'Member Login'}
                    </>
                  )}
                </span>
                {!isActiveAdmin && isVerifiedAdmin && (
                  <button
                    type="button"
                    onClick={() => {
                      setSessionMode('admin');
                      setViewRole('admin');
                      savePreferredSessionMode('admin');
                    }}
                    className="rounded border border-[#E5B84B]/35 px-2 py-0.5 text-[11px] text-[#F2CF73] hover:bg-[#E5B84B]/10 cursor-pointer whitespace-nowrap"
                  >
                    {language === 'mr' ? 'अ‍ॅडमिन मोड' : language === 'hi' ? 'एडमिन मोड' : 'Admin mode'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void (token && fetchDriveWorkspace(token))}
                  aria-label="Refresh Drive"
                  className="rounded p-1 text-[#C7BBD6] hover:bg-[#1A0F30] hover:text-[#F2CF73] cursor-pointer"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${loadingDrive ? 'animate-spin' : ''}`} />
                </button>
                <button
                  type="button"
                  onClick={() => void handleLogout()}
                  className="flex items-center gap-1 rounded px-2 py-1 text-[#C7BBD6] hover:bg-[#1A0F30] hover:text-rose-300 cursor-pointer whitespace-nowrap"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>{language === 'mr' ? 'बाहेर पडा' : language === 'hi' ? 'लॉग आउट' : 'Sign out'}</span>
                </button>
              </div>

              <div
                role="group"
                aria-label="Language switcher"
                className="flex items-center gap-1 rounded-lg border border-[#E5B84B]/20 bg-[#1A0F30] p-1"
              >
                {LANGUAGES.map((item) => (
                  <button
                    key={item.code}
                    type="button"
                    onClick={() => setLanguage(item.code)}
                    className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      language === item.code
                        ? 'bg-[#E5B84B] text-[#140924]'
                        : 'text-[#C7BBD6] hover:text-[#FAF5E9]'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {driveError && (
              <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-500/40 bg-rose-950/35 px-4 py-3 text-xs text-rose-200">
                <span>{driveError}</span>
                <button
                  type="button"
                  onClick={() => void (token && fetchDriveWorkspace(token))}
                  className="rounded border border-rose-300/40 px-3 py-1 font-medium hover:bg-rose-900/40 cursor-pointer whitespace-nowrap"
                >
                  {language === 'mr' ? 'पुन्हा प्रयत्न करा' : language === 'hi' ? 'फिर से प्रयास करें' : 'Retry'}
                </button>
              </div>
            )}

            {/* Balanced Split Hero */}
            <div className="grid grid-cols-1 items-stretch gap-10 lg:grid-cols-[1.05fr_0.95fr] lg:gap-12">
              <div className="flex flex-col justify-center">
                <div className="mb-5 flex flex-wrap items-center gap-3">
                  <BrandLogo size={42} />
                  <span className="font-display text-2xl font-semibold gold-text-gradient">
                    Magic Moment
                  </span>
                  <CreatorBadge size="md" />
                </div>

                <h1
                  className="font-display font-semibold leading-[1.18] tracking-tight text-[#FAF5E9]"
                  style={{ fontSize: 'clamp(2.15rem, 4vw, 3.35rem)', textWrap: 'balance' }}
                >
                  {t.heroTitle}
                </h1>

                <p className="mt-5 max-w-xl text-base font-medium leading-relaxed text-[#F2CF73]/95">
                  {t.heroSubline}
                </p>

                <p className="mt-3 max-w-xl text-sm leading-relaxed text-[#C7BBD6] md:text-base">
                  {t.heroDescription}
                </p>

                <div className="mt-8 flex flex-wrap items-center gap-3.5">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingMemory(null);
                      setFormOpen(true);
                    }}
                    className="gold-button flex items-center gap-2 rounded-lg px-5 py-3 text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Plus className="h-4 w-4" />
                    {t.addMemoryBtn}
                  </button>

                  <button
                    type="button"
                    disabled={memories.length === 0}
                    onClick={() => {
                      setSlideshowStartIndex(0);
                      setSlideshowOpen(true);
                    }}
                    className="flex items-center gap-2 rounded-lg border border-[#E5B84B]/45 px-5 py-3 text-sm font-medium text-[#F2CF73] transition-colors hover:bg-[#E5B84B]/10 disabled:opacity-45 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Play className="h-4 w-4" />
                    {t.startSlideshowBtn}
                  </button>
                </div>
              </div>

              <div className="relative flex items-stretch">
                <div className="frame-gold w-full overflow-hidden rounded-2xl bg-[#1A0F30] p-3">
                  <div className="relative aspect-[16/10] h-full w-full overflow-hidden rounded-xl bg-[#110920] lg:aspect-auto">
                    <MemoryImage
                      src={heroImageSrc}
                      alt={t.heroTitle}
                      rotation={photoMemories[0]?.rotation}
                      className="h-full w-full object-cover"
                    />
                    <div className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#110920]/85 via-[#110920]/30 to-transparent" />
                    <div className="pointer-events-none absolute bottom-4 left-5 right-5">
                      <p className="font-display text-lg font-medium text-[#FAF5E9]">
                        {t.brandTagline}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Stats Strip */}
            <div className="mt-12 grid grid-cols-2 gap-6 border-t border-[#E5B84B]/20 pt-8 sm:grid-cols-4">
              <div>
                <p className="font-display text-3xl font-semibold text-[#F2CF73] tabular-nums">
                  {stats.photos}
                </p>
                <p className="mt-1 text-xs text-[#C7BBD6]">{t.statPhotos}</p>
              </div>
              <div>
                <p className="font-display text-3xl font-semibold text-[#F2CF73] tabular-nums">
                  {stats.years}
                </p>
                <p className="mt-1 text-xs text-[#C7BBD6]">{t.statYears}</p>
              </div>
              <div>
                <p className="font-display text-3xl font-semibold text-[#F2CF73] tabular-nums">
                  {stats.notes}
                </p>
                <p className="mt-1 text-xs text-[#C7BBD6]">{t.statNotes}</p>
              </div>
              <div>
                <p className="font-display text-3xl font-semibold text-[#F2CF73] tabular-nums">
                  {stats.favorites}
                </p>
                <p className="mt-1 text-xs text-[#C7BBD6]">{t.statFavorites}</p>
              </div>
            </div>
          </div>
        </section>
        )}

        {/* Subtle Marquee Divider */}
        {activePage === 'home' && (
        <div
          aria-hidden="true"
          className="overflow-hidden border-y border-[#E5B84B]/20 bg-[#1A0F30]/75 py-3"
        >
          <div className="marquee-track flex items-center gap-8 text-xs font-medium tracking-wider text-[#F2CF73]/85">
            {[...t.marqueeItems, ...t.marqueeItems, ...t.marqueeItems, ...t.marqueeItems].map(
              (phrase, i) => (
                <span key={i} className="flex items-center gap-8 whitespace-nowrap">
                  <span>{phrase}</span>
                  <span className="text-[#E5B84B]/60">✦</span>
                </span>
              )
            )}
          </div>
        </div>
        )}

        {/* In-App Reminders Banner for Upcoming Approved Events */}
        {(activePage === 'home' || activePage === 'events') && (
        <EventRemindersBanner
          events={events}
          onPreviewCard={(ev) => setPreviewEvent(ev)}
          onNotify={notify}
        />
        )}

        {/* Friends Birthday Reminders & Closed-App Push Notifications */}
        {(activePage === 'home' || activePage === 'birthdays' || activePage === 'friends') && (
        <BirthdayRemindersBanner
          friends={friends}
          isAdmin={effectiveRole === 'admin'}
          canViewPhones={effectiveRole !== 'blocked'}
          onNotify={notify}
        />
        )}

        {/* Admin Dashboard & Approval Queue (only in verified Admin session) */}
        {effectiveRole === 'admin' && (activePage === 'home' || activePage === 'admin') && (
          <>
            <Suspense fallback={null}>
              <AdminDashboard
                members={members}
                events={events}
                onToggleBlockMember={(m) => void handleToggleBlockMember(m)}
                onToggleCanPostMember={(m) => void handleToggleCanPostMember(m)}
                onApproveEvent={(ev) => void handleApproveEvent(ev)}
                onRejectEvent={(ev, reason) => void handleRejectEvent(ev, reason)}
                onEditEvent={(ev) => {
                  setEditingEvent(ev);
                  setEventFormOpen(true);
                }}
                onPreviewEvent={(ev) => setPreviewEvent(ev)}
                onOpenGuestList={(ev) => setGuestListEvent(ev)}
              />
            </Suspense>
            <AdminApprovalQueue
              language={language}
              t={t}
              requireApproval={requireApproval}
              onToggleRequireApproval={() => {
                const next = !requireApproval;
                setRequireApproval(next);
                if (isActiveAdmin) {
                  void saveRequireApprovalSetting(next).catch(() => undefined);
                }
              }}
              pendingFriends={friends.filter((f) => f.approvalStatus === 'pending')}
              pendingMemories={memories.filter((m) => m.approvalStatus === 'pending')}
              pendingNotes={notes.filter((n) => n.approvalStatus === 'pending')}
              onApproveFriend={(id) => void handleSetFriendApproval(id, 'approved')}
              onRejectFriend={(id) => void handleSetFriendApproval(id, 'rejected')}
              onApproveMemory={(id) => void handleSetMemoryApproval(id, 'approved')}
              onRejectMemory={(id) => void handleSetMemoryApproval(id, 'rejected')}
              onApproveNote={(id) => void handleSetNoteApproval(id, 'approved')}
              onRejectNote={(id) => void handleSetNoteApproval(id, 'rejected')}
              onApproveAll={() => void handleApproveAllPending()}
            />
          </>
        )}

        {/* Family Events & Digital Invitation Cards */}
        {(activePage === 'home' || activePage === 'events') && (
        <FamilyEventsSection
          events={events}
          currentUid={user?.uid || ''}
          isAdmin={effectiveRole === 'admin'}
          isBlocked={Boolean(myProfile?.isBlocked)}
          canPost={myProfile ? myProfile.canPost : true}
          onAddEvent={() => {
            setEditingEvent(null);
            setEventFormOpen(true);
          }}
          onEditEvent={(ev) => {
            setEditingEvent(ev);
            setEventFormOpen(true);
          }}
          onDeleteEvent={(ev) => setDeleteEventTarget(ev)}
          onPreviewCard={(ev) => setPreviewEvent(ev)}
          onOpenGuestList={(ev) => setGuestListEvent(ev)}
        />
        )}

        {/* Month-wise Marathi Event & Birthday Calendar (approved only) */}
        {(activePage === 'home' || activePage === 'calendar' || activePage === 'birthdays') && (
        <EventCalendar
          events={events}
          friends={friends}
          canViewPhones={effectiveRole !== 'blocked'}
          onPreviewCard={(ev) => setPreviewEvent(ev)}
        />
        )}

        {/* Memory Gallery (Separate Photos & Videos) */}
        {(activePage === 'home' || activePage === 'gallery' || activePage === 'videos') && (
        <MemoryGallery
          memories={memories}
          language={language}
          t={t}
          loading={loadingDrive}
          isAdmin={effectiveRole === 'admin'}
          currentUid={user?.uid || ''}
          activeMediaType={
            activePage === 'videos'
              ? 'video'
              : activePage === 'gallery'
                ? 'image'
                : galleryMediaTab
          }
          onChangeMediaType={(nextType) => {
            setGalleryMediaTab(nextType);
            if (activePage === 'gallery' && nextType === 'video') setActivePage('videos');
            if (activePage === 'videos' && nextType === 'image') setActivePage('gallery');
          }}
          onStartPhotoSlideshow={() => {
            setSlideshowStartIndex(0);
            setSlideshowOpen(true);
          }}
          onAddClick={() => {
            setEditingMemory(null);
            setFormOpen(true);
          }}
          onSelectMemory={(mem) => setLightboxId(mem.id)}
          onToggleFavorite={(id) => void handleToggleFavorite(id)}
          onEditMemory={(mem) => {
            setEditingMemory(mem);
            setFormOpen(true);
          }}
          onDeleteRequest={(mem) => setDeleteTarget(mem)}
          onOpenInStudio={(mem) => void handleOpenInStudio(mem)}
          onApproveMemory={(id) => void handleSetMemoryApproval(id, 'approved')}
          onRejectMemory={(id) => void handleSetMemoryApproval(id, 'rejected')}
          onNotify={notify}
          autoStraighten={autoStraighten}
          onToggleAutoStraighten={handleToggleAutoStraighten}
          autoOrientProgress={autoOrientProgress}
          onRunAutoStraighten={() => void handleAutoStraightenPhotos(true)}
          onRotateMemory={(mem) => void handleRotateMemory(mem)}
        />
        )}

        {/* Photo Refresh Studio (photos only) */}
        {photoMemories.length > 0 && (activePage === 'home' || activePage === 'studio') && (
          <PhotoRefreshStudio
            memories={photoMemories}
            activeMemoryId={studioMemoryId}
            onChangeMemoryId={(id) => {
              setStudioMemoryId(id);
              const found = photoMemories.find((m) => m.id === id);
              if (found) void handleEnsureFullMedia(found);
            }}
            language={language}
            t={t}
            onSaveAdjustments={(id, adj, frame) => void handleSaveAdjustments(id, adj, frame)}
            onNotify={notify}
          />
        )}

        {/* Musical Slideshow Studio (Photos only) */}
        {photoMemories.length > 0 && (activePage === 'home' || activePage === 'slideshow') && (
          <SlideshowSection
            memories={photoMemories}
            language={language}
            t={t}
            track={track}
            onChangeTrack={setTrack}
            durationSec={durationSec}
            onChangeDuration={setDurationSec}
            transition={transition}
            onChangeTransition={setTransition}
            volume={volume}
            onChangeVolume={setVolume}
            shuffle={shuffle}
            onToggleShuffle={() => setShuffle((s) => !s)}
            showCaptions={showCaptions}
            onToggleCaptions={() => setShowCaptions((s) => !s)}
            showGoldFrame={showGoldFrame}
            onToggleGoldFrame={() => setShowGoldFrame((s) => !s)}
            onLaunchFullscreen={(startIdx) => {
              setSlideshowStartIndex(startIdx);
              setSlideshowOpen(true);
            }}
          />
        )}

        {/* Friends Directory */}
        {(activePage === 'home' || activePage === 'friends' || activePage === 'birthdays') && (
        <FriendsDirectory
          friends={friends}
          members={members}
          currentUid={user?.uid || ''}
          language={language}
          t={t}
          previewRole={effectiveRole}
          canSwitchPreview={isActiveAdmin}
          onChangePreviewRole={setViewRole}
          requireApproval={requireApproval}
          onAddFriendsBatch={(batch) => void handleAddFriendsBatch(batch)}
          onUpdateFriend={(contact) => void handleUpdateFriend(contact)}
          onUpdateMyPhonePrivacy={(fid, vis) => void handleUpdateMyPhonePrivacy(fid, vis)}
          onDeleteRequest={(contact) => setDeleteFriendTarget(contact)}
          onNotify={notify}
        />
        )}

        {/* Friendship Wall */}
        {(activePage === 'home' || activePage === 'notes') && (
        <FriendshipWall
          notes={notes}
          language={language}
          t={t}
          isAdmin={effectiveRole === 'admin'}
          onAddNote={(a, b, m) => void handleAddNote(a, b, m)}
          onDeleteNote={(id) => void handleDeleteNote(id)}
          onApproveNote={(id) => void handleSetNoteApproval(id, 'approved')}
          onRejectNote={(id) => void handleSetNoteApproval(id, 'rejected')}
          onNotify={notify}
        />
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-[#E5B84B]/20 bg-[#0D0619]">
        <div className="mx-auto max-w-6xl px-5 py-12 md:px-8">
          <div className="flex flex-col justify-between gap-8 md:flex-row md:items-center">
            <div className="max-w-md space-y-3">
              <div className="flex flex-wrap items-center gap-2.5">
                <BrandLogo size={28} />
                <span className="font-display text-lg font-semibold text-[#F7E19C]">
                  Magic Moment
                </span>
                <CreatorBadge size="sm" />
              </div>
              <p className="font-display text-base leading-relaxed text-[#FAF5E9]">
                “{t.footerQuote}”
              </p>
              <p className="text-xs text-[#9B8CB3]">{t.footerSub}</p>
            </div>

            <div className="flex flex-col gap-5 md:items-end">
              <div className="flex flex-wrap gap-6 text-sm text-[#C7BBD6]">
                <a href="#gallery" className="hover:text-[#F2CF73]">
                  {t.footerLinks.gallery}
                </a>
                <a href="#studio" className="flex items-center gap-1 hover:text-[#F2CF73]">
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  {t.footerLinks.studio}
                </a>
                <a href="#slideshow" className="hover:text-[#F2CF73]">
                  {t.footerLinks.slideshow}
                </a>
                <a href="#friends" className="hover:text-[#F2CF73]">
                  {t.footerLinks.friends}
                </a>
                <a href="#notes" className="hover:text-[#F2CF73]">
                  {t.footerLinks.notes}
                </a>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleExportBackup}
                  className="flex items-center gap-1.5 rounded-lg border border-[#E5B84B]/30 px-3 py-1.5 text-xs text-[#F2CF73] hover:bg-[#E5B84B]/10 cursor-pointer whitespace-nowrap"
                >
                  <Download className="h-3.5 w-3.5" />
                  {t.backup.exportBtn}
                </button>
                <button
                  type="button"
                  onClick={() => importInputRef.current?.click()}
                  className="flex items-center gap-1.5 rounded-lg border border-[#E5B84B]/30 px-3 py-1.5 text-xs text-[#C7BBD6] hover:bg-[#E5B84B]/10 hover:text-[#FAF5E9] cursor-pointer whitespace-nowrap"
                >
                  <Upload className="h-3.5 w-3.5" />
                  {t.backup.importBtn}
                </button>
                <input
                  ref={importInputRef}
                  type="file"
                  accept="application/json"
                  className="sr-only"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleImportBackup(f);
                    e.target.value = '';
                  }}
                />
              </div>
            </div>
          </div>
        </div>
      </footer>

      {/* Modals (lazy-loaded so initial boot stays fast) */}
      <Suspense
        fallback={
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
            <Loader2 className="h-8 w-8 animate-spin text-[#F2CF73]" />
          </div>
        }
      >
        {formOpen && (
          <MemoryFormModal
            language={language}
            t={t}
            initialMemory={editingMemory}
            onUploadBatch={handleUploadBatch}
            onUpdateMetadata={handleUpdateMetadata}
            onNotify={notify}
            autoStraighten={autoStraighten}
            onClose={() => {
              setFormOpen(false);
              setEditingMemory(null);
            }}
          />
        )}

        {activeLightbox && (
          <LightboxModal
            memory={activeLightbox}
            prevMemory={prevLightbox}
            nextMemory={nextLightbox}
            currentIndex={lightboxIndex}
            totalCount={lightboxList.length}
            language={language}
            t={t}
            isAdmin={effectiveRole === 'admin'}
            onEnsureFullMedia={handleEnsureFullMedia}
            onClose={() => setLightboxId(null)}
            onPrev={() => {
              const nextIdx = (lightboxIndex - 1 + lightboxList.length) % lightboxList.length;
              setLightboxId(lightboxList[nextIdx]?.id ?? null);
            }}
            onNext={() => {
              const nextIdx = (lightboxIndex + 1) % lightboxList.length;
              setLightboxId(lightboxList[nextIdx]?.id ?? null);
            }}
            onToggleFavorite={(id) => void handleToggleFavorite(id)}
            onRefresh={(mem) => void handleOpenInStudio(mem)}
            onPlayFromHere={handlePlayFromMemory}
            onEdit={(mem) => {
              setEditingMemory(mem);
              setFormOpen(true);
            }}
            onRotate={
              effectiveRole === 'admin' || (user?.uid && activeLightbox.ownerUid === user.uid)
                ? (mem) => void handleRotateMemory(mem)
                : undefined
            }
            onDeleteRequest={(mem) => setDeleteTarget(mem)}
          />
        )}

        {slideshowOpen && photoMemories.length > 0 && (
          <SlideshowModal
            memories={photoMemories}
            startIndex={slideshowStartIndex}
            language={language}
            t={t}
            track={track}
            onChangeTrack={setTrack}
            durationSec={durationSec}
            transition={transition}
            volume={volume}
            onChangeVolume={setVolume}
            shuffle={shuffle}
            showCaptions={showCaptions}
            showGoldFrame={showGoldFrame}
            onEnsureFullMedia={handleEnsureFullMedia}
            onClose={() => setSlideshowOpen(false)}
          />
        )}

        {eventFormOpen && (
          <EventFormModal
            language={language}
            initialEvent={editingEvent}
            isAdmin={isActiveAdmin}
            onSave={handleSaveEvent}
            onClose={() => {
              setEventFormOpen(false);
              setEditingEvent(null);
            }}
            onNotify={notify}
          />
        )}

        {previewEvent && (
          <InvitationPreviewModal
            event={previewEvent}
            language={language}
            canEdit={isActiveAdmin || previewEvent.ownerUid === user?.uid}
            onSaveEdits={handleSaveCardEdits}
            onClose={() => setPreviewEvent(null)}
            onNotify={notify}
          />
        )}

        {guestListEvent && (
          <GuestListModal
            event={guestListEvent}
            language={language}
            onClose={() => setGuestListEvent(null)}
            onUpdatedCount={(eventId, count) => {
              setEvents((prev) =>
                prev.map((e) => (e.id === eventId ? { ...e, guestCount: count } : e))
              );
            }}
            onNotify={notify}
          />
        )}
      </Suspense>

      {deleteTarget && (
        <ConfirmModal
          t={t}
          itemName={deleteTarget.title[language]}
          extraNote={deleteDriveNote}
          onConfirm={() => void handleConfirmDelete()}
          onCancel={() => setDeleteTarget(null)}
        />
      )}

      {deleteFriendTarget && (
        <ConfirmModal
          t={{
            ...t,
            confirmDelete: {
              ...t.confirmDelete,
              title: t.friends.deleteConfirmTitle,
              body: t.friends.deleteConfirmBody,
            },
          }}
          itemName={deleteFriendTarget.name}
          onConfirm={() => void handleConfirmDeleteFriend()}
          onCancel={() => setDeleteFriendTarget(null)}
        />
      )}

      {deleteEventTarget && (
        <ConfirmModal
          t={{
            ...t,
            confirmDelete: {
              ...t.confirmDelete,
              title: 'कार्यक्रम हटवायचा का?',
              body: 'हा कार्यक्रम कायमचा हटवला जाईल.',
            },
          }}
          itemName={deleteEventTarget.honoreeName || deleteEventTarget.hostName}
          onConfirm={() => void handleConfirmDeleteEvent()}
          onCancel={() => setDeleteEventTarget(null)}
        />
      )}

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-lg border border-[#E5B84B]/45 bg-[#1A0F30] px-5 py-2.5 text-sm font-medium text-[#F7E19C] shadow-xl"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
