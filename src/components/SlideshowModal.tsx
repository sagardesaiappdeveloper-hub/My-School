import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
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
  const ordered = useMemo(() => {
    if (!shuffle || memories.length <= 1) return memories;
    const head = memories[startIndex] ?? memories[0];
    const rest = memories.filter((m) => m.id !== head.id);
    for (let i = rest.length - 1; i > 0; i--) {
      const j = (i * 7 + 3) % (i + 1);
      [rest[i], rest[j]] = [rest[j], rest[i]];
    }
    return [head, ...rest];
  }, [memories, shuffle, startIndex]);

  const [index, setIndex] = useState(shuffle ? 0 : Math.min(startIndex, memories.length - 1));
  const [playing, setPlaying] = useState(true);
  const [muted, setMuted] = useState(track === 'silent');

  const current = ordered[index] ?? ordered[0];
  const isVideo = current?.mediaType === 'video';
  const [resolvedSrc, setResolvedSrc] = useState(current?.imageSrc ?? '');
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const normalizedRot = (((current?.rotation ?? 0) % 360) + 360) % 360;
  const isQuarterTurn = normalizedRot === 90 || normalizedRot === 270;

  useEffect(() => {
    let active = true;
    setResolvedSrc(current?.imageSrc ?? '');
    if (current?.driveFileId && onEnsureFullMedia && !current.imageSrc.startsWith('blob:')) {
      onEnsureFullMedia(current).then((url) => {
        if (active && url) setResolvedSrc(url);
      });
    }
    return () => {
      active = false;
    };
  }, [current?.id, current?.driveFileId, current?.imageSrc]);

  useEffect(() => {
    if (playing && !muted && !isVideo && track !== 'silent') {
      musicEngine.start(track, volume);
    } else {
      musicEngine.stop();
    }
    return () => musicEngine.stop();
  }, [playing, muted, isVideo, track]);

  useEffect(() => {
    musicEngine.setVolume(muted ? 0 : volume);
  }, [volume, muted]);

  useEffect(() => {
    if (!playing || isVideo || ordered.length <= 1) return;
    const id = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % ordered.length);
    }, durationSec * 1000);
    return () => window.clearInterval(id);
  }, [playing, isVideo, durationSec, ordered.length]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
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
  }, [ordered.length, onClose]);

  if (!current) return null;

  const transitionClass =
    transition === 'zoom'
      ? 'animate-ken-burns'
      : transition === 'soft'
        ? 'transition-all duration-700'
        : 'transition-opacity duration-700';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t.slideshow.title}
      className="fixed inset-0 z-50 flex flex-col bg-[#0B0516] text-[#FAF5E9]"
    >
      {/* Top Theater Bar */}
      <div className="flex items-center justify-between gap-4 border-b border-[#E5B84B]/20 px-5 py-3 md:px-8">
        <div className="flex min-w-0 items-center gap-3">
          <span className="font-display text-lg font-semibold text-[#F2CF73] whitespace-nowrap">
            Magic Moment
          </span>
          <span aria-hidden="true" className="text-[#9B8CB3]">·</span>
          <span className="truncate text-xs text-[#C7BBD6] tabular-nums">
            {index + 1} / {ordered.length}
          </span>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              const nextMuted = !muted;
              setMuted(nextMuted);
              if (!nextMuted && track === 'silent') {
                onChangeTrack('golden_nostalgia');
              }
            }}
            aria-label={muted ? 'Unmute' : 'Mute'}
            className="flex items-center gap-1.5 rounded-lg border border-[#E5B84B]/25 px-3 py-1.5 text-xs text-[#F2CF73] hover:bg-[#E5B84B]/10 cursor-pointer whitespace-nowrap"
          >
            {muted || track === 'silent' ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            <span className="hidden sm:inline">{t.slideshow.tracks[muted ? 'silent' : track]}</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label={t.slideshow.exit}
            className="flex items-center gap-1.5 rounded-lg bg-[#231540] px-3 py-1.5 text-xs font-medium text-[#FAF5E9] hover:bg-[#331F5B] cursor-pointer whitespace-nowrap"
          >
            <X className="h-4 w-4" />
            {t.slideshow.exit}
          </button>
        </div>
      </div>

      {/* Main Stage */}
      <div className="relative flex flex-1 items-center justify-center overflow-hidden p-4 md:p-8">
        <button
          type="button"
          onClick={() => setIndex((prev) => (prev - 1 + ordered.length) % ordered.length)}
          aria-label={t.slideshow.prev}
          className="absolute left-4 z-10 flex h-11 w-11 items-center justify-center rounded-full border border-[#E5B84B]/30 bg-[#140924]/75 text-[#F2CF73] transition-colors hover:bg-[#E5B84B] hover:text-[#140924] cursor-pointer"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>

        <div
          key={current.id + '-' + index}
          className={`relative max-h-[76vh] w-full max-w-5xl overflow-hidden rounded-xl ${
            showGoldFrame ? 'frame-gold p-3 bg-[#1A0F30]' : ''
          }`}
        >
          <div
            className="relative flex aspect-[16/10] w-full items-center justify-center overflow-hidden rounded-lg bg-[#110920]"
            style={isQuarterTurn ? { containerType: 'size' } : undefined}
          >
            {isVideo ? (
              <video
                key={resolvedSrc}
                ref={videoRef}
                src={resolvedSrc}
                autoPlay={playing}
                muted={false}
                controls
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
                onEnded={() => {
                  if (ordered.length > 1) {
                    setIndex((prev) => (prev + 1) % ordered.length);
                  }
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
              <img
                src={resolvedSrc}
                alt={current.title[language]}
                referrerPolicy="no-referrer"
                className={`${
                  isQuarterTurn ? 'object-contain bg-[#110920]' : 'h-full w-full object-contain bg-[#110920]'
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
            )}
            {showCaptions && (
              <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0B0516]/95 via-[#0B0516]/60 to-transparent p-6 pt-16">
                <p className="text-xs text-[#F2CF73] tabular-nums">
                  {current.year} · {t.categories[current.category]}
                  {current.location[language] ? ` · ${current.location[language]}` : ''}
                </p>
                <h3 className="mt-1 font-display text-2xl font-semibold text-[#FAF5E9] md:text-3xl">
                  {current.title[language]}
                </h3>
                <p className="mt-1.5 max-w-2xl text-sm text-[#C7BBD6]">{current.story[language]}</p>
              </div>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={() => setIndex((prev) => (prev + 1) % ordered.length)}
          aria-label={t.slideshow.next}
          className="absolute right-4 z-10 flex h-11 w-11 items-center justify-center rounded-full border border-[#E5B84B]/30 bg-[#140924]/75 text-[#F2CF73] transition-colors hover:bg-[#E5B84B] hover:text-[#140924] cursor-pointer"
        >
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>

      {/* Bottom Controls */}
      <div className="flex flex-col items-center justify-between gap-3 border-t border-[#E5B84B]/20 px-5 py-3.5 sm:flex-row md:px-8">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setPlaying((p) => !p)}
            className="gold-button flex items-center gap-2 rounded-lg px-5 py-2 text-xs font-semibold cursor-pointer whitespace-nowrap"
          >
            {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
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
        <div className="flex items-center gap-1.5 overflow-x-auto max-w-xs sm:max-w-md">
          {ordered.map((m, i) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setIndex(i)}
              aria-label={m.title[language]}
              className={`h-1.5 rounded-full transition-all cursor-pointer ${
                i === index ? 'w-7 bg-[#E5B84B]' : 'w-2 bg-[#E5B84B]/30 hover:bg-[#E5B84B]/60'
              }`}
            />
          ))}
        </div>

        <p className="hidden text-xs text-[#9B8CB3] lg:block">{t.slideshow.shortcutsHint}</p>
      </div>
    </div>
  );
}
