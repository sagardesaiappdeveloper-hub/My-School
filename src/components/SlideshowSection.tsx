import { useState } from 'react';
import { Maximize2, Music, Pause, Play, Shuffle, SkipBack, SkipForward, Volume2 } from 'lucide-react';
import type { Translations } from '../i18n';
import type { Language, MemoryItem, MusicTrackId, SlideshowTransition } from '../types';
import { MemoryImage } from './MemoryImage';

interface SlideshowSectionProps {
  memories: MemoryItem[];
  language: Language;
  t: Translations;
  track: MusicTrackId;
  onChangeTrack: (track: MusicTrackId) => void;
  durationSec: number;
  onChangeDuration: (sec: number) => void;
  transition: SlideshowTransition;
  onChangeTransition: (tr: SlideshowTransition) => void;
  volume: number;
  onChangeVolume: (vol: number) => void;
  shuffle: boolean;
  onToggleShuffle: () => void;
  showCaptions: boolean;
  onToggleCaptions: () => void;
  showGoldFrame: boolean;
  onToggleGoldFrame: () => void;
  onLaunchFullscreen: (startIndex: number) => void;
}

const TRACKS: MusicTrackId[] = ['golden_nostalgia', 'friendship_waltz', 'evening_breeze', 'silent'];
const TRANSITIONS: SlideshowTransition[] = ['crossfade', 'zoom', 'slide', 'soft'];
const DURATIONS = [3, 5, 8];

