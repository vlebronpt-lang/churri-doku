import { useEffect, useRef } from 'react';

const COLORS = ['#e23d6b', '#f3b53f', '#3fbf9b', '#6fa8f5', '#a78bfa', '#ffd84d'];

/** Lluvia breve de confeti sobre toda la pantalla (no se monta si el sistema pide menos movimiento). */
export function Confetti({ pieces = 110, ms = 2400 }: { pieces?: number; ms?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = window.innerWidth, H = window.innerHeight;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.scale(dpr, dpr);
    // Dos cañones, uno a cada lado, que disparan hacia el centro.
    const parts = Array.from({ length: pieces }, (_, k) => {
      const left = k % 2 === 0;
      const angle = (left ? -Math.PI / 3 : (-2 * Math.PI) / 3) + (Math.random() - 0.5) * 0.9;
      const speed = 9 + Math.random() * 9;
      return {
        x: left ? -10 : W + 10, y: H * 0.62,
        vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
        w: 6 + Math.random() * 6, h: 4 + Math.random() * 5,
        rot: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 0.4,
        color: COLORS[k % COLORS.length], delay: Math.random() * 180,
      };
    });
    const t0 = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const t = now - t0;
      ctx.clearRect(0, 0, W, H);
      const fade = Math.max(0, Math.min(1, (ms - t) / 500));
      for (const p of parts) {
        if (t < p.delay) continue;
        p.vy += 0.32;
        p.vx *= 0.992;
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.vr;
        ctx.save();
        ctx.globalAlpha = fade;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h * Math.abs(Math.cos(p.rot * 2)) + 1);
        ctx.restore();
      }
      if (t < ms) raf = requestAnimationFrame(tick);
      else ctx.clearRect(0, 0, W, H);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [pieces, ms]);
  return <canvas ref={ref} className="confetti" aria-hidden="true" />;
}
