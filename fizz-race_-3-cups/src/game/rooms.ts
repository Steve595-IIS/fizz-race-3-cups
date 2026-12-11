import { isValidCharacterEmoji } from './characters.ts';
import {
  CUP_LABELS,
  PICK_TIMEOUT_MS,
  ROUNDS,
  TEAM_PRESETS,
  buildRoundCups,
  scoreRound,
} from './rules.ts';
import type {
  CupSpec,
  ReportEntry,
  RoundOutcome,
  TeamScoreState,
} from './rules.ts';

export type RoomStatus = 'lobby' | 'picking' | 'revealing' | 'round_result' | 'finished';

export interface RoomTeamSlot {
  slotIndex: number;
  emoji: string;
  name: string;
  clientId: string | null;
  connected: boolean;
  pick: number | null;
  lockedIn: boolean;
  viewedResults: boolean;
  score: number;
  streak: number;
  correctCount: number;
}

export interface RoomState {
  code: string;
  teamCount: number;
  hostClientId: string;
  status: RoomStatus;
  roundIndex: number;
  cups: CupSpec[];
  teams: RoomTeamSlot[];
  pickDeadlineAt: number | null;
  lastOutcome: RoundOutcome | null;
  report: ReportEntry[];
  createdAt: number;
  updatedAt: number;
}

export interface ClientTeamView {
  slotIndex: number;
  emoji: string;
  name: string;
  claimed: boolean;
  isYou: boolean;
  isHost: boolean;
  connected: boolean;
  hasPicked: boolean;
  pick: number | null;
  lockedIn: boolean;
  viewedResults: boolean;
  score: number;
  streak: number;
  correctCount: number;
}

export interface ClientRoomView {
  code: string;
  teamCount: number;
  status: RoomStatus;
  roundIndex: number;
  totalRounds: number;
  isHost: boolean;
  yourSlotIndex: number | null;
  yourViewedResults: boolean;
  cups: CupSpec[];
  teams: ClientTeamView[];
  pickDeadlineAt: number | null;
  lockedCount: number;
  allLockedIn: boolean;
  lastOutcome: RoundOutcome | null;
  report: ReportEntry[];
}

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateRoomCode(rng: () => number = Math.random): string {
  let code = '';
  for (let i = 0; i < 4; i++) {
    code += CODE_ALPHABET[Math.floor(rng() * CODE_ALPHABET.length)];
  }
  return code;
}

export function normalizeRoomCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
}

export function createRoomState(
  teamCount: number,
  hostClientId: string,
  code: string = generateRoomCode(),
  now: number = Date.now(),
): RoomState {
  if (![2, 3, 4].includes(teamCount)) {
    throw new Error('Multiplayer rooms support 2, 3, or 4 teams.');
  }
  const teams: RoomTeamSlot[] = Array.from({ length: teamCount }, (_, i) => {
    const preset = TEAM_PRESETS[i];
    const isHostSlot = i === 0;
    return {
      slotIndex: i,
      emoji: preset.emoji,
      name: preset.defaultName,
      clientId: isHostSlot ? hostClientId : null,
      connected: isHostSlot,
      pick: null,
      lockedIn: false,
      viewedResults: false,
      score: 0,
      streak: 0,
      correctCount: 0,
    };
  });

  return {
    code,
    teamCount,
    hostClientId,
    status: 'lobby',
    roundIndex: 0,
    cups: [],
    teams,
    pickDeadlineAt: null,
    lastOutcome: null,
    report: [],
    createdAt: now,
    updatedAt: now,
  };
}

