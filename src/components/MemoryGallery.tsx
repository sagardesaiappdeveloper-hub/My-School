import { useMemo, useState } from 'react';
import { Calendar, Check, Heart, LayoutGrid, List, Pencil, Play, Search, SlidersHorizontal, Trash2, X } from 'lucide-react';
import type { Translations } from '../i18n';
import type { Language, MemoryCategory, MemoryItem } from '../types';
import { formatBytes } from '../utils/mediaOptimizer';
import { MemoryImage } from './MemoryImage';
import { VoiceInputButton } from './VoiceInputButton';

interface MemoryGalleryProps {
  memories: MemoryItem[];
  language: Language;
  t: Translations;
  loading?: boolean;
  isAdmin?: boolean;
  onAddClick?: () => void;
  onSelectMemory: (memory: MemoryItem) => void;
  onToggleFavorite: (id: string) => void;
  onEditMemory: (memory: MemoryItem) => void;
  onDeleteRequest: (memory: MemoryItem) => void;
  onOpenInStudio: (memory: MemoryItem) => void;
  onApproveMemory?: (id: string) => void;
  onRejectMemory?: (id: string) => void;
  onNotify?: (msg: string) => void;
}

const CATEGORIES: MemoryCategory[] = ['all', 'classroom', 'picnic', 'farewell', 'festivals', 'reunion'];

