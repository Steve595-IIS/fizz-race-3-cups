import { useEffect, useState } from 'react';
import {
  CLUB_ASSETS,
  EXCITED_CHIBI_CROPS,
  resolveCharacterByEmoji,
} from '../game/characters.ts';
import type { CharacterId } from '../game/characters.ts';

const cropCache: Partial<Record<CharacterId, string>> = {};
let sheetLoadPromise: Promise<void> | null = null;

function ensureExcitedSpritesCropped(): Promise<void> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return Promise.resolve();
  }
  if (Object.keys(cropCache).length === 4) {
    return Promise.resolve();
  }
  if (sheetLoadPromise) {
    return sheetLoadPromise;
  }

  sheetLoadPromise = new Promise((resolve) => {
    const img = new Image();
    img.src = CLUB_ASSETS.chibiSheet;
    img.onload = () => {
      try {
        const outW = 360;
        const outH = 420;
        for (const id of ['sayori', 'natsuki', 'yuri', 'monika'] as const) {
          const box = EXCITED_CHIBI_CROPS[id];
          const canvas = document.createElement('canvas');
          canvas.width = outW;
          canvas.height = outH;
          const ctx = canvas.getContext('2d');
          if (!ctx) continue;

          const scale = Math.min((outW - 16) / box.sw, (outH - 16) / box.sh);
          const drawW = box.sw * scale;
          const drawH = box.sh * scale;
          const dx = (outW - drawW) / 2;
          const dy = outH - drawH - 4;
          ctx.drawImage(img, box.sx, box.sy, box.sw, box.sh, dx, dy, drawW, drawH);
          cropCache[id] = canvas.toDataURL('image/png');
        }
      } catch {
        // Fallback to normal sprite if canvas crop fails
      }
      resolve();
    };
    img.onerror = () => resolve();
  });

  return sheetLoadPromise;
}

interface StageCharacterSpriteProps {
  emoji: string;
  slotIndex?: number;
  jumpTrigger: number;
}

export function StageCharacterSprite({
  emoji,
  slotIndex,
  jumpTrigger,
}: StageCharacterSpriteProps) {
  const sprite = resolveCharacterByEmoji(emoji, slotIndex);
  const [excitedMapReady, setExcitedMapReady] = useState(
    () => Boolean(cropCache[sprite.id]),
  );
  const [isJumping, setIsJumping] = useState(false);

  useEffect(() => {
    let active = true;
    ensureExcitedSpritesCropped().then(() => {
      if (active && cropCache[sprite.id]) {
        setExcitedMapReady(true);
      }
    });
    return () => {
      active = false;
    };
  }, [sprite.id]);

  useEffect(() => {
    if (jumpTrigger <= 0) return;
    setIsJumping(true);
    const timer = setTimeout(() => {
      setIsJumping(false);
    }, 1050);
    return () => clearTimeout(timer);
  }, [jumpTrigger]);

  const excitedSrc = excitedMapReady ? cropCache[sprite.id] : undefined;
  const activeSrc = isJumping && excitedSrc ? excitedSrc : sprite.src;

  return (
    <div
      className="flex flex-col items-center justify-end pointer-events-none select-none"
      data-testid="stage-character"
      data-character-id={sprite.id}
      data-chibi-pose={isJumping ? 'excited' : 'normal'}
    >
      <img
        key={isJumping ? `jump-${jumpTrigger}` : 'idle'}
        src={activeSrc}
        alt={`${sprite.name} club mascot`}
        referrerPolicy="no-referrer"
        className={`h-[76px] w-[76px] sm:h-[84px] sm:w-[84px] object-contain object-bottom drop-shadow-sm ${
          isJumping ? 'animate-chibi-jump-twice' : ''
        }`}
      />
    </div>
  );
}
