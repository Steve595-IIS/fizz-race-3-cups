import { useState } from 'react';
import { ClipboardCheck, ClipboardCopy, FlaskConical, RotateCcw } from 'lucide-react';
import { CLUB_ASSETS, PERFECT_SIX_CLUB_NOTES } from '../game/characters.ts';
import {
  DISTORTED_COPY_TEXT,
  ROUNDS,
  buildDistortedMonikaInterpretation,
  buildLabReportText,
  buildMonikaInterpretation,
  corruptTextWithBlocks,
} from '../game/rules.ts';
import type { ReportEntry, TeamScoreState } from '../game/rules.ts';
import { sfx } from '../utils/sound.ts';
import { CharacterAvatar } from './CharacterAvatar.tsx';

type LabTeamItem = TeamScoreState & { isYou?: boolean };

interface LabReportProps {
  teams: LabTeamItem[];
  report: ReportEntry[];
  isMultiplayer: boolean;
  isHost: boolean;
  zeroOutOfSix?: boolean;
  perfectSix?: boolean;
  delayedMonikaNote?: boolean;
  monikaDeleted?: boolean;
  onOpenExtended: () => void;
  onPlayAgain: () => void;
  onLeaveToHome?: () => void;
}

function RedactedAvatar({ size = 'md' }: { size?: 'sm' | 'md' | 'xl' }) {
  const sizeClass =
    size === 'xl'
      ? 'h-16 w-16 text-3xl'
      : size === 'sm'
        ? 'h-7 w-7 text-sm'
        : 'h-9 w-9 text-base';
  return (
    <span
      data-testid="redacted-avatar"
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center rounded-lg border border-[#52525b] bg-[#18181b] font-mono-code font-bold text-[#d4d4d8] select-none ${sizeClass}`}
    >
      █
    </span>
  );
}

export function LabReport({
  teams,
  report,
  isMultiplayer,
  isHost,
  zeroOutOfSix = false,
  perfectSix = false,
  delayedMonikaNote = false,
  monikaDeleted = false,
  onOpenExtended,
  onPlayAgain,
  onLeaveToHome,
}: LabReportProps) {
  const [copyStatus, setCopyStatus] = useState('');

  const zeroLocked = zeroOutOfSix && !monikaDeleted;

  const ranked = [...teams].sort((a, b) => b.score - a.score);
  const top = ranked[0];
  const isTie = ranked.length > 1 && ranked[1].score === top.score;
  const medals = ['🥇', '🥈', '🥉', '🎖️'];

  const baseMonikaNote = zeroOutOfSix
    ? buildDistortedMonikaInterpretation()
    : buildMonikaInterpretation(teams, report);
  const monikaNote =
    zeroOutOfSix && monikaDeleted
      ? {
          headline: 'monika.chr deleted.',
          summary: '',
          takeaway: '',
        }
      : zeroOutOfSix && delayedMonikaNote
        ? {
            headline: 'Still looking at your lab report?',
            summary: '',
            takeaway: '',
          }
        : baseMonikaNote;

  const rawQuestion =
    'How do the amounts of vinegar and baking soda change how fast the fizz forms?';
  const rawConclusion =
    'The more vinegar or baking soda we use, the faster the rate. Doubling one ingredient doubles the rate, and doubling both makes it 4 times faster. Next, we can measure rates in a table and write the rate law!';

  const questionText = zeroOutOfSix ? corruptTextWithBlocks(rawQuestion, 3) : rawQuestion;
  const conclusionText = zeroOutOfSix ? corruptTextWithBlocks(rawConclusion, 51) : rawConclusion;

  const handleCopy = () => {
    if (zeroLocked) return;
    sfx.click();
    const txt = zeroOutOfSix ? DISTORTED_COPY_TEXT : buildLabReportText(report);
    if (!navigator.clipboard) {
      setCopyStatus('Copy is not supported in this browser. You can screenshot the report instead.');
      return;
    }
    navigator.clipboard
      .writeText(txt)
      .then(() =>
        setCopyStatus(
          zeroOutOfSix
            ? corruptTextWithBlocks('Copied report to clipboard!', 19)
            : 'Copied report to clipboard!',
        ),
      )
      .catch(() => setCopyStatus('Copy was blocked here. You can screenshot the report instead.'));
  };

  const lockedButtonClass =
    'w-full inline-flex items-center justify-center gap-2 rounded-2xl border border-[#52525b] bg-[#27272a] px-5 py-3.5 text-base font-bold text-[#71717a] opacity-60 cursor-not-allowed';
  const unlockedScaryButtonClass =
    'w-full inline-flex items-center justify-center gap-2 rounded-2xl border border-[#636369] bg-[#3a3a40] px-5 py-3.5 text-base font-bold text-[#e4e4e7] hover:bg-[#4a4a52] transition cursor-pointer';

  return (
    <section
      aria-label="Race results and lab report"
      data-testid="lab-report-section"
      data-zero-ending={zeroOutOfSix ? 'true' : 'false'}
      data-perfect-six={perfectSix ? 'true' : 'false'}
      data-all-text-glitch={zeroOutOfSix ? 'true' : 'false'}
      className={
        zeroOutOfSix
          ? 'zero-ending-theme scary-card-distort rounded-3xl border-2 border-[#52525b] bg-[#27272a] p-5 sm:p-6 shadow-2xl text-[#d4d4d8]'
          : 'rounded-3xl border-2 border-[var(--border-line)] bg-[var(--surface-card)] p-5 sm:p-6 shadow-sm'
      }
    >
      <div className="text-center">
        <h2
          className={`font-display text-3xl font-bold ${
            zeroOutOfSix ? 'scary-text-distort text-[#e4e4e7]' : 'text-[var(--ink-primary)]'
          }`}
        >
          {zeroOutOfSix ? '█ Race complete! █' : '🏆 Race complete!'}
        </h2>

        {teams.length > 1 ? (
          <>
            <p className="mt-2 inline-flex flex-wrap items-center justify-center gap-2 text-lg font-semibold text-[var(--ink-primary)]">
              {zeroOutOfSix ? (
                <RedactedAvatar size="md" />
              ) : (
                <CharacterAvatar emoji={top.emoji} size="md" />
              )}
              <span>
                {zeroOutOfSix
                  ? corruptTextWithBlocks(`${top.name} wins with ${top.score} points!`, 7)
                  : (
                    <>
                      {top.name} wins with <span className="tabular-nums">{top.score}</span> points!
                      {isTie ? ' (It’s a tie!)' : ''}
                    </>
                  )}
              </span>
            </p>
            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-left">
              {ranked.map((team, idx) => {
                const highlightRed = zeroOutOfSix && Boolean(team.isYou);
                return (
                  <div
                    key={team.name + idx}
                    data-testid="scoreboard-row"
                    className={`flex items-center justify-between rounded-2xl border px-4 py-2.5 ${
                      highlightRed
                        ? 'border-red-500/70 bg-red-950/45'
                        : 'border-[var(--border-line)] bg-[var(--surface-subtle)]'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2 font-semibold text-[var(--ink-primary)]">
                      <span>{zeroOutOfSix ? '█' : medals[idx] ?? '🏅'}</span>
                      {zeroOutOfSix ? (
                        <RedactedAvatar size="sm" />
                      ) : (
                        <CharacterAvatar emoji={team.emoji} size="sm" />
                      )}
                      <span>{team.name}</span>
                    </span>
                    <span
                      data-testid={highlightRed ? 'highlighted-zero-score' : undefined}
                      className={
                        highlightRed
                          ? 'rounded-md border border-red-500/70 bg-red-950/80 px-2 py-0.5 font-mono-code font-bold tabular-nums text-red-400'
                          : 'font-mono-code font-bold tabular-nums text-[var(--ink-primary)]'
                      }
                    >
                      {team.score} pts
                    </span>
                  </div>
                );
              })}
            </div>
          </>
        ) : (
          <div className="mt-3 flex flex-col items-center gap-1.5">
            {zeroOutOfSix ? (
              <RedactedAvatar size="xl" />
            ) : (
              <CharacterAvatar emoji={top.emoji} size="xl" />
            )}
            <p className="text-lg text-[var(--ink-primary)]">
              You scored{' '}
              {zeroOutOfSix ? (
                <span
                  data-testid="highlighted-zero-score"
                  className="inline-block rounded-lg border border-red-500/70 bg-red-950/75 px-2 py-0.5 font-bold text-red-400"
                >
                  <strong className="tabular-nums text-red-400">{top.score}</strong> points ({top.correctCount} of{' '}
                  {ROUNDS.length} correct)
                </span>
              ) : (
                <>
                  <strong className="tabular-nums">{top.score}</strong> points ({top.correctCount} of{' '}
                  {ROUNDS.length} correct)
                </>
              )}
              <br />
              <span
                className={`font-display font-semibold ${
                  zeroOutOfSix ? 'text-red-400' : 'text-[var(--accent-mint)]'
                }`}
              >
                {zeroOutOfSix
                  ? corruptTextWithBlocks('Bubble Beginner', 5)
                  : top.correctCount >= 5
                    ? 'Master Chemist'
                    : top.correctCount >= 3
                      ? 'Fizz Scientist'
                      : 'Bubble Beginner'}
              </span>
            </p>
          </div>
        )}
      </div>

      {/* Monika's Results Interpretation */}
      <div
        data-testid="monika-interpretation"
        className={
          zeroOutOfSix
            ? `mt-5 overflow-hidden rounded-3xl border-2 border-[#52525b] bg-[#1c1c1f] px-4 pt-4 sm:px-5 sm:pt-5 ${
                monikaDeleted ? 'pb-4 sm:pb-5' : 'pb-0'
              }`
            : 'mt-5 overflow-hidden rounded-3xl border-2 border-[#f48fb1] bg-[#fff3f8] px-4 pt-4 pb-0 sm:px-5 sm:pt-5 dark:border-[#394872] dark:bg-[#222d4f]'
        }
      >
        <div className="flex flex-col sm:flex-row items-center sm:items-end justify-between gap-4">
          <div
            className={`flex-1 text-left ${
              zeroOutOfSix && monikaDeleted
                ? 'pb-0'
                : zeroOutOfSix && delayedMonikaNote
                  ? 'pb-4 sm:pb-5 sm:self-center'
                  : 'pb-4 sm:pb-5'
            }`}
          >
            <p
              className={`text-xs font-bold uppercase tracking-wider ${
                zeroOutOfSix ? 'text-[#a1a1aa]' : 'text-[var(--accent-pink)]'
              }`}
            >
              Monika’s Club Notes
            </p>
            <h3
              className={`mt-0.5 font-display text-xl font-bold ${
                zeroOutOfSix ? 'scary-text-distort text-[#e4e4e7]' : 'text-[var(--ink-primary)]'
              }`}
            >
              {monikaNote.headline}
            </h3>
            {monikaNote.summary && (
              <p className="mt-1.5 text-sm leading-relaxed text-[var(--ink-primary)]">
                {monikaNote.summary}
              </p>
            )}
            {monikaNote.takeaway && (
              <p className="mt-2 text-xs sm:text-sm leading-relaxed text-[var(--ink-muted)]">
                {monikaNote.takeaway}
              </p>
            )}
          </div>
          {!(zeroOutOfSix && monikaDeleted) && (
            <img
              src={
                zeroOutOfSix
                  ? CLUB_ASSETS.monikaDistorted
                  : perfectSix
                    ? CLUB_ASSETS.allCharacters
                    : CLUB_ASSETS.monikaResults
              }
              alt={
                zeroOutOfSix
                  ? 'Distorted Monika in Monika’s Club Notes'
                  : perfectSix
                    ? 'All four Chemistry Club members celebrating your 6 out of 6 score'
                    : 'Monika interpreting the race results'
              }
              referrerPolicy="no-referrer"
              className={
                zeroOutOfSix
                  ? 'h-44 sm:h-48 w-auto shrink-0 object-contain object-bottom drop-shadow-sm select-none scary-portrait-distort'
                  : perfectSix
                    ? 'h-40 sm:h-48 max-w-[260px] sm:max-w-[295px] w-auto shrink-0 object-contain object-bottom drop-shadow-sm select-none'
                    : 'h-44 sm:h-48 w-auto shrink-0 object-contain object-bottom drop-shadow-sm select-none'
              }
            />
          )}
        </div>
      </div>

      {/* 6/6 Exclusive: Individual congratulatory notes + portraits from all 4 club members */}
      {perfectSix && !zeroOutOfSix && (
        <div
          data-testid="perfect-six-club-notes"
          className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3"
        >
          {PERFECT_SIX_CLUB_NOTES.map((member) => {
            const badgeBg =
              member.id === 'sayori'
                ? '#be185d'
                : member.id === 'yuri'
                  ? '#6d28d9'
                  : member.id === 'natsuki'
                    ? '#be123c'
                    : '#047857';
            return (
              <div
                key={member.id}
                data-testid={`perfect-six-card-${member.id}`}
                className="flex items-end gap-2.5 overflow-hidden rounded-2xl border-2 border-[#f48fb1]/80 bg-[#fff7fb] px-3 pt-3 pb-0 shadow-xs dark:border-[#394872] dark:bg-[#1e2948]"
              >
                <div className="h-28 w-28 sm:h-32 sm:w-32 shrink-0 overflow-hidden flex items-end justify-center">
                  <img
                    src={member.src}
                    alt={member.name}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-contain object-bottom drop-shadow-xs select-none"
                  />
                </div>
                <div className="flex-1 pb-3 text-left self-center">
                  <span
                    className="inline-block rounded-md px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-white"
                    style={{ backgroundColor: badgeBg }}
                  >
                    {member.name}
                  </span>
                  <p className="mt-1.5 text-xs sm:text-[13px] font-medium leading-snug text-[var(--ink-primary)]">
                    {member.quote}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className="mt-6">
        <h3
          className={`font-display text-xl font-bold ${
            zeroOutOfSix ? 'scary-text-distort text-[#e4e4e7]' : 'text-[var(--ink-primary)]'
          }`}
        >
          {zeroOutOfSix ? '█ Our Lab Report █' : '📋 Our Lab Report'}
        </h3>
        <div
          data-testid="lab-report-question"
          className="mt-2 rounded-2xl bg-[var(--surface-subtle)] p-3.5 text-sm leading-relaxed text-[var(--ink-primary)]"
        >
          <strong>Question:</strong> {questionText}
        </div>

        <ol
          data-testid="lab-report-entries"
          className="mt-3 space-y-2.5 pl-5 list-decimal text-sm leading-relaxed text-[var(--ink-primary)]"
        >
          {report.map((entry, idx) => (
            <li key={idx}>
              <strong>
                {zeroOutOfSix ? corruptTextWithBlocks(entry.roundTitle, idx + 10) : entry.roundTitle}
              </strong>
              <br />
              {zeroOutOfSix ? (
                corruptTextWithBlocks(
                  `Winner: Cup ${entry.winnerLabel} (${entry.vinegar} + ${entry.bakingSoda}) at ${entry.bestRate} bubbles/s, ${entry.ratio}x the slowest.`,
                  idx + 20,
                )
              ) : (
                <>
                  Winner: Cup {entry.winnerLabel} ({entry.vinegar} 🍶 + {entry.bakingSoda} 🥣) at{' '}
                  <span className="tabular-nums font-semibold">{entry.bestRate}</span> bubbles/s,{' '}
                  <span className="tabular-nums">{entry.ratio}×</span> the slowest.
                </>
              )}
              <br />
              <em className="text-[var(--ink-muted)]">
                {zeroOutOfSix ? corruptTextWithBlocks(entry.keyTakeaway, idx + 30) : entry.keyTakeaway}
              </em>
            </li>
          ))}
        </ol>

        <div
          data-testid="lab-report-conclusion"
          className="mt-3 rounded-2xl bg-[var(--surface-subtle)] p-3.5 text-sm leading-relaxed text-[var(--ink-primary)]"
        >
          <strong>Conclusion:</strong> {conclusionText}
        </div>
      </div>

      <div className="mt-5 space-y-2.5">
        <button
          type="button"
          disabled={zeroLocked}
          onClick={handleCopy}
          aria-label="Copy report text"
          className={
            zeroLocked
              ? lockedButtonClass
              : zeroOutOfSix
                ? unlockedScaryButtonClass
                : 'w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-[var(--accent-blue)] px-5 py-3.5 text-base font-bold text-white hover:opacity-95 transition cursor-pointer'
          }
        >
          {copyStatus ? <ClipboardCheck className="h-5 w-5" /> : <ClipboardCopy className="h-5 w-5" />}
          {zeroLocked ? 'Just Monika' : 'Copy report text'}
        </button>
        {copyStatus && (
          <p className="text-center text-xs font-medium text-[var(--ink-muted)]">{copyStatus}</p>
        )}

        <button
          type="button"
          disabled={zeroLocked}
          onClick={() => {
            if (zeroLocked) return;
            sfx.click();
            onOpenExtended();
          }}
          aria-label="Extended: solve the rate law on the board"
          className={
            zeroLocked
              ? lockedButtonClass
              : zeroOutOfSix
                ? unlockedScaryButtonClass
                : 'w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-[var(--accent-pink)] px-5 py-3.5 text-base font-bold text-white hover:opacity-95 transition cursor-pointer'
          }
        >
          <FlaskConical className="h-5 w-5" />
          {zeroLocked ? 'Just Monika' : 'Extended: solve the rate law on the board'}
        </button>

        {(!isMultiplayer || isHost) && (
          <button
            type="button"
            disabled={zeroLocked}
            onClick={() => {
              if (zeroLocked) return;
              sfx.click();
              onPlayAgain();
            }}
            aria-label={isMultiplayer ? 'Back to room lobby (Rematch)' : 'Play again'}
            className={
              zeroLocked
                ? lockedButtonClass
                : zeroOutOfSix
                  ? unlockedScaryButtonClass
                  : 'w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-[var(--accent-mint)] px-5 py-3.5 text-base font-bold text-white hover:opacity-95 transition cursor-pointer'
            }
          >
            <RotateCcw className="h-5 w-5" />
            {zeroLocked
              ? 'Just Monika'
              : isMultiplayer
                ? 'Back to room lobby (Rematch)'
                : 'Play again'}
          </button>
        )}

        {isMultiplayer && onLeaveToHome && (
          <button
            type="button"
            disabled={zeroLocked}
            onClick={() => {
              if (zeroLocked) return;
              sfx.click();
              onLeaveToHome();
            }}
            aria-label="Leave room and return to start"
            className={
              zeroLocked
                ? 'w-full rounded-2xl border-2 border-[#52525b] bg-[#27272a] px-5 py-3 text-sm font-semibold text-[#71717a] opacity-60 cursor-not-allowed'
                : zeroOutOfSix
                  ? 'w-full rounded-2xl border-2 border-[#52525b] bg-[#2c2c31] px-5 py-3 text-sm font-semibold text-[#d4d4d8] hover:bg-[#3a3a40] transition cursor-pointer'
                  : 'w-full rounded-2xl border-2 border-[var(--border-line)] bg-[var(--surface-card)] px-5 py-3 text-sm font-semibold text-[var(--ink-muted)] hover:text-[var(--ink-primary)] transition cursor-pointer'
            }
          >
            {zeroLocked ? 'Just Monika' : 'Leave room & return to start'}
          </button>
        )}
      </div>
    </section>
  );
}
