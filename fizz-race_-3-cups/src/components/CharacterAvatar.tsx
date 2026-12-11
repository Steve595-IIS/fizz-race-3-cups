import { useState } from 'react';
import { resolveCharacterByEmoji } from '../game/characters.ts';

type AvatarSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

const SIZE_CLASSES: Record<AvatarSize, string> = {
  xs: 'h-5 w-5',
  sm: 'h-7 w-7',
  md: 'h-9 w-9',
  lg: 'h-12 w-12',
  xl: 'h-14 w-14',
};

interface CharacterAvatarProps {
  emoji: string;
  slotIndex?: number;
  size?: AvatarSize;
  alt?: string;
  decorative?: boolean;
  className?: string;
}

export function CharacterAvatar({
  emoji,
  slotIndex,
  size = 'md',
  alt,
  decorative = true,
  className = '',
}: CharacterAvatarProps) {
  const [failed, setFailed] = useState(false);
  const sprite = resolveCharacterByEmoji(emoji, slotIndex);
  const sizeClass = SIZE_CLASSES[size];

  if (failed) {
    return (
      <span
        aria-hidden={decorative}
        className={`inline-flex ${sizeClass} shrink-0 items-center justify-center rounded-full text-xs font-bold text-white ${className}`}
        style={{ backgroundColor: sprite.accentColor }}
      >
        {sprite.name.slice(0, 1)}
      </span>
    );
  }

  return (
    <img
      src={sprite.src}
      alt={decorative ? '' : alt ?? sprite.name}
      aria-hidden={decorative}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`${sizeClass} shrink-0 object-contain drop-shadow-xs select-none ${className}`}
    />
  );
}
