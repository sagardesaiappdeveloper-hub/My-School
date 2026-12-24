import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Heart,
  Info,
  Loader2,
  Maximize2,
  Minimize2,
  Pencil,
  Play,
  RotateCw,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import type { Translations } from '../i18n';
import type { Language, MemoryItem } from '../types';
import { getSharedDriveVideoPreviewUrl } from '../utils/googleDrive';
import { buildCssFilter } from '../utils/imageExport';
import { isSafeMediaUrl } from '../utils/security';

interface LightboxModalProps {
  memory: MemoryItem;
  prevMemory?: MemoryItem | null;
  nextMemory?: MemoryItem | null;
  currentIndex?: number;
  totalCount?: number;
  language: Language;
  t: Translations;
  isAdmin?: boolean;
  onEnsureFullMedia?: (memory: MemoryItem) => Promise<string | null>;
  onClose: () => void;
  onPrev: () => void;
  onNext: () => void;
  onToggleFavorite: (id: string) => void;
  onRefresh: (memory: MemoryItem) => void;
  onPlayFromHere: (memory: MemoryItem) => void;
  onEdit: (memory: MemoryItem) => void;
  onRotate?: (memory: MemoryItem) => void;
  onDeleteRequest: (memory: MemoryItem) => void;
}

type FitMode = 'contain' | 'cover';

function renderPhotoSlide(
  item: MemoryItem,
  src: string,
  alt: string,
  fitMode: FitMode
) {
  const safe = src && isSafeMediaUrl(src);
  const normalizedRot = (((item.rotation ?? 0) % 360) + 360) % 360;
  const isQuarterTurn = normalizedRot === 90 || normalizedRot === 270;
  const filter = buildCssFilter(item.adjustments);

  if (!safe) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-[#090412] text-sm text-[#C7BBD6]">
        {alt}
      </div>
    );
  }

  return (
    <div
      className="relative flex h-full w-full items-center justify-center overflow-hidden bg-black"
      style={isQuarterTurn ? { containerType: 'size' } : undefined}
    >
      {/* Ambient blurred fill so portrait/landscape photos share a seamless full-screen frame */}
      {fitMode === 'contain' && (
        <img
          src={src}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className="pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover opacity-30 blur-2xl"
        />
      )}
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        draggable={false}
        className={`relative z-10 select-none ${
          fitMode === 'cover' ? 'h-full w-full object-cover' : 'h-full w-full object-contain'
        }`}
        style={{
          filter,
          ...(isQuarterTurn
            ? {
                width: '100cqh',
                height: '100cqw',
                transform: `rotate(${normalizedRot}deg)`,
                flexShrink: 0,
              }
            : normalizedRot !== 0
              ? { transform: `rotate(${normalizedRot}deg)` }
              : {}),
        }}
      />
    </div>
  );
}

