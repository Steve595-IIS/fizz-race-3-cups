export const RATE_CONSTANT_K = 3;
export const CUP_LABELS = ['A', 'B', 'C'] as const;
export const PICK_TIMEOUT_SECONDS = 60;
export const PICK_TIMEOUT_MS = PICK_TIMEOUT_SECONDS * 1000;

export function getRemainingPickSeconds(deadlineAt: number | null, now: number = Date.now()): number {
  if (deadlineAt === null) return 0;
  return Math.max(0, Math.ceil((deadlineAt - now) / 1000));
}

export interface RoundConfig {
  id: number;
  title: string;
  ask: string;
  cfg: readonly [number, number][];
  why: string;
  keyTakeaway: string;
  fact: string;
}

export interface CupSpec {
  vinegar: number;
  bakingSoda: number;
  rate: number;
}

export interface TeamPreset {
  emoji: string;
  defaultName: string;
}

export const TEAM_PRESETS: readonly TeamPreset[] = [
  { emoji: '🐱', defaultName: 'Team 1' },
  { emoji: '🐶', defaultName: 'Team 2' },
  { emoji: '🐰', defaultName: 'Team 3' },
  { emoji: '🦊', defaultName: 'Team 4' },
];

export const ROUNDS: readonly RoundConfig[] = [
  {
    id: 1,
    title: 'Round 1: Different vinegar',
    ask: 'Same baking soda in every cup, but different amounts of vinegar. Which cup fizzes fastest?',
    cfg: [
      [1, 2],
      [2, 2],
      [3, 2],
    ],
    why: 'Only the vinegar changed. More vinegar means more vinegar particles bumping into the baking soda, so the reaction goes faster.',
    keyTakeaway: 'More vinegar gives a faster rate.',
    fact: 'Vinegar is mostly water with about 5% acetic acid.',
  },
  {
    id: 2,
    title: 'Round 2: Different baking soda',
    ask: 'Same vinegar in every cup, but different amounts of baking soda. Which cup fizzes fastest?',
    cfg: [
      [2, 1],
      [2, 2],
      [2, 3],
    ],
    why: 'Only the baking soda changed. More baking soda means more particles to react with the vinegar, so the fizz is faster.',
    keyTakeaway: 'More baking soda gives a faster rate.',
    fact: 'The bubbles are carbon dioxide (CO₂) gas, the same gas in soda pop.',
  },
  {
    id: 3,
    title: 'Round 3: Mix-up!',
    ask: 'Now BOTH ingredients change. Think about each cup. Which one fizzes fastest?',
    cfg: [
      [3, 1],
      [2, 2],
      [1, 2],
    ],
    why: 'Both ingredients matter! A cup with lots of vinegar but only a little baking soda can still lose to a cup with a good amount of both.',
    keyTakeaway: 'Both ingredients affect the rate.',
    fact: 'Real chemists change one thing at a time so they know what caused the change.',
  },
  {
    id: 4,
    title: 'Round 4: Double it!',
    ask: 'These cups hold 1, 2 and 4 cups of vinegar, with the same baking soda. How much faster do you think the winner is?',
    cfg: [
      [1, 2],
      [2, 2],
      [4, 2],
    ],
    why: 'Double the vinegar and the rate doubles. Four times the vinegar gives four times the rate. The rate and the amount grow together!',
    keyTakeaway: 'Doubling one ingredient doubles the rate.',
    fact: 'Chemists call this pattern “first order”. You’ll learn more about it soon!',
  },
  {
    id: 5,
    title: 'Round 5: Double both!',
    ask: 'Cup A has 1 of each. One cup has double of both. How much faster will the double-double cup be?',
    cfg: [
      [1, 1],
      [2, 2],
      [1, 2],
    ],
    why: 'Doubling both ingredients makes the rate 4 times faster, because 2 × 2 = 4. The two effects multiply!',
    keyTakeaway: 'Doubling both ingredients makes the rate 4 times faster.',
    fact: 'The effects of each ingredient multiply, they don’t just add up.',
  },
  {
    id: 6,
    title: 'Boss Round: Final fizz!',
    ask: 'Big amounts everywhere. Multiply the vinegar and baking soda in your head. Which cup wins?',
    cfg: [
      [3, 3],
      [2, 4],
      [4, 1],
    ],
    why: 'Multiply the two amounts: 3 × 3 = 9, 2 × 4 = 8, and 4 × 1 = 4. The biggest number wins!',
    keyTakeaway: 'The rate depends on both amounts together.',
    fact: 'Soon you’ll write this idea as a real rate law!',
  },
];

export interface TeamScoreState {
  emoji: string;
  name: string;
  score: number;
  streak: number;
  correctCount: number;
}

export interface TeamRoundOutcome {
  teamIndex: number;
  emoji: string;
  name: string;
  guessIndex: number;
  correct: boolean;
  pointsEarned: number;
  newStreak: number;
  totalScore: number;
}

