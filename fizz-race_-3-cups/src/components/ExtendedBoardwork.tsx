import { useState } from 'react';
import { Dices, EyeOff, Home } from 'lucide-react';
import { generateMysteryRateLaw } from '../game/rules.ts';
import type { ExtendedStepKey, MysteryRateLaw } from '../game/rules.ts';
import { sfx } from '../utils/sound.ts';

interface ExtendedBoardworkProps {
  onBackToStart: () => void;
}

export function ExtendedBoardwork({ onBackToStart }: ExtendedBoardworkProps) {
  const [mystery, setMystery] = useState<MysteryRateLaw>(() => generateMysteryRateLaw());
  const [revealedSteps, setRevealedSteps] = useState<ExtendedStepKey[]>([]);

  const handleReveal = (step: ExtendedStepKey) => {
    sfx.ready();
    setRevealedSteps((prev) => [...prev.filter((s) => s !== step), step]);
  };

  const handleNewMystery = () => {
    sfx.click();
    setMystery(generateMysteryRateLaw());
    setRevealedSteps([]);
  };

  const [t1, t2, t3, t4, t5] = mystery.trials;
  const p5 = 3 ** mystery.m * 2 ** mystery.n;

  return (
    <section
      aria-label="Extended rate law boardwork"
      className="rounded-3xl border-2 border-[var(--border-line)] bg-[var(--surface-card)] p-5 sm:p-6 shadow-sm"
    >
      <h2 className="font-display text-2xl font-bold text-[var(--ink-primary)]">
        🔬 Extended: Solve it on the board!
      </h2>
      <div className="mt-2 rounded-2xl bg-[var(--surface-subtle)] p-3.5 text-sm leading-relaxed text-[var(--ink-primary)]">
        Copy the trials onto your board. Rate law:{' '}
        <strong className="font-mono-code">
          rate = k × [A]<sup>m</sup> × [B]<sup>n</sup>
        </strong>
        . Find <strong>m</strong>, <strong>n</strong> and <strong>k</strong>, then press the reveal buttons to check each step.
      </div>

      <details className="mt-3 rounded-2xl bg-[var(--surface-subtle)] p-3.5 text-sm text-[var(--ink-primary)]">
        <summary className="cursor-pointer font-bold">Board steps</summary>
        <ol className="mt-2 list-decimal space-y-1.5 pl-5 leading-relaxed">
          <li>
            <strong>m:</strong> compare two trials where only [A] changes. Ask: 2 to what power gives the rate change?
          </li>
          <li>
            <strong>n:</strong> compare two trials where only [B] changes. Same idea!
          </li>
          <li>
            <strong>k:</strong> plug one trial into the rate law and divide to get k alone.
          </li>
          <li>Write the final rate law, then test it on another trial.</li>
        </ol>
      </details>

      <div className="mt-4 overflow-x-auto">
        <table className="w-full border-collapse text-center text-base sm:text-lg tabular-nums">
          <thead>
            <tr className="border-b-2 border-dashed border-[var(--border-line)] text-xs sm:text-sm font-semibold text-[var(--ink-muted)]">
              <th className="py-2.5 px-2">Trial</th>
              <th className="py-2.5 px-2">[A] vinegar (cups)</th>
              <th className="py-2.5 px-2">[B] baking soda (cups)</th>
              <th className="py-2.5 px-2">Rate (bubbles/s)</th>
            </tr>
          </thead>
          <tbody>
            {mystery.trials.map((trial, idx) => (
              <tr
                key={idx}
                className="border-b border-dashed border-[var(--border-line)] text-[var(--ink-primary)]"
              >
                <td className="py-2.5 px-2 font-mono-code">{idx + 1}</td>
                <td className="py-2.5 px-2 font-mono-code">{trial.a}</td>
                <td className="py-2.5 px-2 font-mono-code">{trial.b}</td>
                <td className="py-2.5 px-2 font-mono-code font-bold">{trial.r}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-2">
        {(
          [
            ['m', 'Reveal m'],
            ['n', 'Reveal n'],
            ['k', 'Reveal k'],
            ['all', 'Reveal rate law'],
          ] as const
        ).map(([step, label]) => (
          <button
            key={step}
            type="button"
            onClick={() => handleReveal(step)}
            className="rounded-xl bg-[var(--accent-mint)] px-3 py-2.5 text-sm font-bold text-white hover:opacity-95 transition cursor-pointer whitespace-nowrap"
          >
            {label}
          </button>
        ))}
      </div>

      {revealedSteps.length > 0 && (
        <div className="mt-4 space-y-2">
          {revealedSteps.map((step) => (
            <div
              key={step}
              className="rounded-2xl bg-[var(--surface-subtle)] p-3.5 text-sm leading-relaxed text-[var(--ink-primary)]"
            >
              {step === 'm' && (
                <>
                  <strong>Find m</strong> (Trials 1 and 2: only [A] changes)
                  <br />
                  [A]: 1 → 2 (×2). Rate: {t1.r} → {t2.r} (×{t2.r / t1.r}).
                  <br />2<sup>m</sup> = {t2.r / t1.r}, so <strong>m = {mystery.m}</strong>
                </>
              )}
              {step === 'n' && (
                <>
                  <strong>Find n</strong> (Trials 1 and 3: only [B] changes)
                  <br />
                  [B]: 1 → 2 (×2). Rate: {t1.r} → {t3.r} (×{t3.r / t1.r}).
                  <br />2<sup>n</sup> = {t3.r / t1.r}, so <strong>n = {mystery.n}</strong>
                </>
              )}
              {step === 'k' && (
                <>
                  <strong>Find k</strong> (plug in Trial 5)
                  <br />
                  {t5.r} = k × 3<sup>{mystery.m}</sup> × 2<sup>{mystery.n}</sup> = k × {p5}
                  <br />k = {t5.r} ÷ {p5} = <strong>{mystery.k}</strong>
                </>
              )}
              {step === 'all' && (
                <>
                  <strong>Rate law:</strong>{' '}
                  <span className="font-mono-code">
                    rate = {mystery.k} × [A]<sup>{mystery.m}</sup> × [B]<sup>{mystery.n}</sup>
                  </span>
                  <br />✔ Check with Trial 4: {mystery.k} × 2<sup>{mystery.m}</sup> × 2<sup>{mystery.n}</sup> ={' '}
                  {t4.r}
                </>
              )}
            </div>
          ))}
        </div>
      )}

      <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-2">
        <button
          type="button"
          onClick={handleNewMystery}
          className="inline-flex items-center justify-center gap-1.5 rounded-2xl bg-[var(--accent-sun)] px-4 py-3 text-sm font-bold text-[#2d1f3d] hover:opacity-95 transition cursor-pointer whitespace-nowrap"
        >
          <Dices className="h-4 w-4" />
          New mystery
        </button>
        <button
          type="button"
          onClick={() => {
            sfx.click();
            setRevealedSteps([]);
          }}
          className="inline-flex items-center justify-center gap-1.5 rounded-2xl bg-[var(--accent-sun)] px-4 py-3 text-sm font-bold text-[#2d1f3d] hover:opacity-95 transition cursor-pointer whitespace-nowrap"
        >
          <EyeOff className="h-4 w-4" />
          Hide answers
        </button>
        <button
          type="button"
          onClick={() => {
            sfx.click();
            onBackToStart();
          }}
          className="inline-flex items-center justify-center gap-1.5 rounded-2xl border-2 border-[var(--border-line)] bg-[var(--surface-card)] px-4 py-3 text-sm font-bold text-[var(--ink-primary)] hover:opacity-90 transition cursor-pointer whitespace-nowrap"
        >
          <Home className="h-4 w-4" />
          Back to start
        </button>
      </div>
    </section>
  );
}
