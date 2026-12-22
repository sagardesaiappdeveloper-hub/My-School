import { useEffect, useState } from 'react';
import { Check, Download, RotateCcw, Save } from 'lucide-react';
import { PRESETS } from '../data/seed';
import type { Translations } from '../i18n';
import {
  DEFAULT_ADJUSTMENTS,
  type FrameStyle,
  type Language,
  type MemoryItem,
  type PhotoAdjustments,
} from '../types';
import { buildCssFilter, downloadEnhancedPhoto } from '../utils/imageExport';

interface PhotoRefreshStudioProps {
  memories: MemoryItem[];
  activeMemoryId: string;
  onChangeMemoryId: (id: string) => void;
  language: Language;
  t: Translations;
  onSaveAdjustments: (id: string, adjustments: PhotoAdjustments, frame: FrameStyle) => void;
  onNotify: (message: string) => void;
}

const FRAME_OPTIONS: FrameStyle[] = ['none', 'gold', 'royal', 'polaroid', 'antique'];

export function PhotoRefreshStudio({
  memories,
  activeMemoryId,
  onChangeMemoryId,
  language,
  t,
  onSaveAdjustments,
  onNotify,
}: PhotoRefreshStudioProps) {
  const activeMemory = memories.find((m) => m.id === activeMemoryId) ?? memories[0];

  const [adj, setAdj] = useState<PhotoAdjustments>(activeMemory?.adjustments ?? DEFAULT_ADJUSTMENTS);
  const [frame, setFrame] = useState<FrameStyle>(activeMemory?.frame ?? 'none');
  const [comparePos, setComparePos] = useState(50);
  const [compareEnabled, setCompareEnabled] = useState(true);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    if (activeMemory) {
      setAdj(activeMemory.adjustments ?? DEFAULT_ADJUSTMENTS);
      setFrame(activeMemory.frame ?? 'none');
    }
  }, [activeMemory?.id]);

  if (!activeMemory) return null;

  const applyPreset = (presetId: string) => {
    const preset = PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setAdj({ ...preset.values, presetId });
  };

  const updateSlider = (key: keyof Omit<PhotoAdjustments, 'presetId'>, value: number) => {
    setAdj((prev) => ({ ...prev, [key]: value, presetId: 'custom' }));
  };

  const handleReset = () => {
    setAdj({ ...DEFAULT_ADJUSTMENTS });
    setFrame('none');
  };

  const handleSave = () => {
    onSaveAdjustments(activeMemory.id, adj, frame);
    onNotify(t.studio.savedToast);
  };

  const handleDownload = async () => {
    setDownloading(true);
    const ok = await downloadEnhancedPhoto(
      activeMemory.imageSrc,
      activeMemory.title[language],
      adj,
      frame,
      activeMemory.year
    );
    setDownloading(false);
    if (ok) {
      onNotify(t.studio.downloadedToast);
    }
  };

  const frameWrapperClass =
    frame === 'gold'
      ? 'frame-gold p-3 bg-[#1A0F30]'
      : frame === 'royal'
        ? 'frame-royal p-3.5 bg-[#2B1A4D]'
        : frame === 'polaroid'
          ? 'frame-polaroid'
          : frame === 'antique'
            ? 'frame-antique p-2 bg-[#1A0F30]'
            : '';

  const sliders: Array<{
    key: keyof Omit<PhotoAdjustments, 'presetId'>;
    label: string;
    min: number;
    max: number;
    unit: string;
  }> = [
    { key: 'brightness', label: t.studio.brightness, min: 60, max: 150, unit: '%' },
    { key: 'contrast', label: t.studio.contrast, min: 60, max: 160, unit: '%' },
    { key: 'saturation', label: t.studio.saturation, min: 0, max: 180, unit: '%' },
    { key: 'warmth', label: t.studio.warmth, min: 0, max: 100, unit: '%' },
    { key: 'fade', label: t.studio.fade, min: 0, max: 40, unit: '%' },
    { key: 'vignette', label: t.studio.vignette, min: 0, max: 80, unit: '%' },
    { key: 'grayscale', label: t.studio.grayscale, min: 0, max: 100, unit: '%' },
  ];

  return (
    <section id="studio" className="border-y border-[#E5B84B]/15 bg-[#160C2A]">
      <div className="mx-auto max-w-6xl px-5 py-20 md:px-8">
        <div className="mb-10 flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
          <div>
            <h2 className="font-display text-3xl font-semibold tracking-tight text-[#FAF5E9] md:text-4xl">
              {t.studio.title}
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#C7BBD6] md:text-base">
              {t.studio.subtitle}
            </p>
          </div>

          <div className="w-full md:w-72">
            <label htmlFor="studio-photo-select" className="mb-1.5 block text-xs text-[#C7BBD6]">
              {t.studio.selectPhoto}
            </label>
            <select
              id="studio-photo-select"
              value={activeMemory.id}
              onChange={(e) => onChangeMemoryId(e.target.value)}
              className="w-full rounded-lg border border-[#E5B84B]/30 bg-[#1A0F30] px-3 py-2 text-sm text-[#FAF5E9] outline-none focus:border-[#E5B84B]"
            >
              {memories.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.title[language]} ({m.year})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[1.25fr_0.9fr]">
          {/* Preview Canvas with Before/After Comparison Slider */}
          <div className="space-y-4">
            <div className={`mx-auto w-full rounded-xl transition-all duration-200 ${frameWrapperClass}`}>
              <div className="relative aspect-[4/3] w-full select-none overflow-hidden rounded-lg bg-[#110920]">
                {/* Refreshed (After) Image */}
                <img
                  src={activeMemory.imageSrc}
                  alt={activeMemory.title[language]}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                  style={{ filter: buildCssFilter(adj) }}
                />

                {/* Vignette overlay */}
                {adj.vignette > 0 && (
                  <div
                    className="pointer-events-none absolute inset-0"
                    style={{
                      background: `radial-gradient(circle, rgba(17,9,32,0) 42%, rgba(17,9,32,${Math.min(0.85, adj.vignette / 100)}) 100%)`,
                    }}
                  />
                )}

                {/* Original (Before) Clipped Layer */}
                {compareEnabled && (
                  <>
                    <div
                      className="pointer-events-none absolute inset-0 overflow-hidden"
                      style={{ clipPath: `inset(0 ${100 - comparePos}% 0 0)` }}
                    >
                      <img
                        src={activeMemory.imageSrc}
                        alt={`${activeMemory.title[language]} original`}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                    </div>
                    <div
                      className="pointer-events-none absolute inset-y-0 w-0.5 bg-[#E5B84B]"
                      style={{ left: `${comparePos}%` }}
                    >
                      <div className="absolute left-1/2 top-1/2 flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-[#E5B84B] bg-[#140924] text-[#F2CF73]">
                        <span className="text-xs font-bold leading-none">⇄</span>
                      </div>
                    </div>
                    <span className="pointer-events-none absolute left-3 top-3 rounded bg-[#110920]/75 px-2 py-1 text-xs font-medium text-[#FAF5E9]">
                      {t.studio.before}
                    </span>
                    <span className="pointer-events-none absolute right-3 top-3 rounded bg-[#110920]/75 px-2 py-1 text-xs font-medium text-[#F2CF73]">
                      {t.studio.after}
                    </span>
                  </>
                )}
              </div>

              {frame === 'polaroid' && (
                <div className="pt-3 text-center font-display text-base font-medium text-[#231540]">
                  {activeMemory.title[language]} · {activeMemory.year}
                </div>
              )}
            </div>

            {/* Compare Toggle & Range Control */}
            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#E5B84B]/15 pt-4">
              <button
                type="button"
                onClick={() => setCompareEnabled((v) => !v)}
                className="flex items-center gap-2 rounded-lg border border-[#E5B84B]/30 bg-[#1A0F30] px-3 py-1.5 text-xs font-medium text-[#F2CF73] transition-colors hover:bg-[#281847] cursor-pointer whitespace-nowrap"
              >
                {compareEnabled && <Check className="h-3.5 w-3.5" />}
                {t.studio.compareLabel}
              </button>

              {compareEnabled && (
                <div className="flex flex-1 items-center gap-3 min-w-[200px] max-w-sm">
                  <span className="text-xs text-[#9B8CB3] whitespace-nowrap">{t.studio.before}</span>
                  <input
                    type="range"
                    min={5}
                    max={95}
                    value={comparePos}
                    onChange={(e) => setComparePos(Number(e.target.value))}
                    aria-label={t.studio.compareLabel}
                    className="gold-slider w-full"
                  />
                  <span className="text-xs text-[#F2CF73] whitespace-nowrap">{t.studio.after}</span>
                </div>
              )}
            </div>
          </div>

          {/* Control Panel */}
          <div className="space-y-6 rounded-2xl border border-[#E5B84B]/20 bg-[#1A0F30] p-6">
            {/* Presets */}
            <div>
              <h3 className="mb-3 text-sm font-semibold text-[#FAF5E9]">{t.studio.presets}</h3>
              <div className="flex flex-wrap gap-1.5">
                {PRESETS.map((p) => {
                  const active = adj.presetId === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => applyPreset(p.id)}
                      className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                        active
                          ? 'bg-[#E5B84B] text-[#140924]'
                          : 'bg-[#261645] text-[#C7BBD6] hover:bg-[#331F5B] hover:text-[#FAF5E9]'
                      }`}
                    >
                      {t.studio.presetNames[p.id]}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Sliders */}
            <div className="space-y-3.5 border-t border-[#E5B84B]/15 pt-5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-[#FAF5E9]">{t.studio.adjustments}</h3>
                <button
                  type="button"
                  onClick={handleReset}
                  className="flex items-center gap-1 text-xs text-[#C7BBD6] hover:text-[#F2CF73] cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  {t.studio.resetBtn}
                </button>
              </div>

              {sliders.map((s) => (
                <div key={s.key} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#C7BBD6]">{s.label}</span>
                    <span className="font-medium text-[#F2CF73] tabular-nums">
                      {adj[s.key]}
                      {s.unit}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={s.min}
                    max={s.max}
                    value={adj[s.key]}
                    onChange={(e) => updateSlider(s.key, Number(e.target.value))}
                    aria-label={s.label}
                    className="gold-slider w-full"
                  />
                </div>
              ))}
            </div>

            {/* Frame Style Selector */}
            <div className="border-t border-[#E5B84B]/15 pt-5">
              <h3 className="mb-3 text-sm font-semibold text-[#FAF5E9]">{t.studio.frames}</h3>
              <div className="flex flex-wrap gap-1.5">
                {FRAME_OPTIONS.map((f) => {
                  const active = frame === f;
                  return (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setFrame(f)}
                      className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                        active
                          ? 'bg-[#E5B84B] text-[#140924]'
                          : 'bg-[#261645] text-[#C7BBD6] hover:bg-[#331F5B] hover:text-[#FAF5E9]'
                      }`}
                    >
                      {t.studio.frameNames[f]}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Primary Save & Download Actions */}
            <div className="flex flex-wrap gap-3 border-t border-[#E5B84B]/15 pt-5">
              <button
                type="button"
                onClick={handleSave}
                className="gold-button flex flex-1 items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold whitespace-nowrap cursor-pointer"
              >
                <Save className="h-4 w-4" />
                {t.studio.saveChangesBtn}
              </button>
              <button
                type="button"
                onClick={handleDownload}
                disabled={downloading}
                className="flex flex-1 items-center justify-center gap-2 rounded-lg border border-[#E5B84B]/45 bg-transparent px-4 py-2.5 text-sm font-medium text-[#F2CF73] transition-colors hover:bg-[#E5B84B]/10 disabled:opacity-60 whitespace-nowrap cursor-pointer"
              >
                <Download className="h-4 w-4" />
                {t.studio.downloadBtn}
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