export function MemoryGallery({
  memories,
  language,
  t,
  loading = false,
  isAdmin = true,
  onAddClick,
  onSelectMemory,
  onToggleFavorite,
  onEditMemory,
  onDeleteRequest,
  onOpenInStudio,
  onApproveMemory,
  onRejectMemory,
  onNotify,
}: MemoryGalleryProps) {
  const [activeCategory, setActiveCategory] = useState<MemoryCategory>('all');
  const [mediaFilter, setMediaFilter] = useState<'all' | 'image' | 'video'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [viewMode, setViewMode] = useState<'grid' | 'timeline'>('grid');

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return memories.filter((item) => {
      if (!isAdmin && (item.approvalStatus || 'approved') !== 'approved') return false;
      if (activeCategory !== 'all' && item.category !== activeCategory) return false;
      const itemType = item.mediaType ?? 'image';
      if (mediaFilter !== 'all' && itemType !== mediaFilter) return false;
      if (favoritesOnly && !item.isFavorite) return false;
      if (!q) return true;
      const haystack = [
        item.title[language],
        item.title.en,
        item.story[language],
        item.location[language],
        item.year,
        ...item.friends,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [memories, isAdmin, activeCategory, mediaFilter, favoritesOnly, searchQuery, language]);

  const timelineGroups = useMemo(() => {
    const map = new Map<string, MemoryItem[]>();
    filtered.forEach((m) => {
      const yr = m.year || '—';
      const arr = map.get(yr) ?? [];
      arr.push(m);
      map.set(yr, arr);
    });
    return Array.from(map.entries()).sort((a, b) => b[0].localeCompare(a[0]));
  }, [filtered]);

  const hasActiveFilters =
    activeCategory !== 'all' || mediaFilter !== 'all' || favoritesOnly || searchQuery.trim().length > 0;

  return (
    <section id="gallery" className="mx-auto max-w-6xl px-5 py-20 md:px-8">
      <div className="mb-10 flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
        <div>
          <h2 className="font-display text-3xl font-semibold tracking-tight text-[#FAF5E9] md:text-4xl">
            {t.galleryTitle}
          </h2>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-[#C7BBD6] md:text-base">
            {t.gallerySubtitle}
          </p>
        </div>

        <div className="flex items-center gap-2 self-start rounded-lg bg-[#1A0F30] p-1 md:self-auto">
          <button
            type="button"
            onClick={() => setViewMode('grid')}
            className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              viewMode === 'grid'
                ? 'bg-[#E5B84B] text-[#140924]'
                : 'text-[#C7BBD6] hover:text-[#FAF5E9]'
            }`}
          >
            <LayoutGrid className="h-3.5 w-3.5" />
            {t.viewGrid}
          </button>
          <button
            type="button"
            onClick={() => setViewMode('timeline')}
            className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              viewMode === 'timeline'
                ? 'bg-[#E5B84B] text-[#140924]'
                : 'text-[#C7BBD6] hover:text-[#FAF5E9]'
            }`}
          >
            <List className="h-3.5 w-3.5" />
            {t.viewTimeline}
          </button>
        </div>
      </div>

      {/* Interactive Filter Toolbar */}
      <div className="mb-10 flex flex-col gap-4 border-y border-[#E5B84B]/20 py-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-1.5">
          {CATEGORIES.map((cat) => {
            const active = activeCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setActiveCategory(cat)}
                className={`rounded-md px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#E5B84B] text-[#140924]'
                    : 'bg-[#1A0F30] text-[#C7BBD6] hover:bg-[#281847] hover:text-[#FAF5E9]'
                }`}
              >
                {t.categories[cat]}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex min-w-[230px] flex-1 items-center rounded-lg border border-[#E5B84B]/20 bg-[#1A0F30] pr-1 transition-colors focus-within:border-[#E5B84B]/60 sm:flex-none">
            <Search className="pointer-events-none ml-3 h-4 w-4 shrink-0 text-[#9B8CB3]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t.searchPlaceholder}
              className="min-w-0 flex-1 bg-transparent py-2 pl-2 pr-1 text-xs text-[#FAF5E9] placeholder-[#9B8CB3] outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="p-1 text-[#9B8CB3] hover:text-[#FAF5E9] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
            <VoiceInputButton
              language={language}
              onResult={(text) => setSearchQuery(text)}
              onUnsupported={onNotify}
              className="p-1"
            />
          </div>

          <button
            type="button"
            onClick={() => setFavoritesOnly((prev) => !prev)}
            className={`flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              favoritesOnly
                ? 'border-[#E5B84B] bg-[#E5B84B]/15 text-[#F2CF73]'
                : 'border-[#E5B84B]/20 bg-[#1A0F30] text-[#C7BBD6] hover:border-[#E5B84B]/45 hover:text-[#FAF5E9]'
            }`}
          >
            <Heart className={`h-3.5 w-3.5 ${favoritesOnly ? 'fill-[#E5B84B] text-[#E5B84B]' : ''}`} />
            {t.favoritesOnly}
          </button>

          <div className="flex items-center gap-1 rounded-lg bg-[#1A0F30] p-1 border border-[#E5B84B]/15">
            {([
              { id: 'all', label: t.mediaAll },
              { id: 'image', label: t.mediaPhotos },
              { id: 'video', label: t.mediaVideos },
            ] as const).map((mf) => (
              <button
                key={mf.id}
                type="button"
                onClick={() => setMediaFilter(mf.id)}
                className={`rounded px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  mediaFilter === mf.id
                    ? 'bg-[#E5B84B] text-[#140924]'
                    : 'text-[#C7BBD6] hover:text-[#FAF5E9]'
                }`}
              >
                {mf.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Loading Skeleton or Empty State */}
      {loading ? (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="overflow-hidden rounded-2xl border border-[#E5B84B]/15 bg-[#1A0F30]"
            >
              <div className="aspect-[4/3] w-full bg-[#241540]" />
              <div className="space-y-3 p-5">
                <div className="h-3 w-28 rounded bg-[#2B1A4D]" />
                <div className="h-5 w-48 rounded bg-[#2B1A4D]" />
                <div className="h-3 w-full rounded bg-[#241540]" />
              </div>
            </div>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-[#E5B84B]/20 bg-[#1A0F30]/60 px-6 py-16 text-center">
          <p className="text-base text-[#C7BBD6]">
            {memories.length === 0
              ? language === 'mr'
                ? 'तुमच्या Google Drive मधील Magic Moment फोल्डरमध्ये अजून फोटो किंवा व्हिडिओ नाहीत.'
                : language === 'hi'
                  ? 'आपके Google Drive के Magic Moment फ़ोल्डर में अभी कोई फोटो या वीडियो नहीं है।'
                  : 'Your Magic Moment Google Drive folder is empty.'
              : t.allMemoriesEmpty}
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => {
                  setActiveCategory('all');
                  setMediaFilter('all');
                  setFavoritesOnly(false);
                  setSearchQuery('');
                }}
                className="rounded-lg border border-[#E5B84B]/40 px-4 py-2 text-xs font-medium text-[#F2CF73] transition-colors hover:bg-[#E5B84B]/10 cursor-pointer whitespace-nowrap"
              >
                {t.resetFilters}
              </button>
            )}
            {onAddClick && (
              <button
                type="button"
                onClick={onAddClick}
                className="gold-button rounded-lg px-5 py-2 text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                {t.addMemoryBtn}
              </button>
            )}
          </div>
        </div>
      ) : viewMode === 'grid' ? (
        /* Editorial Bento Grid */
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((item, idx) => {
            const isFeatured = idx === 0 && !hasActiveFilters && filtered.length >= 4;
            const frameClass =
              item.frame === 'gold'
                ? 'frame-gold p-2'
                : item.frame === 'royal'
                  ? 'frame-royal p-2.5'
                  : item.frame === 'antique'
                    ? 'frame-antique p-1'
                    : '';

            return (
              <article
                key={item.id}
                className={`group flex flex-col overflow-hidden rounded-2xl border border-[#E5B84B]/20 bg-[#1A0F30] transition-transform duration-200 hover:-translate-y-0.5 ${
                  isFeatured ? 'md:col-span-2' : ''
                }`}
              >
                <div
                  className={`relative cursor-pointer overflow-hidden bg-[#140924] ${frameClass} ${
                    isFeatured ? 'aspect-[16/9]' : 'aspect-[4/3]'
                  }`}
                  onClick={() => onSelectMemory(item)}
                >
                  <MemoryImage
                    src={item.imageSrc}
                    alt={item.title[language]}
                    adjustments={item.adjustments}
                    mediaType={item.mediaType}
                    rotation={item.rotation}
                    className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                  />
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#110920]/80 via-[#110920]/25 to-transparent" />
                </div>

                <div className="flex flex-1 flex-col p-5">
                  <div className="flex items-center gap-2 text-xs text-[#C7BBD6] tabular-nums">
                    <span>{item.year}</span>
                    <span aria-hidden="true">·</span>
                    <span>{t.categories[item.category]}</span>
                    {item.mediaType === 'video' && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#F2CF73]">{t.videoLabel}</span>
                      </>
                    )}
                    {item.compressedSize && item.compressedSize > 0 ? (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{formatBytes(item.compressedSize)}</span>
                      </>
                    ) : null}
                    {item.location[language] && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="truncate">{item.location[language]}</span>
                      </>
                    )}
                    {isAdmin && (item.approvalStatus || 'approved') !== 'approved' && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span
                          className={
                            item.approvalStatus === 'pending'
                              ? 'text-amber-300 font-medium'
                              : 'text-rose-300 font-medium'
                          }
                        >
                          {item.approvalStatus === 'pending'
                            ? t.approval.pendingLabel
                            : t.approval.rejectedLabel}
                        </span>
                      </>
                    )}
                  </div>

                  <h3
                    onClick={() => onSelectMemory(item)}
                    className="mt-2 cursor-pointer font-display text-xl font-semibold text-[#FAF5E9] transition-colors group-hover:text-[#F2CF73]"
                  >
                    {item.title[language]}
                  </h3>

                  <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-[#C7BBD6]">
                    {item.story[language]}
                  </p>

                  {item.friends.length > 0 && (
                    <p className="mt-3 text-xs text-[#9B8CB3] truncate">
                      {item.friends.join(', ')}
                    </p>
                  )}

                  <div className="mt-auto flex items-center justify-between border-t border-[#E5B84B]/15 pt-4 mt-4">
                    {item.mediaType === 'video' ? (
                      <button
                        type="button"
                        onClick={() => onSelectMemory(item)}
                        className="flex items-center gap-1.5 text-xs font-medium text-[#F2CF73] transition-colors hover:text-[#FAF5E9] cursor-pointer whitespace-nowrap"
                      >
                        <Play className="h-3.5 w-3.5" />
                        {t.playVideo}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onOpenInStudio(item)}
                        className="flex items-center gap-1.5 text-xs font-medium text-[#F2CF73] transition-colors hover:text-[#FAF5E9] cursor-pointer whitespace-nowrap"
                      >
                        <SlidersHorizontal className="h-3.5 w-3.5" />
                        {t.cardActions.refresh}
                      </button>
                    )}

                    <div className="flex items-center gap-1">
                      {isAdmin && (item.approvalStatus || 'approved') !== 'approved' && onApproveMemory && (
                        <button
                          type="button"
                          onClick={() => onApproveMemory(item.id)}
                          aria-label={t.approval.approveBtn}
                          title={t.approval.approveBtn}
                          className="rounded-md p-2 text-emerald-300 hover:bg-emerald-950/60 cursor-pointer"
                        >
                          <Check className="h-4 w-4" />
                        </button>
                      )}
                      {isAdmin && item.approvalStatus === 'pending' && onRejectMemory && (
                        <button
                          type="button"
                          onClick={() => onRejectMemory(item.id)}
                          aria-label={t.approval.rejectBtn}
                          title={t.approval.rejectBtn}
                          className="rounded-md p-2 text-rose-300 hover:bg-rose-950/60 cursor-pointer"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onToggleFavorite(item.id)}
                        aria-label={t.cardActions.favorite}
                        className="rounded-md p-2 text-[#C7BBD6] transition-colors hover:bg-[#2B1A4D] hover:text-[#F2CF73] cursor-pointer"
                      >
                        <Heart
                          className={`h-4 w-4 ${item.isFavorite ? 'fill-[#E5B84B] text-[#E5B84B]' : ''}`}
                        />
                      </button>
                      {isAdmin && (
                        <>
                          <button
                            type="button"
                            onClick={() => onEditMemory(item)}
                            aria-label={t.cardActions.edit}
                            className="rounded-md p-2 text-[#C7BBD6] transition-colors hover:bg-[#2B1A4D] hover:text-[#FAF5E9] cursor-pointer"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteRequest(item)}
                            aria-label={t.cardActions.delete}
                            className="rounded-md p-2 text-[#C7BBD6] transition-colors hover:bg-rose-950/60 hover:text-rose-300 cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        /* Editorial Timeline View */
        <div className="space-y-12">
          {timelineGroups.map(([year, items]) => (
            <div key={year} className="grid grid-cols-1 gap-6 border-b border-[#E5B84B]/15 pb-10 md:grid-cols-[140px_1fr]">
              <div className="flex items-baseline gap-2 md:block">
                <span className="font-display text-3xl font-semibold text-[#E5B84B] tabular-nums">
                  {year}
                </span>
                <p className="mt-1 flex items-center gap-1 text-xs text-[#9B8CB3] tabular-nums">
                  <Calendar className="h-3.5 w-3.5" />
                  {items.length}
                </p>
              </div>
              <div className="space-y-5">
                {items.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-col gap-5 rounded-xl border border-[#E5B84B]/20 bg-[#1A0F30] p-4 sm:flex-row sm:items-center"
                  >
                    <button
                      type="button"
                      onClick={() => onSelectMemory(item)}
                      className="aspect-[4/3] w-full shrink-0 overflow-hidden rounded-lg bg-[#140924] sm:w-44 cursor-pointer"
                    >
                      <MemoryImage
                        src={item.imageSrc}
                        alt={item.title[language]}
                        adjustments={item.adjustments}
                        mediaType={item.mediaType}
                        rotation={item.rotation}
                        className="h-full w-full object-cover"
                      />
                    </button>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 text-xs text-[#C7BBD6]">
                        <span>{t.categories[item.category]}</span>
                        {item.mediaType === 'video' && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-[#F2CF73]">{t.videoLabel}</span>
                          </>
                        )}
                        <span aria-hidden="true">·</span>
                        <span>{item.location[language]}</span>
                      </div>
                      <h3
                        onClick={() => onSelectMemory(item)}
                        className="mt-1 cursor-pointer font-display text-xl font-semibold text-[#FAF5E9] hover:text-[#F2CF73]"
                      >
                        {item.title[language]}
                      </h3>
                      <p className="mt-1.5 line-clamp-2 text-sm text-[#C7BBD6]">
                        {item.story[language]}
                      </p>
                      <div className="mt-3 flex flex-wrap items-center gap-4">
                        {item.mediaType === 'video' ? (
                          <button
                            type="button"
                            onClick={() => onSelectMemory(item)}
                            className="text-xs font-medium text-[#F2CF73] hover:text-[#FAF5E9] cursor-pointer whitespace-nowrap"
                          >
                            {t.playVideo}
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onOpenInStudio(item)}
                            className="text-xs font-medium text-[#F2CF73] hover:text-[#FAF5E9] cursor-pointer whitespace-nowrap"
                          >
                            {t.cardActions.refresh}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onToggleFavorite(item.id)}
                          className="text-xs text-[#C7BBD6] hover:text-[#F2CF73] cursor-pointer whitespace-nowrap"
                        >
                          {item.isFavorite ? '★ ' : '☆ '}
                          {t.cardActions.favorite}
                        </button>
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() => onEditMemory(item)}
                            className="text-xs text-[#C7BBD6] hover:text-[#FAF5E9] cursor-pointer whitespace-nowrap"
                          >
                            {t.cardActions.edit}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