export function SlideshowSection({
  memories,
  language,
  t,
  track,
  onChangeTrack,
  durationSec,
  onChangeDuration,
  transition,
  onChangeTransition,
  volume,
  onChangeVolume,
  shuffle,
  onToggleShuffle,
  showCaptions,
  onToggleCaptions,
  showGoldFrame,
  onToggleGoldFrame,
  onLaunchFullscreen,
}: SlideshowSectionProps) {
  const [previewIdx, setPreviewIdx] = useState(0);
  const [previewPlaying, setPreviewPlaying] = useState(false);

  const safeIdx = memories.length > 0 ? previewIdx % memories.length : 0;
  const current = memories[safeIdx];

  const handleNext = () => {
    if (memories.length === 0) return;
    setPreviewIdx((prev) => (prev + 1) % memories.length);
  };

  const handlePrev = () => {
    if (memories.length === 0) return;
    setPreviewIdx((prev) => (prev - 1 + memories.length) % memories.length);
  };

  if (!current) return null;

  return (
    <section id="slideshow" className="mx-auto max-w-6xl px-5 py-20 md:px-8">
      <div className="mb-10 flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
        <div>
          <h2 className="font-display text-3xl font-semibold tracking-tight text-[#FAF5E9] md:text-4xl">
            {t.slideshow.title}
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#C7BBD6] md:text-base">
            {t.slideshow.subtitle}
          </p>
        </div>

        <button
          type="button"
          onClick={() => onLaunchFullscreen(safeIdx)}
          className="gold-button flex items-center gap-2 self-start rounded-lg px-5 py-2.5 text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer md:self-auto"
        >
          <Maximize2 className="h-4 w-4" />
          {t.slideshow.launchFullscreen}
        </button>
      </div>

      <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[1.35fr_0.85fr]">
        {/* Stage Preview */}
        <div className="space-y-4">
          <div
            className={`relative aspect-[16/9] overflow-hidden rounded-2xl bg-[#140924] transition-all ${
              showGoldFrame ? 'frame-gold p-3' : 'border border-[#E5B84B]/20'
            }`}
          >
            <div className="relative h-full w-full overflow-hidden rounded-lg">
              <MemoryImage
                src={current.imageSrc}
                alt={current.title[language]}
                adjustments={current.adjustments}
                mediaType={current.mediaType}
                rotation={current.rotation}
                className={`h-full w-full object-cover transition-transform duration-700 ${
                  previewPlaying && transition === 'zoom' && current.mediaType !== 'video' ? 'animate-ken-burns' : ''
                }`}
              />
              {showCaptions && (
                <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#110920]/90 via-[#110920]/45 to-transparent p-6 pt-16">
                  <p className="text-xs text-[#F2CF73] tabular-nums">
                    {current.year} · {t.categories[current.category]}
                  </p>
                  <h3 className="mt-1 font-display text-2xl font-semibold text-[#FAF5E9]">
                    {current.title[language]}
                  </h3>
                  <p className="mt-1 line-clamp-1 max-w-xl text-sm text-[#C7BBD6]">
                    {current.story[language]}
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Preview Transport Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E5B84B]/20 bg-[#1A0F30] px-4 py-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handlePrev}
                aria-label={t.slideshow.prev}
                className="rounded-lg p-2 text-[#C7BBD6] hover:bg-[#2B1A4D] hover:text-[#FAF5E9] cursor-pointer"
              >
                <SkipBack className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setPreviewPlaying((p) => !p);
                  onLaunchFullscreen(safeIdx);
                }}
                className="flex items-center gap-2 rounded-lg bg-[#E5B84B] px-4 py-2 text-xs font-semibold text-[#140924] hover:brightness-105 cursor-pointer whitespace-nowrap"
              >
                {previewPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                {t.slideshow.play}
              </button>
              <button
                type="button"
                onClick={handleNext}
                aria-label={t.slideshow.next}
                className="rounded-lg p-2 text-[#C7BBD6] hover:bg-[#2B1A4D] hover:text-[#FAF5E9] cursor-pointer"
              >
                <SkipForward className="h-4 w-4" />
              </button>
            </div>

            <div className="flex items-center gap-3 text-xs text-[#C7BBD6] tabular-nums">
              <span>
                {safeIdx + 1} / {memories.length}
              </span>
              <span aria-hidden="true">·</span>
              <span className="flex items-center gap-1.5 text-[#F2CF73]">
                <Music className="h-3.5 w-3.5" />
                {t.slideshow.tracks[track]}
              </span>
            </div>
          </div>
        </div>

        {/* Theater Controls */}
        <div className="space-y-5 rounded-2xl border border-[#E5B84B]/20 bg-[#1A0F30] p-6">
          {/* Music Track */}
          <div>
            <label htmlFor="slideshow-music-select" className="mb-2 flex items-center gap-2 text-sm font-semibold text-[#FAF5E9]">
              <Music className="h-4 w-4 text-[#E5B84B]" />
              {t.slideshow.musicLabel}
            </label>
            <select
              id="slideshow-music-select"
              value={track}
              onChange={(e) => onChangeTrack(e.target.value as MusicTrackId)}
              className="w-full rounded-lg border border-[#E5B84B]/30 bg-[#140924] px-3 py-2.5 text-sm text-[#FAF5E9] outline-none focus:border-[#E5B84B]"
            >
              {TRACKS.map((tr) => (
                <option key={tr} value={tr}>
                  {t.slideshow.tracks[tr]}
                </option>
              ))}
            </select>
          </div>

          {/* Volume */}
          <div>
            <div className="mb-1.5 flex items-center justify-between text-xs">
              <span className="flex items-center gap-1.5 text-[#C7BBD6]">
                <Volume2 className="h-3.5 w-3.5 text-[#E5B84B]" />
                {t.slideshow.volumeLabel}
              </span>
              <span className="font-medium text-[#F2CF73] tabular-nums">
                {Math.round(volume * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(volume * 100)}
              onChange={(e) => onChangeVolume(Number(e.target.value) / 100)}
              aria-label={t.slideshow.volumeLabel}
              className="gold-slider w-full"
            />
          </div>

          {/* Slide Duration */}
          <div className="border-t border-[#E5B84B]/15 pt-4">
            <p className="mb-2.5 text-xs font-medium text-[#C7BBD6]">{t.slideshow.durationLabel}</p>
            <div className="flex gap-2">
              {DURATIONS.map((sec) => (
                <button
                  key={sec}
                  type="button"
                  onClick={() => onChangeDuration(sec)}
                  className={`flex-1 rounded-md py-2 text-xs font-semibold tabular-nums transition-colors cursor-pointer whitespace-nowrap ${
                    durationSec === sec
                      ? 'bg-[#E5B84B] text-[#140924]'
                      : 'bg-[#261645] text-[#C7BBD6] hover:bg-[#331F5B] hover:text-[#FAF5E9]'
                  }`}
                >
                  {sec}s
                </button>
              ))}
            </div>
          </div>

          {/* Transition Style */}
          <div className="border-t border-[#E5B84B]/15 pt-4">
            <p className="mb-2.5 text-xs font-medium text-[#C7BBD6]">{t.slideshow.transitionLabel}</p>
            <div className="grid grid-cols-2 gap-2">
              {TRANSITIONS.map((tr) => (
                <button
                  key={tr}
                  type="button"
                  onClick={() => onChangeTransition(tr)}
                  className={`rounded-md px-3 py-2 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    transition === tr
                      ? 'bg-[#E5B84B] text-[#140924]'
                      : 'bg-[#261645] text-[#C7BBD6] hover:bg-[#331F5B] hover:text-[#FAF5E9]'
                  }`}
                >
                  {t.slideshow.transitions[tr]}
                </button>
              ))}
            </div>
          </div>

          {/* Toggle Options */}
          <div className="flex flex-wrap gap-2 border-t border-[#E5B84B]/15 pt-4">
            <button
              type="button"
              onClick={onToggleShuffle}
              className={`flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                shuffle
                  ? 'border-[#E5B84B] bg-[#E5B84B]/15 text-[#F2CF73]'
                  : 'border-[#E5B84B]/20 bg-[#261645] text-[#C7BBD6]'
              }`}
            >
              <Shuffle className="h-3.5 w-3.5" />
              {t.slideshow.shuffle}
            </button>
            <button
              type="button"
              onClick={onToggleCaptions}
              className={`rounded-md border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                showCaptions
                  ? 'border-[#E5B84B] bg-[#E5B84B]/15 text-[#F2CF73]'
                  : 'border-[#E5B84B]/20 bg-[#261645] text-[#C7BBD6]'
              }`}
            >
              {t.slideshow.showCaptions}
            </button>
            <button
              type="button"
              onClick={onToggleGoldFrame}
              className={`rounded-md border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                showGoldFrame
                  ? 'border-[#E5B84B] bg-[#E5B84B]/15 text-[#F2CF73]'
                  : 'border-[#E5B84B]/20 bg-[#261645] text-[#C7BBD6]'
              }`}
            >
              {t.slideshow.showGoldFrame}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