export function LightboxModal({
  memory,
  prevMemory = null,
  nextMemory = null,
  currentIndex,
  totalCount,
  language,
  t,
  isAdmin = true,
  onEnsureFullMedia,
  onClose,
  onPrev,
  onNext,
  onToggleFavorite,
  onRefresh,
  onPlayFromHere,
  onEdit,
  onRotate,
  onDeleteRequest,
}: LightboxModalProps) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const [resolvedMap, setResolvedMap] = useState<Record<string, string>>({});
  const [loadingMedia, setLoadingMedia] = useState(false);
  const [fitMode, setFitMode] = useState<FitMode>('contain');
  const [showChrome, setShowChrome] = useState(true);
  const [infoOpen, setInfoOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Horizontal swipe/slide state
  const [dragOffset, setDragOffset] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [isAnimating, setIsAnimating] = useState(false);
  const touchStartRef = useRef<{ x: number; y: number; time: number } | null>(null);
  const didSwipeRef = useRef(false);
  const slideTimerRef = useRef<number | null>(null);

  const isVideo = memory.mediaType === 'video';
  const hasMultiple = (totalCount ?? 1) > 1;
  const normalizedRot = (((memory.rotation ?? 0) % 360) + 360) % 360;
  const isQuarterTurn = normalizedRot === 90 || normalizedRot === 270;

  const getSrc = useCallback(
    (item: MemoryItem | null) => {
      if (!item) return '';
      return resolvedMap[item.id] || item.imageSrc;
    },
    [resolvedMap]
  );

  // Resolve full-resolution media for current item + quietly preload neighbors for smooth swiping
  useEffect(() => {
    let active = true;
    const loadOne = (item: MemoryItem, isPrimary: boolean) => {
      if (!item.driveFileId || !onEnsureFullMedia || item.imageSrc.startsWith('blob:')) {
        if (isPrimary) setLoadingMedia(false);
        return;
      }
      if (isPrimary) setLoadingMedia(true);
      onEnsureFullMedia(item)
        .then((url) => {
          if (active && url) {
            setResolvedMap((prev) => (prev[item.id] === url ? prev : { ...prev, [item.id]: url }));
          }
        })
        .catch(() => {})
        .finally(() => {
          if (active && isPrimary) setLoadingMedia(false);
        });
    };

    loadOne(memory, true);
    if (prevMemory && prevMemory.id !== memory.id && prevMemory.mediaType !== 'video') {
      loadOne(prevMemory, false);
    }
    if (nextMemory && nextMemory.id !== memory.id && nextMemory.mediaType !== 'video') {
      loadOne(nextMemory, false);
    }

    return () => {
      active = false;
    };
  }, [memory, prevMemory, nextMemory, onEnsureFullMedia]);

  // Reset drag offset cleanly whenever active memory changes
  useEffect(() => {
    setDragOffset(0);
    setIsDragging(false);
    setIsAnimating(false);
  }, [memory.id]);

  // Track browser fullscreen state and clean up on close
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      if (slideTimerRef.current) window.clearTimeout(slideTimerRef.current);
      if (document.fullscreenElement) {
        document.exitFullscreen?.().catch(() => {});
      }
    };
  }, []);

  const toggleFullscreen = useCallback(() => {
    try {
      if (document.fullscreenElement) {
        document.exitFullscreen?.().catch(() => {});
      } else {
        rootRef.current?.requestFullscreen?.().catch(() => {});
      }
    } catch {
      // Browser/iOS Safari may not allow Fullscreen API on non-video elements
    }
  }, []);

  const triggerSlide = useCallback(
    (direction: 'next' | 'prev') => {
      if (!hasMultiple || isAnimating) return;
      if (isVideo) {
        if (direction === 'next') onNext();
        else onPrev();
        return;
      }
      const width = window.innerWidth || 360;
      setIsAnimating(true);
      setIsDragging(false);
      setDragOffset(direction === 'next' ? -width : width);
      if (slideTimerRef.current) window.clearTimeout(slideTimerRef.current);
      slideTimerRef.current = window.setTimeout(() => {
        if (direction === 'next') onNext();
        else onPrev();
        setIsAnimating(false);
        setDragOffset(0);
      }, 210);
    },
    [hasMultiple, isAnimating, isVideo, onNext, onPrev]
  );

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (infoOpen) setInfoOpen(false);
        else onClose();
      } else if (e.key === 'ArrowLeft') {
        triggerSlide('prev');
      } else if (e.key === 'ArrowRight') {
        triggerSlide('next');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [infoOpen, onClose, triggerSlide]);

  // Touch swipe handlers (photos only; videos keep native controls interactive)
  const handleTouchStart = (e: React.TouchEvent) => {
    if (isVideo || infoOpen || isAnimating || e.touches.length !== 1) return;
    didSwipeRef.current = false;
    touchStartRef.current = {
      x: e.touches[0].clientX,
      y: e.touches[0].clientY,
      time: Date.now(),
    };
    setIsDragging(true);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!touchStartRef.current || isVideo || infoOpen || isAnimating || e.touches.length !== 1) return;
    const dx = e.touches[0].clientX - touchStartRef.current.x;
    const dy = e.touches[0].clientY - touchStartRef.current.y;
    if (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy)) {
      didSwipeRef.current = true;
      setDragOffset(hasMultiple ? dx : dx * 0.25);
    }
  };

  const handleTouchEnd = () => {
    if (!touchStartRef.current || isVideo || infoOpen || isAnimating) {
      touchStartRef.current = null;
      return;
    }
    const elapsed = Math.max(1, Date.now() - touchStartRef.current.time);
    const velocity = Math.abs(dragOffset) / elapsed;
    const threshold = Math.min(80, (window.innerWidth || 360) * 0.18);
    touchStartRef.current = null;
    setIsDragging(false);

    if (hasMultiple && (Math.abs(dragOffset) > threshold || velocity > 0.45)) {
      if (dragOffset < 0) triggerSlide('next');
      else triggerSlide('prev');
    } else {
      setIsAnimating(true);
      setDragOffset(0);
      if (slideTimerRef.current) window.clearTimeout(slideTimerRef.current);
      slideTimerRef.current = window.setTimeout(() => setIsAnimating(false), 180);
    }
  };

  const rotateLabel =
    language === 'mr' ? '90° फिरवा' : language === 'hi' ? '90° घुमाएँ' : 'Rotate 90°';
  const fitLabel =
    fitMode === 'cover'
      ? language === 'mr'
        ? 'पूर्ण फोटो'
        : language === 'hi'
          ? 'पूरा फोटो'
          : 'Fit'
      : language === 'mr'
        ? 'स्क्रीन भरा'
        : language === 'hi'
          ? 'स्क्रीन भरें'
          : 'Fill';

  const resolvedSrc = getSrc(memory);
  const canTrackSlide = !isVideo && hasMultiple && prevMemory && nextMemory;

  return (
    <div
      ref={rootRef}
      role="dialog"
      aria-modal="true"
      aria-label={memory.title[language]}
      className="fixed inset-0 z-50 flex h-dvh w-screen flex-col overflow-hidden bg-black text-[#FAF5E9] select-none"
    >
      {/* Full-Screen Media Stage */}
      <div
        className="relative flex-1 overflow-hidden bg-black"
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onClick={() => {
          if (didSwipeRef.current || infoOpen || isVideo) {
            didSwipeRef.current = false;
            return;
          }
          setShowChrome((prev) => !prev);
        }}
      >
        {isVideo ? (
          <div
            className="flex h-full w-full items-center justify-center bg-black"
            style={isQuarterTurn ? { containerType: 'size' } : undefined}
          >
            {loadingMedia ? (
              <div className="flex h-full w-full items-center justify-center text-[#F2CF73]">
                <Loader2 className="h-8 w-8 animate-spin" />
              </div>
            ) : memory.driveFileId && !resolvedSrc.startsWith('blob:') ? (
              <iframe
                key={memory.driveFileId}
                src={getSharedDriveVideoPreviewUrl(memory.driveFileId)}
                title={memory.title[language]}
                allow="autoplay; fullscreen"
                allowFullScreen
                className="h-full w-full border-0 bg-black"
              />
            ) : (
              <video
                key={resolvedSrc}
                ref={videoRef}
                src={resolvedSrc}
                controls
                autoPlay
                muted={false}
                playsInline
                onLoadedMetadata={() => {
                  const el = videoRef.current;
                  if (el) {
                    el.muted = false;
                    el.volume = 1;
                  }
                }}
                onPlay={() => {
                  const el = videoRef.current;
                  if (el && el.volume === 0) el.volume = 1;
                }}
                className={
                  isQuarterTurn ? 'object-contain bg-black' : 'h-full w-full object-contain bg-black'
                }
                style={
                  isQuarterTurn
                    ? {
                        width: '100cqh',
                        height: '100cqw',
                        transform: `rotate(${normalizedRot}deg)`,
                        flexShrink: 0,
                      }
                    : normalizedRot !== 0
                      ? { transform: `rotate(${normalizedRot}deg)` }
                      : undefined
                }
              />
            )}
          </div>
        ) : canTrackSlide ? (
          /* 3-Panel Carousel Track: Previous / Current / Next in the EXACT same full-screen ratio */
          <div
            className="flex h-full w-full"
            style={{
              transform: `translate3d(calc(-100% + ${dragOffset}px), 0, 0)`,
              transition: isDragging ? 'none' : isAnimating ? 'transform 200ms cubic-bezier(0.22, 1, 0.36, 1)' : 'none',
            }}
          >
            <div className="h-full w-full shrink-0">
              {renderPhotoSlide(prevMemory, getSrc(prevMemory), prevMemory.title[language], fitMode)}
            </div>
            <div className="h-full w-full shrink-0">
              {renderPhotoSlide(memory, resolvedSrc, memory.title[language], fitMode)}
            </div>
            <div className="h-full w-full shrink-0">
              {renderPhotoSlide(nextMemory, getSrc(nextMemory), nextMemory.title[language], fitMode)}
            </div>
          </div>
        ) : (
          <div className="h-full w-full">
            {renderPhotoSlide(memory, resolvedSrc, memory.title[language], fitMode)}
          </div>
        )}

        {/* Loading indicator for high-res photo */}
        {loadingMedia && !isVideo && (
          <div className="pointer-events-none absolute right-4 bottom-20 z-20 flex items-center gap-1.5 rounded-full bg-black/65 px-3 py-1.5 text-[11px] text-[#F2CF73] backdrop-blur-sm">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            <span>HD...</span>
          </div>
        )}

        {/* Prev / Next Navigation Arrows */}
        {hasMultiple && showChrome && !infoOpen && (
          <>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                triggerSlide('prev');
              }}
              aria-label="Previous"
              className="absolute left-2.5 top-1/2 z-20 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-[#E5B84B]/30 bg-black/50 text-[#F2CF73] backdrop-blur-sm transition-colors hover:bg-[#E5B84B] hover:text-[#140924] cursor-pointer md:left-4"
            >
              <ChevronLeft className="h-6 w-6" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                triggerSlide('next');
              }}
              aria-label="Next"
              className="absolute right-2.5 top-1/2 z-20 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-[#E5B84B]/30 bg-black/50 text-[#F2CF73] backdrop-blur-sm transition-colors hover:bg-[#E5B84B] hover:text-[#140924] cursor-pointer md:right-4"
            >
              <ChevronRight className="h-6 w-6" />
            </button>
          </>
        )}
      </div>

      {/* Floating Top Bar */}
      <div
        className={`fixed inset-x-0 top-0 z-30 flex items-center justify-between gap-2 bg-gradient-to-b from-black/80 via-black/45 to-transparent px-3 pb-6 pt-3 transition-opacity duration-200 md:px-5 ${
          showChrome ? 'opacity-100' : 'pointer-events-none opacity-0'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex min-w-0 items-center gap-2 rounded-full bg-black/50 px-3 py-1.5 backdrop-blur-sm">
          <span className="text-xs font-semibold text-[#F2CF73] tabular-nums whitespace-nowrap">
            {typeof currentIndex === 'number' && typeof totalCount === 'number'
              ? `${currentIndex + 1} / ${totalCount}`
              : isVideo
                ? t.mediaVideos
                : t.mediaPhotos}
          </span>
          {!isVideo && (
            <>
              <span aria-hidden="true" className="text-white/30">·</span>
              <span className="truncate text-[11px] text-[#E5DBF2]">
                {language === 'mr' ? 'पुढे सरकवा' : language === 'hi' ? 'स्लाइड करें' : 'Swipe'}
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {!isVideo && (
            <button
              type="button"
              onClick={() => setFitMode((m) => (m === 'contain' ? 'cover' : 'contain'))}
              className="rounded-full border border-[#E5B84B]/30 bg-black/55 px-3 py-1.5 text-[11px] font-semibold text-[#F7E19C] backdrop-blur-sm hover:bg-[#E5B84B] hover:text-[#140924] cursor-pointer whitespace-nowrap"
            >
              {fitLabel}
            </button>
          )}
          <button
            type="button"
            onClick={toggleFullscreen}
            aria-label={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-[#E5B84B]/30 bg-black/55 text-[#FAF5E9] backdrop-blur-sm hover:bg-[#E5B84B] hover:text-[#140924] cursor-pointer"
          >
            {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.lightbox.close}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-white/20 bg-black/55 text-[#FAF5E9] backdrop-blur-sm hover:bg-[#E5B84B] hover:text-[#140924] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Floating Bottom Bar */}
      <div
        className={`fixed inset-x-0 bottom-0 z-30 flex flex-col gap-2.5 bg-gradient-to-t from-black/85 via-black/50 to-transparent px-4 pb-4 pt-10 transition-opacity duration-200 md:flex-row md:items-end md:justify-between md:px-6 ${
          showChrome ? 'opacity-100' : 'pointer-events-none opacity-0'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="min-w-0 max-w-2xl">
          <p className="text-[11px] font-medium text-[#F2CF73] tabular-nums">
            {memory.year} · {t.categories[memory.category]}
            {memory.location[language] ? ` · ${memory.location[language]}` : ''}
          </p>
          <h3 className="truncate font-display text-lg font-semibold text-[#FAF5E9] md:text-2xl">
            {memory.title[language]}
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onToggleFavorite(memory.id)}
            className="flex items-center gap-1.5 rounded-full border border-white/15 bg-black/55 px-3 py-1.5 text-xs font-medium text-[#FAF5E9] backdrop-blur-sm hover:bg-[#2B1A4D] cursor-pointer"
          >
            <Heart className={`h-3.5 w-3.5 ${memory.isFavorite ? 'fill-[#E5B84B] text-[#E5B84B]' : ''}`} />
            <span className="hidden sm:inline">{t.cardActions.favorite}</span>
          </button>

          {!isVideo && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onPlayFromHere(memory);
              }}
              className="flex items-center gap-1.5 rounded-full border border-[#E5B84B]/40 bg-black/55 px-3 py-1.5 text-xs font-semibold text-[#F2CF73] backdrop-blur-sm hover:bg-[#E5B84B] hover:text-[#140924] cursor-pointer whitespace-nowrap"
            >
              <Play className="h-3.5 w-3.5" />
              <span>{language === 'mr' ? 'स्लाईडशो' : language === 'hi' ? 'स्लाइडशो' : 'Slideshow'}</span>
            </button>
          )}

          {isAdmin && onRotate && !isVideo && (
            <button
              type="button"
              onClick={() => onRotate(memory)}
              aria-label={rotateLabel}
              className="flex items-center gap-1 rounded-full border border-white/15 bg-black/55 px-3 py-1.5 text-xs font-medium text-[#FAF5E9] backdrop-blur-sm hover:bg-[#2B1A4D] cursor-pointer"
            >
              <RotateCw className="h-3.5 w-3.5 text-[#E5B84B]" />
              <span className="hidden sm:inline">{rotateLabel}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setInfoOpen((prev) => !prev)}
            className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold backdrop-blur-sm cursor-pointer whitespace-nowrap ${
              infoOpen
                ? 'border-[#E5B84B] bg-[#E5B84B] text-[#140924]'
                : 'border-white/20 bg-black/55 text-[#FAF5E9] hover:bg-[#2B1A4D]'
            }`}
          >
            <Info className="h-3.5 w-3.5" />
            <span>{language === 'mr' ? 'माहिती' : language === 'hi' ? 'विवरण' : 'Details'}</span>
          </button>
        </div>
      </div>

      {/* Slide-up Details & Actions Sheet */}
      {infoOpen && (
        <div
          className="fixed inset-0 z-40 flex items-end justify-center bg-black/60 backdrop-blur-[2px]"
          onClick={() => setInfoOpen(false)}
        >
          <div
            className="w-full max-w-2xl rounded-t-2xl border border-[#E5B84B]/30 bg-[#1A0F30] p-5 pb-7 shadow-2xl md:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-[#F2CF73] tabular-nums">
                  {memory.year} · {t.categories[memory.category]}
                </p>
                <h3 className="mt-1 font-display text-2xl font-semibold text-[#FAF5E9]">
                  {memory.title[language]}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setInfoOpen(false)}
                aria-label={t.lightbox.close}
                className="rounded-full bg-[#2B1A4D] p-2 text-[#FAF5E9] hover:bg-[#E5B84B] hover:text-[#140924] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {memory.story[language] && (
              <p className="text-sm leading-relaxed text-[#C7BBD6]">{memory.story[language]}</p>
            )}

            <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 border-t border-[#E5B84B]/15 pt-4 text-xs">
              {memory.location[language] && (
                <div>
                  <span className="text-[#9B8CB3]">{t.lightbox.locationLabel}: </span>
                  <span className="text-[#FAF5E9]">{memory.location[language]}</span>
                </div>
              )}
              {memory.friends.length > 0 && (
                <div>
                  <span className="text-[#9B8CB3]">{t.lightbox.friendsLabel}: </span>
                  <span className="text-[#FAF5E9]">{memory.friends.join(', ')}</span>
                </div>
              )}
            </div>

            <div className="mt-5 flex flex-wrap gap-2">
              {!isVideo && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onRefresh(memory);
                  }}
                  className="gold-button flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold cursor-pointer"
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  {t.lightbox.refreshPhoto}
                </button>
              )}
              {isAdmin && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onEdit(memory);
                    }}
                    className="flex items-center gap-1.5 rounded-lg border border-[#E5B84B]/30 bg-[#261645] px-4 py-2 text-xs font-medium text-[#FAF5E9] hover:bg-[#331F5B] cursor-pointer"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    {t.lightbox.editMemory}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onDeleteRequest(memory);
                    }}
                    className="flex items-center gap-1.5 rounded-lg border border-rose-500/30 bg-rose-950/40 px-4 py-2 text-xs font-medium text-rose-200 hover:bg-rose-900/60 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    {t.lightbox.deleteMemory}
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
