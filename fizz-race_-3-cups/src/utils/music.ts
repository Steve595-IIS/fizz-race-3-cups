import { MUSIC_TRACKS } from './musicState.ts';
import type { MusicCue, MusicTrackId } from './musicState.ts';

const BGM_VOLUME = 0.35;

interface MusicEngine {
  elements: Record<Exclude<MusicTrackId, 'none'>, HTMLAudioElement>;
  activeTrack: MusicTrackId;
  muted: boolean;
  needsUnlock: boolean;
  unlockBound: boolean;
}

let engine: MusicEngine | null = null;

function createTrackElement(
  track: Exclude<MusicTrackId, 'none'>,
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

  const mainTheme = createTrackElement(
    'main_theme',
    MUSIC_TRACKS.main_theme,
    false,
  );
  const okayEveryone = createTrackElement(
    'okay_everyone',
    MUSIC_TRACKS.okay_everyone,
    true,
  );

  engine = {
    elements: {
      main_theme: mainTheme,
      okay_everyone: okayEveryone,
    },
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

  eng.elements.main_theme.muted = muted;
  eng.elements.main_theme.loop = false;
  eng.elements.okay_everyone.muted = muted;
  eng.elements.okay_everyone.loop = true;

  if (typeof document !== 'undefined') {
    document.body.dataset.musicTrack = cue.track;
    document.body.dataset.musicLoop = String(cue.loop);
  }

  if (cue.track === 'none') {
    stopTrack(eng.elements.main_theme);
    stopTrack(eng.elements.okay_everyone);
    eng.needsUnlock = false;
    return;
  }

  const otherTrack: Exclude<MusicTrackId, 'none'> =
    cue.track === 'main_theme' ? 'okay_everyone' : 'main_theme';
  stopTrack(eng.elements[otherTrack]);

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

  // Main Theme must play once per menu/lobby visit and never replay after ending
  if (cue.track === 'main_theme' && targetAudio.ended && !trackChanged) {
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
