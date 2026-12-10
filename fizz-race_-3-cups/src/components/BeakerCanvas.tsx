import { useEffect, useRef } from 'react';
import { CUP_LABELS } from '../game/rules.ts';
import type { CupSpec } from '../game/rules.ts';
import { sfx } from '../utils/sound.ts';
import type { ThemeMode } from '../utils/theme.ts';

interface BeakerCanvasProps {
  cups: CupSpec[];
  highlightedCups: number[];
  mixing: boolean;
  done: boolean;
  theme: ThemeMode;
  onMixProgress?: (fraction: number) => void;
  onMixComplete?: () => void;
}

interface Particle {
  k: 'pow' | 'bub' | 'spr' | 'ring';
  c?: number;
  x: number;
  y: number;
  vx?: number;
  vy?: number;
  r: number;
  p?: number;
  life?: number;
}

const W = 480;
const H = 300;
const CENTERS = [80, 240, 400];
const HW = 45;
const TOP = 112;
const BOT = 272;
const HB = BOT - TOP;

function clamp(v: number, a: number, b: number): number {
  return Math.max(a, Math.min(b, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function ease(t: number): number {
  return t * t * (3 - 2 * t);
}

function env(t: number): number {
  const f = (t - 1.8) / 3;
  if (f < 0 || f > 1) return 0;
  return Math.min(1, f / 0.2) * (f > 0.6 ? 1 - (f - 0.6) / 0.4 : 1);
}

export function BeakerCanvas({
  cups,
  highlightedCups,
  mixing,
  done,
  theme,
  onMixProgress,
  onMixComplete,
}: BeakerCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef({
    cups,
    highlightedCups,
    mixing,
    done,
    theme,
    onMixProgress,
    onMixComplete,
  });

  stateRef.current = {
    cups,
    highlightedCups,
    mixing,
    done,
    theme,
    onMixProgress,
    onMixComplete,
  };

  const simRef = useRef({
    t: -1,
    acc: 0,
    cupAcc: [0, 0, 0],
    parts: [] as Particle[],
    wasMixing: false,
    amb: Array.from({ length: 14 }, () => ({
      x: Math.random() * W,
      y: Math.random() * H,
      r: 3 + Math.random() * 7,
      s: 8 + Math.random() * 14,
    })),
    geo: [
      { surf: BOT, ftop: BOT, over: 0 },
      { surf: BOT, ftop: BOT, over: 0 },
      { surf: BOT, ftop: BOT, over: 0 },
    ],
  });

  useEffect(() => {
    if (mixing && !simRef.current.wasMixing) {
      simRef.current.t = 0;
      simRef.current.acc = 0;
      simRef.current.cupAcc = [0, 0, 0];
      simRef.current.parts = [];
      simRef.current.wasMixing = true;
    } else if (!mixing && simRef.current.wasMixing) {
      simRef.current.wasMixing = false;
      simRef.current.t = -1;
      simRef.current.parts = [];
    }
  }, [mixing]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    let rafId = 0;
    let last = performance.now();

    function bpath(o: number): void {
      if (!ctx) return;
      ctx.beginPath();
      ctx.moveTo(o - HW, TOP);
      ctx.lineTo(o - HW, BOT - 28);
      ctx.quadraticCurveTo(o - HW, BOT, o - HW + 28, BOT);
      ctx.lineTo(o + HW - 28, BOT);
      ctx.quadraticCurveTo(o + HW, BOT, o + HW, BOT - 28);
      ctx.lineTo(o + HW, TOP);
    }

    function circ(x: number, y: number, r: number): void {
      if (!ctx) return;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    function bottle(x: number, y: number, a: number, s: number): void {
      if (!ctx) return;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(a);
      ctx.scale(s, s);
      ctx.fillStyle = '#ff7eb6';
      ctx.fillRect(-8, -5, 16, 6);
      ctx.fillStyle = '#f5c24b';
      ctx.fillRect(-6, 0, 12, 14);
      ctx.fillStyle = '#ffd96a';
      ctx.strokeStyle = '#e0a526';
      ctx.lineWidth = 3;
      ctx.beginPath();
      if (ctx.roundRect) {
        ctx.roundRect(-17, 12, 34, 58, 10);
      } else {
        ctx.rect(-17, 12, 34, 58);
      }
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      circ(0, 42, 10);
      ctx.restore();
    }

    function spoon(x: number, y: number, a: number, s: number): void {
      if (!ctx) return;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(a);
      ctx.scale(s, s);
      ctx.strokeStyle = '#b7a6c9';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(8, -2);
      ctx.lineTo(54, -26);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(0, 0, 17, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    function frame(now: number): void {
      if (!ctx) return;
      const sim = simRef.current;
      const st = stateRef.current;
      const rawDt = (now - last) / 1000;
      if (sim.t < 0 && rawDt < 1 / 24) {
        rafId = window.requestAnimationFrame(frame);
        return;
      }
      const dt = Math.min(0.05, rawDt);
      last = now;

      if (sim.t >= 0) {
        sim.t += dt;
        if (sim.t >= 1.8 && sim.t < 5.4 && st.onMixProgress) {
          st.onMixProgress(clamp((sim.t - 1.8) / 0.8, 0, 1));
        }
        if (sim.t > 5.0) {
          sim.t = -1;
          sim.parts = [];
          if (st.onMixComplete) {
            st.onMixComplete();
          }
        }
      }

      const t = sim.t;
      const e = env(t);
      const isDark = st.theme === 'dark';

      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = isDark ? 'rgba(90, 169, 255, 0.14)' : 'rgba(255, 255, 255, 0.42)';
      for (const b of sim.amb) {
        b.y -= b.s * dt;
        if (b.y < -10) {
          b.y = H + 10;
          b.x = Math.random() * W;
        }
        circ(b.x + Math.sin(now / 700 + b.r) * 6, b.y, b.r);
      }

      const q = t < 0 ? 0 : t < 0.35 ? t / 0.35 : t < 0.9 ? 1 : t < 1.4 ? 1 - (t - 0.9) / 0.5 : 0;
      const qe = ease(clamp(q, 0, 1));
      const q2 = t < 1 ? 0 : t < 1.3 ? (t - 1) / 0.3 : t < 1.8 ? 1 : t < 2.1 ? 1 - (t - 1.8) / 0.3 : 0;
      const q2e = ease(clamp(q2, 0, 1));
      const bob = Math.sin(now / 400) * 3;
      const best = st.cups.length > 0 ? Math.max(...st.cups.map((c) => c.rate)) : 0;

      st.cups.forEach((c, i) => {
        const o = CENTERS[i];
        const lv0 = 0.12 + 0.08 * c.vinegar;
        let lv = 0;
        if (t >= 0) {
          lv = t < 1 ? lv0 * ease(t) : t > 4.5 ? lv0 * Math.max(0, 1 - (t - 4.5) / 0.7) : lv0;
        }
        const foam = t >= 0 ? e * Math.min(0.68, 0.07 + (0.6 * c.rate) / 27) : 0;
        const surf = BOT - lv * HB;
        const ftop = surf - foam * HB;
        const over = Math.max(0, TOP - ftop);
        sim.geo[i] = { surf, ftop, over };

        if (!st.done || t >= 0) {
          bottle(lerp(o - 36, o + 8, qe), lerp(24 + bob, 62, qe), lerp(Math.sin(now / 600 + i) * 0.05, 2.35, qe), 0.7);
          spoon(lerp(o + 40, o + 6, q2e), lerp(40 + bob, 80, q2e), lerp(0, 0.55, q2e), 0.75);
          if (q > 0.6 && t < 1.1) {
            ctx.strokeStyle = '#ffe08a';
            ctx.lineWidth = 5;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(o + 12, 68);
            ctx.lineTo(o + 12 + Math.sin(now / 50) * 2, surf);
            ctx.stroke();
          }
        }

        if (t >= 1.35 && t < 1.8) {
          sim.acc += c.bakingSoda * 10 * dt;
          while (sim.acc >= 1) {
            sim.acc--;
            sim.parts.push({
              k: 'pow',
              c: i,
              x: o + Math.random() * 14 - 1,
              y: 84,
              vx: (Math.random() - 0.5) * 30,
              vy: 30,
              r: 2 + Math.random() * 2.5,
            });
          }
        }

        if (e > 0 && sim.parts.length < 260) {
          sim.cupAcc[i] += c.rate * e * dt * 0.9;
          let n = 0;
          while (sim.cupAcc[i] >= 1 && n < 4) {
            sim.cupAcc[i]--;
            n++;
            sim.parts.push({
              k: 'bub',
              c: i,
              x: o - HW + 10 + Math.random() * (2 * HW - 20),
              y: surf + (BOT - surf) * Math.random(),
              vy: -(50 + Math.random() * 60),
              r: 2 + Math.random() * 4,
              p: Math.random() * 6,
            });
          }
          if (over > 6 && Math.random() < 0.35 * e) {
            sim.parts.push({
              k: 'spr',
              x: o - HW + Math.random() * 2 * HW,
              y: TOP - over * 0.6,
              vx: (Math.random() - 0.5) * 120,
              vy: -90 - Math.random() * 80,
              r: 3 + Math.random() * 4,
              life: 1,
            });
          }
        }

        const sh = t >= 0 ? Math.sin(now * 0.06 + i) * e * Math.min(3, c.rate / 8) : 0;
        ctx.save();
        ctx.translate(sh, 0);
        ctx.fillStyle = isDark ? 'rgba(255, 255, 255, 0.14)' : 'rgba(255, 255, 255, 0.48)';
        bpath(o);
        ctx.closePath();
        ctx.fill();

        ctx.save();
        bpath(o);
        ctx.closePath();
        ctx.clip();
        if (lv > 0) {
          const g = ctx.createLinearGradient(0, surf, 0, BOT);
          g.addColorStop(0, '#fff1b0');
          g.addColorStop(1, '#ffc86b');
          ctx.fillStyle = g;
          ctx.fillRect(o - HW, surf, 2 * HW, BOT - surf);
        }
        if (foam > 0) {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(o - HW, ftop, 2 * HW, surf - ftop);
          for (let j = 0; j < 5; j++) {
            circ(o - HW + j * 22 + Math.sin(now / 200 + j) * 3, ftop + 2, 10);
          }
        }
        ctx.restore();

        if (over > 0) {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(o - HW - 4, TOP - over * 0.5, 2 * HW + 8, over * 0.5 + 6);
          for (let j = 0; j < 5; j++) {
            circ(
              o - HW + j * 22,
              TOP - over * (0.35 + (0.65 * (Math.sin(j * 1.9 + i) + 1)) / 2),
              11 + 4 * Math.sin(j * 2.3),
            );
          }
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 11;
          ctx.lineCap = 'round';
          for (const x of [o - HW - 5, o + HW + 5]) {
            ctx.beginPath();
            ctx.moveTo(x, TOP);
            ctx.lineTo(x, TOP + over * 1.4);
            ctx.stroke();
          }
        }

        ctx.strokeStyle = isDark ? '#8fa4d9' : '#b86894';
        ctx.lineWidth = 5;
        ctx.lineCap = 'round';
        bpath(o);
        ctx.stroke();

        const blink = (now + i * 500) % 3200 < 140;
        const faceInk = isDark && lv === 0 && foam === 0 ? '#f6efe9' : '#3b2a4a';
        ctx.strokeStyle = faceInk;
        ctx.fillStyle = faceInk;
        ctx.lineWidth = 3;
        if (e > 0.08 || blink) {
          for (const d of [-14, 14]) {
            ctx.beginPath();
            ctx.arc(o + d, e > 0.08 ? 222 : 218, 6, Math.PI * 1.1, Math.PI * 1.9);
            ctx.stroke();
          }
        } else {
          circ(o - 14, 217, 5);
          circ(o + 14, 217, 5);
        }
        ctx.fillStyle = 'rgba(255, 111, 165, 0.45)';
        ctx.beginPath();
        ctx.ellipse(o - 26, 232, 7, 4, 0, 0, Math.PI * 2);
        ctx.ellipse(o + 26, 232, 7, 4, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = faceInk;
        if (e > 0.08) {
          ctx.fillStyle = '#ff6fa5';
          ctx.beginPath();
          ctx.ellipse(o, 240, 8, 5 + (e * c.rate) / 5, 0, 0, Math.PI * 2);
          ctx.fill();
        } else if (t >= 0 && t < 1.8) {
          ctx.beginPath();
          ctx.arc(o, 241, 4, 0, Math.PI * 2);
          ctx.stroke();
        } else {
          ctx.beginPath();
          ctx.arc(o, 234, 10, Math.PI * 0.15, Math.PI * 0.85);
          ctx.stroke();
        }
        ctx.restore();

        ctx.fillStyle = isDark ? '#f6efe9' : '#2d1f3d';
        ctx.font = 'bold 14px Fredoka, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`Cup ${CUP_LABELS[i]}`, o, 295);

        if (st.highlightedCups.includes(i) && !st.done && t < 0) {
          ctx.strokeStyle = isDark ? '#ff6fa5' : '#e84b8a';
          ctx.lineWidth = 4;
          ctx.setLineDash([8, 6]);
          ctx.beginPath();
          if (ctx.roundRect) {
            ctx.roundRect(o - HW - 12, TOP - 14, 2 * HW + 24, BOT - TOP + 24, 22);
          } else {
            ctx.rect(o - HW - 12, TOP - 14, 2 * HW + 24, BOT - TOP + 24);
          }
          ctx.stroke();
          ctx.setLineDash([]);
        }

        if (st.done && t < 0 && c.rate === best) {
          ctx.font = '34px serif';
          ctx.fillText('👑', o, 60 + Math.sin(now / 250) * 5);
        }
      });

      for (let i = sim.parts.length - 1; i >= 0; i--) {
        const p = sim.parts[i];
        const g = p.c !== undefined ? sim.geo[p.c] : undefined;
        if (p.k === 'pow' && g) {
          p.vy = (p.vy ?? 0) + 500 * dt;
          p.x += (p.vx ?? 0) * dt;
          p.y += p.vy * dt;
          ctx.fillStyle = '#ffffff';
          circ(p.x, p.y, p.r);
          if (p.y > g.surf + 2) sim.parts.splice(i, 1);
        } else if (p.k === 'bub' && g) {
          p.y += (p.vy ?? -50) * dt;
          p.x += Math.sin(now / 150 + (p.p ?? 0)) * 18 * dt;
          ctx.fillStyle = 'rgba(120, 190, 255, 0.35)';
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          if (p.y < g.ftop + 3 || t < 0) {
            sim.parts.splice(i, 1);
            sim.parts.push({
              k: 'ring',
              x: p.x,
              y: Math.max(g.ftop, TOP - g.over),
              r: p.r,
              life: 1,
            });
            sfx.pop(now);
          }
        } else if (p.k === 'spr') {
          p.vy = (p.vy ?? 0) + 420 * dt;
          p.x += (p.vx ?? 0) * dt;
          p.y += p.vy * dt;
          p.life = (p.life ?? 1) - dt * 0.9;
          ctx.globalAlpha = Math.max(0, p.life);
          ctx.fillStyle = '#ffffff';
          circ(p.x, p.y, p.r);
          ctx.globalAlpha = 1;
          if (p.life <= 0) sim.parts.splice(i, 1);
        } else {
          p.r += 30 * dt;
          p.life = (p.life ?? 1) - dt * 4;
          ctx.globalAlpha = Math.max(0, p.life);
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.stroke();
          ctx.globalAlpha = 1;
          if (p.life <= 0) sim.parts.splice(i, 1);
        }
      }

      rafId = window.requestAnimationFrame(frame);
    }

    rafId = window.requestAnimationFrame(frame);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  return (
    <canvas
      ref={canvasRef}
      data-testid="beaker-canvas"
      aria-label="Three animated chemistry cups"
      className="mx-auto block w-full max-w-[384px] aspect-[480/300] rounded-2xl bg-[var(--surface-scene)] border border-[var(--border-line)]"
    />
  );
}
