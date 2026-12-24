import { useEffect, useRef, useState, type DragEvent, type FormEvent } from 'react';
import { Film, ImagePlus, Loader2, Plus, RotateCw, Trash2, X } from 'lucide-react';
import type { Translations } from '../i18n';
import {
  DEFAULT_ADJUSTMENTS,
  type Language,
  type MediaType,
  type MemoryCategory,
  type MemoryItem,
} from '../types';
import { detectImageRotationFromBlob } from '../utils/autoOrient';
import {
  formatBytes,
  getSavingsPercent,
  optimizeImageFile,
  optimizeVideoFile,
} from '../utils/mediaOptimizer';
import { sanitizeFileName, validateUploadFile } from '../utils/security';
import { VoiceInputButton } from './VoiceInputButton';

export interface UploadQueuePayload {
  memory: MemoryItem;
  blob: Blob;
  fileName: string;
  mimeType: string;
}

interface MemoryFormModalProps {
  language: Language;
  t: Translations;
  initialMemory?: MemoryItem | null;
  onUploadBatch: (
    items: UploadQueuePayload[],
    onProgress: (completed: number, total: number, currentTitle: string) => void
  ) => Promise<void>;
  onUpdateMetadata: (memory: MemoryItem) => Promise<void>;
  onClose: () => void;
  onNotify?: (msg: string) => void;
  autoStraighten?: boolean;
}

interface PendingMediaItem {
  id: string;
  rawFile: File;
  blob: Blob;
  previewUrl: string;
  mediaType: MediaType;
  mimeType: string;
  title: string;
  fileName: string;
  originalSize: number;
  compressedSize: number;
  rotation: number;
  processing: boolean;
  progress: number;
}

const SELECTABLE_CATEGORIES: Array<Exclude<MemoryCategory, 'all'>> = [
  'classroom',
  'picnic',
  'farewell',
  'festivals',
  'reunion',
];

