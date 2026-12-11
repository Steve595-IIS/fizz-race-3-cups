import { MUSIC_TRACKS } from './musicState.ts';
import type { MusicCue, MusicTrackId } from './musicState.ts';

const BGM_VOLUME = 0.35;

type PlayableTrackId = Exclude<MusicTrackId, 'none'>;

const TRACK_KEYS: readonly PlayableTrackId[] = [
  'main_theme',
  'okay_everyone',
  'your_reality',
  'dreams_of_love',
  'sayonara',
  'i_still_love_you',
];

const NON_LOOPING_TRACKS = new Set<PlayableTrackId>([
  'main_theme',
  'your_reality',
  'sayonara',
  'i_still_love_you',
]);

interface MusicEngine {
  elements: Record<PlayableTrackId, HTMLAudioElement>;
  activeTrack: MusicTrackId;
  muted: boolean;
  needsUnlock: boolean;
  unlockBound: boolean;
}

let engine: MusicEngine | null = null;

function createTrackElement(
  track: PlayableTrackId,
  src: string,
  loop: boolean,
): HTMLAudioElement {
  const existing = document.querySelector<HTMLAudioElement>(
    `audio[data-music-track="${track}"]`,
  );
  if (existing) {
    existing.loop = loop;
    existing.volume = BGM_VOLUME;
    return existing;
  }

  const audio = document.createElement('audio');
  audio.src = src;
  audio.loop = loop;
  audio.preload = 'auto';
  audio.volume = BGM_VOLUME;
  audio.setAttribute('aria-hidden', 'true');
  audio.dataset.musicTrack = track;
  audio.style.display = 'none';
  document.body.appendChild(audio);
  return audio;
}

function getEngine(): MusicEngine | null {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return null;
  }
  if (engine) return engine;

  const elements = {
    main_theme: createTrackElement('main_theme', MUSIC_TRACKS.main_theme, false),
    okay_everyone: createTrackElement('okay_everyone', MUSIC_TRACKS.okay_everyone, true),
    your_reality: createTrackElement('your_reality', MUSIC_TRACKS.your_reality, false),
    dreams_of_love: createTrackElement('dreams_of_love', MUSIC_TRACKS.dreams_of_love, true),
    sayonara: createTrackElement('sayonara', MUSIC_TRACKS.sayonara, false),
    i_still_love_you: createTrackElement('i_still_love_you', MUSIC_TRACKS.i_still_love_you, false),
  };

  engine = {
    elements,
    activeTrack: 'none',
    muted: false,
    needsUnlock: false,
    unlockBound: false,
  };

  bindUnlockListeners(engine);
  return engine;
}

function safePlay(eng: MusicEngine, audio: HTMLAudioElement): void {
  if (eng.muted || audio.ended) return;
  try {
    const playPromise = audio.play();
    if (playPromise && typeof playPromise.then === 'function') {
      playPromise
        .then(() => {
          eng.needsUnlock = false;
        })
        .catch(() => {
          eng.needsUnlock = true;
        });
    }
  } catch {
    eng.needsUnlock = true;
  }
}

function bindUnlockListeners(eng: MusicEngine): void {
  if (eng.unlockBound) return;
  eng.unlockBound = true;

  const onFirstGesture = () => {
    unlockMusic();
  };

  window.addEventListener('pointerdown', onFirstGesture, { passive: true });
  window.addEventListener('keydown', onFirstGesture, { passive: true });
}

function stopTrack(audio: HTMLAudioElement): void {
  if (!audio.paused) {
    audio.pause();
  }
  try {
    audio.currentTime = 0;
  } catch {
    // Ignore currentTime errors before metadata loads
  }
}

export function syncMusicCue(cue: MusicCue, muted: boolean): void {
  const eng = getEngine();
  if (!eng) return;

  const prevTrack = eng.activeTrack;
  eng.activeTrack = cue.track;
  eng.muted = muted;

  for (const trackId of TRACK_KEYS) {
    eng.elements[trackId].muted = muted;
    eng.elements[trackId].loop = !NON_LOOPING_TRACKS.has(trackId);
  }

  if (typeof document !== 'undefined') {
    document.body.dataset.musicTrack = cue.track;
    document.body.dataset.musicLoop = String(cue.loop);
  }

  if (cue.track === 'none') {
    for (const trackId of TRACK_KEYS) {
      stopTrack(eng.elements[trackId]);
    }
    eng.needsUnlock = false;
    return;
  }

  for (const trackId of TRACK_KEYS) {
    if (trackId !== cue.track) {
      stopTrack(eng.elements[trackId]);
    }
  }

  const targetAudio = eng.elements[cue.track];
  targetAudio.loop = cue.loop;

  const trackChanged = prevTrack !== cue.track;
  if (trackChanged) {
    try {
      targetAudio.currentTime = 0;
    } catch {
      // Ignore currentTime errors before metadata loads
    }
  }

  if (muted) {
    if (!targetAudio.paused) {
      targetAudio.pause();
    }
    return;
  }

  // Non-looping tracks (Main Theme, Your Reality) play once per screen visit
  if (NON_LOOPING_TRACKS.has(cue.track) && targetAudio.ended && !trackChanged) {
    return;
  }

  if (targetAudio.paused) {
    safePlay(eng, targetAudio);
  }
}

export function unlockMusic(): void {
  const eng = getEngine();
  if (!eng || eng.muted || eng.activeTrack === 'none') return;

  const activeAudio = eng.elements[eng.activeTrack];
  if (activeAudio.ended) return;

  if (activeAudio.paused || eng.needsUnlock) {
    safePlay(eng, activeAudio);
  }
}
