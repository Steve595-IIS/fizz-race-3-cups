import { useEffect } from 'react';
import { Trash2, X } from 'lucide-react';
import { sfx } from '../utils/sound.ts';

interface HowToPlayModalProps {
  open: boolean;
  onOpen: () => void;
  onClose: () => void;
  zeroOutOfSix?: boolean;
  monikaDeleted?: boolean;
  onDeleteMonika?: () => void;
}

export function HowToPlayButton({
  onClick,
  zeroOutOfSix = false,
}: {
  onClick: () => void;
  zeroOutOfSix?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={() => {
        sfx.click();
        onClick();
      }}
      aria-label={zeroOutOfSix ? 'Files' : 'How to play'}
      title={zeroOutOfSix ? 'Files' : 'How to play'}
      data-testid="how-to-play-trigger"
      className={
        zeroOutOfSix
          ? 'fixed bottom-4 right-4 z-40 inline-flex h-11 items-center justify-center rounded-full border-2 border-[#636369] bg-[#27272a] px-4 text-xs font-mono-code font-bold tracking-tight text-[#d4d4d8] shadow-lg transition hover:bg-[#3f3f46] cursor-pointer'
          : 'fixed bottom-4 right-4 z-40 inline-flex h-12 w-12 items-center justify-center rounded-full border-2 border-[#f472b6] bg-[#fff0f7] text-base font-display font-bold tracking-tight text-[#b81d65] shadow-lg transition hover:scale-105 hover:bg-[#ffe3f1] active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-pink)] dark:border-[var(--accent-blue)] dark:bg-[#1a2442] dark:text-[#f6efe9] dark:hover:bg-[#24325a] cursor-pointer'
      }
    >
      {zeroOutOfSix ? 'Files' : '(!)'}
    </button>
  );
}

export function HowToPlayModal({
  open,
  onClose,
  zeroOutOfSix = false,
  monikaDeleted = false,
  onDeleteMonika,
}: Omit<HowToPlayModalProps, 'onOpen'>) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        sfx.click();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          sfx.click();
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="how-to-play-title"
        data-testid="how-to-play-dialog"
        className={
          zeroOutOfSix
            ? 'zero-ending-theme scary-card-distort animate-dialog-pop w-full max-w-lg rounded-3xl border-2 border-[#52525b] bg-[#27272a] p-5 sm:p-6 shadow-2xl text-[#d4d4d8]'
            : 'animate-dialog-pop w-full max-w-lg rounded-3xl border-2 border-[#f48fb1] bg-[#fff7fb] p-5 sm:p-6 shadow-2xl dark:border-[var(--border-line)] dark:bg-[var(--surface-card)]'
        }
      >
        <div
          className={`flex items-center justify-between gap-3 border-b pb-3 ${
            zeroOutOfSix ? 'border-[#52525b]' : 'border-[var(--border-line)]'
          }`}
        >
          <h2
            id="how-to-play-title"
            className={`font-display text-2xl font-bold ${
              zeroOutOfSix ? 'scary-text-distort text-[#e4e4e7]' : 'text-[var(--ink-primary)]'
            }`}
          >
            {zeroOutOfSix ? 'Character Files' : 'How to play'}
          </h2>
          <button
            type="button"
            onClick={() => {
              sfx.click();
              onClose();
            }}
            aria-label="Close how to play"
            className={
              zeroOutOfSix
                ? 'inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#52525b] bg-[#1c1c1f] text-[#d4d4d8] hover:bg-[#3f3f46] transition cursor-pointer'
                : 'inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border-line)] bg-[var(--surface-card)] text-[var(--ink-primary)] hover:border-[var(--accent-pink)] transition cursor-pointer'
            }
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {zeroOutOfSix ? (
          <div
            data-testid="chr-deletion-log"
            className="mt-4 space-y-2.5 rounded-2xl border border-[#52525b] bg-[#1c1c1f] p-4 font-mono-code text-sm text-[#d4d4d8]"
          >
            <p className="text-[#9ca3af]">sayori.chr deleted</p>
            <p className="text-[#9ca3af]">yuri.chr deleted</p>
            <p className="text-[#9ca3af]">natsuki.chr deleted</p>
            <div className="pt-2 border-t border-[#3f3f46] flex items-center justify-between gap-3">
              {monikaDeleted ? (
                <p className="font-bold text-[#9ca3af]">monika.chr deleted</p>
              ) : (
                <>
                  <p className="font-bold text-[#e4e4e7]">Remaining: monika.chr</p>
                  <button
                    type="button"
                    data-testid="delete-monika-btn"
                    onClick={() => {
                      sfx.click();
                      onDeleteMonika?.();
                    }}
                    aria-label="Delete monika.chr"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-red-500/70 bg-red-950/75 px-3 py-1.5 text-xs font-bold text-red-300 hover:bg-red-900/80 transition cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete
                  </button>
                </>
              )}
            </div>
          </div>
        ) : (
          <>
            <div className="mt-3.5 rounded-2xl bg-[#ffe6f1] p-3.5 text-sm leading-relaxed text-[var(--ink-primary)] dark:bg-[var(--surface-subtle)]">
              <strong>Rate</strong> = how fast something happens. Here it’s{' '}
              <strong>how many bubbles form every second</strong>. A bigger rate means a faster fizz!
            </div>

            <ol className="mt-3.5 list-decimal space-y-2 pl-5 text-sm leading-relaxed text-[var(--ink-primary)]">
              <li>
                Look at the icons under each cup: every 🍶 is <strong>1 cup of vinegar</strong> and every 🥣 is{' '}
                <strong>1 cup of baking soda</strong>.
              </li>
              <li>
                <strong>Guess</strong> which cup will fizz fastest. In multiplayer (2–4 teams), each team picks on their own device and clicks <strong>Lock In</strong>!
              </li>
              <li>
                Once every team is locked in, all three cups mix and the result is revealed!
              </li>
              <li>
                There are <strong>6 rounds</strong>. Correct = 1 point, and 2 right in a row earns a 🔥 bonus point!
              </li>
            </ol>
          </>
        )}

        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={() => {
              sfx.click();
              onClose();
            }}
            aria-label="Close how to play dialog"
            className={
              zeroOutOfSix
                ? 'rounded-2xl border border-[#636369] bg-[#3a3a40] px-5 py-2.5 font-display text-base font-bold text-[#e4e4e7] shadow-sm hover:bg-[#4a4a52] transition cursor-pointer'
                : 'rounded-2xl bg-[var(--accent-pink)] px-5 py-2.5 font-display text-base font-bold text-white shadow-sm hover:opacity-95 transition cursor-pointer'
            }
          >
            {zeroOutOfSix ? (monikaDeleted ? 'Close' : 'Just Monika') : 'Got it!'}
          </button>
        </div>
      </div>
    </div>
  );
}
