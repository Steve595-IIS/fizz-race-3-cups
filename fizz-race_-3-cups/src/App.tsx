import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  FlaskConical,
  Lock,
  Moon,
  Sun,
  Timer,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { BeakerCanvas } from './components/BeakerCanvas.tsx';
import { CharacterAvatar } from './components/CharacterAvatar.tsx';
import { ExtendedBoardwork } from './components/ExtendedBoardwork.tsx';
import { HowToPlayButton, HowToPlayModal } from './components/HowToPlayModal.tsx';
import { LabReport } from './components/LabReport.tsx';
import { MenuBackground } from './components/MenuBackground.tsx';
import { MultiplayerLobby } from './components/MultiplayerLobby.tsx';
import { StageCharacterSprite } from './components/StageCharacterSprite.tsx';
import {
  CHARACTER_ORDER,
  CHARACTER_SPRITES,
  CLUB_ASSETS,
  characterIdToEmoji,
} from './game/characters.ts';
import type { CharacterId } from './game/characters.ts';
import {
  CUP_LABELS,
  DELAYED_MONIKA_NOTE_MS,
  PICK_TIMEOUT_MS,
  PICK_TIMEOUT_SECONDS,
  ROUNDS,
  TEAM_PRESETS,
  buildRoundCups,
  getRemainingPickSeconds,
  isPerfectSixForViewer,
  isZeroScoreForViewer,
  scoreRound,
} from './game/rules.ts';
import type {
  CupSpec,
  ReportEntry,
  RoundOutcome,
  TeamScoreState,
} from './game/rules.ts';
import { useMultiplayerRoom } from './hooks/useMultiplayerRoom.ts';
import { fireConfettiBurst } from './utils/confetti.ts';
import { syncMusicCue, unlockMusic } from './utils/music.ts';
import { resolveMusicCue } from './utils/musicState.ts';
import { ensureAudio, getMuted, setMuted, sfx } from './utils/sound.ts';
import { applyTheme, getInitialTheme } from './utils/theme.ts';
import type { ThemeMode } from './utils/theme.ts';

type ScreenView = 'start' | 'solo_game' | 'solo_fin' | 'extended';