export function joinTeamSlot(
  room: RoomState,
  clientId: string,
  requestedSlotIndex?: number,
  customName?: string,
  now: number = Date.now(),
): { ok: true; slotIndex: number } | { ok: false; error: string } {
  const existing = room.teams.find((t) => t.clientId === clientId);

  if (existing && (requestedSlotIndex === undefined || requestedSlotIndex === existing.slotIndex)) {
    existing.connected = true;
    if (customName && customName.trim()) {
      existing.name = customName.trim().slice(0, 20);
    }
    room.updatedAt = now;
    return { ok: true, slotIndex: existing.slotIndex };
  }

  let targetSlot: RoomTeamSlot | undefined;
  if (requestedSlotIndex !== undefined) {
    targetSlot = room.teams[requestedSlotIndex];
    if (!targetSlot) {
      return { ok: false, error: 'Selected team slot does not exist.' };
    }
    if (targetSlot.clientId && targetSlot.clientId !== clientId) {
      return { ok: false, error: `${targetSlot.name} is already taken by another device.` };
    }
  } else {
    targetSlot = room.teams.find((t) => t.clientId === null);
    if (!targetSlot) {
      return { ok: false, error: 'This room is already full.' };
    }
  }

  if (room.status !== 'lobby') {
    return { ok: false, error: 'Game has already started and this slot was not yours.' };
  }

  if (existing && existing.slotIndex !== targetSlot.slotIndex) {
    existing.clientId = null;
    existing.connected = false;
    existing.name = TEAM_PRESETS[existing.slotIndex].defaultName;
  }

  targetSlot.clientId = clientId;
  targetSlot.connected = true;
  if (customName && customName.trim()) {
    targetSlot.name = customName.trim().slice(0, 20);
  }
  room.updatedAt = now;
  return { ok: true, slotIndex: targetSlot.slotIndex };
}

export function renameOwnTeam(
  room: RoomState,
  clientId: string,
  rawName: string,
  now: number = Date.now(),
): { ok: true } | { ok: false; error: string } {
  const slot = room.teams.find((t) => t.clientId === clientId);
  if (!slot) {
    return { ok: false, error: 'Join a team first.' };
  }
  const clean = rawName.trim().slice(0, 20);
  if (!clean) {
    return { ok: false, error: 'Team name cannot be empty.' };
  }
  slot.name = clean;
  room.updatedAt = now;
  return { ok: true };
}

export function changeOwnCharacter(
  room: RoomState,
  clientId: string,
  emoji: string,
  now: number = Date.now(),
): { ok: true } | { ok: false; error: string } {
  const slot = room.teams.find((t) => t.clientId === clientId);
  if (!slot) {
    return { ok: false, error: 'Join a team first.' };
  }
  if (room.status !== 'lobby') {
    return { ok: false, error: 'Characters can only be changed in the lobby.' };
  }
  if (!isValidCharacterEmoji(emoji)) {
    return { ok: false, error: 'Invalid club member selection.' };
  }
  slot.emoji = emoji;
  room.updatedAt = now;
  return { ok: true };
}

export function disconnectClient(room: RoomState, clientId: string, now: number = Date.now()): void {
  const slot = room.teams.find((t) => t.clientId === clientId);
  if (!slot) return;
  slot.connected = false;
  if (room.status === 'lobby' && clientId !== room.hostClientId) {
    slot.clientId = null;
    slot.name = TEAM_PRESETS[slot.slotIndex].defaultName;
  }
  if (room.hostClientId === clientId) {
    const nextHost = room.teams.find((t) => t.clientId && t.connected && t.clientId !== clientId);
    if (nextHost && nextHost.clientId) {
      room.hostClientId = nextHost.clientId;
    }
  }
  room.updatedAt = now;
}

export function reconnectClient(room: RoomState, clientId: string, now: number = Date.now()): boolean {
  const slot = room.teams.find((t) => t.clientId === clientId);
  if (!slot) return false;
  slot.connected = true;
  room.updatedAt = now;
  return true;
}

export function startMultiplayerRace(
  room: RoomState,
  clientId: string,
  rng: () => number = Math.random,
  now: number = Date.now(),
): { ok: true } | { ok: false; error: string } {
  if (room.hostClientId !== clientId) {
    return { ok: false, error: 'Only the room host can start the race.' };
  }
  if (room.status !== 'lobby') {
    return { ok: false, error: 'Race has already started.' };
  }
  const claimed = room.teams.filter((t) => t.clientId !== null);
  if (claimed.length < 2) {
    return { ok: false, error: 'Need at least 2 teams to start multiplayer.' };
  }

  room.teams = claimed.map((t, idx) => ({
    ...t,
    slotIndex: idx,
    pick: null,
    lockedIn: false,
    viewedResults: false,
    score: 0,
    streak: 0,
    correctCount: 0,
  }));
  room.teamCount = room.teams.length;
  room.roundIndex = 0;
  room.cups = buildRoundCups(0, rng);
  room.pickDeadlineAt = now + PICK_TIMEOUT_MS;
  room.lastOutcome = null;
  room.report = [];
  room.status = 'picking';
  room.updatedAt = now;
  return { ok: true };
}

