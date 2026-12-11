import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DELAYED_MONIKA_NOTE_MS,
  DISTORTED_COPY_TEXT,
  PICK_TIMEOUT_SECONDS,
  ROUNDS,
  buildDistortedLabReportText,
  buildDistortedMonikaInterpretation,
  buildLabReportText,
  buildMonikaInterpretation,
  buildRoundCups,
  corruptTextWithBlocks,
  generateMysteryRateLaw,
  getRemainingPickSeconds,
  isPerfectSixForViewer,
  isZeroScoreForViewer,
  scoreRound,
} from './rules.ts';

test('buildRoundCups preserves ingredient pairs and computes k*v*b rate', () => {
  const cups = buildRoundCups(0, () => 0.5);
  assert.equal(cups.length, 3);
  for (const cup of cups) {
    assert.equal(cup.rate, 3 * cup.vinegar * cup.bakingSoda);
  }
  const rates = cups.map((c) => c.rate).sort((a, b) => a - b);
  assert.deepEqual(rates, [6, 12, 18]);
});

test('scoreRound awards 1 point for correct guess and +1 streak bonus at 2+ in a row', () => {
  const cups = [
    { vinegar: 1, bakingSoda: 2, rate: 6 },
    { vinegar: 3, bakingSoda: 2, rate: 18 },
    { vinegar: 2, bakingSoda: 2, rate: 12 },
  ];
  const teams = [
    { emoji: '🐱', name: 'Team 1', score: 1, streak: 1, correctCount: 1 },
    { emoji: '🐶', name: 'Team 2', score: 2, streak: 2, correctCount: 2 },
  ];

  const { updatedTeams, outcome } = scoreRound(cups, teams, [1, 0]);
  assert.equal(outcome.winnerIndex, 1);
  assert.equal(outcome.winnerLabel, 'B');
  assert.equal(outcome.bestRate, 18);
  assert.equal(outcome.ratio, 3);
  assert.equal(outcome.anyCorrect, true);

  // Team 1 was on streak 1 -> now streak 2 -> earns 1 + 1 = 2 pts
  assert.equal(updatedTeams[0].streak, 2);
  assert.equal(updatedTeams[0].score, 3);
  assert.equal(updatedTeams[0].correctCount, 2);

  // Team 2 guessed wrong -> streak resets to 0 -> earns 0 pts
  assert.equal(updatedTeams[1].streak, 0);
  assert.equal(updatedTeams[1].score, 2);
});

test('generateMysteryRateLaw satisfies rate = k * A^m * B^n for all 5 trials', () => {
  const mystery = generateMysteryRateLaw(() => 0.4);
  assert.equal(mystery.trials.length, 5);
  for (const t of mystery.trials) {
    assert.equal(t.r, mystery.k * t.a ** mystery.m * t.b ** mystery.n);
  }
});

test('buildLabReportText outputs title, entries, and conclusion', () => {
  const txt = buildLabReportText([
    {
      roundTitle: ROUNDS[0].title,
      keyTakeaway: ROUNDS[0].keyTakeaway,
      winnerLabel: 'C',
      vinegar: 3,
      bakingSoda: 2,
      bestRate: 18,
      ratio: 3,
    },
  ]);
  assert.match(txt, /FIZZ LAB REPORT/);
  assert.match(txt, /Cup C won/);
  assert.match(txt, /Conclusion:/);
});

test('buildMonikaInterpretation summarizes solo and multiplayer outcomes with peak rate', () => {
  const sampleReport = [
    {
      roundTitle: ROUNDS[5].title,
      keyTakeaway: ROUNDS[5].keyTakeaway,
      winnerLabel: 'A',
      vinegar: 3,
      bakingSoda: 3,
      bestRate: 27,
      ratio: 2.3,
    },
  ];

  const soloHigh = buildMonikaInterpretation(
    [{ emoji: '🧑‍🔬', name: 'You', score: 9, streak: 3, correctCount: 5 }],
    sampleReport,
  );
  assert.match(soloHigh.headline, /nailed/i);
  assert.match(soloHigh.takeaway, /27 bubbles\/s/);

  const mpTie = buildMonikaInterpretation(
    [
      { emoji: '🐱', name: 'Team 1', score: 5, streak: 1, correctCount: 4 },
      { emoji: '🐶', name: 'Team 2', score: 5, streak: 0, correctCount: 4 },
    ],
    sampleReport,
  );
  assert.match(mpTie.headline, /tie/i);
  assert.match(mpTie.summary, /Team 1 & Team 2/);
});

