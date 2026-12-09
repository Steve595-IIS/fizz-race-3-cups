export type CharacterId = 'sayori' | 'yuri' | 'natsuki' | 'monika';

export interface CharacterSprite {
  id: CharacterId;
  name: string;
  src: string;
  accentColor: string;
}

export const CLUB_ASSETS = {
  logo: '/assets/aistudio/b79049e3-a703-4dcd-aaef-6f1cdb2489f3_01fbbaa6.png',
  menuBg: '/assets/aistudio/image_841836bc.png',
  gameBg: '/assets/aistudio/During-game-background_f025567c.png',
  monikaResults: '/assets/aistudio/Monika-results_acb74439.png',
} as const;

export const CHARACTER_SPRITES: Record<CharacterId, CharacterSprite> = {
  sayori: {
    id: 'sayori',
    name: 'Sayori',
    src: '/assets/aistudio/Sayori_c33c2d95.png',
    accentColor: '#f472b6',
  },
  yuri: {
    id: 'yuri',
    name: 'Yuri',
    src: '/assets/aistudio/Yuri_83edd28d.png',
    accentColor: '#8b5cf6',
  },
  natsuki: {
    id: 'natsuki',
    name: 'Natsuki',
    src: '/assets/aistudio/Natsuki_f0544fb8.png',
    accentColor: '#fb7185',
  },
  monika: {
    id: 'monika',
    name: 'Monika',
    src: '/assets/aistudio/Monika_10faff22.png',
    accentColor: '#10b981',
  },
};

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
      const order: readonly CharacterId[] = ['sayori', 'yuri', 'natsuki', 'monika'];
      const id = order[slotIndex ?? 0] ?? 'sayori';
      return CHARACTER_SPRITES[id];
    }
  }
}
