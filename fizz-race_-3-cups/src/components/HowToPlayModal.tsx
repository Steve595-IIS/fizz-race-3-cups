import { useEffect } from 'react';
import { X } from 'lucide-react';
import { sfx } from '../utils/sound.ts';

interface HowToPlayModalProps {
  open: boolean;
  onOpen: () => void;
  onClose: () => void;
}

export function HowToPlayButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={() => {
        sfx.click();
        onClick();
      }}
      aria-label="How to play"
      title="How to play"
      data-testid="how-to-play-trigger"
      className="fixed bottom-4 right-4 z-40 inline-flex h-12 w-12 items-center justify-center rounded-full border-2 border-[#f472b6] bg-[#fff0f7] text-base font-display font-bold tracking-tight text-[#b81d65] shadow-lg transition hover:scale-105 hover:bg-[#ffe3f1] active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-pink)] dark:border-[var(--accent-blue)] dark:bg-[#1a2442] dark:text-[#f6efe9] dark:hover:bg-[#24325a] cursor-pointer"
    >
      (!)
    </button>
  );
}

export function HowToPlayModal({ open, onClose }: Omit<HowToPlayModalProps, 'onOpen'>) {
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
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
        className="animate-dialog-pop w-full max-w-lg rounded-3xl border-2 border-[#f48fb1] bg-[#fff7fb] p-5 sm:p-6 shadow-2xl dark:border-[var(--border-line)] dark:bg-[var(--surface-card)]"
      >
        <div className="flex items-center justify-between gap-3 border-b border-[var(--border-line)] pb-3">
          <h2
            id="how-to-play-title"
            className="font-display text-2xl font-bold text-[var(--ink-primary)]"
          >
            How to play
          </h2>
          <button
            type="button"
            onClick={() => {
              sfx.click();
              onClose();
            }}
            aria-label="Close how to play"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border-line)] bg-[var(--surface-card)] text-[var(--ink-primary)] hover:border-[var(--accent-pink)] transition cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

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

        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={() => {
              sfx.click();
              onClose();
            }}
            className="rounded-2xl bg-[var(--accent-pink)] px-5 py-2.5 font-display text-base font-bold text-white shadow-sm hover:opacity-95 transition cursor-pointer"
          >
            Got it!
          </button>
        </div>
      </div>
    </div>
  );
}