function cleanFileTitle(name: string): string {
  return name
    .replace(/\.[^/.]+$/, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function MemoryFormModal({
  language,
  t,
  initialMemory,
  onUploadBatch,
  onUpdateMetadata,
  onClose,
  onNotify,
  autoStraighten = true,
}: MemoryFormModalProps) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const isEditing = Boolean(initialMemory);

  const [queue, setQueue] = useState<PendingMediaItem[]>([]);
  const createdUrlsRef = useRef<Set<string>>(new Set());

  const [titleText, setTitleText] = useState(initialMemory?.title[language] ?? '');
  const [year, setYear] = useState(initialMemory?.year ?? String(new Date().getFullYear()));
  const [category, setCategory] = useState<Exclude<MemoryCategory, 'all'>>(
    initialMemory?.category ?? 'classroom'
  );
  const [locationText, setLocationText] = useState(initialMemory?.location[language] ?? '');
  const [friendsText, setFriendsText] = useState(initialMemory?.friends.join(', ') ?? '');
  const [storyText, setStoryText] = useState(initialMemory?.story[language] ?? '');
  const [dragActive, setDragActive] = useState(false);
  const [error, setError] = useState('');
  const [warning, setWarning] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadStatus, setUploadStatus] = useState<{ done: number; total: number; label: string } | null>(null);

  useEffect(() => {
    return () => {
      createdUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    };
  }, []);

  const optimizingCount = queue.filter((q) => q.processing).length;
  const totalOrigBytes = queue.reduce((sum, q) => sum + q.originalSize, 0);
  const totalCompBytes = queue.reduce((sum, q) => sum + q.compressedSize, 0);
  const totalSavedPct = getSavingsPercent(totalOrigBytes, totalCompBytes);

  const optimizeSingle = async (item: PendingMediaItem, rotation: number) => {
    setQueue((prev) =>
      prev.map((q) => (q.id === item.id ? { ...q, processing: true, rotation, progress: 0 } : q))
    );
    try {
      const result =
        item.mediaType === 'video'
          ? await optimizeVideoFile(item.rawFile, rotation, (pct) => {
              setQueue((prev) =>
                prev.map((q) => (q.id === item.id ? { ...q, progress: pct } : q))
              );
            })
          : await optimizeImageFile(item.rawFile, item.rawFile.name, rotation, 1600);

      createdUrlsRef.current.add(result.previewUrl);

      setQueue((prev) =>
        prev.map((q) =>
          q.id === item.id
            ? {
                ...q,
                blob: result.blob,
                previewUrl: result.previewUrl,
                mimeType: result.mimeType,
                fileName: result.fileName,
                originalSize: result.originalSize,
                compressedSize: result.compressedSize,
                processing: false,
                progress: 100,
              }
            : q
        )
      );
      return result;
    } catch {
      setQueue((prev) =>
        prev.map((q) => (q.id === item.id ? { ...q, processing: false, progress: 100 } : q))
      );
      return null;
    }
  };

  const ingestFiles = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList);
    if (files.length === 0) return;

    const added: PendingMediaItem[] = [];
    let skipped = 0;

    files.forEach((file, idx) => {
      const check = validateUploadFile(file);
      if (!check.ok || !check.mediaType) {
        skipped += 1;
        return;
      }
      const isVideo = check.mediaType === 'video';
      const safeName = sanitizeFileName(file.name);
      const tempUrl = URL.createObjectURL(file);
      createdUrlsRef.current.add(tempUrl);
      added.push({
        id: `pending-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 7)}`,
        rawFile: file,
        blob: file,
        previewUrl: tempUrl,
        mediaType: check.mediaType,
        mimeType: file.type.toLowerCase(),
        title: cleanFileTitle(safeName) || (isVideo ? t.videoLabel : 'Magic Moment'),
        fileName: safeName,
        originalSize: file.size,
        compressedSize: file.size,
        rotation: 0,
        processing: true,
        progress: 0,
      });
    });

    if (added.length > 0) {
      setQueue((prev) => [...prev, ...added]);
      setError('');
      // Process sequentially so browser stays smooth and never freezes on huge batches
      let autoRotatedCount = 0;
      for (const item of added) {
        const result = await optimizeSingle(item, 0);
        if (autoStraighten && item.mediaType === 'image' && result?.blob) {
          const detected = await detectImageRotationFromBlob(result.blob);
          if (detected !== 0) {
            await optimizeSingle(item, detected);
            autoRotatedCount += 1;
          }
        }
      }
      if (autoRotatedCount > 0) {
        onNotify?.(
          language === 'mr'
            ? `${autoRotatedCount} आडवे फोटो आपोआप सरळ केले गेले!`
            : language === 'hi'
              ? `${autoRotatedCount} टेढ़े फोटो अपने आप सीधे किए गए!`
              : `${autoRotatedCount} sideways photo(s) automatically straightened.`
        );
      }
    }
    setWarning(skipped > 0 ? t.uploadModal.unsupportedSkipped : '');
  };

  const handleRotateItem = async (item: PendingMediaItem) => {
    if (item.processing) return;
    const nextRot = (item.rotation + 90) % 360;
    await optimizeSingle(item, nextRot);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragActive(false);
    if (!isEditing && e.dataTransfer.files?.length) {
      void ingestFiles(e.dataTransfer.files);
    }
  };

  const removeFromQueue = (id: string) => {
    setQueue((prev) => prev.filter((item) => item.id !== id));
  };

  const clearQueue = () => {
    setQueue([]);
  };

  const updateItemTitle = (id: string, nextTitle: string) => {
    setQueue((prev) => prev.map((item) => (item.id === id ? { ...item, title: nextTitle } : item)));
  };

  const photoCount = queue.filter((q) => q.mediaType === 'image').length;
  const videoCount = queue.filter((q) => q.mediaType === 'video').length;

  const autoOptLabel =
    language === 'mr'
      ? 'आपोआप सरळ + साईझ कमी होत आहे...'
      : language === 'hi'
        ? 'अपने-आप सीधा व कम साईज़ हो रहा है...'
        : 'Auto-orienting & compressing...';

  const rotateLabel =
    language === 'mr' ? '90° फिरवा' : language === 'hi' ? '90° घुमाएँ' : 'Rotate 90°';

  const driveUploadLabel =
    language === 'mr'
      ? 'Google Drive वर अपलोड होत आहे'
      : language === 'hi'
        ? 'Google Drive पर अपलोड हो रहा है'
        : 'Uploading to Google Drive';

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const friends = friendsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const trimmedStory = storyText.trim();
    const trimmedLoc = locationText.trim();
    const cleanYear = year.trim() || String(new Date().getFullYear());

    if (isEditing && initialMemory) {
      if (!titleText.trim()) {
        setError(t.uploadModal.validationTitle);
        return;
      }
      setUploading(true);
      await onUpdateMetadata({
        ...initialMemory,
        title: { ...initialMemory.title, [language]: titleText.trim() },
        story: { ...initialMemory.story, [language]: trimmedStory },
        location: { ...initialMemory.location, [language]: trimmedLoc },
        year: cleanYear,
        category,
        friends,
      });
      setUploading(false);
      return;
    }

    if (queue.length === 0) {
      setError(t.uploadModal.validationImage);
      return;
    }

    if (optimizingCount > 0) return;

    const baseTitle = titleText.trim();
    if (queue.length === 1 && !baseTitle && !queue[0].title.trim()) {
      setError(t.uploadModal.validationTitle);
      return;
    }

    setUploading(true);
    const now = Date.now();
    const payloads: UploadQueuePayload[] = queue.map((item, idx) => {
      const resolvedTitle =
        queue.length === 1
          ? baseTitle || item.title.trim()
          : item.title.trim() || (baseTitle ? `${baseTitle} ${idx + 1}` : cleanFileTitle(item.fileName));
      const finalTitle = resolvedTitle || 'Magic Moment';
      return {
        blob: item.blob,
        fileName: item.fileName,
        mimeType: item.mimeType,
        memory: {
          id: `pending-${now}-${idx}`,
          title: { mr: finalTitle, hi: finalTitle, en: finalTitle },
          story: { mr: trimmedStory, hi: trimmedStory, en: trimmedStory },
          location: { mr: trimmedLoc, hi: trimmedLoc, en: trimmedLoc },
          year: cleanYear,
          category,
          friends,
          imageSrc: item.previewUrl,
          mediaType: item.mediaType,
          mimeType: item.mimeType,
          fileName: item.fileName,
          originalSize: item.originalSize,
          compressedSize: item.compressedSize,
          // Rotation is already baked into the uploaded pixels by optimizeImageFile/optimizeVideoFile
          rotation: 0,
          isFavorite: false,
          frame: 'none',
          adjustments: { ...DEFAULT_ADJUSTMENTS },
          createdAt: now - idx,
          isCustom: true,
        },
      };
    });

    try {
      await onUploadBatch(payloads, (done, total, label) => {
        setUploadStatus({ done, total, label });
      });
    } catch (err: unknown) {
      const detail = err instanceof Error && err.message ? ` (${err.message})` : '';
      setError(
        language === 'mr'
          ? `Google Drive वर अपलोड करताना अडचण आली.${detail}`
          : language === 'hi'
            ? `Google Drive पर अपलोड करने में समस्या आई।${detail}`
            : `Upload to Google Drive failed.${detail}`
      );
    } finally {
      setUploading(false);
      setUploadStatus(null);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isEditing ? t.uploadModal.editTitle : t.uploadModal.addTitle}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#090412]/80 p-4 backdrop-blur-sm"
    >
      <div className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-[#E5B84B]/30 bg-[#1A0F30] p-6 md:p-7">
        <div className="mb-6 flex items-center justify-between border-b border-[#E5B84B]/15 pb-4">
          <h3 className="font-display text-2xl font-semibold text-[#FAF5E9]">
            {isEditing ? t.uploadModal.editTitle : t.uploadModal.addTitle}
          </h3>
          <button
            type="button"
            disabled={uploading}
            onClick={onClose}
            aria-label={t.uploadModal.cancelBtn}
            className="rounded-lg p-2 text-[#C7BBD6] hover:bg-[#2B1A4D] hover:text-[#FAF5E9] disabled:opacity-50 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          {!isEditing && (
            <>
              <input
                ref={fileRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif,image/heic,image/heif,video/mp4,video/webm,video/quicktime,video/ogg"
                multiple
                onChange={(e) => {
                  if (e.target.files?.length) {
                    void ingestFiles(e.target.files);
                    e.target.value = '';
                  }
                }}
                className="sr-only"
              />

              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragActive(true);
                }}
                onDragLeave={() => setDragActive(false)}
                onDrop={handleDrop}
                className={`rounded-xl border border-dashed p-5 text-center transition-colors ${
                  dragActive
                    ? 'border-[#E5B84B] bg-[#E5B84B]/10'
                    : 'border-[#E5B84B]/35 bg-[#140924]'
                }`}
              >
                {queue.length === 0 ? (
                  <div className="py-5">
                    <div className="mx-auto flex w-fit items-center gap-2 text-[#E5B84B]">
                      <ImagePlus className="h-8 w-8" />
                      <Film className="h-7 w-7" />
                    </div>
                    <p className="mt-3 text-sm font-medium text-[#FAF5E9]">{t.uploadModal.dropHint}</p>
                    <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-[#9B8CB3]">
                      {language === 'mr'
                        ? 'फोटो व व्हिडिओ आपोआप सरळ व कमी साईझमध्ये होऊन तुमच्या Google Drive वर जतन होतील.'
                        : language === 'hi'
                          ? 'फोटो और वीडियो अपने-आप सीधे व कम साईज़ होकर आपके Google Drive पर सेव होंगे।'
                          : 'Photos & videos are auto-oriented upright, compressed lighter, and saved to your Google Drive.'}
                    </p>
                    <button
                      type="button"
                      onClick={() => fileRef.current?.click()}
                      className="mt-4 rounded-lg border border-[#E5B84B]/55 px-4 py-2 text-xs font-semibold text-[#F2CF73] hover:bg-[#E5B84B]/10 cursor-pointer whitespace-nowrap"
                    >
                      {t.uploadModal.chooseFile}
                    </button>
                  </div>
                ) : (
                  <div className="space-y-4 text-left">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5B84B]/15 pb-3">
                      <div>
                        <p className="text-sm font-semibold text-[#F2CF73] tabular-nums">
                          {t.uploadModal.selectedSummary(photoCount, videoCount)}
                          {totalOrigBytes > 0 && optimizingCount === 0 && (
                            <span className="ml-2 text-xs font-normal text-[#C7BBD6]">
                              ({formatBytes(totalOrigBytes)} → {formatBytes(totalCompBytes)}
                              {totalSavedPct > 0 ? ` · -${totalSavedPct}%` : ''})
                            </span>
                          )}
                        </p>
                        <p className="text-xs text-[#9B8CB3]">
                          {optimizingCount > 0 ? autoOptLabel : t.uploadModal.batchTitleHint}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={uploading}
                          onClick={() => fileRef.current?.click()}
                          className="flex items-center gap-1 rounded-md border border-[#E5B84B]/45 px-3 py-1.5 text-xs font-medium text-[#F2CF73] hover:bg-[#E5B84B]/10 disabled:opacity-50 cursor-pointer whitespace-nowrap"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          {t.uploadModal.addMoreFiles}
                        </button>
                        <button
                          type="button"
                          disabled={uploading}
                          onClick={clearQueue}
                          className="rounded-md px-2.5 py-1.5 text-xs text-[#C7BBD6] hover:bg-rose-950/60 hover:text-rose-300 disabled:opacity-50 cursor-pointer whitespace-nowrap"
                        >
                          {t.uploadModal.clearAll}
                        </button>
                      </div>
                    </div>

                    <div className="grid max-h-64 grid-cols-1 gap-3 overflow-y-auto pr-1 sm:grid-cols-2">
                      {queue.map((item) => {
                        const savedPct = getSavingsPercent(item.originalSize, item.compressedSize);
                        return (
                          <div
                            key={item.id}
                            className="flex items-center gap-3 rounded-lg border border-[#E5B84B]/20 bg-[#1A0F30] p-2.5"
                          >
                            <div className="relative h-14 w-20 shrink-0 overflow-hidden rounded bg-[#110920]">
                              {item.mediaType === 'video' ? (
                                <>
                                  <video
                                    src={item.previewUrl}
                                    muted
                                    playsInline
                                    preload="metadata"
                                    className="h-full w-full object-cover"
                                  />
                                  <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-[#110920]/40">
                                    <Film className="h-4 w-4 text-[#F2CF73]" />
                                  </div>
                                </>
                              ) : (
                                <img
                                  src={item.previewUrl}
                                  alt={item.title}
                                  className="h-full w-full object-cover"
                                />
                              )}
                              {item.processing && (
                                <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#110920]/75 text-[#F2CF73]">
                                  <Loader2 className="h-4 w-4 animate-spin" />
                                  {item.mediaType === 'video' && item.progress > 0 && (
                                    <span className="mt-0.5 text-[10px] tabular-nums">{item.progress}%</span>
                                  )}
                                </div>
                              )}
                            </div>

                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1 rounded border border-[#E5B84B]/20 bg-[#140924] pr-1 focus-within:border-[#E5B84B]">
                                <input
                                  type="text"
                                  value={item.title}
                                  disabled={uploading}
                                  onChange={(e) => updateItemTitle(item.id, e.target.value)}
                                  aria-label={t.uploadModal.titleLabel}
                                  className="min-w-0 flex-1 bg-transparent px-2 py-1 text-xs text-[#FAF5E9] outline-none"
                                />
                                <VoiceInputButton
                                  language={language}
                                  disabled={uploading}
                                  onResult={(text) => updateItemTitle(item.id, item.title ? `${item.title} ${text}` : text)}
                                  onUnsupported={onNotify}
                                  className="p-1"
                                />
                              </div>
                              <p className="mt-1 text-[11px] text-[#9B8CB3] tabular-nums truncate">
                                {item.processing
                                  ? autoOptLabel
                                  : `${formatBytes(item.originalSize)} → ${formatBytes(item.compressedSize)}${savedPct > 0 ? ` (-${savedPct}%)` : ''}`}
                              </p>
                            </div>

                            <div className="flex shrink-0 flex-col gap-1">
                              <button
                                type="button"
                                disabled={item.processing || uploading}
                                onClick={() => void handleRotateItem(item)}
                                title={rotateLabel}
                                aria-label={rotateLabel}
                                className="rounded p-1.5 text-[#F2CF73] hover:bg-[#2B1A4D] disabled:opacity-40 cursor-pointer"
                              >
                                <RotateCw className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={uploading}
                                onClick={() => removeFromQueue(item.id)}
                                aria-label={t.cardActions.delete}
                                className="rounded p-1.5 text-[#9B8CB3] hover:bg-rose-950/60 hover:text-rose-300 disabled:opacity-40 cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </>
          )}

          {warning && <p className="text-xs text-[#F2CF73]">{warning}</p>}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {(isEditing || queue.length <= 1) && (
              <div className="sm:col-span-2">
                <label htmlFor="mem-title" className="mb-1 block text-xs text-[#C7BBD6]">
                  {t.uploadModal.titleLabel}
                </label>
                <div className="flex items-center gap-1.5 rounded-lg border border-[#E5B84B]/25 bg-[#140924] pr-1.5 focus-within:border-[#E5B84B]">
                  <input
                    id="mem-title"
                    type="text"
                    value={titleText}
                    onChange={(e) => setTitleText(e.target.value)}
                    placeholder={t.uploadModal.titlePlaceholder}
                    className="min-w-0 flex-1 bg-transparent px-3.5 py-2.5 text-sm text-[#FAF5E9] placeholder-[#9B8CB3] outline-none"
                  />
                  <VoiceInputButton
                    language={language}
                    onResult={(text) => setTitleText((prev) => (prev ? `${prev} ${text}` : text))}
                    onUnsupported={onNotify}
                  />
                </div>
              </div>
            )}

            <div>
              <label htmlFor="mem-year" className="mb-1 block text-xs text-[#C7BBD6]">
                {t.uploadModal.yearLabel}
              </label>
              <div className="flex items-center gap-1.5 rounded-lg border border-[#E5B84B]/25 bg-[#140924] pr-1.5 focus-within:border-[#E5B84B]">
                <input
                  id="mem-year"
                  type="text"
                  value={year}
                  onChange={(e) => setYear(e.target.value)}
                  className="min-w-0 flex-1 bg-transparent px-3.5 py-2.5 text-sm text-[#FAF5E9] tabular-nums outline-none"
                />
                <VoiceInputButton
                  language={language}
                  digitsOnly
                  onResult={(text) => setYear(text.slice(0, 4))}
                  onUnsupported={onNotify}
                />
              </div>
            </div>

            <div>
              <label htmlFor="mem-category" className="mb-1 block text-xs text-[#C7BBD6]">
                {t.uploadModal.categoryLabel}
              </label>
              <select
                id="mem-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as Exclude<MemoryCategory, 'all'>)}
                className="w-full rounded-lg border border-[#E5B84B]/25 bg-[#140924] px-3.5 py-2.5 text-sm text-[#FAF5E9] outline-none focus:border-[#E5B84B]"
              >
                {SELECTABLE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {t.categories[cat]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="mem-location" className="mb-1 block text-xs text-[#C7BBD6]">
                {t.uploadModal.locationLabel}
              </label>
              <div className="flex items-center gap-1.5 rounded-lg border border-[#E5B84B]/25 bg-[#140924] pr-1.5 focus-within:border-[#E5B84B]">
                <input
                  id="mem-location"
                  type="text"
                  value={locationText}
                  onChange={(e) => setLocationText(e.target.value)}
                  placeholder={t.uploadModal.locationPlaceholder}
                  className="min-w-0 flex-1 bg-transparent px-3.5 py-2.5 text-sm text-[#FAF5E9] placeholder-[#9B8CB3] outline-none"
                />
                <VoiceInputButton
                  language={language}
                  onResult={(text) => setLocationText((prev) => (prev ? `${prev} ${text}` : text))}
                  onUnsupported={onNotify}
                />
              </div>
            </div>

            <div>
              <label htmlFor="mem-friends" className="mb-1 block text-xs text-[#C7BBD6]">
                {t.uploadModal.friendsLabel}
              </label>
              <div className="flex items-center gap-1.5 rounded-lg border border-[#E5B84B]/25 bg-[#140924] pr-1.5 focus-within:border-[#E5B84B]">
                <input
                  id="mem-friends"
                  type="text"
                  value={friendsText}
                  onChange={(e) => setFriendsText(e.target.value)}
                  placeholder={t.uploadModal.friendsPlaceholder}
                  className="min-w-0 flex-1 bg-transparent px-3.5 py-2.5 text-sm text-[#FAF5E9] placeholder-[#9B8CB3] outline-none"
                />
                <VoiceInputButton
                  language={language}
                  onResult={(text) => setFriendsText((prev) => (prev ? `${prev}, ${text}` : text))}
                  onUnsupported={onNotify}
                />
              </div>
            </div>

            <div className="sm:col-span-2">
              <div className="mb-1 flex items-center justify-between">
                <label htmlFor="mem-story" className="block text-xs text-[#C7BBD6]">
                  {t.uploadModal.storyLabel}
                </label>
                <VoiceInputButton
                  language={language}
                  onResult={(text) => setStoryText((prev) => (prev ? `${prev} ${text}` : text))}
                  onUnsupported={onNotify}
                />
              </div>
              <textarea
                id="mem-story"
                rows={3}
                value={storyText}
                onChange={(e) => setStoryText(e.target.value)}
                placeholder={t.uploadModal.storyPlaceholder}
                className="w-full resize-none rounded-lg border border-[#E5B84B]/25 bg-[#140924] px-3.5 py-2.5 text-sm text-[#FAF5E9] placeholder-[#9B8CB3] outline-none focus:border-[#E5B84B]"
              />
            </div>
          </div>

          {uploadStatus && (
            <div className="space-y-1.5 rounded-lg border border-[#E5B84B]/25 bg-[#140924] p-3">
              <div className="flex items-center justify-between text-xs text-[#F2CF73] tabular-nums">
                <span className="truncate">{driveUploadLabel}: {uploadStatus.label}</span>
                <span>{uploadStatus.done} / {uploadStatus.total}</span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#2B1A4D]">
                <div
                  className="h-full bg-[#E5B84B] transition-all duration-200"
                  style={{ width: `${Math.round((uploadStatus.done / Math.max(1, uploadStatus.total)) * 100)}%` }}
                />
              </div>
            </div>
          )}

          {error && <p className="text-xs text-rose-300">{error}</p>}

          <div className="flex items-center justify-end gap-3 border-t border-[#E5B84B]/15 pt-5">
            <button
              type="button"
              disabled={uploading}
              onClick={onClose}
              className="rounded-lg border border-[#E5B84B]/25 px-4 py-2 text-sm text-[#C7BBD6] hover:bg-[#2B1A4D] hover:text-[#FAF5E9] disabled:opacity-50 cursor-pointer whitespace-nowrap"
            >
              {t.uploadModal.cancelBtn}
            </button>
            <button
              type="submit"
              disabled={uploading || optimizingCount > 0}
              className="gold-button flex items-center gap-2 rounded-lg px-5 py-2 text-sm font-semibold disabled:opacity-60 cursor-pointer whitespace-nowrap"
            >
              {(uploading || optimizingCount > 0) && <Loader2 className="h-4 w-4 animate-spin" />}
              {uploading
                ? t.uploadModal.savingBtn
                : optimizingCount > 0
                  ? autoOptLabel
                  : !isEditing && queue.length > 1
                    ? t.uploadModal.saveBatchBtn(queue.length)
                    : t.uploadModal.saveBtn}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