export function selectCupPick(
  room: RoomState,
  clientId: string,
  cupIndex: number,
  now: number = Date.now(),
): { ok: true } | { ok: false; error: string } {
  if (room.status !== 'picking') {
    return { ok: false, error: 'Picking is closed for this round.' };
  }
  if (![0, 1, 2].includes(cupIndex)) {
    return { ok: false, error: 'Invalid cup selection.' };
  }
  const slot = room.teams.find((t) => t.clientId === clientId);
  if (!slot) {
    return { ok: false, error: 'You are not assigned to a team in this room.' };
  }
  if (slot.lockedIn) {
    return { ok: false, error: 'Your guess is already locked in for this round.' };
  }
  slot.pick = cupIndex;
  room.updatedAt = now;
  return { ok: true };
}

export function lockInTeamPick(
  room: RoomState,
  clientId: string,
  now: number = Date.now(),
): { ok: true; everyoneLocked: boolean } | { ok: false; error: string } {
  if (room.status !== 'picking') {
    return { ok: false, error: 'Picking is closed for this round.' };
  }
  const slot = room.teams.find((t) => t.clientId === clientId);
  if (!slot) {
    return { ok: false, error: 'You are not assigned to a team in this room.' };
  }
  if (slot.pick === null || ![0, 1, 2].includes(slot.pick)) {
    return { ok: false, error: 'Pick a cup before locking in.' };
  }
  if (slot.lockedIn) {
    return { ok: true, everyoneLocked: room.teams.every((t) => t.lockedIn) };
  }

  slot.lockedIn = true;
  room.updatedAt = now;

  const everyoneLocked = room.teams.every((t) => t.lockedIn);
  if (everyoneLocked) {
    triggerRevealAndScore(room, now);
  }
  return { ok: true, everyoneLocked };
}

export function forceRevealConnectedTeams(
  room: RoomState,
  clientId: string,
  now: number = Date.now(),
): { ok: true } | { ok: false; error: string } {
  if (room.hostClientId !== clientId) {
    return { ok: false, error: 'Only the host can force reveal.' };
  }
  if (room.status !== 'picking') {
    return { ok: false, error: 'Round is not in picking phase.' };
  }
  const connectedTeams = room.teams.filter((t) => t.connected);
  if (connectedTeams.length === 0 || !connectedTeams.every((t) => t.lockedIn)) {
    return { ok: false, error: 'Connected teams must still lock in first.' };
  }
  for (const t of room.teams) {
    if (!t.connected && !t.lockedIn) {
      t.lockedIn = true;
    }
  }
  triggerRevealAndScore(room, now);
  return { ok: true };
}

export function triggerRevealAndScore(room: RoomState, now: number = Date.now()): void {
  const teamScores: TeamScoreState[] = room.teams.map((t) => ({
    emoji: t.emoji,
    name: t.name,
    score: t.score,
    streak: t.streak,
    correctCount: t.correctCount,
  }));
  const guesses = room.teams.map((t) => (t.pick === null ? -1 : t.pick));
  const { updatedTeams, outcome } = scoreRound(room.cups, teamScores, guesses);

  room.teams = room.teams.map((slot, idx) => ({
    ...slot,
    score: updatedTeams[idx].score,
    streak: updatedTeams[idx].streak,
    correctCount: updatedTeams[idx].correctCount,
  }));
  room.lastOutcome = outcome;

  const round = ROUNDS[room.roundIndex];
  const winCup = room.cups[outcome.winnerIndex];
  room.report.push({
    roundTitle: round.title,
    keyTakeaway: round.keyTakeaway,
    winnerLabel: CUP_LABELS[outcome.winnerIndex] ?? 'A',
    vinegar: winCup.vinegar,
    bakingSoda: winCup.bakingSoda,
    bestRate: outcome.bestRate,
    ratio: outcome.ratio,
  });

  room.pickDeadlineAt = null;
  room.status = 'revealing';
  room.updatedAt = now;
}

export function expirePickingPhase(room: RoomState, now: number = Date.now()): boolean {
  if (room.status !== 'picking') return false;
  for (const t of room.teams) {
    if (!t.lockedIn) {
      t.pick = null;
      t.lockedIn = true;
    }
  }
  triggerRevealAndScore(room, now);
  return true;
}

