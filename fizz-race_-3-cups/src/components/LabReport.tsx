import { useState } from 'react';
import { ClipboardCheck, ClipboardCopy, FlaskConical, RotateCcw } from 'lucide-react';
import { CLUB_ASSETS } from '../game/characters.ts';
import { ROUNDS, buildLabReportText, buildMonikaInterpretation } from '../game/rules.ts';
import type { ReportEntry, TeamScoreState } from '../game/rules.ts';
import { sfx } from '../utils/sound.ts';
import { CharacterAvatar } from './CharacterAvatar.tsx';

interface LabReportProps {
  teams: TeamScoreState[];
  report: ReportEntry[];
  isMultiplayer: boolean;
  isHost: boolean;
  onOpenExtended: () => void;
  onPlayAgain: () => void;
  onLeaveToHome?: () => void;
}

export function LabReport({
  teams,
  report,
  isMultiplayer,
  isHost,
  onOpenExtended,
  onPlayAgain,
  onLeaveToHome,
}: LabReportProps) {
  const [copyStatus, setCopyStatus] = useState('');

  const ranked = [...teams].sort((a, b) => b.score - a.score);
  const top = ranked[0];
  const isTie = ranked.length > 1 && ranked[1].score === top.score;
  const medals = ['🥇', '🥈', '🥉', '🎖️'];
  const monikaNote = buildMonikaInterpretation(teams, report);

  const handleCopy = () => {
    sfx.click();
    const txt = buildLabReportText(report);
    if (!navigator.clipboard) {
      setCopyStatus('Copy is not supported in this browser. You can screenshot the report instead.');
      return;
    }
    navigator.clipboard
      .writeText(txt)
      .then(() => setCopyStatus('Copied report to clipboard!'))
      .catch(() => setCopyStatus('Copy was blocked here. You can screenshot the report instead.'));
  };

  return (
    <section
      aria-label="Race results and lab report"
      className="rounded-3xl border-2 border-[var(--border-line)] bg-[var(--surface-card)] p-5 sm:p-6 shadow-sm"
    >
      <div className="text-center">
        <h2 className="font-display text-3xl font-bold text-[var(--ink-primary)]">
          🏆 Race complete!
        </h2>

        {teams.length > 1 ? (
          <>
            <p className="mt-2 inline-flex flex-wrap items-center justify-center gap-2 text-lg font-semibold text-[var(--ink-primary)]">
              <CharacterAvatar emoji={top.emoji} size="md" />
              <span>
                {top.name} wins with <span className="tabular-nums">{top.score}</span> points!
                {isTie ? ' (It’s a tie!)' : ''}
              </span>
            </p>
            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-left">
              {ranked.map((team, idx) => (
                <div
                  key={team.name + idx}
                  className="flex items-center justify-between rounded-2xl border border-[var(--border-line)] bg-[var(--surface-subtle)] px-4 py-2.5"
                >
                  <span className="inline-flex items-center gap-2 font-semibold text-[var(--ink-primary)]">
                    <span>{medals[idx] ?? '🏅'}</span>
                    <CharacterAvatar emoji={team.emoji} size="sm" />
                    <span>{team.name}</span>
                  </span>
                  <span className="font-mono-code font-bold tabular-nums text-[var(--ink-primary)]">
                    {team.score} pts
                  </span>
                </div>
              ))}
            </div>
          </>
        ) : (
          <div className="mt-3 flex flex-col items-center gap-1.5">
            <CharacterAvatar emoji={top.emoji} size="xl" />
            <p className="text-lg text-[var(--ink-primary)]">
              You scored <strong className="tabular-nums">{top.score}</strong> points ({top.correctCount} of{' '}
              {ROUNDS.length} correct)
              <br />
              <span className="font-display font-semibold text-[var(--accent-mint)]">
                {top.correctCount >= 5
                  ? 'Master Chemist'
                  : top.correctCount >= 3
                    ? 'Fizz Scientist'
                    : 'Bubble Beginner'}
              </span>
            </p>
          </div>
        )}
      </div>

      {/* Monika's Results Interpretation (Monika points left toward the breakdown) */}
      <div
        data-testid="monika-interpretation"
        className="mt-5 overflow-hidden rounded-3xl border-2 border-[#f48fb1] bg-[#fff3f8] px-4 pt-4 pb-0 sm:px-5 sm:pt-5 dark:border-[#394872] dark:bg-[#222d4f]"
      >
        <div className="flex flex-col sm:flex-row items-center sm:items-end justify-between gap-4">
          <div className="flex-1 pb-4 sm:pb-5 text-left">
            <p className="text-xs font-bold uppercase tracking-wider text-[var(--accent-pink)]">
              Monika’s Club Notes
            </p>
            <h3 className="mt-0.5 font-display text-xl font-bold text-[var(--ink-primary)]">
              {monikaNote.headline}
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-[var(--ink-primary)]">
              {monikaNote.summary}
            </p>
            <p className="mt-2 text-xs sm:text-sm leading-relaxed text-[var(--ink-muted)]">
              {monikaNote.takeaway}
            </p>
          </div>
          <img
            src={CLUB_ASSETS.monikaResults}
            alt="Monika interpreting the race results"
            referrerPolicy="no-referrer"
            className="h-44 sm:h-48 w-auto shrink-0 object-contain object-bottom drop-shadow-sm select-none"
          />
        </div>
      </div>

      <div className="mt-6">
        <h3 className="font-display text-xl font-bold text-[var(--ink-primary)]">
          📋 Our Lab Report
        </h3>
        <div className="mt-2 rounded-2xl bg-[var(--surface-subtle)] p-3.5 text-sm leading-relaxed text-[var(--ink-primary)]">
          <strong>Question:</strong> How do the amounts of vinegar and baking soda change how fast the fizz forms?
        </div>

        <ol className="mt-3 space-y-2.5 pl-5 list-decimal text-sm leading-relaxed text-[var(--ink-primary)]">
          {report.map((entry, idx) => (
            <li key={idx}>
              <strong>{entry.roundTitle}</strong>
              <br />
              Winner: Cup {entry.winnerLabel} ({entry.vinegar} 🍶 + {entry.bakingSoda} 🥣) at{' '}
              <span className="tabular-nums font-semibold">{entry.bestRate}</span> bubbles/s,{' '}
              <span className="tabular-nums">{entry.ratio}×</span> the slowest.
              <br />
              <em className="text-[var(--ink-muted)]">{entry.keyTakeaway}</em>
            </li>
          ))}
        </ol>

        <div className="mt-3 rounded-2xl bg-[var(--surface-subtle)] p-3.5 text-sm leading-relaxed text-[var(--ink-primary)]">
          <strong>Conclusion:</strong> The more vinegar or baking soda we use, the faster the rate. Doubling one ingredient doubles the rate, and doubling both makes it 4 times faster. Next, we can measure rates in a table and write the rate law!
        </div>
      </div>

      <div className="mt-5 space-y-2.5">
        <button
          type="button"
          onClick={handleCopy}
          className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-[var(--accent-blue)] px-5 py-3.5 text-base font-bold text-white hover:opacity-95 transition cursor-pointer"
        >
          {copyStatus ? <ClipboardCheck className="h-5 w-5" /> : <ClipboardCopy className="h-5 w-5" />}
          Copy report text
        </button>
        {copyStatus && (
          <p className="text-center text-xs font-medium text-[var(--ink-muted)]">{copyStatus}</p>
        )}

        <button
          type="button"
          onClick={() => {
            sfx.click();
            onOpenExtended();
          }}
          className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-[var(--accent-pink)] px-5 py-3.5 text-base font-bold text-white hover:opacity-95 transition cursor-pointer"
        >
          <FlaskConical className="h-5 w-5" />
          Extended: solve the rate law on the board
        </button>

        {(!isMultiplayer || isHost) && (
          <button
            type="button"
            onClick={() => {
              sfx.click();
              onPlayAgain();
            }}
            className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-[var(--accent-mint)] px-5 py-3.5 text-base font-bold text-white hover:opacity-95 transition cursor-pointer"
          >
            <RotateCcw className="h-5 w-5" />
            {isMultiplayer ? 'Back to room lobby (Rematch)' : 'Play again'}
          </button>
        )}

        {isMultiplayer && onLeaveToHome && (
          <button
            type="button"
            onClick={() => {
              sfx.click();
              onLeaveToHome();
            }}
            className="w-full rounded-2xl border-2 border-[var(--border-line)] bg-[var(--surface-card)] px-5 py-3 text-sm font-semibold text-[var(--ink-muted)] hover:text-[var(--ink-primary)] transition cursor-pointer"
          >
            Leave room & return to start
          </button>
        )}
      </div>
    </section>
  );
}
