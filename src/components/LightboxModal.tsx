import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Heart, Loader2, Pencil, Play, RotateCw, SlidersHorizontal, Trash2, X } from 'lucide-react';
import type { Translations } from '../i18n';
import type { Language, MemoryItem } from '../types';
import { MemoryImage } from './MemoryImage';

interface LightboxModalProps {
  memory: MemoryItem;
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

export function LightboxModal({
  memory,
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
  const [resolvedSrc, setResolvedSrc] = useState(memory.imageSrc);
  const [loadingMedia, setLoadingMedia] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const normalizedRot = (((memory.rotation ?? 0) % 360) + 360) % 360;
  const isQuarterTurn = normalizedRot === 90 || normalizedRot === 270;
  const rotateLabel =
    language === 'mr' ? '90° फिरवा' : language === 'hi' ? '90° घुमाएँ' : 'Rotate 90°';

  useEffect(() => {
    let active = true;
    setResolvedSrc(memory.imageSrc);
    if (memory.driveFileId && onEnsureFullMedia && !memory.imageSrc.startsWith('blob:')) {
      setLoadingMedia(true);
      onEnsureFullMedia(memory)
        .then((url) => {
          if (active && url) setResolvedSrc(url);
        })
        .finally(() => {
          if (active) setLoadingMedia(false);
        });
    } else {
      setLoadingMedia(false);
    }
    return () => {
      active = false;
    };
  }, [memory.id, memory.driveFileId, memory.imageSrc]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft') onPrev();
      if (e.key === 'ArrowRight') onNext();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, onPrev, onNext]);

  const frameClass =
    memory.frame === 'gold'
      ? 'frame-gold p-2.5 bg-[#1A0F30]'
      : memory.frame === 'royal'
        ? 'frame-royal p-3 bg-[#2B1A4D]'
        : memory.frame === 'polaroid'
          ? 'frame-polaroid'
          : memory.frame === 'antique'
            ? 'frame-antique p-2 bg-[#1A0F30]'
            : '';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={memory.title[language]}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#090412]/90 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="relative grid max-h-[92vh] w-full max-w-5xl grid-cols-1 overflow-y-auto rounded-2xl border border-[#E5B84B]/25 bg-[#1A0F30] lg:grid-cols-[1.35fr_0.85fr]"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label={t.lightbox.close}
          className="absolute right-3 top-3 z-20 flex h-9 w-9 items-center justify-center rounded-full bg-[#110920]/80 text-[#FAF5E9] hover:bg-[#E5B84B] hover:text-[#140924] cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>

        {/* Image Stage */}
        <div className="relative flex items-center justify-center bg-[#110920] p-4 md:p-6">
          <button
            type="button"
            onClick={onPrev}
            aria-label="Previous"
            className="absolute left-3 z-10 flex h-10 w-10 items-center justify-center rounded-full border border-[#E5B84B]/30 bg-[#140924]/80 text-[#F2CF73] hover:bg-[#E5B84B] hover:text-[#140924] cursor-pointer"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>

          <div className={`w-full overflow-hidden rounded-lg ${frameClass}`}>
            <div
              className="relative flex aspect-[4/3] w-full items-center justify-center overflow-hidden rounded bg-[#110920]"
              style={isQuarterTurn ? { containerType: 'size' } : undefined}
            >
              {loadingMedia && memory.mediaType === 'video' ? (
                <div className="flex h-full w-full items-center justify-center text-[#F2CF73]">
                  <Loader2 className="h-7 w-7 animate-spin" />
                </div>
              ) : memory.mediaType === 'video' ? (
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
                    isQuarterTurn
                      ? 'object-contain bg-[#110920]'
                      : 'h-full w-full object-contain bg-[#110920]'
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
              ) : (
                <MemoryImage
                  src={resolvedSrc}
                  alt={memory.title[language]}
                  adjustments={memory.adjustments}
                  rotation={memory.rotation}
                  className="h-full w-full object-contain"
                />
              )}
            </div>
            {memory.frame === 'polaroid' && (
              <p className="pt-2.5 text-center font-display text-sm font-medium text-[#231540]">
                {memory.title[language]} · {memory.year}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={onNext}
            aria-label="Next"
            className="absolute right-3 z-10 flex h-10 w-10 items-center justify-center rounded-full border border-[#E5B84B]/30 bg-[#140924]/80 text-[#F2CF73] hover:bg-[#E5B84B] hover:text-[#140924] cursor-pointer"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>

        {/* Details Sidebar */}
        <div className="flex flex-col p-6 md:p-7">
          <div className="text-xs text-[#F2CF73] tabular-nums">
            {memory.year} · {t.categories[memory.category]}
          </div>

          <h3 className="mt-2 font-display text-2xl font-semibold text-[#FAF5E9]">
            {memory.title[language]}
          </h3>

          <p className="mt-4 text-sm leading-relaxed text-[#C7BBD6]">{memory.story[language]}</p>

          <div className="mt-6 space-y-3 border-t border-[#E5B84B]/15 pt-5 text-xs">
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

          <div className="mt-auto space-y-2.5 pt-8">
            {memory.mediaType !== 'video' && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onRefresh(memory);
                }}
                className="gold-button flex w-full items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold cursor-pointer"
              >
                <SlidersHorizontal className="h-4 w-4" />
                {t.lightbox.refreshPhoto}
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                onClose();
                onPlayFromHere(memory);
              }}
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-[#E5B84B]/40 px-4 py-2.5 text-sm font-medium text-[#F2CF73] hover:bg-[#E5B84B]/10 cursor-pointer"
            >
              <Play className="h-4 w-4" />
              {t.lightbox.playFromHere}
            </button>

            {isAdmin && onRotate && (
              <button
                type="button"
                onClick={() => onRotate(memory)}
                className="flex w-full items-center justify-center gap-2 rounded-lg border border-[#E5B84B]/25 bg-[#231540] px-4 py-2 text-xs font-medium text-[#FAF5E9] hover:border-[#E5B84B]/55 hover:text-[#F2CF73] cursor-pointer"
              >
                <RotateCw className="h-3.5 w-3.5 text-[#E5B84B]" />
                {rotateLabel}
                {normalizedRot !== 0 ? ` (${normalizedRot}°)` : ''}
              </button>
            )}

            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => onToggleFavorite(memory.id)}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#261645] px-3 py-2 text-xs font-medium text-[#FAF5E9] hover:bg-[#331F5B] cursor-pointer whitespace-nowrap"
              >
                <Heart className={`h-3.5 w-3.5 ${memory.isFavorite ? 'fill-[#E5B84B] text-[#E5B84B]' : ''}`} />
                {t.cardActions.favorite}
              </button>
              {isAdmin && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onEdit(memory);
                    }}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#261645] px-3 py-2 text-xs font-medium text-[#FAF5E9] hover:bg-[#331F5B] cursor-pointer whitespace-nowrap"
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
                    aria-label={t.lightbox.deleteMemory}
                    className="flex items-center justify-center rounded-lg bg-[#261645] px-3 py-2 text-xs text-rose-300 hover:bg-rose-950/70 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