export function finalizeReveal(room: RoomState, now: number = Date.now()): boolean {
  if (room.status !== 'revealing') return false;
  room.status = 'round_result';
  room.updatedAt = now;
  return true;
}

export function advanceToNextRound(
  room: RoomState,
  clientId: string,
  rng: () => number = Math.random,
  now: number = Date.now(),
): { ok: true } | { ok: false; error: string } {
  if (room.hostClientId !== clientId) {
    return { ok: false, error: 'Only the host can advance the round.' };
  }
  if (room.status !== 'round_result') {
    return { ok: false, error: 'Round results are not ready yet.' };
  }
  if (room.roundIndex >= ROUNDS.length - 1) {
    room.status = 'finished';
    room.updatedAt = now;
    return { ok: true };
  }

  room.roundIndex += 1;
  room.cups = buildRoundCups(room.roundIndex, rng);
  room.pickDeadlineAt = now + PICK_TIMEOUT_MS;
  room.lastOutcome = null;
  room.teams.forEach((t) => {
    t.pick = null;
    t.lockedIn = false;
    t.viewedResults = false;
  });
  room.status = 'picking';
  room.updatedAt = now;
  return { ok: true };
}

export function markTeamViewedResults(
  room: RoomState,
  clientId: string,
  now: number = Date.now(),
): { ok: true } | { ok: false; error: string } {
  if (room.roundIndex < ROUNDS.length - 1 || (room.status !== 'round_result' && room.status !== 'finished')) {
    return { ok: false, error: 'Final results are not ready yet.' };
  }
  const slot = room.teams.find((t) => t.clientId === clientId);
  if (!slot) {
    return { ok: false, error: 'You are not assigned to a team in this room.' };
  }
  slot.viewedResults = true;
  if (room.teams.every((t) => !t.connected || t.viewedResults)) {
    room.status = 'finished';
  }
  room.updatedAt = now;
  return { ok: true };
}

export function resetRoomForRematch(
  room: RoomState,
  clientId: string,
  now: number = Date.now(),
): { ok: true } | { ok: false; error: string } {
  if (room.hostClientId !== clientId) {
    return { ok: false, error: 'Only the host can restart the room.' };
  }
  room.status = 'lobby';
  room.roundIndex = 0;
  room.cups = [];
  room.pickDeadlineAt = null;
  room.lastOutcome = null;
  room.report = [];
  room.teams.forEach((t) => {
    t.pick = null;
    t.lockedIn = false;
    t.viewedResults = false;
    t.score = 0;
    t.streak = 0;
    t.correctCount = 0;
  });
  room.updatedAt = now;
  return { ok: true };
}

export function serializeRoomForClient(room: RoomState, viewerClientId: string): ClientRoomView {
  const hideOtherPicks = room.status === 'picking';
  const yourSlot = room.teams.find((t) => t.clientId === viewerClientId);
  const lockedCount = room.teams.filter((t) => t.lockedIn).length;

  return {
    code: room.code,
    teamCount: room.teamCount,
    status: room.status,
    roundIndex: room.roundIndex,
    totalRounds: ROUNDS.length,
    isHost: room.hostClientId === viewerClientId,
    yourSlotIndex: yourSlot ? yourSlot.slotIndex : null,
    yourViewedResults: yourSlot ? yourSlot.viewedResults : false,
    cups: room.cups,
    teams: room.teams.map((t) => {
      const isYou = t.clientId === viewerClientId;
      return {
        slotIndex: t.slotIndex,
        emoji: t.emoji,
        name: t.name,
        claimed: t.clientId !== null,
        isYou,
        isHost: t.clientId !== null && t.clientId === room.hostClientId,
        connected: t.connected,
        hasPicked: t.pick !== null,
        pick: hideOtherPicks && !isYou ? null : t.pick,
        lockedIn: t.lockedIn,
        viewedResults: t.viewedResults,
        score: t.score,
        streak: t.streak,
        correctCount: t.correctCount,
      };
    }),
    pickDeadlineAt: room.status === 'picking' ? room.pickDeadlineAt : null,
    lockedCount,
    allLockedIn: room.teams.length > 0 && lockedCount === room.teams.length,
    lastOutcome: room.status === 'round_result' || room.status === 'finished' ? room.lastOutcome : null,
    report: room.report,
  };
}