test('getRemainingPickSeconds returns 60s ceiling down to 0 and timed-out guess (-1) loses streak', () => {
  assert.equal(getRemainingPickSeconds(null, 1000), 0);
  const now = 10_000;
  const deadline = now + PICK_TIMEOUT_SECONDS * 1000;
  assert.equal(getRemainingPickSeconds(deadline, now), 60);
  assert.equal(getRemainingPickSeconds(deadline, now + 59_100), 1);
  assert.equal(getRemainingPickSeconds(deadline, now + 60_000), 0);
  assert.equal(getRemainingPickSeconds(deadline, now + 65_000), 0);

  const cups = [
    { vinegar: 1, bakingSoda: 2, rate: 6 },
    { vinegar: 3, bakingSoda: 2, rate: 18 },
    { vinegar: 2, bakingSoda: 2, rate: 12 },
  ];
  const teams = [{ emoji: '🐰', name: 'You', score: 3, streak: 2, correctCount: 2 }];
  const { updatedTeams, outcome } = scoreRound(cups, teams, [-1]);
  assert.equal(outcome.anyCorrect, false);
  assert.equal(outcome.teamOutcomes[0].guessIndex, -1);
  assert.equal(outcome.teamOutcomes[0].correct, false);
  assert.equal(outcome.teamOutcomes[0].pointsEarned, 0);
  assert.equal(updatedTeams[0].score, 3);
  assert.equal(updatedTeams[0].streak, 0);
});

test('isZeroScoreForViewer only triggers for the specific viewer with 0 correct answers', () => {
  const mpTeams = [
    { correctCount: 4 },
    { correctCount: 0 },
    { correctCount: 1 },
  ];
  assert.equal(isZeroScoreForViewer(mpTeams, 0), false);
  assert.equal(isZeroScoreForViewer(mpTeams, 1), true);
  assert.equal(isZeroScoreForViewer(mpTeams, 2), false);
  assert.equal(isZeroScoreForViewer(mpTeams, null), false);
  assert.equal(isZeroScoreForViewer([{ correctCount: 0 }], 0), true);
  assert.equal(isZeroScoreForViewer([{ correctCount: 1 }], 0), false);
});

test('corruptTextWithBlocks deterministically scatters block characters throughout text and notes', () => {
  const question = 'How do the amounts of vinegar and baking soda change how fast the fizz forms?';
  const a = corruptTextWithBlocks(question, 7);
  const b = corruptTextWithBlocks(question, 7);
  assert.equal(a, b);
  assert.ok(a.includes('█'));
  assert.notEqual(a, question);

  const notes = buildDistortedMonikaInterpretation();
  assert.equal(notes.headline, 'I deleted everyone so nobody could see your terrible score.');
  assert.ok(notes.summary.includes('█'));
  assert.ok(notes.takeaway.includes('█'));

  const distortedReport = buildDistortedLabReportText([
    {
      roundTitle: ROUNDS[0].title,
      keyTakeaway: ROUNDS[0].keyTakeaway,
      winnerLabel: 'C',
      vinegar: 3,
      bakingSoda: 2,
      bestRate: 18,
      ratio: 3,
    },
  ]);
  assert.ok(distortedReport.includes('█'));
  assert.equal(DISTORTED_COPY_TEXT, "There's a little devil inside all of us");
});

test('isPerfectSixForViewer triggers only when the viewer gets all 6 out of 6 correct', () => {
  const mpTeams = [
    { correctCount: 6 },
    { correctCount: 5 },
    { correctCount: 0 },
  ];
  assert.equal(isPerfectSixForViewer(mpTeams, 0), true);
  assert.equal(isPerfectSixForViewer(mpTeams, 1), false);
  assert.equal(isPerfectSixForViewer(mpTeams, 2), false);
  assert.equal(isPerfectSixForViewer(mpTeams, null), false);
  assert.equal(isPerfectSixForViewer([{ correctCount: 6 }], 0), true);
  assert.equal(isPerfectSixForViewer([{ correctCount: 5 }], 0), false);
});

test('DELAYED_MONIKA_NOTE_MS waits 1 minute before swapping Monika club note', () => {
  assert.equal(DELAYED_MONIKA_NOTE_MS, 60_000);
});


