import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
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
  X,
} from 'lucide-react';
import { AdminApprovalQueue } from './components/AdminApprovalQueue';
import { BrandLogo } from './components/BrandLogo';
import { ConfirmModal } from './components/ConfirmModal';
import { FriendsDirectory } from './components/FriendsDirectory';
import { FriendshipWall } from './components/FriendshipWall';
import { GoogleConnectScreen, type LoginIntent } from './components/GoogleConnectScreen';
import { LightboxModal } from './components/LightboxModal';
import { MemoryFormModal, type UploadQueuePayload } from './components/MemoryFormModal';
import { MemoryGallery } from './components/MemoryGallery';
import { MemoryImage } from './components/MemoryImage';
import { PhotoRefreshStudio } from './components/PhotoRefreshStudio';
import { SlideshowModal } from './components/SlideshowModal';
import { SlideshowSection } from './components/SlideshowSection';
import { HERO_IMAGE } from './data/seed';
import { TRANSLATIONS } from './i18n';
import type {
  FrameStyle,
  FriendContact,
  FriendshipNote,
  Language,
  MemoryItem,
  MusicTrackId,
  PhotoAdjustments,
  SlideshowTransition,
} from './types';
import { clearCachedToken, googleSignIn, initAuth, logout } from './utils/googleAuth';
import {
  DriveAuthError,
  deleteDriveMemory,
  fetchDriveMediaBlobUrl,
  listDriveMemories,
  loadDriveFriends,
  loadDriveNotes,
  resetDriveCaches,
  saveDriveFriends,
  saveDriveNotes,
  updateDriveMemoryMetadata,
  uploadMemoryToDrive,
} from './utils/googleDrive';
import { sanitizeImportedFriends, sanitizeImportedNotes, sanitizePlainText } from './utils/security';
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

  // Modals
  const [formOpen, setFormOpen] = useState(false);
  const [editingMemory, setEditingMemory] = useState<MemoryItem | null>(null);
  const [lightboxId, setLightboxId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<MemoryItem | null>(null);
  const [deleteFriendTarget, setDeleteFriendTarget] = useState<FriendContact | null>(null);
  const [slideshowOpen, setSlideshowOpen] = useState(false);
  const [slideshowStartIndex, setSlideshowStartIndex] = useState(0);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Slideshow Preferences
  const [track, setTrack] = useState<MusicTrackId>('golden_nostalgia');
  const [durationSec, setDurationSec] = useState<number>(5);
  const [transition, setTransition] = useState<SlideshowTransition>('zoom');
  const [volume, setVolume] = useState<number>(0.45);
  const [shuffle, setShuffle] = useState<boolean>(false);
  const [showCaptions, setShowCaptions] = useState<boolean>(true);
  const [showGoldFrame, setShowGoldFrame] = useState<boolean>(true);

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
    async (accessToken: string) => {
      setLoadingDrive(true);
      setDriveError(null);
      try {
        const [driveMemories, driveNotes, driveFriends] = await Promise.all([
          listDriveMemories(accessToken),
          loadDriveNotes(accessToken),
          loadDriveFriends(accessToken),
        ]);
        setMemories(driveMemories);
        setNotes(driveNotes);
        setFriends(driveFriends);
        const firstPhoto = driveMemories.find((m) => m.mediaType !== 'video');
        if (firstPhoto) setStudioMemoryId(firstPhoto.id);
      } catch (err) {
        if (err instanceof DriveAuthError) {
          handleSessionExpired();
          if (err.message && err.message !== 'Google Drive session expired') {
            setAuthNotice(err.message);
          }
        } else {
          const detail = err instanceof Error && err.message ? ` (${err.message})` : '';
          setDriveError(
            language === 'mr'
              ? `Google Drive वरून आठवणी लोड करताना अडचण आली.${detail}`
              : language === 'hi'
                ? `Google Drive से यादें लोड करने में समस्या आई।${detail}`
                : `Could not load your memories from Google Drive.${detail}`
          );
        }
      } finally {
        setLoadingDrive(false);
      }
    },
    [handleSessionExpired, language]
  );

  useEffect(() => {
    const unsubscribe = initAuth(
      (signedInUser, accessToken) => {
        setUser(signedInUser);
        setToken(accessToken);
        setNeedsAuth(false);
        setIsCheckingAuth(false);
      },
      () => {
        setUser(null);
        setToken(null);
        setNeedsAuth(true);
        setIsCheckingAuth(false);
      }
    );
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (token && !needsAuth) {
      void fetchDriveWorkspace(token);
    }
  }, [token, needsAuth]);

  const handleGoogleLogin = async (intent: LoginIntent) => {
    setIsLoggingIn(true);
    setSigningInIntent(intent);
    setAuthNotice(null);
    try {
      const result = await googleSignIn();
      let verifiedAdmin = false;
      try {
        const roleRes = await fetch('/api/auth/verify-role', {
          method: 'POST',
          headers: { Authorization: `Bearer ${result.accessToken}` },
        });
        if (roleRes.ok) {
          const data = (await roleRes.json()) as { isAdmin?: unknown };
          verifiedAdmin = data.isAdmin === true;
        }
      } catch {
        verifiedAdmin = false;
      }

      if (intent === 'admin' && !verifiedAdmin) {
        await logout();
        clearCachedToken();
        setUser(null);
        setToken(null);
        setIsVerifiedAdmin(false);
        setSessionMode('member');
        setViewRole('member');
        setNeedsAuth(true);
        setAuthNotice(
          language === 'mr'
            ? 'हा ईमेल अ‍ॅडमिनसाठी अधिकृत नाही. कृपया अधिकृत अ‍ॅडमिन Google खात्याने किंवा सदस्य लॉगिनने प्रवेश करा.'
            : language === 'hi'
              ? 'यह ईमेल एडमिन के लिए अधिकृत नहीं है। कृपया अधिकृत एडमिन Google खाते या सदस्य लॉगिन से प्रवेश करें।'
              : 'This Google account is not authorized for Admin login. Please use an admin account or Member login.'
        );
        return;
      }

      const activeMode: LoginIntent = intent === 'admin' && verifiedAdmin ? 'admin' : 'member';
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
      if (!memory.driveFileId || !token) return memory.imageSrc || null;
      if (memory.imageSrc.startsWith('blob:')) return memory.imageSrc;
      try {
        const blobUrl = await fetchDriveMediaBlobUrl(token, memory.driveFileId);
        setMemories((prev) =>
          prev.map((m) => (m.id === memory.id ? { ...m, imageSrc: blobUrl } : m))
        );
        return blobUrl;
      } catch (err) {
        if (err instanceof DriveAuthError) handleSessionExpired();
        return memory.imageSrc || null;
      }
    },
    [token, handleSessionExpired]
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

  const heroImageSrc = photoMemories[0]?.imageSrc || HERO_IMAGE;

  const handleUploadBatch = async (
    payloads: UploadQueuePayload[],
    onProgress: (completed: number, total: number, currentTitle: string) => void
  ) => {
    if (!token) {
      handleSessionExpired();
      return;
    }
    const uploaded: MemoryItem[] = [];
    for (let i = 0; i < payloads.length; i++) {
      const p = payloads[i];
      onProgress(i, payloads.length, p.memory.title[language]);
      try {
        const memToSave: MemoryItem = {
          ...p.memory,
          approvalStatus: requireApproval ? 'pending' : 'approved',
        };
        const saved = await uploadMemoryToDrive(token, memToSave, p.blob, p.fileName, p.mimeType);
        uploaded.push(saved);
      } catch (err) {
        if (err instanceof DriveAuthError) {
          handleSessionExpired();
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
        requireApproval
          ? t.approval.submittedToast
          : language === 'mr'
            ? `${uploaded.length} आठवणी Google Drive वर सेव्ह झाल्या!`
            : language === 'hi'
              ? `${uploaded.length} यादें Google Drive पर सेव हुईं!`
              : `${uploaded.length} memories uploaded to Google Drive.`
      );
    }
  };

  const handleUpdateMetadata = async (updated: MemoryItem) => {
    if (!token) {
      handleSessionExpired();
      return;
    }
    try {
      await updateDriveMemoryMetadata(token, updated);
      setMemories((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
      setFormOpen(false);
      setEditingMemory(null);
      notify(language === 'mr' ? 'आठवण अपडेट झाली!' : language === 'hi' ? 'याद अपडेट हुई!' : 'Memory updated.');
    } catch (err) {
      if (err instanceof DriveAuthError) handleSessionExpired();
    }
  };

  const handleToggleFavorite = async (id: string) => {
    if (!token) return;
    const target = memories.find((m) => m.id === id);
    if (!target) return;
    const updated = { ...target, isFavorite: !target.isFavorite };
    setMemories((prev) => prev.map((m) => (m.id === id ? updated : m)));
    try {
      await updateDriveMemoryMetadata(token, updated);
    } catch (err) {
      if (err instanceof DriveAuthError) handleSessionExpired();
    }
  };

  const handleRotateMemory = async (memory: MemoryItem) => {
    if (!token || !isActiveAdmin) return;
    const nextRotation = (((memory.rotation ?? 0) + 90) % 360);
    const updated: MemoryItem = { ...memory, rotation: nextRotation };
    setMemories((prev) => prev.map((m) => (m.id === memory.id ? updated : m)));
    try {
      await updateDriveMemoryMetadata(token, updated);
      notify(
        language === 'mr'
          ? `सरळ केले (${nextRotation}°) आणि Google Drive वर सेव्ह झाले!`
          : language === 'hi'
            ? `सीधा किया (${nextRotation}°) और Google Drive पर सेव हुआ!`
            : `Rotated to ${nextRotation}° and saved to Google Drive.`
      );
    } catch (err) {
      if (err instanceof DriveAuthError) handleSessionExpired();
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || !token || !isActiveAdmin) return;
    const target = deleteTarget;
    setDeleteTarget(null);
    try {
      if (target.driveFileId) {
        await deleteDriveMemory(token, target.driveFileId);
      }
      const remaining = memories.filter((m) => m.id !== target.id);
      setMemories(remaining);
      const nextPhoto = remaining.find((m) => m.mediaType !== 'video');
      if (studioMemoryId === target.id) setStudioMemoryId(nextPhoto?.id ?? '');
      if (lightboxId === target.id) setLightboxId(null);
      notify(
        language === 'mr'
          ? 'आठवण Google Drive वरून हटवली गेली.'
          : language === 'hi'
            ? 'याद Google Drive से हटा दी गई।'
            : 'Deleted from Google Drive.'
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
    if (!token) return;
    const target = memories.find((m) => m.id === id);
    if (!target) return;
    const updated = { ...target, adjustments, frame };
    setMemories((prev) => prev.map((m) => (m.id === id ? updated : m)));
    try {
      await updateDriveMemoryMetadata(token, updated);
    } catch (err) {
      if (err instanceof DriveAuthError) handleSessionExpired();
    }
  };

  const handleAddNote = async (author: string, batch: string, message: string) => {
    if (!token) return;
    const cleanAuthor = sanitizePlainText(author, 80);
    const cleanBatch = sanitizePlainText(batch, 40) || 'Friends';
    const cleanMsg = sanitizePlainText(message, 800);
    if (!cleanAuthor || !cleanMsg) return;
    const note: FriendshipNote = {
      id: `note-${Date.now()}`,
      author: cleanAuthor,
      batch: cleanBatch,
      message: { mr: cleanMsg, hi: cleanMsg, en: cleanMsg },
      createdAt: Date.now(),
      isCustom: true,
      approvalStatus: requireApproval ? 'pending' : 'approved',
    };
    const nextNotes = [note, ...notes];
    setNotes(nextNotes);
    try {
      await saveDriveNotes(token, nextNotes);
      notify(requireApproval ? t.approval.submittedToast : t.notes.noteAddedToast);
    } catch (err) {
      if (err instanceof DriveAuthError) handleSessionExpired();
    }
  };

  const handleDeleteNote = async (id: string) => {
    if (!token || !isActiveAdmin) return;
    const nextNotes = notes.filter((n) => n.id !== id);
    setNotes(nextNotes);
    try {
      await saveDriveNotes(token, nextNotes);
    } catch (err) {
      if (err instanceof DriveAuthError) handleSessionExpired();
    }
  };

  const handleAddFriendsBatch = async (incoming: FriendContact[]) => {
    if (!token) {
      handleSessionExpired();
      return;
    }
    const status = requireApproval ? 'pending' : 'approved';
    const cleanIncoming = sanitizeImportedFriends(
      incoming.map((f) => ({
        ...f,
        addedBy: user?.email || undefined,
        approvalStatus: status,
      }))
    );
    if (cleanIncoming.length === 0) return;
    const nextFriends = sanitizeImportedFriends([...cleanIncoming, ...friends]);
    setFriends(nextFriends);
    try {
      await saveDriveFriends(token, nextFriends);
      notify(
        requireApproval
          ? t.approval.submittedToast
          : cleanIncoming.length === 1
            ? t.friends.addedToast
            : t.friends.importedToast(cleanIncoming.length)
      );
    } catch (err) {
      if (err instanceof DriveAuthError) handleSessionExpired();
    }
  };

  const handleSetMemoryApproval = async (id: string, status: 'approved' | 'rejected') => {
    if (!token || !isActiveAdmin) return;
    const target = memories.find((m) => m.id === id);
    if (!target) return;
    const updated: MemoryItem = { ...target, approvalStatus: status };
    setMemories((prev) => prev.map((m) => (m.id === id ? updated : m)));
    try {
      await updateDriveMemoryMetadata(token, updated);
      notify(status === 'approved' ? t.approval.approvedToast : t.approval.rejectedToast);
    } catch (err) {
      if (err instanceof DriveAuthError) handleSessionExpired();
    }
  };

  const handleSetNoteApproval = async (id: string, status: 'approved' | 'rejected') => {
    if (!token || !isActiveAdmin) return;
    const nextNotes = notes.map((n) => (n.id === id ? { ...n, approvalStatus: status } : n));
    setNotes(nextNotes);
    try {
      await saveDriveNotes(token, nextNotes);
      notify(status === 'approved' ? t.approval.approvedToast : t.approval.rejectedToast);
    } catch (err) {
      if (err instanceof DriveAuthError) handleSessionExpired();
    }
  };

  const handleSetFriendApproval = async (id: string, status: 'approved' | 'rejected') => {
    if (!token || !isActiveAdmin) return;
    const nextFriends = friends.map((f) => (f.id === id ? { ...f, approvalStatus: status } : f));
    setFriends(nextFriends);
    try {
      await saveDriveFriends(token, nextFriends);
      notify(status === 'approved' ? t.approval.approvedToast : t.approval.rejectedToast);
    } catch (err) {
      if (err instanceof DriveAuthError) handleSessionExpired();
    }
  };

  const handleApproveAllPending = async () => {
    if (!token || !isActiveAdmin) return;
    const pendingMems = memories.filter((m) => m.approvalStatus === 'pending');
    const nextFriends = friends.map((f) =>
      f.approvalStatus === 'pending' ? { ...f, approvalStatus: 'approved' as const } : f
    );
    const nextNotes = notes.map((n) =>
      n.approvalStatus === 'pending' ? { ...n, approvalStatus: 'approved' as const } : n
    );
    const nextMemories = memories.map((m) =>
      m.approvalStatus === 'pending' ? { ...m, approvalStatus: 'approved' as const } : m
    );
    setFriends(nextFriends);
    setNotes(nextNotes);
    setMemories(nextMemories);
    try {
      await Promise.all([
        saveDriveFriends(token, nextFriends),
        saveDriveNotes(token, nextNotes),
        ...pendingMems.map((m) =>
          updateDriveMemoryMetadata(token, { ...m, approvalStatus: 'approved' })
        ),
      ]);
      notify(t.approval.allApprovedToast);
    } catch (err) {
      if (err instanceof DriveAuthError) handleSessionExpired();
    }
  };

  const handleUpdateFriend = async (updated: FriendContact) => {
    if (!token) {
      handleSessionExpired();
      return;
    }
    if (!isActiveAdmin) return;
    const nextFriends = friends.map((f) => (f.id === updated.id ? updated : f));
    setFriends(nextFriends);
    try {
      await saveDriveFriends(token, nextFriends);
      notify(t.friends.updatedToast);
    } catch (err) {
      if (err instanceof DriveAuthError) handleSessionExpired();
    }
  };

  const handleConfirmDeleteFriend = async () => {
    if (!deleteFriendTarget || !token || !isActiveAdmin) return;
    const targetId = deleteFriendTarget.id;
    setDeleteFriendTarget(null);
    const nextFriends = friends.filter((f) => f.id !== targetId);
    setFriends(nextFriends);
    try {
      await saveDriveFriends(token, nextFriends);
      notify(t.friends.deletedToast);
    } catch (err) {
      if (err instanceof DriveAuthError) handleSessionExpired();
    }
  };

  const handleOpenInStudio = async (memory: MemoryItem) => {
    await handleEnsureFullMedia(memory);
    setStudioMemoryId(memory.id);
    document.getElementById('studio')?.scrollIntoView({ behavior: 'smooth' });
  };

  const handlePlayFromMemory = (memory: MemoryItem) => {
    const idx = visibleMemories.findIndex((m) => m.id === memory.id);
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

  const lightboxIndex = lightboxId ? visibleMemories.findIndex((m) => m.id === lightboxId) : -1;
  const activeLightbox = lightboxIndex >= 0 ? visibleMemories[lightboxIndex] : null;

  const deleteDriveNote =
    language === 'mr'
      ? 'ही फाईल तुमच्या Google Drive मधील Magic Moment फोल्डरमधून कायमची हटवली जाईल. ही कृती पूर्ववत करता येणार नाही.'
      : language === 'hi'
        ? 'यह फ़ाइल आपके Google Drive के Magic Moment फ़ोल्डर से स्थायी रूप से हट जाएगी।'
        : 'This will permanently delete the file from your Magic Moment folder in Google Drive.';

  return (
    <div className="min-h-screen bg-[#110920] text-[#FAF5E9]">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 border-b border-[#E5B84B]/20 bg-[#110920]/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-8 px-5 md:px-8">
          <a
            href="#top"
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5B84B]"
          >
            <BrandLogo size={32} />
            <span className="font-display text-xl font-semibold tracking-tight text-[#F7E19C]">
              Magic Moment
            </span>
          </a>

          <nav className="hidden items-center gap-6 text-sm font-medium text-[#C7BBD6] md:flex">
            <a href="#gallery" className="transition-colors hover:text-[#F2CF73] whitespace-nowrap shrink-0">
              {t.navGallery}
            </a>
            <a href="#studio" className="transition-colors hover:text-[#F2CF73] whitespace-nowrap shrink-0">
              {t.navRefresh}
            </a>
            <a href="#slideshow" className="transition-colors hover:text-[#F2CF73] whitespace-nowrap shrink-0">
              {t.navSlideshow}
            </a>
            <a href="#friends" className="transition-colors hover:text-[#F2CF73] whitespace-nowrap shrink-0">
              {t.navFriends}
            </a>
            <a href="#notes" className="transition-colors hover:text-[#F2CF73] whitespace-nowrap shrink-0">
              {t.navNotes}
            </a>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setEditingMemory(null);
                setFormOpen(true);
              }}
              className="gold-button flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              {t.addMemoryBtn}
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle menu"
              className="rounded-lg border border-[#E5B84B]/25 p-2 text-[#F2CF73] md:hidden cursor-pointer"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <nav className="border-t border-[#E5B84B]/15 bg-[#160C2A] px-5 py-3 md:hidden">
            <div className="flex flex-col gap-2 text-sm font-medium text-[#C7BBD6]">
              <a href="#gallery" onClick={() => setMobileMenuOpen(false)} className="py-1.5 hover:text-[#F2CF73]">
                {t.navGallery}
              </a>
              <a href="#studio" onClick={() => setMobileMenuOpen(false)} className="py-1.5 hover:text-[#F2CF73]">
                {t.navRefresh}
              </a>
              <a href="#slideshow" onClick={() => setMobileMenuOpen(false)} className="py-1.5 hover:text-[#F2CF73]">
                {t.navSlideshow}
              </a>
              <a href="#friends" onClick={() => setMobileMenuOpen(false)} className="py-1.5 hover:text-[#F2CF73]">
                {t.navFriends}
              </a>
              <a href="#notes" onClick={() => setMobileMenuOpen(false)} className="py-1.5 hover:text-[#F2CF73]">
                {t.navNotes}
              </a>
            </div>
          </nav>
        )}
      </header>

      <main id="top">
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
                <div className="mb-5 flex items-center gap-3">
                  <BrandLogo size={42} />
                  <span className="font-display text-2xl font-semibold gold-text-gradient">
                    Magic Moment
                  </span>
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

        {/* Subtle Marquee Divider */}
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

        {/* Admin Approval Queue (only in verified Admin session) */}
        {effectiveRole === 'admin' && (
          <AdminApprovalQueue
            language={language}
            t={t}
            requireApproval={requireApproval}
            onToggleRequireApproval={() => setRequireApproval((v) => !v)}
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
        )}

        {/* Memory Gallery */}
        <MemoryGallery
          memories={memories}
          language={language}
          t={t}
          loading={loadingDrive}
          isAdmin={effectiveRole === 'admin'}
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
        />

        {/* Photo Refresh Studio (photos only) */}
        {photoMemories.length > 0 && (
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

        {/* Musical Slideshow Studio */}
        {visibleMemories.length > 0 && (
          <SlideshowSection
            memories={visibleMemories}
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
        <FriendsDirectory
          friends={friends}
          language={language}
          t={t}
          previewRole={effectiveRole}
          canSwitchPreview={isActiveAdmin}
          onChangePreviewRole={setViewRole}
          requireApproval={requireApproval}
          onAddFriendsBatch={(batch) => void handleAddFriendsBatch(batch)}
          onUpdateFriend={(contact) => void handleUpdateFriend(contact)}
          onDeleteRequest={(contact) => setDeleteFriendTarget(contact)}
          onNotify={notify}
        />

        {/* Friendship Wall */}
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
      </main>

      {/* Footer */}
      <footer className="border-t border-[#E5B84B]/20 bg-[#0D0619]">
        <div className="mx-auto max-w-6xl px-5 py-12 md:px-8">
          <div className="flex flex-col justify-between gap-8 md:flex-row md:items-center">
            <div className="max-w-md space-y-3">
              <div className="flex items-center gap-2.5">
                <BrandLogo size={28} />
                <span className="font-display text-lg font-semibold text-[#F7E19C]">
                  Magic Moment
                </span>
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

      {/* Modals */}
      {formOpen && (
        <MemoryFormModal
          language={language}
          t={t}
          initialMemory={editingMemory}
          onUploadBatch={handleUploadBatch}
          onUpdateMetadata={handleUpdateMetadata}
          onNotify={notify}
          onClose={() => {
            setFormOpen(false);
            setEditingMemory(null);
          }}
        />
      )}

      {activeLightbox && (
        <LightboxModal
          memory={activeLightbox}
          language={language}
          t={t}
          isAdmin={effectiveRole === 'admin'}
          onEnsureFullMedia={handleEnsureFullMedia}
          onClose={() => setLightboxId(null)}
          onPrev={() => {
            const nextIdx = (lightboxIndex - 1 + visibleMemories.length) % visibleMemories.length;
            setLightboxId(visibleMemories[nextIdx]?.id ?? null);
          }}
          onNext={() => {
            const nextIdx = (lightboxIndex + 1) % visibleMemories.length;
            setLightboxId(visibleMemories[nextIdx]?.id ?? null);
          }}
          onToggleFavorite={(id) => void handleToggleFavorite(id)}
          onRefresh={(mem) => void handleOpenInStudio(mem)}
          onPlayFromHere={handlePlayFromMemory}
          onEdit={(mem) => {
            setEditingMemory(mem);
            setFormOpen(true);
          }}
          onRotate={(mem) => void handleRotateMemory(mem)}
          onDeleteRequest={(mem) => setDeleteTarget(mem)}
        />
      )}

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

      {slideshowOpen && visibleMemories.length > 0 && (
        <SlideshowModal
          memories={visibleMemories}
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
