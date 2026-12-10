import { useEffect, useState } from 'react';
import { CLUB_ASSETS } from '../game/characters.ts';

// Exact dot-center crop coordinates measured from /assets/aistudio/image_841836bc.png (1920x1080)
// so both horizontal and vertical repeat edges slice right through dot centers seamlessly.
const CROP_X = 193;
const CROP_Y = 73;
const CROP_W = 1542; // 5 horizontal periods (~308.4px each)
const CROP_H = 929;  // 3 vertical periods (~309.6px each)

export function MenuBackground() {
  const [tileUrl, setTileUrl] = useState<string>(CLUB_ASSETS.menuBg);

  useEffect(() => {
    let cancelled = false;
    const img = new Image();
    img.src = CLUB_ASSETS.menuBg;
    img.onload = () => {
      if (cancelled) return;
      try {
        const canvas = document.createElement('canvas');
        canvas.width = CROP_W;
        canvas.height = CROP_H;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.drawImage(img, CROP_X, CROP_Y, CROP_W, CROP_H, 0, 0, CROP_W, CROP_H);
        const url = canvas.toDataURL('image/png');
        if (!cancelled) setTileUrl(url);
      } catch {
        // Fallback to direct image URL if canvas export fails
      }
    };
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      data-testid="menu-bg-scroll"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
    >
      <div
        className="ddlc-menu-scroll"
        style={{ backgroundImage: `url(${tileUrl})` }}
      />
      <div className="absolute inset-0 bg-[#fff0f6]/20 dark:bg-[#0b1224]/88 transition-colors duration-200" />
    </div>
  );
}
