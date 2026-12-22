import { useState } from 'react';
import { ImageOff, Play } from 'lucide-react';
import type { MediaType, PhotoAdjustments } from '../types';
import { buildCssFilter } from '../utils/imageExport';
import { isSafeMediaUrl } from '../utils/security';

interface MemoryImageProps {
  src: string;
  alt: string;
  className?: string;
  adjustments?: PhotoAdjustments;
  showVignette?: boolean;
  mediaType?: MediaType;
  rotation?: number;
}

export function MemoryImage({
  src,
  alt,
  className = 'w-full h-full object-cover',
  adjustments,
  showVignette = true,
  mediaType = 'image',
  rotation = 0,
}: MemoryImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed || !src || !isSafeMediaUrl(src)) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-[#2B1A4D] via-[#1A0F30] to-[#110920] p-6 text-center text-[#C7BBD6]">
        <ImageOff className="h-7 w-7 text-[#E5B84B]/80" />
        <span className="text-xs font-medium">{alt}</span>
      </div>
    );
  }

  const normalizedRot = ((rotation % 360) + 360) % 360;
  const isQuarterTurn = normalizedRot === 90 || normalizedRot === 270;
  const rotateStyle = isQuarterTurn
    ? {
        width: '100cqh',
        height: '100cqw',
        transform: `rotate(${normalizedRot}deg)`,
        flexShrink: 0,
      }
    : normalizedRot !== 0
      ? { transform: `rotate(${normalizedRot}deg)` }
      : undefined;
  const rotatedClass = isQuarterTurn
    ? className.replace('object-cover', 'object-contain').replace('w-full', '').replace('h-full', '')
    : className;

  if (mediaType === 'video') {
    const isDirectVideoBlob = src.startsWith('blob:') || src.startsWith('data:');
    return (
      <div
        className="relative flex h-full w-full items-center justify-center overflow-hidden bg-[#110920]"
        style={isQuarterTurn ? { containerType: 'size' } : undefined}
      >
        {isDirectVideoBlob ? (
          <video
            src={src}
            muted
            playsInline
            preload="metadata"
            onError={() => setFailed(true)}
            className={rotatedClass}
            style={rotateStyle}
          />
        ) : (
          <img
            src={src}
            alt={alt}
            referrerPolicy="no-referrer"
            onError={() => setFailed(true)}
            className={rotatedClass}
            style={rotateStyle}
            loading="lazy"
          />
        )}
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-[#110920]/25">
          <div className="flex h-12 w-12 items-center justify-center rounded-full border border-[#E5B84B]/70 bg-[#140924]/75 text-[#F2CF73]">
            <Play className="h-5 w-5 fill-[#F2CF73] ml-0.5" />
          </div>
        </div>
      </div>
    );
  }

  const filterStyle = adjustments ? buildCssFilter(adjustments) : undefined;
  const vignetteStrength = showVignette && adjustments ? adjustments.vignette / 100 : 0;

  return (
    <div
      className="relative flex h-full w-full items-center justify-center overflow-hidden bg-[#110920]"
      style={isQuarterTurn ? { containerType: 'size' } : undefined}
    >
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={rotatedClass}
        style={{
          ...(filterStyle ? { filter: filterStyle } : {}),
          ...(rotateStyle ?? {}),
        }}
        loading="lazy"
      />
      {vignetteStrength > 0.01 && (
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background: `radial-gradient(circle, rgba(17,9,32,0) 42%, rgba(17,9,32,${Math.min(0.85, vignetteStrength)}) 100%)`,
          }}
        />
      )}
    </div>
  );
}
