import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ROUNDS,
  buildLabReportText,
  buildMonikaInterpretation,
  buildRoundCups,
  generateMysteryRateLaw,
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