export interface RoundOutcome {
  bestRate: number;
  lowRate: number;
  winnerIndex: number;
  winnerLabel: string;
  ratio: number;
  anyCorrect: boolean;
  teamOutcomes: TeamRoundOutcome[];
}

export interface ReportEntry {
  roundTitle: string;
  keyTakeaway: string;
  winnerLabel: string;
  vinegar: number;
  bakingSoda: number;
  bestRate: number;
  ratio: number;
}

export function shuffleArray<T>(items: readonly T[], rng: () => number = Math.random): T[] {
  const copy = items.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function buildRoundCups(roundIndex: number, rng: () => number = Math.random): CupSpec[] {
  const round = ROUNDS[roundIndex];
  if (!round) {
    throw new Error(`Invalid round index: ${roundIndex}`);
  }
  return shuffleArray(round.cfg, rng).map(([vinegar, bakingSoda]) => ({
    vinegar,
    bakingSoda,
    rate: RATE_CONSTANT_K * vinegar * bakingSoda,
  }));
}

export function scoreRound(
  cups: readonly CupSpec[],
  teams: readonly TeamScoreState[],
  guesses: readonly number[],
): { updatedTeams: TeamScoreState[]; outcome: RoundOutcome } {
  const rates = cups.map((c) => c.rate);
  const bestRate = Math.max(...rates);
  const lowRate = Math.min(...rates);
  const winnerIndex = rates.indexOf(bestRate);
  const ratio = Number((bestRate / lowRate).toFixed(1));

  let anyCorrect = false;
  const teamOutcomes: TeamRoundOutcome[] = [];

  const updatedTeams = teams.map((team, idx) => {
    const guessIndex = guesses[idx] ?? -1;
    const guessedCup = guessIndex >= 0 ? cups[guessIndex] : undefined;
    const correct = Boolean(guessedCup && guessedCup.rate === bestRate);
    const nextStreak = correct ? team.streak + 1 : 0;
    const pointsEarned = correct ? 1 + (nextStreak >= 2 ? 1 : 0) : 0;
    if (correct) {
      anyCorrect = true;
    }
    const nextScore = team.score + pointsEarned;
    const nextCorrectCount = team.correctCount + (correct ? 1 : 0);

    teamOutcomes.push({
      teamIndex: idx,
      emoji: team.emoji,
      name: team.name,
      guessIndex,
      correct,
      pointsEarned,
      newStreak: nextStreak,
      totalScore: nextScore,
    });

    return {
      ...team,
      score: nextScore,
      streak: nextStreak,
      correctCount: nextCorrectCount,
    };
  });

  return {
    updatedTeams,
    outcome: {
      bestRate,
      lowRate,
      winnerIndex,
      winnerLabel: CUP_LABELS[winnerIndex] ?? 'A',
      ratio,
      anyCorrect,
      teamOutcomes,
    },
  };
}

export interface ExtendedTrial {
  a: number;
  b: number;
  r: number;
}

export interface MysteryRateLaw {
  m: number;
  n: number;
  k: number;
  trials: ExtendedTrial[];
}

export type ExtendedStepKey = 'm' | 'n' | 'k' | 'all';

export function generateMysteryRateLaw(rng: () => number = Math.random): MysteryRateLaw {
  const m = Math.floor(rng() * 3);
  const n = Math.floor(rng() * 3);
  const k = 1 + Math.floor(rng() * 4);
  const base: readonly [number, number][] = [
    [1, 1],
    [2, 1],
    [1, 2],
    [2, 2],
    [3, 2],
  ];
  const trials = base.map(([a, b]) => ({
    a,
    b,
    r: k * a ** m * b ** n,
  }));
  return { m, n, k, trials };
}

export function buildLabReportText(report: readonly ReportEntry[]): string {
  const lines = report.map(
    (entry, index) =>
      `${index + 1}. ${entry.roundTitle}: Cup ${entry.winnerLabel} won (${entry.vinegar} cups vinegar, ${entry.bakingSoda} cups baking soda) at ${entry.bestRate} bubbles/s, ${entry.ratio}x the slowest. ${entry.keyTakeaway}`,
  );
  return (
    'FIZZ LAB REPORT\n' +
    'Question: How do the amounts of vinegar and baking soda change how fast the fizz forms?\n\n' +
    lines.join('\n') +
    '\n\nConclusion: The more vinegar or baking soda we use, the faster the rate. Doubling one ingredient doubles the rate, and doubling both makes it 4 times faster.'
  );
}

export interface MonikaInterpretation {
  headline: string;
  summary: string;
  takeaway: string;
}

export function buildMonikaInterpretation(
  teams: readonly TeamScoreState[],
  report: readonly ReportEntry[],
): MonikaInterpretation {
  const ranked = [...teams].sort((a, b) => b.score - a.score);
  const top = ranked[0];
  const isMultiplayer = ranked.length > 1;
  const isTie = isMultiplayer && ranked[1].score === top.score;
  const fastestEntry = report.reduce<ReportEntry | null>(
    (best, cur) => (!best || cur.bestRate > best.bestRate ? cur : best),
    null,
  );

  let headline = 'Great lab work today!';
  let summary = '';

  if (isMultiplayer && top) {
    if (isTie) {
      const tiedNames = ranked
        .filter((t) => t.score === top.score)
        .map((t) => t.name)
        .join(' & ');
      headline = `It’s a close tie at ${top.score} points!`;
      summary = `${tiedNames} matched each other round for round with sharp reaction-rate instincts.`;
    } else {
      headline = `Nice win, ${top.name}!`;
      summary = `${top.name} led the Chemistry Club with ${top.score} points and ${top.correctCount} of ${ROUNDS.length} winning cups picked.`;
    }
  } else if (top) {
    if (top.correctCount >= 5) {
      headline = 'You nailed the fizz pattern!';
      summary = `${top.correctCount} out of ${ROUNDS.length} rounds right (${top.score} pts) shows you spotted how both ingredients multiply the reaction rate.`;
    } else if (top.correctCount >= 3) {
      headline = 'Solid chemistry instincts!';
      summary = `You got ${top.correctCount} out of ${ROUNDS.length} right (${top.score} pts). Keep multiplying the vinegar and baking soda amounts together!`;
    } else {
      headline = 'Every great chemist starts with data!';
      summary = `You scored ${top.score} points (${top.correctCount} of ${ROUNDS.length} right). Check the winning cups below—the fastest fizz always has the biggest product of both amounts.`;
    }
  }

  const takeaway = fastestEntry
    ? `Peak speed came in ${fastestEntry.roundTitle} (Cup ${fastestEntry.winnerLabel} at ${fastestEntry.bestRate} bubbles/s): doubling either ingredient doubles the rate, and doubling both makes it 4× faster!`
    : 'Doubling either ingredient doubles the reaction rate, and doubling both makes it 4× faster!';

  return { headline, summary, takeaway };
}

export function isZeroScoreForViewer(
  teams: readonly Pick<TeamScoreState, 'correctCount'>[],
  viewerSlotIndex: number | null,
): boolean {
  if (viewerSlotIndex === null || viewerSlotIndex < 0 || viewerSlotIndex >= teams.length) {
    return false;
  }
  return teams[viewerSlotIndex].correctCount === 0;
}

export function isPerfectSixForViewer(
  teams: readonly Pick<TeamScoreState, 'correctCount'>[],
  viewerSlotIndex: number | null,
  totalRounds: number = ROUNDS.length,
): boolean {
  if (viewerSlotIndex === null || viewerSlotIndex < 0 || viewerSlotIndex >= teams.length) {
    return false;
  }
  return teams[viewerSlotIndex].correctCount === totalRounds;
}

export function corruptTextWithBlocks(text: string, seed: number = 0): string {
  if (!text) return text;
  const words = text.split(' ');
  let inserted = false;

  const corrupted = words.map((word, idx) => {
    if (!word) return word;
    const h = (idx * 31 + seed * 17 + word.charCodeAt(0) * 7 + text.length) % 12;
    const match = word.match(/^([^a-zA-Z0-9]*)([a-zA-Z0-9]+)([^a-zA-Z0-9]*)$/);
    if (!match) {
      if (h < 4) {
        inserted = true;
        return `${word} █`;
      }
      return word;
    }

    const [, lead, core, trail] = match;
    if (core.length >= 2 && h < 3) {
      inserted = true;
      return `${lead}${'█'.repeat(Math.min(core.length, 4))}${trail}`;
    }
    if (core.length >= 4 && h < 8) {
      inserted = true;
      const mid = Math.max(1, Math.min(core.length - 2, (idx + seed) % (core.length - 1)));
      const chars = core.split('');
      chars[mid] = '█';
      if (core.length >= 6 && h % 2 === 1 && mid + 1 < core.length - 1) {
        chars[mid + 1] = '█';
      }
      return `${lead}${chars.join('')}${trail}`;
    }
    if (h === 9) {
      inserted = true;
      return `${word} ██`;
    }
    return word;
  });

  let result = corrupted.join(' ');
  if (!inserted) {
    result = `${result} ███`;
  }
  return result;
}

export function buildDistortedMonikaInterpretation(): MonikaInterpretation {
  return {
    headline: corruptTextWithBlocks('Zero out of six... Nobody else is left.', 11),
    summary: corruptTextWithBlocks(
      'Not a single winning cup in six rounds. You deleted all the chemistry notes, did not you? Do not look away now.',
      23,
    ),
    takeaway: corruptTextWithBlocks(
      'Sayori, Yuri, and Natsuki are gone from the clubroom. Only Monika remains here.',
      37,
    ),
  };
}

export const DISTORTED_COPY_TEXT = "There's a little devil inside all of us";
export const DELAYED_MONIKA_NOTE_MS = 60_000;

export function buildDistortedLabReportText(report: readonly ReportEntry[]): string {
  return corruptTextWithBlocks(buildLabReportText(report), 41);
}

