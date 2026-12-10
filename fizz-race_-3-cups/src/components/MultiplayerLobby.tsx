import { useState } from 'react';
import { Check, Copy, Link2, Play, Users } from 'lucide-react';
import {
  CHARACTER_ORDER,
  CHARACTER_SPRITES,
  resolveCharacterByEmoji,
} from '../game/characters.ts';
import type { ClientRoomView } from '../game/rooms.ts';
import { sfx } from '../utils/sound.ts';
import { CharacterAvatar } from './CharacterAvatar.tsx';

interface MultiplayerLobbyProps {
  room: ClientRoomView;
  onJoinSlot: (slotIndex: number) => void;
  onRenameTeam: (name: string) => void;
  onSelectCharacter: (emoji: string) => void;
  onStartRace: () => void;
  onLeaveRoom: () => void;
}

export function MultiplayerLobby({
  room,
  onJoinSlot,
  onRenameTeam,
  onSelectCharacter,
  onStartRace,
  onLeaveRoom,
}: MultiplayerLobbyProps) {
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const yourTeam = room.teams.find((t) => t.isYou);
  const [draftName, setDraftName] = useState(yourTeam?.name ?? '');

  const claimedCount = room.teams.filter((t) => t.claimed).length;
  const canStart = room.isHost && claimedCount >= 2;
  const inviteUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}?room=${room.code}`
      : '';

  const copyText = (value: string, which: 'code' | 'link') => {
    sfx.click();
    navigator.clipboard?.writeText(value).then(() => {
      if (which === 'code') {
        setCopiedCode(true);
        setTimeout(() => setCopiedCode(false), 1800);
      } else {
        setCopiedLink(true);
        setTimeout(() => setCopiedLink(false), 1800);
      }
    }).catch(() => {});
  };

  return (
    <section
      aria-label="Multiplayer room lobby"
      className="rounded-3xl border-2 border-[var(--border-line)] bg-[var(--surface-card)] p-5 sm:p-6 shadow-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border-line)] pb-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
            Cross-Device Multiplayer Lobby
          </p>
          <div className="mt-1 flex items-center gap-3">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[var(--ink-primary)]">
              Room <span className="font-mono-code tracking-widest text-[var(--accent-pink)]">{room.code}</span>
            </h2>
            <button
              type="button"
              onClick={() => copyText(room.code, 'code')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-line)] bg-[var(--surface-subtle)] px-3 py-1.5 text-xs font-semibold text-[var(--ink-primary)] hover:opacity-90 transition cursor-pointer whitespace-nowrap"
            >
              {copiedCode ? <Check className="h-3.5 w-3.5 text-[var(--accent-mint)]" /> : <Copy className="h-3.5 w-3.5" />}
              {copiedCode ? 'Copied' : 'Copy Code'}
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={() => copyText(inviteUrl, 'link')}
          className="inline-flex items-center gap-2 rounded-xl bg-[var(--accent-blue)] px-4 py-2.5 text-sm font-semibold text-white hover:opacity-95 transition cursor-pointer whitespace-nowrap"
        >
          {copiedLink ? <Check className="h-4 w-4" /> : <Link2 className="h-4 w-4" />}
          {copiedLink ? 'Invite Link Copied!' : 'Copy Invite Link'}
        </button>
      </div>

      <p className="mt-4 text-sm text-[var(--ink-muted)]">
        Share the room code or invite link so other players can join on their phone, tablet, or laptop. Each team picks a cup and clicks <strong>Lock In</strong> on their own screen.
      </p>

      <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3" data-testid="lobby-team-list">
        {room.teams.map((team) => {
          const open = !team.claimed;
          return (
            <div
              key={team.slotIndex}
              className={`flex items-center justify-between gap-3 rounded-2xl border-2 p-3.5 transition ${
                team.isYou
                  ? 'border-[var(--accent-pink)] bg-[var(--surface-subtle)]'
                  : 'border-[var(--border-line)] bg-[var(--surface-card)]'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <CharacterAvatar emoji={team.emoji} slotIndex={team.slotIndex} size="lg" />
                <div className="min-w-0">
                  <div className="font-display text-base font-bold text-[var(--ink-primary)] truncate">
                    {team.name}
                    {team.isYou ? ' (You)' : ''}
                  </div>
                  <div className="text-xs text-[var(--ink-muted)]">
                    {open
                      ? 'Open slot'
                      : team.connected
                        ? team.isHost
                          ? 'Connected · Host'
                          : 'Connected'
                        : 'Reconnecting...'}
                  </div>
                </div>
              </div>

              {open && (
                <button
                  type="button"
                  onClick={() => {
                    sfx.click();
                    onJoinSlot(team.slotIndex);
                  }}
                  className="shrink-0 rounded-xl bg-[var(--accent-mint)] px-3.5 py-2 text-xs font-bold text-white hover:opacity-95 transition cursor-pointer whitespace-nowrap"
                >
                  Join {team.name}
                </button>
              )}
            </div>
          );
        })}
      </div>

      {yourTeam && (
        <div className="mt-4 space-y-3">
          <div className="rounded-2xl border border-[var(--border-line)] bg-[var(--surface-subtle)] p-3">
            <p className="text-xs font-bold text-[var(--ink-muted)] mb-2">
              Choose your club member
            </p>
            <div className="grid grid-cols-4 gap-2" role="group" aria-label="Choose your club member">
              {CHARACTER_ORDER.map((id) => {
                const char = CHARACTER_SPRITES[id];
                const isSelected = resolveCharacterByEmoji(yourTeam.emoji, yourTeam.slotIndex).id === id;
                return (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => {
                      sfx.click();
                      onSelectCharacter(char.emojiToken);
                    }}
                    className={`flex flex-col items-center justify-center gap-1 rounded-xl border-2 px-2 py-2 text-xs font-bold transition cursor-pointer ${
                      isSelected
                        ? 'border-[var(--accent-pink)] bg-[var(--accent-pink)]/15 ring-2 ring-[var(--accent-pink)]/30 text-[var(--ink-primary)] shadow-xs'
                        : 'border-[var(--border-line)] bg-[var(--surface-card)]/70 text-[var(--ink-muted)] hover:border-[var(--accent-pink)]'
                    }`}
                  >
                    <CharacterAvatar emoji={char.emojiToken} size="md" />
                    <span className="truncate">{char.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (draftName.trim()) {
                sfx.click();
                onRenameTeam(draftName.trim());
              }
            }}
            className="flex flex-col sm:flex-row gap-2"
          >
            <label htmlFor="team-name-input" className="sr-only">
              Your team name
            </label>
            <input
              id="team-name-input"
              type="text"
              maxLength={20}
              value={draftName}
              onChange={(e) => setDraftName(e.target.value)}
              placeholder={`Rename ${yourTeam.name}`}
              className="flex-1 rounded-xl border-2 border-[var(--border-line)] bg-[var(--surface-card)] px-3.5 py-2.5 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none focus:border-[var(--accent-blue)]"
            />
            <button
              type="submit"
              className="rounded-xl border-2 border-[var(--border-line)] bg-[var(--surface-subtle)] px-4 py-2.5 text-sm font-semibold text-[var(--ink-primary)] hover:opacity-90 transition cursor-pointer whitespace-nowrap"
            >
              Update Name
            </button>
          </form>
        </div>
      )}

      <div className="mt-5 flex flex-col sm:flex-row gap-3">
        {room.isHost ? (
          <button
            type="button"
            disabled={!canStart}
            onClick={() => {
              sfx.click();
              onStartRace();
            }}
            className="flex-1 inline-flex items-center justify-center gap-2 rounded-2xl bg-[var(--accent-mint)] px-5 py-3.5 text-base font-bold text-white shadow-sm hover:opacity-95 disabled:opacity-50 disabled:cursor-not-allowed transition cursor-pointer"
          >
            <Play className="h-5 w-5" />
            {claimedCount < 2
              ? `Waiting for players (${claimedCount}/${room.teamCount} joined)`
              : claimedCount < room.teamCount
                ? `Start Race with ${claimedCount} Teams`
                : `Start Race (${claimedCount} Teams)`}
          </button>
        ) : (
          <div className="flex-1 inline-flex items-center justify-center gap-2 rounded-2xl border-2 border-[var(--border-line)] bg-[var(--surface-subtle)] px-4 py-3 text-sm font-semibold text-[var(--ink-primary)]">
            <Users className="h-4 w-4 text-[var(--accent-blue)]" />
            Waiting for host to start the race ({claimedCount}/{room.teamCount} joined)
          </div>
        )}

        <button
          type="button"
          onClick={() => {
            sfx.click();
            onLeaveRoom();
          }}
          className="rounded-2xl border-2 border-[var(--border-line)] bg-[var(--surface-card)] px-4 py-3 text-sm font-semibold text-[var(--ink-muted)] hover:text-[var(--ink-primary)] transition cursor-pointer whitespace-nowrap"
        >
          Leave Room
        </button>
      </div>
    </section>
  );
}
