export type CharacterId = 'sayori' | 'yuri' | 'natsuki' | 'monika';

export interface CharacterSprite {
  id: CharacterId;
  name: string;
  src: string;
  emojiToken: string;
  accentColor: string;
}

export interface SpriteCropBox {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
}

export const CLUB_ASSETS = {
  logo: '/assets/aistudio/b79049e3-a703-4dcd-aaef-6f1cdb2489f3_01fbbaa6.png',
  menuBg: '/assets/aistudio/image_841836bc.png',
  gameBg: '/assets/aistudio/During-game-background_f025567c.png',
  monikaResults: '/assets/aistudio/Monika-results_acb74439.png',
  allCharacters: '/assets/aistudio/all-characters_8902773b.png',
  monikaDistorted: '/assets/aistudio/Monika-distorted_84d2141d.png',
  scaryBg: '/assets/aistudio/Scary-background_40ce025c.png',
  chibiSheet: '/assets/aistudio/Chibi_98eaf2d9.png',
} as const;

export const CHARACTER_SPRITES: Record<CharacterId, CharacterSprite> = {
  sayori: {
    id: 'sayori',
    name: 'Sayori',
    src: '/assets/aistudio/Sayori_c33c2d95.png',
    emojiToken: '🐱',
    accentColor: '#f472b6',
  },
  yuri: {
    id: 'yuri',
    name: 'Yuri',
    src: '/assets/aistudio/Yuri_83edd28d.png',
    emojiToken: '🐶',
    accentColor: '#8b5cf6',
  },
  natsuki: {
    id: 'natsuki',
    name: 'Natsuki',
    src: '/assets/aistudio/Natsuki_f0544fb8.png',
    emojiToken: '🐰',
    accentColor: '#fb7185',
  },
  monika: {
    id: 'monika',
    name: 'Monika',
    src: '/assets/aistudio/Monika_10faff22.png',
    emojiToken: '🦊',
    accentColor: '#10b981',
  },
};

export const CHARACTER_ORDER: readonly CharacterId[] = [
  'sayori',
  'yuri',
  'natsuki',
  'monika',
];

// Pixel crops measured from /assets/aistudio/Chibi_98eaf2d9.png (4000x4000 2x2 grid)
// Top-left: Sayori, Top-right: Natsuki, Bottom-left: Yuri, Bottom-right: Monika
export const EXCITED_CHIBI_CROPS: Record<CharacterId, SpriteCropBox> = {
  sayori: { sx: 248, sy: 144, sw: 1240, sh: 1804 },
  natsuki: { sx: 2176, sy: 252, sw: 1452, sh: 1636 },
  yuri: { sx: 316, sy: 2120, sw: 1136, sh: 1668 },
  monika: { sx: 2348, sy: 2048, sw: 1212, sh: 1748 },
};

export function characterIdToEmoji(id: CharacterId): string {
  return CHARACTER_SPRITES[id].emojiToken;
}

export function isValidCharacterEmoji(emoji: string): boolean {
  return ['🧑‍🔬', '🐱', '🐶', '🐰', '🦊'].includes(emoji);
}

export interface PerfectSixNote {
  id: CharacterId;
  name: string;
  src: string;
  quote: string;
  accentColor: string;
}

export const PERFECT_SIX_CLUB_NOTES: readonly PerfectSixNote[] = [
  {
    id: 'sayori',
    name: 'Sayori',
    src: '/assets/aistudio/Sayori6_5901d04d.png',
    quote: "YAYYYY!! YOU GOT ALL 6 CORRECT!! You're a Chemistry genius!! I'm so proud of you!",
    accentColor: '#f472b6',
  },
  {
    id: 'yuri',
    name: 'Yuri',
    src: '/assets/aistudio/Yuri6_321bcc10.png',
    quote:
      'An absolutely perfect result... Your understanding of Chemistry is quite impressive. Congratulations!',
    accentColor: '#8b5cf6',
  },
  {
    id: 'natsuki',
    name: 'Natsuki',
    src: '/assets/aistudio/Natsuki6_ebc8ec7e.png',
    quote: "H-Hey! 6 out of 6?! Not bad! I guess you're actually smarter than you look...",
    accentColor: '#fb7185',
  },
  {
    id: 'monika',
    name: 'Monika',
    src: '/assets/aistudio/Monika6_b7504b40.png',
    quote:
      "6/6! Perfect score! You really did it! Everyone, let's give our top student a round of applause! ♪",
    accentColor: '#10b981',
  },
] as const;

export function resolveCharacterByEmoji(emoji: string, slotIndex?: number): CharacterSprite {
  switch (emoji) {
    case '🧑‍🔬':
    case '🐱':
      return CHARACTER_SPRITES.sayori;
    case '🐶':
      return CHARACTER_SPRITES.yuri;
    case '🐰':
      return CHARACTER_SPRITES.natsuki;
    case '🦊':
      return CHARACTER_SPRITES.monika;
    default: {
      const id = CHARACTER_ORDER[slotIndex ?? 0] ?? 'sayori';
      return CHARACTER_SPRITES[id];
    }
  }
}
