export type AppScreenView = 'start' | 'solo_game' | 'solo_fin' | 'extended';
export type MultiplayerRoomStatus =
  | 'lobby'
  | 'picking'
  | 'revealing'
  | 'round_result'
  | 'finished'
  | null;

export type MusicTrackId =
  | 'main_theme'
  | 'okay_everyone'
  | 'your_reality'
  | 'dreams_of_love'
  | 'sayonara'
  | 'i_still_love_you'
  | 'none';

export const MUSIC_TRACKS = {
  main_theme: '/assets/aistudio/1-01._Main_Theme_42394bb5.mp3',
  okay_everyone: '/assets/aistudio/1-04._Okay_Everyone__a69c482a.mp3',
  your_reality: '/assets/aistudio/1-13._Your_Reality_a2c5f05c.mp3',
  dreams_of_love: '/assets/aistudio/1-03._Dreams_of_Love_and_Literature_d503322f.mp3',
  sayonara: '/assets/aistudio/1-10._Sayo-nara_a3ea0ede.mp3',
  i_still_love_you: '/assets/aistudio/1-12._I_Still_Love_You_7ab3ae78.mp3',
} as const;

export interface MusicCue {
  track: MusicTrackId;
  loop: boolean;
  src: string | null;
}

export function resolveMusicCue(
  screen: AppScreenView,
  roomStatus: MultiplayerRoomStatus,
  isZeroScoreEnding: boolean = false,
  monikaDeleted: boolean = false,
): MusicCue {
  if (screen === 'extended') {
    return {
      track: 'dreams_of_love',
      loop: true,
      src: MUSIC_TRACKS.dreams_of_love,
    };
  }

  if (roomStatus === 'lobby') {
    return {
      track: 'main_theme',
      loop: false,
      src: MUSIC_TRACKS.main_theme,
    };
  }

  if (
    roomStatus === 'picking' ||
    roomStatus === 'revealing' ||
    roomStatus === 'round_result'
  ) {
    return {
      track: 'okay_everyone',
      loop: true,
      src: MUSIC_TRACKS.okay_everyone,
    };
  }

  if (roomStatus === 'finished') {
    if (isZeroScoreEnding) {
      if (monikaDeleted) {
        return {
          track: 'i_still_love_you',
          loop: false,
          src: MUSIC_TRACKS.i_still_love_you,
        };
      }
      return {
        track: 'sayonara',
        loop: false,
        src: MUSIC_TRACKS.sayonara,
      };
    }
    return {
      track: 'your_reality',
      loop: false,
      src: MUSIC_TRACKS.your_reality,
    };
  }

  if (screen === 'start') {
    return {
      track: 'main_theme',
      loop: false,
      src: MUSIC_TRACKS.main_theme,
    };
  }

  if (screen === 'solo_game') {
    return {
      track: 'okay_everyone',
      loop: true,
      src: MUSIC_TRACKS.okay_everyone,
    };
  }

  if (screen === 'solo_fin') {
    if (isZeroScoreEnding) {
      if (monikaDeleted) {
        return {
          track: 'i_still_love_you',
          loop: false,
          src: MUSIC_TRACKS.i_still_love_you,
        };
      }
      return {
        track: 'sayonara',
        loop: false,
        src: MUSIC_TRACKS.sayonara,
      };
    }
    return {
      track: 'your_reality',
      loop: false,
      src: MUSIC_TRACKS.your_reality,
    };
  }

  return { track: 'none', loop: false, src: null };
}