function formatCountdown(seconds: number): string {
  const safe = Math.max(0, seconds);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

function getSoloPickTimeoutMs(): number {
  if (typeof window === 'undefined') return PICK_TIMEOUT_MS;
  const raw = new URLSearchParams(window.location.search).get('pickSeconds');
  if (!raw) return PICK_TIMEOUT_MS;
  const parsed = Number(raw);
  if (Number.isFinite(parsed) && parsed >= 1 && parsed <= 120) {
    return Math.round(parsed * 1000);
  }
  return PICK_TIMEOUT_MS;
}

export default function App() {
  const [theme, setTheme] = useState<ThemeMode>(() => getInitialTheme());
  const [muted, setMutedState] = useState<boolean>(() => getMuted());

  const [screen, setScreen] = useState<ScreenView>('start');
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [howToOpen, setHowToOpen] = useState(false);
  const [selectedCharacter, setSelectedCharacter] = useState<CharacterId>('sayori');

  // Solo mode state
  const [soloRoundIndex, setSoloRoundIndex] = useState(0);
  const [soloCups, setSoloCups] = useState<CupSpec[]>(() => buildRoundCups(0));
  const [soloGuess, setSoloGuess] = useState<number>(-1);
  const [soloMixing, setSoloMixing] = useState(false);
  const [soloDone, setSoloDone] = useState(false);
  const [soloTimedOut, setSoloTimedOut] = useState(false);
  const [soloSecondsLeft, setSoloSecondsLeft] = useState(PICK_TIMEOUT_SECONDS);
  const [soloTeam, setSoloTeam] = useState<TeamScoreState>({
    emoji: characterIdToEmoji('sayori'),
    name: CHARACTER_SPRITES.sayori.name,
    score: 0,
    streak: 0,
    correctCount: 0,
  });
  const [soloOutcome, setSoloOutcome] = useState<RoundOutcome | null>(null);
  const [soloReport, setSoloReport] = useState<ReportEntry[]>([]);

  const [mpSecondsLeft, setMpSecondsLeft] = useState(PICK_TIMEOUT_SECONDS);
  const [stageJumpTriggers, setStageJumpTriggers] = useState<number[]>([0, 0, 0, 0]);

  const confettiCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const rateNumberRefs = useRef<(HTMLElement | null)[]>([]);
  const rateBarRefs = useRef<(HTMLDivElement | null)[]>([]);
  const mixTimeoutsRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const soloDeadlineRef = useRef<number | null>(null);
  const stageHeaderRef = useRef<HTMLDivElement | null>(null);
  const lastMpRevealKeyRef = useRef<string>('');
  const lastMpResultKeyRef = useRef<string>('');

  const [showZeroEntryFade, setShowZeroEntryFade] = useState(false);
  const [scaryExitPending, setScaryExitPending] = useState(false);
  const [delayedMonikaNote, setDelayedMonikaNote] = useState(false);
  const [monikaDeleted, setMonikaDeleted] = useState(false);
  const [muteTauntVisible, setMuteTauntVisible] = useState(false);
  const [muteGlitchFlashCount, setMuteGlitchFlashCount] = useState(0);
  const [muteGlitchFlashActive, setMuteGlitchFlashActive] = useState(false);
  const [localMpResultsViewed, setLocalMpResultsViewed] = useState(false);

  const mp = useMultiplayerRoom();
  const inMultiplayer = Boolean(mp.room);

  const isMpFinalRoundResult = Boolean(
    inMultiplayer &&
      mp.room &&
      mp.room.status === 'round_result' &&
      mp.room.roundIndex >= ROUNDS.length - 1,
  );
  const isMpViewerOnResults = Boolean(
    inMultiplayer &&
      mp.room &&
      (mp.room.status === 'finished' ||
        (isMpFinalRoundResult && (mp.room.yourViewedResults || localMpResultsViewed))),
  );
  const isSoloFinished = !inMultiplayer && screen === 'solo_fin';
  const isZeroOutOfSixEnding =
    isMpViewerOnResults && mp.room
      ? isZeroScoreForViewer(mp.room.teams, mp.room.yourSlotIndex)
      : isSoloFinished
        ? isZeroScoreForViewer([soloTeam], 0)
        : false;
  const isPerfectSixEnding =
    isMpViewerOnResults && mp.room
      ? isPerfectSixForViewer(mp.room.teams, mp.room.yourSlotIndex)
      : isSoloFinished
        ? isPerfectSixForViewer([soloTeam], 0)
        : false;
  const isZeroLocked = isZeroOutOfSixEnding && !monikaDeleted;

  const wasZeroEndingRef = useRef(false);
  const wasMpResultsShownRef = useRef(false);
  const scaryEntryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scaryExitTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const delayedNoteTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const muteTauntTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const muteGlitchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (isZeroOutOfSixEnding && !wasZeroEndingRef.current) {
      setShowZeroEntryFade(true);
      setDelayedMonikaNote(false);
      setMonikaDeleted(false);
      setMuteTauntVisible(false);
      if (scaryEntryTimerRef.current) clearTimeout(scaryEntryTimerRef.current);
      scaryEntryTimerRef.current = setTimeout(() => {
        setShowZeroEntryFade(false);
        scaryEntryTimerRef.current = null;
      }, 5100);

      if (delayedNoteTimerRef.current) clearTimeout(delayedNoteTimerRef.current);
      delayedNoteTimerRef.current = setTimeout(() => {
        setDelayedMonikaNote(true);
        delayedNoteTimerRef.current = null;
      }, DELAYED_MONIKA_NOTE_MS);
    } else if (!isZeroOutOfSixEnding) {
      setShowZeroEntryFade(false);
      setDelayedMonikaNote(false);
      setMonikaDeleted(false);
      setMuteTauntVisible(false);
      setMuteGlitchFlashActive(false);
      if (scaryEntryTimerRef.current) {
        clearTimeout(scaryEntryTimerRef.current);
        scaryEntryTimerRef.current = null;
      }
      if (delayedNoteTimerRef.current) {
        clearTimeout(delayedNoteTimerRef.current);
        delayedNoteTimerRef.current = null;
      }
    }
    wasZeroEndingRef.current = isZeroOutOfSixEnding;
  }, [isZeroOutOfSixEnding]);

  const handleDeleteMonika = useCallback(() => {
    setMonikaDeleted(true);
    setMuteTauntVisible(false);
    setMuteGlitchFlashActive(false);
    if (delayedNoteTimerRef.current) {
      clearTimeout(delayedNoteTimerRef.current);
      delayedNoteTimerRef.current = null;
    }
    if (muteTauntTimerRef.current) {
      clearTimeout(muteTauntTimerRef.current);
      muteTauntTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.title = isZeroLocked ? 'Just Monika' : 'Fizz Race: 3 Cups';
    return () => {
      document.title = 'Fizz Race: 3 Cups';
    };
  }, [isZeroLocked]);

  useEffect(() => {
    return () => {
      if (scaryEntryTimerRef.current) clearTimeout(scaryEntryTimerRef.current);
      if (scaryExitTimerRef.current) clearTimeout(scaryExitTimerRef.current);
      if (delayedNoteTimerRef.current) clearTimeout(delayedNoteTimerRef.current);
      if (muteTauntTimerRef.current) clearTimeout(muteTauntTimerRef.current);
      if (muteGlitchTimerRef.current) clearTimeout(muteGlitchTimerRef.current);
    };
  }, []);

  // Sync theme to document root
  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  const toggleTheme = () => {
    if (isZeroLocked) return;
    sfx.click();
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  };

  const toggleMute = () => {
    // Players who get 0/6 cannot mute Sayo-nara until Monika is deleted
    if (isZeroLocked) {
      setMuteTauntVisible(true);
      setMuteGlitchFlashCount((prev) => prev + 1);
      setMuteGlitchFlashActive(true);
      if (muteTauntTimerRef.current) clearTimeout(muteTauntTimerRef.current);
      muteTauntTimerRef.current = setTimeout(() => {
        setMuteTauntVisible(false);
        muteTauntTimerRef.current = null;
      }, 2800);
      if (muteGlitchTimerRef.current) clearTimeout(muteGlitchTimerRef.current);
      muteGlitchTimerRef.current = setTimeout(() => {
        setMuteGlitchFlashActive(false);
        muteGlitchTimerRef.current = null;
      }, 480);
      return;
    }
    const next = !muted;
    setMuted(next);
    setMutedState(next);
    const effectiveStatus = isMpViewerOnResults ? 'finished' : (mp.room?.status ?? null);
    syncMusicCue(resolveMusicCue(screen, effectiveStatus, isZeroOutOfSixEnding, monikaDeleted), next);
    if (!next) {
      ensureAudio();
      unlockMusic();
      sfx.click();
    }
  };

  const clearMixTimers = useCallback(() => {
    for (const id of mixTimeoutsRef.current) {
      clearTimeout(id);
    }
    mixTimeoutsRef.current = [];
  }, []);

  const resetRateMeters = useCallback(() => {
    for (let i = 0; i < 3; i++) {
      const numEl = rateNumberRefs.current[i];
      const barEl = rateBarRefs.current[i];
      if (numEl) numEl.textContent = '–';
      if (barEl) barEl.style.transform = 'scaleX(0)';
    }
  }, []);

  const applyFinalRates = useCallback((cups: CupSpec[]) => {
    cups.forEach((cup, i) => {
      const numEl = rateNumberRefs.current[i];
      const barEl = rateBarRefs.current[i];
      if (numEl) numEl.textContent = String(cup.rate);
      if (barEl) barEl.style.transform = `scaleX(${cup.rate / 27})`;
    });
  }, []);

  const startSoloGame = useCallback(
    (charOverride?: CharacterId) => {
      const charId = charOverride ?? selectedCharacter;
      const char = CHARACTER_SPRITES[charId];
      const timeoutMs = getSoloPickTimeoutMs();
      clearMixTimers();
      resetRateMeters();
      soloDeadlineRef.current = Date.now() + timeoutMs;
      setSoloSecondsLeft(Math.ceil(timeoutMs / 1000));
      setSoloTimedOut(false);
      setStageJumpTriggers([0, 0, 0, 0]);
      setSoloRoundIndex(0);
      setSoloCups(buildRoundCups(0));
      setSoloGuess(-1);
      setSoloMixing(false);
      setSoloDone(false);
      setSoloTeam({
        emoji: char.emojiToken,
        name: char.name,
        score: 0,
        streak: 0,
        correctCount: 0,
      });
      setSoloOutcome(null);
      setSoloReport([]);
      setScreen('solo_game');
    },
    [clearMixTimers, resetRateMeters, selectedCharacter],
  );

  const handleExitToMenu = useCallback(() => {
    sfx.click();
    clearMixTimers();
    soloDeadlineRef.current = null;
    setSoloMixing(false);
    setSoloDone(false);
    setSoloTimedOut(false);
    setStageJumpTriggers([0, 0, 0, 0]);
    resetRateMeters();
    if (mp.room) {
      mp.leaveRoom();
    }
    setScreen('start');
  }, [clearMixTimers, mp, resetRateMeters]);

  const runWithScaryExitTransition = useCallback(
    (action: () => void) => {
      if (!isZeroOutOfSixEnding) {
        action();
        return;
      }
      if (scaryExitPending) return;
      setScaryExitPending(true);
      if (scaryExitTimerRef.current) clearTimeout(scaryExitTimerRef.current);
      scaryExitTimerRef.current = setTimeout(() => {
        scaryExitTimerRef.current = null;
        setScaryExitPending(false);
        action();
      }, 3000);
    },
    [isZeroOutOfSixEnding, scaryExitPending],
  );

  // Support ?autostart=1 for automated testing & quick solo entry
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1' && !params.get('room')) {
      startSoloGame();
    }
  }, [startSoloGame]);

  // Enter/Space on title screen launches Solo mode cleanly
  useEffect(() => {
    if (screen !== 'start' || inMultiplayer || howToOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'BUTTON')) {
        return;
      }
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        ensureAudio();
        sfx.click();
        startSoloGame();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [screen, inMultiplayer, howToOpen, startSoloGame]);

  // Reset local multiplayer results flag when leaving room or starting a new game
  useEffect(() => {
    if (!inMultiplayer || !mp.room || mp.room.status === 'lobby' || mp.room.roundIndex < ROUNDS.length - 1) {
      setLocalMpResultsViewed(false);
    }
  }, [inMultiplayer, mp.room?.code, mp.room?.status, mp.room?.roundIndex]);

  // Mirror game state to document.body.dataset.state & sync background music
  useEffect(() => {
    let stateValue = 'title';
    if (screen === 'extended') {
      stateValue = 'extended';
    } else if (inMultiplayer && mp.room) {
      if (mp.room.status === 'lobby') stateValue = 'lobby';
      else if (isMpViewerOnResults) stateValue = 'gameover';
      else stateValue = 'playing';
    } else if (screen === 'solo_game') {
      stateValue = 'playing';
    } else if (screen === 'solo_fin') {
      stateValue = 'gameover';
    }
    document.body.dataset.state = stateValue;

    const effectiveRoomStatus = isMpViewerOnResults ? 'finished' : (mp.room?.status ?? null);
    const cue = scaryExitPending
      ? { track: 'none' as const, loop: false, src: null }
      : resolveMusicCue(screen, effectiveRoomStatus, isZeroOutOfSixEnding, monikaDeleted);
    syncMusicCue(cue, isZeroLocked ? false : muted);
  }, [
    screen,
    inMultiplayer,
    mp.room,
    muted,
    isMpViewerOnResults,
    isZeroOutOfSixEnding,
    monikaDeleted,
    isZeroLocked,
    scaryExitPending,
  ]);

  // Fire celebration sound & confetti only when THIS multiplayer viewer clicks to enter results
  useEffect(() => {
    if (isMpViewerOnResults && !wasMpResultsShownRef.current && mp.room) {
      const viewerZero = isZeroScoreForViewer(mp.room.teams, mp.room.yourSlotIndex);
      if (!viewerZero) {
        sfx.win();
        fireConfettiBurst(confettiCanvasRef.current);
      }
    }
    wasMpResultsShownRef.current = isMpViewerOnResults;
  }, [isMpViewerOnResults, mp.room]);

  // Trigger audio + rate reset on multiplayer transitions
  useEffect(() => {
    if (!mp.room) return;
    if (mp.room.status === 'lobby') {
      setStageJumpTriggers([0, 0, 0, 0]);
    } else if (mp.room.status === 'picking') {
      resetRateMeters();
    } else if (mp.room.status === 'revealing') {
      const key = `${mp.room.code}:${mp.room.roundIndex}:revealing`;
      if (lastMpRevealKeyRef.current !== key) {
        lastMpRevealKeyRef.current = key;
        clearMixTimers();
        sfx.pour();
        mixTimeoutsRef.current.push(setTimeout(() => sfx.powder(), 1250));
        mixTimeoutsRef.current.push(setTimeout(() => sfx.erupt(), 1800));
      }
    } else if (mp.room.status === 'round_result' && mp.room.lastOutcome) {
      applyFinalRates(mp.room.cups);
      const key = `${mp.room.code}:${mp.room.roundIndex}:result`;
      if (lastMpResultKeyRef.current !== key) {
        lastMpResultKeyRef.current = key;
        const winners = mp.room.lastOutcome.teamOutcomes.filter((to) => to.correct);
        if (winners.length > 0) {
          setStageJumpTriggers((prev) => {
            const next = [...prev];
            for (const to of winners) {
              next[to.teamIndex] = (next[to.teamIndex] ?? 0) + 1;
            }
            return next;
          });
        }
        if (mp.room.lastOutcome.anyCorrect) {
          sfx.win();
          fireConfettiBurst(confettiCanvasRef.current);
        } else {
          sfx.no();
        }
      }
    }
  }, [mp.room, applyFinalRates, clearMixTimers, resetRateMeters]);

  // Live 1-minute countdown ticker for Multiplayer picking phase
  useEffect(() => {
    if (!inMultiplayer || !mp.room || mp.room.status !== 'picking') {
      return;
    }
    const deadline = mp.room.pickDeadlineAt;
    if (deadline === null) {
      setMpSecondsLeft(PICK_TIMEOUT_SECONDS);
      return;
    }
    const update = () => {
      setMpSecondsLeft(getRemainingPickSeconds(deadline, Date.now()));
    };
    update();
    const interval = setInterval(update, 200);
    return () => clearInterval(interval);
  }, [inMultiplayer, mp.room?.status, mp.room?.pickDeadlineAt]);

  // Live 1-minute countdown ticker & auto-timeout loss for Solo picking phase
  useEffect(() => {
    if (inMultiplayer || screen !== 'solo_game' || soloMixing || soloDone) {
      return;
    }
    if (soloDeadlineRef.current === null) {
      soloDeadlineRef.current = Date.now() + getSoloPickTimeoutMs();
    }
    const tick = () => {
      const remaining = getRemainingPickSeconds(soloDeadlineRef.current, Date.now());
      setSoloSecondsLeft(remaining);
      if (remaining <= 0) {
        soloDeadlineRef.current = null;
        clearMixTimers();
        setSoloGuess(-1);
        setSoloMixing(false);
        setSoloTimedOut(true);
        setSoloDone(true);
        applyFinalRates(soloCups);

        const { updatedTeams, outcome } = scoreRound(soloCups, [soloTeam], [-1]);
        setSoloTeam(updatedTeams[0]);
        setSoloOutcome(outcome);

        const round = ROUNDS[soloRoundIndex];
        const winCup = soloCups[outcome.winnerIndex];
        setSoloReport((prev) => [
          ...prev,
          {
            roundTitle: round.title,
            keyTakeaway: round.keyTakeaway,
            winnerLabel: CUP_LABELS[outcome.winnerIndex] ?? 'A',
            vinegar: winCup.vinegar,
            bakingSoda: winCup.bakingSoda,
            bestRate: outcome.bestRate,
            ratio: outcome.ratio,
          },
        ]);
        sfx.no();
      }
    };
    tick();
    const interval = setInterval(tick, 200);
    return () => clearInterval(interval);
  }, [
    inMultiplayer,
    screen,
    soloMixing,
    soloDone,
    soloRoundIndex,
    soloCups,
    soloTeam,
    applyFinalRates,
    clearMixTimers,
  ]);

  useEffect(() => () => clearMixTimers(), [clearMixTimers]);

  const totalStageJumps = stageJumpTriggers.reduce((sum, count) => sum + count, 0);

  useEffect(() => {
    if (totalStageJumps <= 0) return;
    stageHeaderRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [totalStageJumps]);

  const handleSoloMix = () => {
    ensureAudio();
    if (soloMixing || soloGuess < 0 || soloDone) return;
    clearMixTimers();
    soloDeadlineRef.current = null;
    setSoloTimedOut(false);
    setSoloMixing(true);
    sfx.pour();
    mixTimeoutsRef.current.push(setTimeout(() => sfx.powder(), 1250));
    mixTimeoutsRef.current.push(setTimeout(() => sfx.erupt(), 1800));
  };

  const handleSoloMixComplete = useCallback(() => {
    setSoloMixing(false);
    setSoloDone(true);
    applyFinalRates(soloCups);

    const { updatedTeams, outcome } = scoreRound(soloCups, [soloTeam], [soloGuess]);
    setSoloTeam(updatedTeams[0]);
    setSoloOutcome(outcome);

    const round = ROUNDS[soloRoundIndex];
    const winCup = soloCups[outcome.winnerIndex];
    setSoloReport((prev) => [
      ...prev,
      {
        roundTitle: round.title,
        keyTakeaway: round.keyTakeaway,
        winnerLabel: CUP_LABELS[outcome.winnerIndex] ?? 'A',
        vinegar: winCup.vinegar,
        bakingSoda: winCup.bakingSoda,
        bestRate: outcome.bestRate,
        ratio: outcome.ratio,
      },
    ]);

    if (outcome.anyCorrect) {
      setStageJumpTriggers((prev) => [prev[0] + 1, prev[1], prev[2], prev[3]]);
      sfx.win();
      fireConfettiBurst(confettiCanvasRef.current);
    } else {
      sfx.no();
    }
  }, [applyFinalRates, soloCups, soloTeam, soloGuess, soloRoundIndex]);

  const handleSoloNext = () => {
    sfx.click();
    if (soloRoundIndex < ROUNDS.length - 1) {
      const nextIdx = soloRoundIndex + 1;
      const timeoutMs = getSoloPickTimeoutMs();
      resetRateMeters();
      soloDeadlineRef.current = Date.now() + timeoutMs;
      setSoloSecondsLeft(Math.ceil(timeoutMs / 1000));
      setSoloTimedOut(false);
      setSoloRoundIndex(nextIdx);
      setSoloCups(buildRoundCups(nextIdx));
      setSoloGuess(-1);
      setSoloDone(false);
      setSoloOutcome(null);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      setScreen('solo_fin');
      if (soloTeam.correctCount > 0) {
        sfx.win();
        fireConfettiBurst(confettiCanvasRef.current);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleMixProgress = useCallback(
    (cups: CupSpec[], fraction: number) => {
      cups.forEach((cup, i) => {
        const numEl = rateNumberRefs.current[i];
        const barEl = rateBarRefs.current[i];
        if (numEl) numEl.textContent = String(Math.round(cup.rate * fraction));
        if (barEl) barEl.style.transform = `scaleX(${(cup.rate / 27) * fraction})`;
      });
    },
    [],
  );

  const renderActiveStage = () => {
    const isMp = Boolean(mp.room);
    const activeRoom = mp.room;

    const roundIndex = isMp && activeRoom ? activeRoom.roundIndex : soloRoundIndex;
    const round = ROUNDS[roundIndex];
    const cups = isMp && activeRoom ? activeRoom.cups : soloCups;
    const mixing = isMp && activeRoom ? activeRoom.status === 'revealing' : soloMixing;
    const done =
      isMp && activeRoom
        ? activeRoom.status === 'round_result' || activeRoom.status === 'finished'
        : soloDone;
    const outcome = isMp && activeRoom ? activeRoom.lastOutcome : soloOutcome;

    const teamsDisplay: TeamScoreState[] =
      isMp && activeRoom
        ? activeRoom.teams.map((t) => ({
            emoji: t.emoji,
            name: t.name,
            score: t.score,
            streak: t.streak,
            correctCount: t.correctCount,
          }))
        : [soloTeam];

    const yourSlot =
      isMp && activeRoom && activeRoom.yourSlotIndex !== null
        ? activeRoom.teams[activeRoom.yourSlotIndex]
        : null;

    const myGuess = isMp ? (yourSlot?.pick ?? -1) : soloGuess;
    const myLockedIn = isMp ? Boolean(yourSlot?.lockedIn) : false;

    const highlightedCups: number[] = [];
    if (isMp && activeRoom) {
      if (activeRoom.status === 'picking') {
        if (myGuess >= 0) highlightedCups.push(myGuess);
      } else {
        for (const t of activeRoom.teams) {
          if (t.pick !== null && !highlightedCups.includes(t.pick)) {
            highlightedCups.push(t.pick);
          }
        }
      }
    } else if (soloGuess >= 0) {
      highlightedCups.push(soloGuess);
    }

    const disconnectedTeamsExist = Boolean(
      activeRoom && activeRoom.teams.some((t) => !t.connected),
    );
    const allConnectedLocked = Boolean(
      activeRoom &&
        activeRoom.teams.filter((t) => t.connected).length > 0 &&
        activeRoom.teams.filter((t) => t.connected).every((t) => t.lockedIn),
    );

    const activePickSeconds = isMp ? mpSecondsLeft : soloSecondsLeft;
    const isUrgentTimer = !done && !mixing && activePickSeconds <= 10;
    const stageCharacters =
      isMp && activeRoom
        ? activeRoom.teams.map((t) => ({
            key: `mp-${t.slotIndex}`,
            emoji: t.emoji,
            slotIndex: t.slotIndex,
            label: t.isYou ? `${t.name} (You)` : t.name,
            isYou: t.isYou,
            jumpTrigger: stageJumpTriggers[t.slotIndex] ?? 0,
          }))
        : [
            {
              key: 'solo-0',
              emoji: soloTeam.emoji,
              slotIndex: 0,
              label: undefined,
              isYou: true,
              jumpTrigger: stageJumpTriggers[0] ?? 0,
            },
          ];

    return (
      <section
        aria-label="Fizz race arena"
        className="rounded-3xl border-2 border-[var(--border-line)] bg-[var(--surface-card)]/95 p-3.5 sm:p-5 shadow-xl"
      >
        {/* Top bar inside stage: scores + 1-min countdown + room tag if multiplayer */}
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
          <div className="flex flex-wrap items-center gap-2 text-sm font-semibold">
            {teamsDisplay.map((team, idx) => (
              <span
                key={team.name + idx}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--surface-subtle)] px-3 py-1 text-[var(--ink-primary)] tabular-nums"
              >
                <CharacterAvatar emoji={team.emoji} slotIndex={idx} size="sm" />
                <span>{team.name}:</span>
                <strong className="font-mono-code">{team.score}</strong>
                {team.streak >= 2 && <span title="Hot streak bonus active">🔥</span>}
              </span>
            ))}
          </div>

          <div className="flex items-center gap-2">
            {!done && !mixing && (
              <span
                data-testid="pick-timer"
                aria-label={`Time left to pick: ${activePickSeconds} seconds`}
                className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1 font-mono-code text-xs font-bold tabular-nums transition-colors ${
                  isUrgentTimer
                    ? 'border-[var(--accent-pink)] bg-[var(--accent-pink)]/15 text-[var(--accent-pink)] animate-pulse'
                    : 'border-[var(--border-line)] bg-[var(--surface-subtle)] text-[var(--ink-primary)]'
                }`}
              >
                <Timer className="h-3.5 w-3.5" />
                <span>{formatCountdown(activePickSeconds)}</span>
              </span>
            )}
            {isMp && activeRoom && (
              <span className="font-mono-code text-xs font-bold text-[var(--accent-pink)]">
                Room {activeRoom.code}
              </span>
            )}
          </div>
        </div>

        {/* Round dots */}
        <div className="flex items-center justify-center gap-2 mb-1.5" aria-label="Round progress">
          {ROUNDS.map((r, i) => {
            const completed = i < roundIndex || (i === roundIndex && done);
            const active = i === roundIndex;
            return (
              <span
                key={r.id}
                className={`grid h-7 w-7 place-items-center rounded-full border-2 text-xs font-bold tabular-nums transition ${
                  active
                    ? 'border-[var(--accent-sun)] bg-[var(--accent-sun)] text-[#2d1f3d]'
                    : completed
                      ? 'border-[var(--accent-mint)] bg-[var(--accent-mint)] text-white'
                      : 'border-[var(--border-line)] text-[var(--ink-muted)]'
                }`}
              >
                {completed ? '✔' : i + 1}
              </span>
            );
          })}
        </div>

        <div ref={stageHeaderRef} className="text-center">
          <div
            className="flex items-end justify-center gap-2 sm:gap-5 mb-1"
            data-testid="stage-character-row"
          >
            {stageCharacters.map((ch) => (
              <StageCharacterSprite
                key={ch.key}
                emoji={ch.emoji}
                slotIndex={ch.slotIndex}
                label={ch.label}
                isYou={ch.isYou}
                compact={stageCharacters.length >= 3}
                jumpTrigger={ch.jumpTrigger}
              />
            ))}
          </div>
          <h2 className="font-display text-lg sm:text-xl font-bold text-[var(--ink-primary)] leading-tight">
            {round.title}
          </h2>
          <p className="mt-0.5 text-xs sm:text-sm text-[var(--ink-muted)]">{round.ask}</p>
        </div>

        <div className="mt-2">
          <BeakerCanvas
            cups={cups}
            highlightedCups={highlightedCups}
            mixing={mixing}
            done={done}
            theme={theme}
            onMixProgress={(f) => handleMixProgress(cups, f)}
            onMixComplete={!isMp ? handleSoloMixComplete : undefined}
          />
        </div>

        {/* 3 Cup Ingredient & Rate Readouts */}
        <div className="mt-2.5 grid grid-cols-3 gap-2 sm:gap-3">
          {cups.map((cup, i) => {
            const teamSelections =
              isMp && activeRoom
                ? activeRoom.status === 'picking'
                  ? yourSlot && yourSlot.pick === i
                    ? [{ emoji: yourSlot.emoji, slotIndex: yourSlot.slotIndex }]
                    : []
                  : activeRoom.teams
                      .filter((t) => t.pick === i)
                      .map((t) => ({ emoji: t.emoji, slotIndex: t.slotIndex }))
                : soloGuess === i
                  ? [{ emoji: soloTeam.emoji, slotIndex: 0 }]
                  : [];

            return (
              <div
                key={CUP_LABELS[i]}
                className="flex flex-col items-center rounded-2xl border-2 border-[var(--border-line)] bg-[var(--surface-card)] p-2.5 sm:p-3 text-center"
              >
                <span className="font-display text-base sm:text-lg font-bold text-[var(--ink-primary)]">
                  Cup {CUP_LABELS[i]}
                </span>
                <div className="mt-0.5 flex min-h-[1.75rem] items-center justify-center gap-1">
                  {teamSelections.map((sel, selIdx) => (
                    <CharacterAvatar
                      key={`${sel.slotIndex}-${selIdx}`}
                      emoji={sel.emoji}
                      slotIndex={sel.slotIndex}
                      size="sm"
                    />
                  ))}
                </div>
                <div className="mt-1 text-lg sm:text-xl leading-tight" aria-label={`${cup.vinegar} cups of vinegar`}>
                  {'🍶'.repeat(cup.vinegar)}
                  <span className="block text-[11px] sm:text-xs text-[var(--ink-muted)]">
                    {cup.vinegar} cup{cup.vinegar > 1 ? 's' : ''} vinegar
                  </span>
                </div>
                <div className="mt-1 text-lg sm:text-xl leading-tight" aria-label={`${cup.bakingSoda} cups of baking soda`}>
                  {'🥣'.repeat(cup.bakingSoda)}
                  <span className="block text-[11px] sm:text-xs text-[var(--ink-muted)]">
                    {cup.bakingSoda} cup{cup.bakingSoda > 1 ? 's' : ''} baking soda
                  </span>
                </div>
                <strong
                  ref={(el) => {
                    rateNumberRefs.current[i] = el;
                  }}
                  className="mt-1.5 font-mono-code text-xl sm:text-2xl font-bold tabular-nums text-[var(--ink-primary)]"
                >
                  –
                </strong>
                <small className="text-[11px] text-[var(--ink-muted)]">bubbles/s</small>
                <div className="mt-1.5 h-3 w-full overflow-hidden rounded-full bg-[var(--border-line)]">
                  <div
                    ref={(el) => {
                      rateBarRefs.current[i] = el;
                    }}
                    className="h-full w-full origin-left rounded-full transition-transform duration-150"
                    style={{
                      transform: 'scaleX(0)',
                      background:
                        'linear-gradient(90deg, var(--accent-mint), var(--accent-sun), var(--accent-pink))',
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>

        {/* Multiplayer Team Lock-In Status Strip */}
        {isMp && activeRoom && (
          <div
            className="mt-4 rounded-2xl border border-[var(--border-line)] bg-[var(--surface-subtle)] p-3"
            data-testid="mp-lock-status"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-[var(--ink-muted)] mb-2">
              <span>
                Team Lock-In Progress ({activeRoom.lockedCount}/{activeRoom.teams.length} locked in)
              </span>
              {activeRoom.status === 'picking' && (
                <span>Picks stay secret until everyone locks in</span>
              )}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {activeRoom.teams.map((t) => (
                <div
                  key={t.slotIndex}
                  className={`flex items-center justify-between gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-semibold ${
                    t.lockedIn
                      ? 'border-[var(--accent-mint)] bg-[var(--surface-card)] text-[var(--ink-primary)]'
                      : 'border-[var(--border-line)] bg-[var(--surface-card)] text-[var(--ink-muted)]'
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5 min-w-0 truncate">
                    <CharacterAvatar emoji={t.emoji} slotIndex={t.slotIndex} size="xs" />
                    <span className="truncate">
                      {t.name}
                      {t.isYou ? ' (You)' : ''}
                    </span>
                  </span>
                  <span className="shrink-0 inline-flex items-center gap-1">
                    {!t.connected ? (
                      <span className="text-[var(--accent-pink)]">Offline</span>
                    ) : t.lockedIn ? (
                      <span className="inline-flex items-center gap-0.5 text-[var(--accent-mint)] font-bold">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Locked
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-0.5">
                        <Clock className="h-3.5 w-3.5" />
                        Picking
                      </span>
                    )}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Cup Selection Buttons */}
        {(!isMp || yourSlot) && (
          <div className="mt-4">
            <div className="grid grid-cols-3 gap-2 sm:gap-3" role="group" aria-label="Pick a cup">
              {CUP_LABELS.map((label, i) => {
                const selected = myGuess === i;
                const disabled = mixing || done || (isMp && myLockedIn);
                return (
                  <button
                    key={label}
                    type="button"
                    disabled={disabled}
                    aria-pressed={selected}
                    onClick={() => {
                      ensureAudio();
                      sfx.click();
                      if (isMp) {
                        mp.pickCup(i);
                      } else {
                        setSoloGuess(i);
                      }
                    }}
                    className={`rounded-2xl border-2 py-3 px-2 font-display text-base sm:text-lg font-bold transition cursor-pointer disabled:cursor-not-allowed ${
                      selected
                        ? 'border-[var(--accent-pink)] bg-[var(--accent-pink)] text-white scale-[1.02]'
                        : 'border-[var(--border-line)] bg-[var(--surface-card)] text-[var(--ink-primary)] hover:border-[var(--accent-pink)] disabled:opacity-60'
                    }`}
                  >
                    Cup {label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Primary Action Button (Solo Mix vs Multiplayer Lock In) */}
        {!done && (
          <div className="mt-3 space-y-2">
            {isMp && activeRoom ? (
              activeRoom.status === 'revealing' ? (
                <button
                  type="button"
                  disabled
                  className="w-full rounded-2xl bg-[var(--accent-mint)] px-5 py-3.5 font-display text-lg font-bold text-white opacity-75"
                >
                  Everyone locked in! Mixing all three… 🫧
                </button>
              ) : yourSlot ? (
                myLockedIn ? (
                  <button
                    type="button"
                    disabled
                    className="w-full inline-flex items-center justify-center gap-2 rounded-2xl border-2 border-[var(--accent-mint)] bg-[var(--surface-subtle)] px-5 py-3.5 font-display text-lg font-bold text-[var(--accent-mint)]"
                  >
                    <Lock className="h-5 w-5" />
                    Locked In! Waiting for other teams ({activeRoom.lockedCount}/{activeRoom.teams.length})
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={myGuess < 0}
                    onClick={() => {
                      ensureAudio();
                      sfx.lock();
                      mp.lockIn();
                    }}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-[var(--accent-mint)] px-5 py-3.5 font-display text-lg font-bold text-white shadow-sm hover:opacity-95 disabled:opacity-50 disabled:cursor-not-allowed transition cursor-pointer"
                  >
                    <Lock className="h-5 w-5" />
                    {myGuess < 0 ? 'Pick a cup first 👆' : `Lock In Cup ${CUP_LABELS[myGuess]}`}
                  </button>
                )
              ) : (
                <div className="rounded-2xl bg-[var(--surface-subtle)] p-3 text-center text-sm font-medium text-[var(--ink-muted)]">
                  Spectating room {activeRoom.code} — waiting for teams to lock in ({activeRoom.lockedCount}/
                  {activeRoom.teams.length}).
                </div>
              )
            ) : (
              <button
                type="button"
                disabled={soloMixing || soloGuess < 0}
                onClick={handleSoloMix}
                className="w-full rounded-2xl bg-[var(--accent-mint)] px-5 py-3.5 font-display text-lg font-bold text-white shadow-sm hover:opacity-95 disabled:opacity-50 disabled:cursor-not-allowed transition cursor-pointer"
              >
                {soloMixing
                  ? 'Fizzing… 🫧'
                  : soloGuess < 0
                    ? 'Pick a cup first 👆'
                    : 'Mix all three! 🫧'}
              </button>
            )}

            {isMp &&
              activeRoom &&
              activeRoom.isHost &&
              activeRoom.status === 'picking' &&
              disconnectedTeamsExist &&
              allConnectedLocked && (
                <button
                  type="button"
                  onClick={() => {
                    sfx.click();
                    mp.forceReveal();
                  }}
                  className="w-full rounded-xl border border-[var(--border-line)] bg-[var(--surface-subtle)] px-4 py-2 text-xs font-semibold text-[var(--ink-primary)] hover:opacity-90 transition cursor-pointer"
                >
                  Reveal now without offline team
                </button>
              )}
          </div>
        )}

        {/* Round Status & Explanation Box */}
        <div
          aria-live="polite"
          className="mt-3 rounded-2xl bg-[var(--surface-subtle)] p-3.5 text-sm leading-relaxed text-[var(--ink-primary)]"
        >
          {done && outcome ? (
            <div className="space-y-1.5">
              {soloTimedOut && !isMp && (
                <p className="font-bold text-[var(--accent-pink)]">
                  ⏰ Time’s up! No cup was mixed within 1 minute — you lose this round (0 points).
                </p>
              )}
              <div className="flex flex-wrap gap-3 font-semibold">
                {outcome.teamOutcomes.map((to) => (
                  <span key={to.teamIndex} className="inline-flex items-center gap-1.5">
                    <CharacterAvatar emoji={to.emoji} slotIndex={to.teamIndex} size="xs" />
                    <span>{to.name}:</span>
                    {to.correct ? (
                      <span className="text-[var(--accent-mint)]">
                        ✅ +{to.pointsEarned}
                        {to.newStreak >= 2 ? ' 🔥' : ''}
                      </span>
                    ) : to.guessIndex < 0 ? (
                      <span className="text-[var(--accent-pink)]">⏰ Time’s up (no pick)</span>
                    ) : (
                      <span className="text-[var(--accent-pink)]">❌</span>
                    )}
                  </span>
                ))}
              </div>
              <p>
                <strong>Cup {outcome.winnerLabel}</strong> fizzed fastest (
                <span className="tabular-nums font-semibold">{outcome.bestRate}</span> bubbles/s),{' '}
                <span className="tabular-nums">{outcome.ratio}×</span> faster than the slowest cup.
              </p>
              <p>💡 {round.why}</p>
              <p className="text-[var(--ink-muted)] italic">🤓 {round.fact}</p>
            </div>
          ) : mixing ? (
            <p className="font-semibold">Everyone is locked in — watch the fizz race!</p>
          ) : isMp && activeRoom ? (
            myLockedIn ? (
              <p>
                You locked in <strong>Cup {CUP_LABELS[myGuess]}</strong>. Results will show automatically as soon as every team clicks Lock In!
              </p>
            ) : myGuess >= 0 ? (
              <p>
                You selected <strong>Cup {CUP_LABELS[myGuess]}</strong>. Click <strong>Lock In</strong> when your team is ready!
              </p>
            ) : (
              <p>Pick the cup your team thinks will fizz fastest, then click Lock In.</p>
            )
          ) : (
            <p>
              {soloGuess >= 0
                ? `You picked Cup ${CUP_LABELS[soloGuess]}. Press Mix all three!`
                : 'Tap the cup you think will fizz fastest.'}
            </p>
          )}
        </div>

        {/* Next Round / Individual See Results CTA */}
        {done && (
          <div className="mt-3">
            {isMp && activeRoom ? (
              roundIndex >= ROUNDS.length - 1 ? (
                <button
                  type="button"
                  onClick={() => {
                    sfx.click();
                    setLocalMpResultsViewed(true);
                    if (yourSlot) {
                      mp.viewResults();
                    }
                  }}
                  className="w-full rounded-2xl bg-[var(--accent-blue)] px-5 py-3.5 font-display text-lg font-bold text-white shadow-sm hover:opacity-95 transition cursor-pointer"
                >
                  See results 🏆
                </button>
              ) : activeRoom.isHost ? (
                <button
                  type="button"
                  onClick={() => {
                    sfx.click();
                    mp.nextRound();
                  }}
                  className="w-full rounded-2xl bg-[var(--accent-blue)] px-5 py-3.5 font-display text-lg font-bold text-white shadow-sm hover:opacity-95 transition cursor-pointer"
                >
                  Next round ➡️
                </button>
              ) : (
                <div className="rounded-2xl border border-[var(--border-line)] bg-[var(--surface-card)] p-3 text-center text-sm font-semibold text-[var(--ink-muted)]">
                  Waiting for the host to continue to the next round…
                </div>
              )
            ) : (
              <button
                type="button"
                onClick={handleSoloNext}
                className="w-full rounded-2xl bg-[var(--accent-blue)] px-5 py-3.5 font-display text-lg font-bold text-white shadow-sm hover:opacity-95 transition cursor-pointer"
              >
                {roundIndex < ROUNDS.length - 1 ? 'Next round ➡️' : 'See results 🏆'}
              </button>
            )}
          </div>
        )}
      </section>
    );
  };

  const isMenuScreen = screen === 'start' && !inMultiplayer;
  const isLobbyScreen = inMultiplayer && mp.room?.status === 'lobby';
  const showMenuBackground = isMenuScreen || isLobbyScreen;
  const isActiveGameplay =
    (inMultiplayer &&
      mp.room &&
      (mp.room.status === 'picking' ||
        mp.room.status === 'revealing' ||
        mp.room.status === 'round_result')) ||
    (!inMultiplayer && screen === 'solo_game');

  return (
    <div
      className={`relative min-h-screen pb-16 overflow-x-clip ${
        isZeroOutOfSixEnding ? 'zero-ending-theme bg-[#141416]' : ''
      }`}
    >
      {/* Menu Scrolling DDLC Polka-Dot Background (not shown during active gameplay or 0/6 scary ending) */}
      {showMenuBackground && !isZeroOutOfSixEnding && <MenuBackground />}

      {/* 0/6 Scary Ending Background + Screen Glitches */}
      {isZeroOutOfSixEnding && (
        <>
          <div
            aria-hidden="true"
            data-testid="scary-bg"
            className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#111113]"
          >
            <img
              src={CLUB_ASSETS.scaryBg}
              alt=""
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover object-center opacity-85 scary-bg-motion"
            />
            <div className="scary-vignette absolute inset-0" />
            <div className="scary-scanlines absolute inset-0" />
          </div>

          <div
            aria-hidden="true"
            data-testid="scary-screen-glitches"
            className="pointer-events-none fixed inset-0 z-30 overflow-hidden"
          >
            <div className="scary-screen-flicker absolute inset-0" />
            <div className="scary-glitch-bar-a absolute left-0 right-0 top-[18%] h-3" />
            <div className="scary-glitch-bar-b absolute left-0 right-0 top-[46%] h-5" />
            <div className="scary-glitch-bar-a absolute left-0 right-0 top-[74%] h-2.5" />
          </div>
        </>
      )}

      {/* Click-triggered glitch flash when trying to mute on 0/6 */}
      {isZeroOutOfSixEnding && muteGlitchFlashActive && (
        <div
          key={muteGlitchFlashCount}
          aria-hidden="true"
          data-testid="scary-click-glitch"
          className="pointer-events-none fixed inset-0 z-[60] scary-click-flash"
        />
      )}

      {/* 5-second black fadeout when entering 0/6 ending */}
      {showZeroEntryFade && isZeroOutOfSixEnding && (
        <div
          aria-hidden="true"
          data-testid="scary-entry-blackout"
          className="pointer-events-none fixed inset-0 z-50 bg-black scary-intro-fadeout"
        />
      )}

      {/* 3-second absolute black screen before navigating away from 0/6 ending */}
      {scaryExitPending && (
        <div
          role="status"
          aria-live="polite"
          aria-label="Transitioning"
          data-testid="scary-exit-blackout"
          className="fixed inset-0 z-[70] bg-black"
        />
      )}

      {/* During-Game Classroom Background (shown strictly while playing the game) */}
      {isActiveGameplay && (
        <div
          aria-hidden="true"
          data-testid="game-bg-classroom"
          className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
        >
          <img
            src={CLUB_ASSETS.gameBg}
            alt=""
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover object-center"
          />
          <div className="absolute inset-0 bg-white/30 dark:bg-[#090f1e]/60 transition-colors duration-200" />
        </div>
      )}

      <canvas
        ref={confettiCanvasRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-50 h-full w-full"
      />

      <main className="relative z-10 mx-auto max-w-2xl px-4 pt-3 sm:pt-4">
        {/* Compact Game Utility Strip: Exit + Theme Toggle + Sound Toggle */}
        <div className="flex items-center justify-between gap-2 mb-2">
          <div>
            {(screen !== 'start' || inMultiplayer) && (
              <button
                type="button"
                disabled={isZeroLocked}
                onClick={() => {
                  if (isZeroLocked) return;
                  runWithScaryExitTransition(handleExitToMenu);
                }}
                aria-label="Exit to main menu"
                className={
                  isZeroLocked
                    ? 'inline-flex h-10 items-center gap-1.5 rounded-full border-2 border-[#52525b] bg-[#27272a]/95 px-3.5 text-xs font-bold text-[#71717a] opacity-60 shadow-sm cursor-not-allowed whitespace-nowrap'
                    : isZeroOutOfSixEnding
                      ? 'inline-flex h-10 items-center gap-1.5 rounded-full border-2 border-[#52525b] bg-[#27272a]/95 px-3.5 text-xs font-bold text-[#d4d4d8] shadow-sm hover:bg-[#3f3f46] transition cursor-pointer whitespace-nowrap'
                      : 'inline-flex h-10 items-center gap-1.5 rounded-full border-2 border-[var(--border-line)] bg-[var(--surface-card)]/95 px-3.5 text-xs font-bold text-[var(--ink-primary)] shadow-sm hover:border-[var(--accent-pink)] transition cursor-pointer whitespace-nowrap'
                }
              >
                <ArrowLeft className="h-4 w-4" />
                <span>{isZeroLocked ? 'Just Monika' : 'Exit'}</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={isZeroLocked}
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className={
                isZeroLocked
                  ? 'inline-flex h-10 items-center gap-1.5 rounded-full border-2 border-[#52525b] bg-[#27272a]/95 px-3.5 text-xs font-bold text-[#71717a] opacity-60 shadow-sm cursor-not-allowed whitespace-nowrap'
                  : isZeroOutOfSixEnding
                    ? 'inline-flex h-10 items-center gap-1.5 rounded-full border-2 border-[#52525b] bg-[#27272a]/95 px-3.5 text-xs font-bold text-[#d4d4d8] shadow-sm hover:bg-[#3f3f46] transition cursor-pointer whitespace-nowrap'
                    : 'inline-flex h-10 items-center gap-1.5 rounded-full border-2 border-[var(--border-line)] bg-[var(--surface-card)]/95 px-3.5 text-xs font-bold text-[var(--ink-primary)] shadow-sm hover:border-[var(--accent-blue)] transition cursor-pointer whitespace-nowrap'
              }
            >
              {theme === 'dark' ? (
                <>
                  <Sun
                    className={`h-4 w-4 ${
                      isZeroOutOfSixEnding ? 'text-[#a1a1aa]' : 'text-[var(--accent-sun)]'
                    }`}
                  />
                  <span>{isZeroLocked ? 'Just Monika' : 'Light'}</span>
                </>
              ) : (
                <>
                  <Moon
                    className={`h-4 w-4 ${
                      isZeroOutOfSixEnding ? 'text-[#a1a1aa]' : 'text-[var(--accent-blue)]'
                    }`}
                  />
                  <span>{isZeroLocked ? 'Just Monika' : 'Dark'}</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={toggleMute}
              title={isZeroLocked ? "You can't turn this off." : undefined}
              aria-label={
                isZeroLocked
                  ? 'Music locked on'
                  : muted
                    ? 'Unmute sound'
                    : 'Mute sound'
              }
              className={
                isZeroLocked
                  ? 'inline-flex h-10 w-10 items-center justify-center rounded-full border-2 border-[#52525b] bg-[#27272a]/95 text-[#71717a] shadow-sm cursor-not-allowed opacity-75'
                  : isZeroOutOfSixEnding
                    ? 'inline-flex h-10 w-10 items-center justify-center rounded-full border-2 border-[#52525b] bg-[#27272a]/95 text-[#d4d4d8] shadow-sm hover:bg-[#3f3f46] transition cursor-pointer'
                    : 'inline-flex h-10 w-10 items-center justify-center rounded-full border-2 border-[var(--border-line)] bg-[var(--surface-card)]/95 text-[var(--ink-primary)] shadow-sm hover:border-[var(--accent-pink)] transition cursor-pointer'
              }
            >
              {isZeroLocked ? (
                <Volume2 className="h-4 w-4" />
              ) : muted ? (
                <VolumeX className="h-4 w-4" />
              ) : (
                <Volume2 className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>

        {isZeroLocked && muteTauntVisible && (
          <div className="mb-2 flex justify-end">
            <p
              role="status"
              data-testid="mute-taunt"
              className="rounded-xl border border-[#52525b] bg-[#1c1c1f] px-3 py-1 font-mono-code text-xs font-bold text-[#e4e4e7] shadow-md"
            >
              You can&apos;t turn this off.
            </p>
          </div>
        )}

        {/* Hero Logo on Menu & Lobby; Compact Club Emblem elsewhere */}
        {showMenuBackground ? (
          <header className="text-center mb-3">
            <img
              src={CLUB_ASSETS.logo}
              alt="Fizz Race: Chemistry Club!"
              referrerPolicy="no-referrer"
              className="mx-auto h-40 w-40 sm:h-48 sm:w-48 object-contain drop-shadow-md select-none"
            />
            <h1 className="sr-only">Fizz Race: Chemistry Club!</h1>
          </header>
        ) : (
          <header className="mb-2.5 flex items-center justify-center gap-3">
            <div
              className={
                isZeroOutOfSixEnding
                  ? 'inline-flex items-center gap-2.5 rounded-2xl border-2 border-[#52525b] bg-[#27272a]/95 px-3.5 py-1 shadow-sm grayscale'
                  : 'inline-flex items-center gap-2.5 rounded-2xl border-2 border-[var(--border-line)] bg-[var(--surface-card)]/95 px-3.5 py-1 shadow-sm'
              }
            >
              <img
                src={CLUB_ASSETS.logo}
                alt="Fizz Race: Chemistry Club!"
                referrerPolicy="no-referrer"
                className="h-8 w-8 sm:h-9 sm:w-9 object-contain select-none"
              />
              <h1
                className={`font-display text-base sm:text-lg font-bold tracking-tight whitespace-nowrap ${
                  isZeroOutOfSixEnding ? 'scary-text-distort text-[#d4d4d8]' : 'text-[var(--ink-primary)]'
                }`}
              >
                {isZeroOutOfSixEnding ? 'Fizz R█ce: Ch█mistry Cl█b!' : 'Fizz Race: Chemistry Club!'}
              </h1>
            </div>
          </header>
        )}

        {mp.error && (
          <div
            role="alert"
            className="mb-4 flex items-center justify-between gap-3 rounded-2xl border-2 border-[var(--accent-pink)] bg-[var(--surface-card)] px-4 py-3 text-sm font-medium text-[var(--ink-primary)] shadow-sm"
          >
            <span>{mp.error}</span>
            <button
              type="button"
              onClick={mp.clearError}
              className="text-xs font-bold text-[var(--accent-pink)] underline cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Route Views */}
        {screen === 'extended' ? (
          <ExtendedBoardwork
            onBackToStart={() => {
              if (inMultiplayer) mp.leaveRoom();
              setScreen('start');
            }}
          />
        ) : inMultiplayer && mp.room ? (
          mp.room.status === 'lobby' ? (
            <MultiplayerLobby
              room={mp.room}
              onJoinSlot={(slotIndex) => mp.joinRoom(mp.room!.code, slotIndex)}
              onRenameTeam={(name) => mp.renameTeam(name)}
              onSelectCharacter={(emoji) => mp.selectCharacter(emoji)}
              onStartRace={() => mp.startRace()}
              onLeaveRoom={() => {
                mp.leaveRoom();
                setScreen('start');
              }}
            />
          ) : isMpViewerOnResults ? (
            <LabReport
              teams={mp.room.teams.map((t) => ({
                emoji: t.emoji,
                name: t.name,
                score: t.score,
                streak: t.streak,
                correctCount: t.correctCount,
                isYou: t.isYou,
              }))}
              report={mp.room.report}
              isMultiplayer
              isHost={mp.room.isHost}
              zeroOutOfSix={isZeroOutOfSixEnding}
              perfectSix={isPerfectSixEnding}
              delayedMonikaNote={delayedMonikaNote}
              monikaDeleted={monikaDeleted}
              onOpenExtended={() => runWithScaryExitTransition(() => setScreen('extended'))}
              onPlayAgain={() => runWithScaryExitTransition(() => mp.restartRoom())}
              onLeaveToHome={() =>
                runWithScaryExitTransition(() => {
                  mp.leaveRoom();
                  setScreen('start');
                })
              }
            />
          ) : (
            renderActiveStage()
          )
        ) : screen === 'solo_game' ? (
          renderActiveStage()
        ) : screen === 'solo_fin' ? (
          <LabReport
            teams={[{ ...soloTeam, isYou: true }]}
            report={soloReport}
            isMultiplayer={false}
            isHost
            zeroOutOfSix={isZeroOutOfSixEnding}
            perfectSix={isPerfectSixEnding}
            delayedMonikaNote={delayedMonikaNote}
            monikaDeleted={monikaDeleted}
            onOpenExtended={() => runWithScaryExitTransition(() => setScreen('extended'))}
            onPlayAgain={() => runWithScaryExitTransition(() => setScreen('start'))}
          />
        ) : (
          /* Start / Mode Picker Screen (Pink in Light Mode, Black/Bluish in Dark Mode) */
          <section
            aria-label="Choose game mode"
            data-testid="menu-card"
            className="overflow-hidden rounded-3xl border-2 border-[var(--menu-card-border)] bg-[var(--menu-card-bg)] shadow-xl text-center transition-colors duration-200"
          >
            <div className="bg-[var(--menu-ribbon-bg)] px-5 py-3 text-[var(--menu-ribbon-text)]">
              <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight">
                Welcome to the Chemistry Club!
              </h2>
              <p className="text-xs sm:text-sm opacity-95">
                Pick your club member, then play Solo or race across devices
              </p>
            </div>

            <div className="p-4 sm:p-6">
              {/* Choose Your Club Member */}
              <div className="mb-4 rounded-2xl border border-[var(--menu-btn-border)] bg-[var(--menu-inner-bg)] p-3">
                <p className="font-display text-xs sm:text-sm font-bold text-[var(--ink-primary)] mb-2">
                  Choose Your Club Member
                </p>
                <div
                  className="grid grid-cols-4 gap-2"
                  role="group"
                  aria-label="Choose your club member"
                >
                  {CHARACTER_ORDER.map((id) => {
                    const char = CHARACTER_SPRITES[id];
                    const isSelected = selectedCharacter === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        aria-pressed={isSelected}
                        onClick={() => {
                          ensureAudio();
                          sfx.click();
                          setSelectedCharacter(id);
                        }}
                        className={`flex flex-col items-center justify-center gap-1 rounded-2xl border-2 px-2 py-2 text-xs font-bold transition-colors cursor-pointer ${
                          isSelected
                            ? 'border-[var(--accent-pink)] bg-[var(--accent-pink)]/15 ring-2 ring-[var(--accent-pink)]/30 text-[var(--ink-primary)] shadow-sm'
                            : 'border-[var(--menu-btn-border)] bg-[var(--menu-btn-bg)]/80 text-[var(--ink-muted)] hover:border-[var(--accent-pink)] hover:text-[var(--ink-primary)]'
                        }`}
                      >
                        <CharacterAvatar emoji={char.emojiToken} size="md" />
                        <span className="truncate">{char.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  data-start="true"
                  onClick={() => {
                    ensureAudio();
                    sfx.click();
                    startSoloGame();
                  }}
                  className="group flex items-center justify-between gap-3 rounded-2xl border-2 border-[var(--menu-btn-border)] bg-[var(--menu-btn-bg)] px-4 py-3 text-left shadow-xs hover:border-[var(--accent-pink)] hover:bg-[var(--menu-btn-hover)] transition cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <CharacterAvatar
                      emoji={characterIdToEmoji(selectedCharacter)}
                      slotIndex={0}
                      size="lg"
                    />
                    <div>
                      <div className="font-display text-lg font-bold text-[var(--ink-primary)] whitespace-nowrap">
                        Solo
                      </div>
                      <div className="text-xs text-[var(--ink-muted)] whitespace-nowrap">
                        1 player · {CHARACTER_SPRITES[selectedCharacter].name}
                      </div>
                    </div>
                  </div>
                </button>

                {([2, 3, 4] as const).map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => {
                      ensureAudio();
                      sfx.click();
                      mp.createRoom(n, undefined, characterIdToEmoji(selectedCharacter));
                    }}
                    className="group flex items-center justify-between gap-2 rounded-2xl border-2 border-[var(--menu-btn-border)] bg-[var(--menu-btn-bg)] px-4 py-3 text-left shadow-xs hover:border-[var(--accent-pink)] hover:bg-[var(--menu-btn-hover)] transition cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="font-display text-lg font-bold text-[var(--ink-primary)] whitespace-nowrap">
                        {n} Teams
                      </div>
                      <div className="text-xs text-[var(--ink-muted)] whitespace-nowrap">
                        Live multiplayer room
                      </div>
                    </div>
                    <div className="flex items-center -space-x-2 shrink-0">
                      {TEAM_PRESETS.slice(0, n).map((preset, idx) => (
                        <CharacterAvatar
                          key={preset.defaultName}
                          emoji={preset.emoji}
                          slotIndex={idx}
                          size="md"
                          className="transition-transform group-hover:scale-105"
                        />
                      ))}
                    </div>
                  </button>
                ))}
              </div>

              <div className="mt-4 rounded-2xl border border-[var(--menu-btn-border)] bg-[var(--menu-inner-bg)] p-3.5 sm:p-4">
                <h3 className="font-display text-sm sm:text-base font-bold text-[var(--ink-primary)] flex items-center justify-center gap-1.5">
                  <Users className="h-4 w-4 text-[var(--accent-pink)] dark:text-[var(--accent-blue)]" />
                  Join an existing room from another device
                </h3>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    ensureAudio();
                    sfx.click();
                    mp.joinRoom(joinCodeInput);
                  }}
                  className="mt-2.5 flex flex-col sm:flex-row gap-2 max-w-md mx-auto"
                >
                  <label htmlFor="join-room-code" className="sr-only">
                    Room code
                  </label>
                  <input
                    id="join-room-code"
                    type="text"
                    maxLength={6}
                    value={joinCodeInput}
                    onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                    placeholder="Enter room code (e.g. FIZZ)"
                    className="flex-1 rounded-2xl border-2 border-[var(--menu-btn-border)] bg-[var(--menu-btn-bg)] px-4 py-2 text-center font-mono-code text-base font-bold uppercase tracking-widest text-[var(--ink-primary)] placeholder:font-sans placeholder:normal-case placeholder:tracking-normal placeholder:font-normal placeholder:text-[var(--ink-muted)] focus:outline-none focus:border-[var(--accent-pink)] dark:focus:border-[var(--accent-blue)]"
                  />
                  <button
                    type="submit"
                    className="rounded-2xl bg-[var(--accent-pink)] dark:bg-[var(--accent-blue)] px-5 py-2 font-display text-base font-bold text-white hover:opacity-95 transition cursor-pointer whitespace-nowrap"
                  >
                    Join Room
                  </button>
                </form>
              </div>

              <div className="mt-4">
                <button
                  type="button"
                  onClick={() => {
                    ensureAudio();
                    sfx.click();
                    setScreen('extended');
                  }}
                  className="inline-flex items-center justify-center gap-2 rounded-2xl border-2 border-[var(--menu-btn-border)] bg-[var(--menu-btn-bg)] px-4 py-2.5 text-xs sm:text-sm font-bold text-[var(--ink-primary)] hover:border-[var(--accent-pink)] hover:bg-[var(--menu-btn-hover)] transition cursor-pointer whitespace-nowrap"
                >
                  <FlaskConical className="h-4 w-4 text-[var(--accent-pink)] dark:text-[var(--accent-blue)]" />
                  Extended Rate Law Boardwork
                </button>
              </div>
            </div>
          </section>
        )}
      </main>

      {screen !== 'extended' && (
        <HowToPlayButton
          onClick={() => setHowToOpen(true)}
          zeroOutOfSix={isZeroOutOfSixEnding}
        />
      )}
      <HowToPlayModal
        open={howToOpen}
        onClose={() => setHowToOpen(false)}
        zeroOutOfSix={isZeroOutOfSixEnding}
        monikaDeleted={monikaDeleted}
        onDeleteMonika={handleDeleteMonika}
      />
    </div>
  );
}
