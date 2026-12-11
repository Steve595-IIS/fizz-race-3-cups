import test from 'node:test';
import assert from 'node:assert/strict';
import {
  advanceToNextRound,
  changeOwnCharacter,
  createRoomState,
  expirePickingPhase,
  finalizeReveal,
  joinTeamSlot,
  lockInTeamPick,
  markTeamViewedResults,
  selectCupPick,
  serializeRoomForClient,
  startMultiplayerRace,
} from './rooms.ts';

test('multiplayer room supports 2-4 teams, keeps picks secret until everyone locks in, and reveals result', () => {
  const room = createRoomState(3, 'host-1', 'FIZZ');
  assert.equal(room.teams.length, 3);
  assert.equal(room.status, 'lobby');

  const j2 = joinTeamSlot(room, 'guest-2', 1, 'Bubblers');
  assert.equal(j2.ok, true);
  const j3 = joinTeamSlot(room, 'guest-3', 2, 'Fizzers');
  assert.equal(j3.ok, true);

  const started = startMultiplayerRace(room, 'host-1', () => 0.25);
  assert.equal(started.ok, true);
  assert.equal(room.status, 'picking');
  assert.ok(room.pickDeadlineAt !== null);

  // Teams pick cups; picks stay secret from other teams while picking
  assert.equal(selectCupPick(room, 'host-1', 0).ok, true);
  assert.equal(selectCupPick(room, 'guest-2', 1).ok, true);
  assert.equal(selectCupPick(room, 'guest-3', 2).ok, true);

  const viewForHostWhilePicking = serializeRoomForClient(room, 'host-1');
  assert.equal(viewForHostWhilePicking.teams[0].pick, 0);
  assert.equal(viewForHostWhilePicking.teams[1].hasPicked, true);
  assert.equal(viewForHostWhilePicking.teams[1].pick, null);
  assert.equal(viewForHostWhilePicking.teams[2].pick, null);

  // Locking in team 1 and 2 does NOT reveal yet
  const lock1 = lockInTeamPick(room, 'host-1');
  assert.deepEqual(lock1, { ok: true, everyoneLocked: false });
  assert.equal(room.status, 'picking');

  // Cannot change pick after locking in
  const repick = selectCupPick(room, 'host-1', 2);
  assert.equal(repick.ok, false);

  const lock2 = lockInTeamPick(room, 'guest-2');
  assert.deepEqual(lock2, { ok: true, everyoneLocked: false });
  assert.equal(room.status, 'picking');

  // Locking in final team immediately triggers reveal!
  const lock3 = lockInTeamPick(room, 'guest-3');
  assert.deepEqual(lock3, { ok: true, everyoneLocked: true });
  assert.equal(room.status, 'revealing');
  assert.equal(room.pickDeadlineAt, null);

  // Picks are now visible to all clients during reveal
  const viewDuringReveal = serializeRoomForClient(room, 'host-1');
  assert.equal(viewDuringReveal.allLockedIn, true);
  assert.equal(viewDuringReveal.teams[1].pick, 1);
  assert.equal(viewDuringReveal.teams[2].pick, 2);

  // Finalize reveal moves to round_result and exposes outcome
  assert.equal(finalizeReveal(room), true);
  assert.equal(room.status, 'round_result');
  const resultView = serializeRoomForClient(room, 'guest-2');
  assert.ok(resultView.lastOutcome);
  assert.equal(resultView.report.length, 1);

  // Host advances to Round 2
  const nextRes = advanceToNextRound(room, 'host-1', () => 0.5);
  assert.equal(nextRes.ok, true);
  assert.equal(room.roundIndex, 1);
  assert.equal(room.status, 'picking');
  assert.equal(room.teams.every((t) => t.pick === null && !t.lockedIn), true);
});

test('cannot lock in without picking a cup first', () => {
  const room = createRoomState(2, 'host-1', 'TEST');
  joinTeamSlot(room, 'guest-2', 1);
  startMultiplayerRace(room, 'host-1');
  const res = lockInTeamPick(room, 'host-1');
  assert.equal(res.ok, false);
});

test('lobby allows changing character emoji and timeout clears un-locked picks so late teams lose', () => {
  const room = createRoomState(2, 'host-1', 'TIME');
  joinTeamSlot(room, 'guest-2', 1);

  assert.equal(changeOwnCharacter(room, 'host-1', '🦊').ok, true);
  assert.equal(room.teams[0].emoji, '🦊');
  assert.equal(changeOwnCharacter(room, 'host-1', 'INVALID').ok, false);

  startMultiplayerRace(room, 'host-1', () => 0.5, 10_000);
  assert.equal(room.pickDeadlineAt, 70_000);

  // Team 2 selects a cup without locking in; timeout forces un-locked pick to null (-1)
  selectCupPick(room, 'guest-2', 1);
  const expired = expirePickingPhase(room, 70_001);
  assert.equal(expired, true);
  assert.equal(room.status, 'revealing');
  assert.equal(room.teams[0].pick, null);
  assert.equal(room.teams[1].pick, null);
  assert.equal(room.lastOutcome?.teamOutcomes[0].guessIndex, -1);
  assert.equal(room.lastOutcome?.teamOutcomes[0].correct, false);
  assert.equal(room.lastOutcome?.teamOutcomes[1].guessIndex, -1);
  assert.equal(room.lastOutcome?.teamOutcomes[1].correct, false);
});

test('multiplayer players individually click to see final results after round 6', () => {
  const room = createRoomState(2, 'host-1', 'SOLO');
  joinTeamSlot(room, 'guest-2', 1);
  startMultiplayerRace(room, 'host-1', () => 0.5);

  for (let r = 0; r < 6; r++) {
    selectCupPick(room, 'host-1', 0);
    selectCupPick(room, 'guest-2', 1);
    lockInTeamPick(room, 'host-1');
    lockInTeamPick(room, 'guest-2');
    finalizeReveal(room);
    if (r < 5) {
      advanceToNextRound(room, 'host-1', () => 0.5);
    }
  }

  assert.equal(room.roundIndex, 5);
  assert.equal(room.status, 'round_result');

  // Host clicks See results; guest still has yourViewedResults: false until guest clicks
  assert.equal(markTeamViewedResults(room, 'host-1').ok, true);
  const hostView = serializeRoomForClient(room, 'host-1');
  const guestViewBefore = serializeRoomForClient(room, 'guest-2');
  assert.equal(hostView.yourViewedResults, true);
  assert.equal(guestViewBefore.yourViewedResults, false);
  assert.equal(room.status, 'round_result');

  // Guest clicks See results independently; now both have viewed and room status finishes
  assert.equal(markTeamViewedResults(room, 'guest-2').ok, true);
  const guestViewAfter = serializeRoomForClient(room, 'guest-2');
  assert.equal(guestViewAfter.yourViewedResults, true);
  assert.equal(room.status, 'finished');
});
