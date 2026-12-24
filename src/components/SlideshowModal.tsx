import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Minimize2,
  Music,
  Pause,
  Play,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { Translations } from '../i18n';
import type { Language, MemoryItem, MusicTrackId, SlideshowTransition } from '../types';
import { musicEngine } from '../utils/musicEngine';
import { buildCssFilter } from '../utils/imageExport';

interface SlideshowModalProps {
  memories: MemoryItem[];
  startIndex: number;
  language: Language;
  t: Translations;
  track: MusicTrackId;
  onChangeTrack: (track: MusicTrackId) => void;
  durationSec: number;
  transition: SlideshowTransition;
  volume: number;
  onChangeVolume: (vol: number) => void;
  shuffle: boolean;
  showCaptions: boolean;
  showGoldFrame: boolean;
  onEnsureFullMedia?: (memory: MemoryItem) => Promise<string | null>;
  onClose: () => void;
}

type FitMode = 'contain' | 'cover';

export function SlideshowModal({
  memories,
  startIndex,
  language,
  t,
  track,
  onChangeTrack,
  durationSec,
  transition,
  volume,
  onChangeVolume,
  shuffle,
  showCaptions,
  showGoldFrame,
  onEnsureFullMedia,
  onClose,
}: SlideshowModalProps) {
  // Slideshow strictly displays photos only (videos stay separate)
  const photoOnly = useMemo(
    () => memories.filter((m) => m.mediaType !== 'video'),
    [memories]
  );

  const ordered = useMemo(() => {
    if (!shuffle || photoOnly.length <= 1) return photoOnly;
    const head = photoOnly[Math.min(Math.max(0, startIndex), photoOnly.length - 1)] ?? photoOnly[0];
    const rest = photoOnly.filter((m) => m.id !== head.id);
    for (let i = rest.length - 1; i > 0; i--) {
      const j = (i * 7 + 3) % (i + 1);
      [rest[i], rest[j]] = [rest[j], rest[i]];
    }
    return [head, ...rest];
  }, [photoOnly, shuffle, startIndex]);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const hudTimerRef = useRef<number | null>(null);
  const touchStartXRef = useRef<number | null>(null);

  const [index, setIndex] = useState(
    shuffle ? 0 : Math.min(Math.max(0, startIndex), Math.max(0, photoOnly.length - 1))
  );
  const [playing, setPlaying] = useState(true);
  const [muted, setMuted] = useState(track === 'silent');
  const [fitMode, setFitMode] = useState<FitMode>('contain');
  const [showHud, setShowHud] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [resolvedMap, setResolvedMap] = useState<Record<string, string>>({});

  const current = ordered[index] ?? ordered[0];
  const nextItem = ordered.length > 1 ? ordered[(index + 1) % ordered.length] : null;
  const resolvedSrc = current ? resolvedMap[current.id] || current.imageSrc : '';
  const normalizedRot = (((current?.rotation ?? 0) % 360) + 360) % 360;
  const isQuarterTurn = normalizedRot === 90 || normalizedRot === 270;

  const pokeHud = useCallback(() => {
    setShowHud(true);
    if (hudTimerRef.current) window.clearTimeout(hudTimerRef.current);
    if (playing) {
      hudTimerRef.current = window.setTimeout(() => {
        setShowHud(false);
      }, 3200);
    }
  }, [playing]);

  // Enter browser fullscreen when slideshow starts & exit cleanly on close
  useEffect(() => {
    try {
      rootRef.current?.requestFullscreen?.().catch(() => {});
    } catch {
      // Some browsers/iOS Safari ignore non-gesture fullscreen requests
    }
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      if (hudTimerRef.current) window.clearTimeout(hudTimerRef.current);
      if (document.fullscreenElement) {
        document.exitFullscreen?.().catch(() => {});
      }
    };
  }, []);

  useEffect(() => {
    pokeHud();
  }, [playing, pokeHud]);

  // Resolve full-res current photo and preload next photo
  useEffect(() => {
    let active = true;
    const loadOne = (item: MemoryItem | null) => {
      if (!item || !item.driveFileId || !onEnsureFullMedia || item.imageSrc.startsWith('blob:')) return;
      onEnsureFullMedia(item)
        .then((url) => {
          if (active && url) {
            setResolvedMap((prev) => (prev[item.id] === url ? prev : { ...prev, [item.id]: url }));
          }
        })
        .catch(() => {});
    };
    loadOne(current ?? null);
    loadOne(nextItem);
    return () => {
      active = false;
    };
  }, [current, nextItem, onEnsureFullMedia]);

  useEffect(() => {
    if (playing && !muted && track !== 'silent') {
      musicEngine.start(track, volume);
    } else {
      musicEngine.stop();
    }
    return () => musicEngine.stop();
  }, [playing, muted, track, volume]);

  useEffect(() => {
    musicEngine.setVolume(muted ? 0 : volume);
  }, [volume, muted]);

  useEffect(() => {
    if (!playing || ordered.length <= 1) return;
    const id = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % ordered.length);
    }, durationSec * 1000);
    return () => window.clearInterval(id);
  }, [playing, durationSec, ordered.length]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      pokeHud();
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === ' ') {
        e.preventDefault();
        setPlaying((p) => !p);
      } else if (e.key === 'ArrowRight') {
        setIndex((prev) => (prev + 1) % ordered.length);
      } else if (e.key === 'ArrowLeft') {
        setIndex((prev) => (prev - 1 + ordered.length) % ordered.length);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [ordered.length, onClose, pokeHud]);

  const toggleFullscreen = () => {
    try {
      if (document.fullscreenElement) {
        document.exitFullscreen?.().catch(() => {});
      } else {
        rootRef.current?.requestFullscreen?.().catch(() => {});
      }
    } catch {
      // Ignore unsupported fullscreen API
    }
  };

  if (!current) return null;

  const transitionClass =
    transition === 'zoom'
      ? 'animate-ken-burns'
      : transition === 'soft'
        ? 'transition-all duration-700'
        : 'transition-opacity duration-700';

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

  return (
    <div
      ref={rootRef}
      role="dialog"
      aria-modal="true"
      aria-label={t.slideshow.title}
      onMouseMove={pokeHud}
      onClick={() => {
        if (showHud && playing) setShowHud(false);
        else pokeHud();
      }}
      onTouchStart={(e) => {
        if (e.touches.length === 1) touchStartXRef.current = e.touches[0].clientX;
      }}
      onTouchEnd={(e) => {
        if (touchStartXRef.current === null || e.changedTouches.length !== 1) return;
        const dx = e.changedTouches[0].clientX - touchStartXRef.current;
        touchStartXRef.current = null;
        if (Math.abs(dx) > 55 && ordered.length > 1) {
          pokeHud();
          setIndex((prev) =>
            dx < 0 ? (prev + 1) % ordered.length : (prev - 1 + ordered.length) % ordered.length
          );
        }
      }}
      className="fixed inset-0 z-50 h-dvh w-screen overflow-hidden bg-black text-[#FAF5E9] select-none"
    >
      {/* Full-Screen Photo Canvas (zero header/footer space lost) */}
      <div
        key={current.id + '-' + index}
        className={`relative h-full w-full overflow-hidden bg-black ${
          showGoldFrame ? 'border-[6px] border-[#E5B84B]/80' : ''
        }`}
        style={isQuarterTurn ? { containerType: 'size' } : undefined}
      >
        {/* Seamless blurred ambient fill so every photo fills the full screen ratio */}
        {fitMode === 'contain' && (
          <img
            src={resolvedSrc}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            className="pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover opacity-35 blur-2xl"
          />
        )}

        <div className="relative z-10 flex h-full w-full items-center justify-center">
          <img
            src={resolvedSrc}
            alt={current.title[language]}
            referrerPolicy="no-referrer"
            draggable={false}
            className={`${
              fitMode === 'cover' ? 'h-full w-full object-cover' : 'h-full w-full object-contain'
            } ${isQuarterTurn ? '' : transitionClass}`}
            style={{
              filter: buildCssFilter(current.adjustments),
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

        {/* Subtle Floating Caption */}
        {showCaptions && (
          <div
            className={`pointer-events-none fixed inset-x-0 z-20 bg-gradient-to-t from-black/80 via-black/35 to-transparent px-5 pb-4 pt-12 transition-all duration-300 md:px-8 ${
              showHud ? 'bottom-16' : 'bottom-0'
            }`}
          >
            <p className="text-xs font-medium text-[#F2CF73] tabular-nums">
              {current.year} · {t.categories[current.category]}
              {current.location[language] ? ` · ${current.location[language]}` : ''}
            </p>
            <h3 className="mt-0.5 font-display text-xl font-semibold text-[#FAF5E9] md:text-3xl">
              {current.title[language]}
            </h3>
            {current.story[language] && (
              <p className="mt-1 line-clamp-2 max-w-2xl text-xs text-[#E5DBF2] md:text-sm">
                {current.story[language]}
              </p>
            )}
          </div>
        )}
      </div>

      {/* Auto-Hiding Left / Right Arrows */}
      {ordered.length > 1 && (
        <>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              pokeHud();
              setIndex((prev) => (prev - 1 + ordered.length) % ordered.length);
            }}
            aria-label={t.slideshow.prev}
            className={`fixed left-3 top-1/2 z-30 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-[#E5B84B]/30 bg-black/50 text-[#F2CF73] backdrop-blur-sm transition-all hover:bg-[#E5B84B] hover:text-[#140924] cursor-pointer md:left-5 ${
              showHud ? 'opacity-100' : 'pointer-events-none opacity-0'
            }`}
          >
            <ChevronLeft className="h-6 w-6" />
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              pokeHud();
              setIndex((prev) => (prev + 1) % ordered.length);
            }}
            aria-label={t.slideshow.next}
            className={`fixed right-3 top-1/2 z-30 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-[#E5B84B]/30 bg-black/50 text-[#F2CF73] backdrop-blur-sm transition-all hover:bg-[#E5B84B] hover:text-[#140924] cursor-pointer md:right-5 ${
              showHud ? 'opacity-100' : 'pointer-events-none opacity-0'
            }`}
          >
            <ChevronRight className="h-6 w-6" />
          </button>
        </>
      )}

      {/* Auto-Hiding Floating Top Bar */}
      <div
        onClick={(e) => e.stopPropagation()}
        className={`fixed inset-x-0 top-0 z-30 flex items-center justify-between gap-2 bg-gradient-to-b from-black/75 via-black/35 to-transparent px-4 pb-8 pt-3 transition-opacity duration-300 md:px-6 ${
          showHud ? 'opacity-100' : 'pointer-events-none opacity-0'
        }`}
      >
        <div className="flex min-w-0 items-center gap-2 rounded-full bg-black/50 px-3 py-1.5 backdrop-blur-sm">
          <span className="font-display text-sm font-semibold text-[#F2CF73] whitespace-nowrap">
            Magic Moment
          </span>
          <span aria-hidden="true" className="text-white/30">·</span>
          <span className="text-xs text-[#E5DBF2] tabular-nums whitespace-nowrap">
            {index + 1} / {ordered.length}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              pokeHud();
              setFitMode((m) => (m === 'contain' ? 'cover' : 'contain'));
            }}
            className="rounded-full border border-[#E5B84B]/30 bg-black/55 px-3 py-1.5 text-[11px] font-semibold text-[#F7E19C] backdrop-blur-sm hover:bg-[#E5B84B] hover:text-[#140924] cursor-pointer whitespace-nowrap"
          >
            {fitLabel}
          </button>

          <button
            type="button"
            onClick={() => {
              pokeHud();
              const nextMuted = !muted;
              setMuted(nextMuted);
              if (!nextMuted && track === 'silent') {
                onChangeTrack('golden_nostalgia');
              }
            }}
            aria-label={muted ? 'Unmute' : 'Mute'}
            className="flex h-9 items-center gap-1.5 rounded-full border border-[#E5B84B]/30 bg-black/55 px-3 text-xs text-[#F2CF73] backdrop-blur-sm hover:bg-[#E5B84B]/20 cursor-pointer whitespace-nowrap"
          >
            {muted || track === 'silent' ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            <span className="hidden sm:inline">{t.slideshow.tracks[muted ? 'silent' : track]}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              pokeHud();
              toggleFullscreen();
            }}
            aria-label={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-[#E5B84B]/30 bg-black/55 text-[#FAF5E9] backdrop-blur-sm hover:bg-[#E5B84B] hover:text-[#140924] cursor-pointer"
          >
            {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label={t.slideshow.exit}
            className="flex h-9 items-center gap-1 rounded-full bg-black/60 px-3 text-xs font-medium text-[#FAF5E9] backdrop-blur-sm hover:bg-[#E5B84B] hover:text-[#140924] cursor-pointer whitespace-nowrap"
          >
            <X className="h-4 w-4" />
            <span className="hidden sm:inline">{t.slideshow.exit}</span>
          </button>
        </div>
      </div>

      {/* Auto-Hiding Floating Bottom Controls */}
      <div
        onClick={(e) => e.stopPropagation()}
        className={`fixed inset-x-0 bottom-0 z-30 flex flex-wrap items-center justify-between gap-3 bg-gradient-to-t from-black/85 via-black/45 to-transparent px-4 pb-3.5 pt-8 transition-opacity duration-300 md:px-6 ${
          showHud ? 'opacity-100' : 'pointer-events-none opacity-0'
        }`}
      >
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              pokeHud();
              setPlaying((p) => !p);
            }}
            className="gold-button flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap"
          >
            {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            {playing ? t.slideshow.pause : t.slideshow.play}
          </button>

          <div className="hidden items-center gap-2 md:flex">
            <Music className="h-4 w-4 text-[#E5B84B]" />
            <input
              type="range"
              min={0}
              max={100}
              value={muted ? 0 : Math.round(volume * 100)}
              onChange={(e) => {
                pokeHud();
                const v = Number(e.target.value) / 100;
                onChangeVolume(v);
                setMuted(v === 0);
              }}
              aria-label={t.slideshow.volumeLabel}
              className="gold-slider w-24"
            />
          </div>
        </div>

        {/* Slide progress dots */}
        <div className="flex max-w-[60vw] items-center gap-1.5 overflow-x-auto sm:max-w-md">
          {ordered.map((m, i) => (
            <button
              key={m.id}
              type="button"
              onClick={() => {
                pokeHud();
                setIndex(i);
              }}
              aria-label={m.title[language]}
              className={`h-1.5 shrink-0 rounded-full transition-all cursor-pointer ${
                i === index ? 'w-7 bg-[#E5B84B]' : 'w-2 bg-[#E5B84B]/35 hover:bg-[#E5B84B]/70'
              }`}
            />
          ))}
        </div>

        <p className="hidden text-[11px] text-[#C7BBD6] lg:block">{t.slideshow.shortcutsHint}</p>
      </div>
    </div>
  );
}
