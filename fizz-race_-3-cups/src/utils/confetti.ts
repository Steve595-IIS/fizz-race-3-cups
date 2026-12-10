interface ConfettiPiece {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  w: number;
  c: string;
  s: number;
}

const COLORS = ['#ff6fa5', '#ffc43d', '#2bbf9b', '#5aa9ff', '#b98bff'];

export function fireConfettiBurst(canvas: HTMLCanvasElement | null): void {
  if (!canvas || typeof window === 'undefined') return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    return;
  }

  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;

  let pieces: ConfettiPiece[] = Array.from({ length: 95 }, (_, i) => ({
    x: window.innerWidth / 2,
    y: window.innerHeight * 0.35,
    vx: (Math.random() - 0.5) * 900,
    vy: -Math.random() * 800 - 200,
    r: Math.random() * 6,
    w: 6 + Math.random() * 6,
    c: COLORS[i % COLORS.length],
    s: (Math.random() - 0.5) * 12,
  }));

  let last = performance.now();

  function step(now: number): void {
    if (!ctx || !canvas) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    pieces = pieces.filter((p) => p.y < window.innerHeight + 20);
    for (const p of pieces) {
      p.vy += 1400 * dt;
      p.vx *= 0.99;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.r += p.s * dt;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.r);
      ctx.fillStyle = p.c;
      ctx.fillRect(-p.w / 2, -3, p.w, 6);
      ctx.restore();
    }
    if (pieces.length > 0) {
      window.requestAnimationFrame(step);
    } else {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
  }

  window.requestAnimationFrame(step);
}
