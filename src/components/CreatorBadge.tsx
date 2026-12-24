import { useState } from 'react';

interface CreatorBadgeProps {
  /** Compact fits tightly in headers/drawers; regular fits Hero, Login, and Footer */
  size?: 'xs' | 'sm' | 'md';
  photoUrl?: string | null;
}

const CREATOR_PHOTO_URL = '/assets/sagar-avatar.png';

export function CreatorBadge({ size = 'sm', photoUrl }: CreatorBadgeProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const resolvedUrl = (!imgFailed && (photoUrl || CREATOR_PHOTO_URL)) || '';

  const avatarClass =
    size === 'xs'
      ? 'h-5 w-5 text-[9px]'
      : size === 'md'
        ? 'h-9 w-9 text-xs'
        : 'h-7 w-7 text-[10px]';

  const labelClass =
    size === 'xs'
      ? 'text-[10px]'
      : size === 'md'
        ? 'text-xs'
        : 'text-[11px]';

  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E5B84B]/35 bg-[#1A0F30]/90 py-0.5 pl-0.5 pr-2.5 text-[#F7E19C] whitespace-nowrap shrink-0">
      {resolvedUrl ? (
        <img
          src={resolvedUrl}
          alt="SagarA"
          onError={() => setImgFailed(true)}
          className={`${avatarClass} rounded-full object-cover object-top ring-1 ring-[#E5B84B]/70`}
        />
      ) : (
        <span
          aria-hidden="true"
          className={`${avatarClass} flex items-center justify-center rounded-full bg-gradient-to-br from-[#F2CF73] to-[#C8962E] font-bold text-[#140924] ring-1 ring-[#F7E19C]/70`}
        >
          SA
        </span>
      )}
      <span className={`${labelClass} font-medium tracking-tight text-[#F7E19C]/95`}>
        App by SagarA
      </span>
    </span>
  );
}
