"use client";

/**
 * ═══════════════════════════════════════════════════════════════════════════
 *  AI ATMOSPHERE — Living Background Environment
 * ═══════════════════════════════════════════════════════════════════════════
 *
 *  This is NOT an intro. This is NOT an overlay.
 *  This is the ENVIRONMENT the website lives inside.
 *
 *  ALWAYS behind content. NEVER blocks interaction.
 *
 *  Contains:
 *    • 3 particle layers (dust, neural, sparks)
 *    • Neural connection lines
 *    • Volumetric green fog (breathing)
 *    • Logo assembly sequence (behind hero text, starts at 2s)
 *    • Permanent breathing watermark (after assembly)
 *    • Energy pulse rings (post-assembly, every 6s)
 *
 *  Logo assembly timeline:
 *    0–2s    Environment alive (particles + fog, no logo)
 *    2–4.5s  Left stroke arrives via comet arc
 *    4.5–7s  Right stroke arrives via comet arc
 *    7–9s    Dot forms via spiral compression
 *    9–12s   Neon fades → soft watermark
 *    12s+    Permanent breathing watermark + energy pulses
 *
 * ═══════════════════════════════════════════════════════════════════════════
 */

import { useEffect, useRef } from "react";

// ═══ TYPES ═══════════════════════════════════════════════════════════════
interface Dust {
  x: number; y: number; vx: number; vy: number;
  size: number; alpha: number; color: string;
}

interface Neural {
  x: number; y: number; vx: number; vy: number;
  size: number; alpha: number;
}

interface Spark {
  x: number; y: number; vx: number; vy: number;
  size: number; alpha: number; color: string; life: number;
}

interface Trail {
  x: number; y: number; vx: number; vy: number;
  size: number; alpha: number; color: string; life: number;
}

interface SpiralP {
  angle: number; radius: number; spd: number;
  size: number; alpha: number; color: string;
}

interface Ring {
  x: number; y: number; r: number; alpha: number;
  spd: number; width: number;
}

// ═══ CONSTANTS ═══════════════════════════════════════════════════════════
const COLORS = ["0,255,136", "182,255,0", "0,229,255", "100,255,218"];
const pick = () => COLORS[Math.floor(Math.random() * COLORS.length)];

const TIMELINE = {
  LEFT_START: 2,
  LEFT_END: 4.5,
  RIGHT_START: 4.5,
  RIGHT_END: 7,
  DOT_START: 7,
  DOT_END: 9,
  LOCK: 9,
  WATERMARK_SETTLE: 12,
} as const;

// ═══ MATH HELPERS ════════════════════════════════════════════════════════
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const easeInOut = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const bezier = (a: number, b: number, c: number, d: number, t: number) => {
  const u = 1 - t;
  return u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d;
};

export default function AIAtmosphere() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rafRef = useRef(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let W = window.innerWidth;
    let H = window.innerHeight;

    const resize = () => {
      W = window.innerWidth;
      H = window.innerHeight;
      canvas.width = W * dpr;
      canvas.height = H * dpr;
      canvas.style.width = W + "px";
      canvas.style.height = H + "px";
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.scale(dpr, dpr);
    };
    resize();
    window.addEventListener("resize", resize);

    // ─── PARTICLE POOLS ──────────────────────────────────────────────
    const dustArr: Dust[] = [];
    const neuralArr: Neural[] = [];
    const sparkArr: Spark[] = [];
    const trailArr: Trail[] = [];
    const spiralArr: SpiralP[] = [];
    const ringArr: Ring[] = [];

    const mkDust = (): Dust => ({
      x: Math.random() * W,
      y: Math.random() * H,
      vx: (Math.random() - 0.5) * 0.35,
      vy: -(Math.random() * 0.12 + 0.02),
      size: 0.4 + Math.random() * 2,
      alpha: 0.06 + Math.random() * 0.2,
      color: pick(),
    });

    const mkNeural = (): Neural => ({
      x: Math.random() * W,
      y: Math.random() * H,
      vx: (Math.random() - 0.5) * 0.6,
      vy: (Math.random() - 0.5) * 0.6,
      size: 1 + Math.random() * 2,
      alpha: 0.12 + Math.random() * 0.3,
    });

    const mkSpark = (): Spark => ({
      x: Math.random() * W,
      y: Math.random() * H,
      vx: (Math.random() - 0.5) * 2.5,
      vy: (Math.random() - 0.5) * 2.5,
      size: 0.8 + Math.random() * 2.5,
      alpha: 0.5 + Math.random() * 0.4,
      color: pick(),
      life: 0.6 + Math.random() * 0.4,
    });

    // Pre-populate — atmosphere is already alive on load
    for (let i = 0; i < 200; i++) dustArr.push(mkDust());
    for (let i = 0; i < 80; i++) neuralArr.push(mkNeural());
    for (let i = 0; i < 30; i++) sparkArr.push(mkSpark());

    let spiralsSpawned = false;
    let lastPulseTime = 0;

    // ─── DRAWING HELPERS ─────────────────────────────────────────────
    const drawNeonLine = (
      x1: number, y1: number, x2: number, y2: number, opacity: number
    ) => {
      ctx.save();
      ctx.lineCap = "round";
      // Outer glow
      ctx.shadowColor = "#00FF88";
      ctx.shadowBlur = 35;
      ctx.strokeStyle = `rgba(0,255,136,${0.35 * opacity})`;
      ctx.lineWidth = 20;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      // Mid layer
      ctx.shadowBlur = 12;
      ctx.strokeStyle = `rgba(0,255,136,${0.65 * opacity})`;
      ctx.lineWidth = 9;
      ctx.stroke();
      // White core
      ctx.shadowBlur = 0;
      ctx.strokeStyle = `rgba(255,255,255,${0.8 * opacity})`;
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.restore();
    };

    const drawWatermarkLine = (
      x1: number, y1: number, x2: number, y2: number, opacity: number
    ) => {
      ctx.save();
      ctx.lineCap = "round";
      ctx.shadowColor = "#00FF88";
      ctx.shadowBlur = 45;
      ctx.strokeStyle = `rgba(0,255,136,${opacity})`;
      ctx.lineWidth = 16;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      ctx.restore();
    };

    const drawNeonDot = (
      cx: number, cy: number, r: number, opacity: number
    ) => {
      ctx.save();
      ctx.shadowColor = "#00FF88";
      ctx.shadowBlur = 40;
      ctx.fillStyle = `rgba(0,255,136,${0.45 * opacity})`;
      ctx.beginPath();
      ctx.arc(cx, cy, r + 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 12;
      ctx.fillStyle = `rgba(0,255,136,${0.75 * opacity})`;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = `rgba(255,255,255,${0.85 * opacity})`;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    const drawWatermarkDot = (
      cx: number, cy: number, r: number, opacity: number
    ) => {
      ctx.save();
      ctx.shadowColor = "#00FF88";
      ctx.shadowBlur = 50;
      ctx.fillStyle = `rgba(0,255,136,${opacity})`;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    // ─── MAIN RENDER LOOP ────────────────────────────────────────────
    const origin = performance.now();

    const render = (now: number) => {
      const elapsed = (now - origin) / 1000; // seconds since mount

      ctx.clearRect(0, 0, W, H);

      const cx = W / 2;
      const cy = H * 0.4; // behind hero text area

      // ═══ LOGO COORDINATES (large, behind hero) ═══════════════════
      const logoScale = Math.min(W * 0.55, 820);
      const tx = (v: number) => cx + (v - 50) * (logoScale / 100);
      const ty = (v: number) => cy + (v - 50) * (logoScale / 100);
      const x1L = tx(25), y1L = ty(20), x2L = tx(46), y2L = ty(62);
      const x1R = tx(75), y1R = ty(20), x2R = tx(54), y2R = ty(62);
      const dotCX = tx(50), dotCY = ty(74);
      const dotR = (logoScale / 100) * 6;

      // ═══ LAYER: VOLUMETRIC FOG ═══════════════════════════════════
      const breathe = Math.sin(elapsed * 0.3) * 0.003;

      // Primary central fog
      const fog1 = ctx.createRadialGradient(cx, cy, 15, cx, cy, W * 0.65);
      fog1.addColorStop(0, `rgba(0,255,136,${0.022 + breathe})`);
      fog1.addColorStop(0.3, `rgba(16,185,129,${0.01 + breathe * 0.4})`);
      fog1.addColorStop(0.65, `rgba(0,55,35,${0.004})`);
      fog1.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = fog1;
      ctx.fillRect(0, 0, W, H);

      // Secondary offset fog
      const fog2 = ctx.createRadialGradient(
        cx + W * 0.12, cy + H * 0.18, 8,
        cx + W * 0.12, cy + H * 0.18, W * 0.45
      );
      fog2.addColorStop(0, `rgba(0,255,136,${0.008 + Math.sin(elapsed * 0.2 + 1) * 0.002})`);
      fog2.addColorStop(0.5, `rgba(0,90,55,${0.003})`);
      fog2.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = fog2;
      ctx.fillRect(0, 0, W, H);

      ctx.globalCompositeOperation = "lighter";

      // ═══ LAYER: DUST PARTICLES (200) ═══════════════════════════
      while (dustArr.length < 200) dustArr.push(mkDust());

      for (const p of dustArr) {
        p.x += p.vx;
        p.y += p.vy;
        if (p.y < -10) { p.y = H + 10; p.x = Math.random() * W; }
        if (p.x < -10) p.x = W + 10;
        if (p.x > W + 10) p.x = -10;

        ctx.fillStyle = `rgba(${p.color},${p.alpha})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }

      // ═══ LAYER: NEURAL PARTICLES (80) + CONNECTION LINES ═══════
      while (neuralArr.length < 80) neuralArr.push(mkNeural());

      for (const p of neuralArr) {
        p.vx += (Math.random() - 0.5) * 0.04;
        p.vy += (Math.random() - 0.5) * 0.04;
        p.vx *= 0.992;
        p.vy *= 0.992;
        p.x += p.vx;
        p.y += p.vy;
        if (p.x < 0 || p.x > W) p.vx *= -1;
        if (p.y < 0 || p.y > H) p.vy *= -1;
        p.x = clamp(p.x, 0, W);
        p.y = clamp(p.y, 0, H);

        ctx.fillStyle = `rgba(0,255,136,${p.alpha})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }

      // Connection lines (between nearby neural particles)
      for (let i = 0; i < neuralArr.length; i++) {
        for (let j = i + 1; j < neuralArr.length; j++) {
          const dx = neuralArr[i].x - neuralArr[j].x;
          const dy = neuralArr[i].y - neuralArr[j].y;
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (dist < 140) {
            const lineA = (1 - dist / 140) * 0.05;
            ctx.strokeStyle = `rgba(0,255,136,${lineA})`;
            ctx.lineWidth = 0.5;
            ctx.beginPath();
            ctx.moveTo(neuralArr[i].x, neuralArr[i].y);
            ctx.lineTo(neuralArr[j].x, neuralArr[j].y);
            ctx.stroke();
          }
        }
      }

      // ═══ LAYER: ENERGY SPARKS (30) ═══════════════════════════════
      for (let i = sparkArr.length - 1; i >= 0; i--) {
        const s = sparkArr[i];
        s.x += s.vx;
        s.y += s.vy;
        s.vx *= 0.975;
        s.vy *= 0.975;
        s.life -= 0.004;
        if (s.life <= 0) {
          sparkArr[i] = mkSpark();
          continue;
        }
        ctx.fillStyle = `rgba(${s.color},${s.alpha * s.life})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
        ctx.fill();
      }

      // ═══ LOGO ASSEMBLY — BEHIND HERO CONTENT ═══════════════════

      // ─── LEFT STROKE (comet from upper-left) ───
      if (elapsed >= TIMELINE.LEFT_START && elapsed < TIMELINE.LEFT_END) {
        const rawT = clamp(
          (elapsed - TIMELINE.LEFT_START) / (TIMELINE.LEFT_END - TIMELINE.LEFT_START), 0, 1
        );
        const t = easeInOut(rawT);

        const headX = bezier(-W * 0.25, W * 0.12, tx(36), x2L, t);
        const headY = bezier(H * -0.08, H * 0.28, ty(42), y2L, t);
        const tailT = Math.max(0, t - 0.3);
        const tailX = bezier(-W * 0.25, W * 0.12, tx(36), x1L, tailT);
        const tailY = bezier(H * -0.08, H * 0.28, ty(42), y1L, tailT);

        drawNeonLine(tailX, tailY, headX, headY, 0.55);

        // Comet head
        ctx.save();
        ctx.shadowColor = "#00FF88";
        ctx.shadowBlur = 16;
        ctx.fillStyle = "rgba(255,255,255,0.65)";
        ctx.beginPath();
        ctx.arc(headX, headY, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Trail particles
        if (Math.random() > 0.25) {
          const a = Math.atan2(y2L - y1L, x2L - x1L) + Math.PI + (Math.random() - 0.5) * 0.9;
          trailArr.push({
            x: headX, y: headY,
            vx: Math.cos(a) * (0.8 + Math.random() * 1.5),
            vy: Math.sin(a) * (0.8 + Math.random() * 1.5),
            size: 0.4 + Math.random() * 2,
            alpha: 0.5, color: pick(), life: 1,
          });
        }
      } else if (elapsed >= TIMELINE.LEFT_END && elapsed < TIMELINE.LOCK) {
        const fadeT = clamp(
          (elapsed - TIMELINE.LEFT_END) / (TIMELINE.LOCK - TIMELINE.LEFT_END), 0, 1
        );
        drawNeonLine(x1L, y1L, x2L, y2L, 0.55 * (1 - fadeT * 0.6));
      }

      // ─── RIGHT STROKE (comet from upper-right) ───
      if (elapsed >= TIMELINE.RIGHT_START && elapsed < TIMELINE.RIGHT_END) {
        const rawT = clamp(
          (elapsed - TIMELINE.RIGHT_START) / (TIMELINE.RIGHT_END - TIMELINE.RIGHT_START), 0, 1
        );
        const t = easeInOut(rawT);

        const headX = bezier(W * 1.25, W * 0.88, tx(64), x2R, t);
        const headY = bezier(H * -0.08, H * 0.28, ty(42), y2R, t);
        const tailT = Math.max(0, t - 0.3);
        const tailX = bezier(W * 1.25, W * 0.88, tx(64), x1R, tailT);
        const tailY = bezier(H * -0.08, H * 0.28, ty(42), y1R, tailT);

        drawNeonLine(tailX, tailY, headX, headY, 0.55);

        ctx.save();
        ctx.shadowColor = "#00FF88";
        ctx.shadowBlur = 16;
        ctx.fillStyle = "rgba(255,255,255,0.65)";
        ctx.beginPath();
        ctx.arc(headX, headY, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        if (Math.random() > 0.25) {
          const a = Math.atan2(y2R - y1R, x2R - x1R) + Math.PI + (Math.random() - 0.5) * 0.9;
          trailArr.push({
            x: headX, y: headY,
            vx: Math.cos(a) * (0.8 + Math.random() * 1.5),
            vy: Math.sin(a) * (0.8 + Math.random() * 1.5),
            size: 0.4 + Math.random() * 2,
            alpha: 0.5, color: pick(), life: 1,
          });
        }
      } else if (elapsed >= TIMELINE.RIGHT_END && elapsed < TIMELINE.LOCK) {
        const fadeT = clamp(
          (elapsed - TIMELINE.RIGHT_END) / (TIMELINE.LOCK - TIMELINE.RIGHT_END), 0, 1
        );
        drawNeonLine(x1R, y1R, x2R, y2R, 0.55 * (1 - fadeT * 0.6));
      }

      // ─── DOT FORMATION (spiral compression) ───
      if (elapsed >= TIMELINE.DOT_START && elapsed < TIMELINE.DOT_END) {
        const progress = clamp(
          (elapsed - TIMELINE.DOT_START) / (TIMELINE.DOT_END - TIMELINE.DOT_START), 0, 1
        );

        if (!spiralsSpawned) {
          for (let i = 0; i < 180; i++) {
            spiralArr.push({
              angle: Math.random() * Math.PI * 2,
              radius: 80 + Math.random() * 220,
              spd: 0.018 + Math.random() * 0.035,
              size: 0.4 + Math.random() * 1.8,
              alpha: 0.4 + Math.random() * 0.35,
              color: pick(),
            });
          }
          spiralsSpawned = true;
        }

        // Core glow growing
        const coreR = 4 + (1 - progress) * 40;
        ctx.fillStyle = `rgba(0,255,136,${progress * 0.1})`;
        ctx.beginPath();
        ctx.arc(dotCX, dotCY, coreR, 0, Math.PI * 2);
        ctx.fill();

        drawNeonDot(dotCX, dotCY, dotR * progress, progress * 0.5);
      }

      // Spiral particles
      for (let i = spiralArr.length - 1; i >= 0; i--) {
        const sp = spiralArr[i];
        sp.radius -= 3 + (1 - sp.radius / 350) * 4;
        sp.angle += sp.spd * 2.5;
        if (sp.radius <= 2) { spiralArr.splice(i, 1); continue; }
        const px = dotCX + Math.cos(sp.angle) * sp.radius;
        const py = dotCY + Math.sin(sp.angle) * sp.radius;
        ctx.fillStyle = `rgba(${sp.color},${sp.alpha})`;
        ctx.beginPath();
        ctx.arc(px, py, sp.size, 0, Math.PI * 2);
        ctx.fill();
      }

      // ─── POST-LOCK: Neon → Watermark transition ───
      if (elapsed >= TIMELINE.LOCK) {
        const transitionT = clamp(
          (elapsed - TIMELINE.LOCK) / (TIMELINE.WATERMARK_SETTLE - TIMELINE.LOCK), 0, 1
        );
        const neonFade = 1 - transitionT;
        const watermarkBreath = Math.sin(elapsed * 0.4) * 0.005;
        const watermarkOp = 0.035 + watermarkBreath;

        // Fading neon
        if (neonFade > 0.01) {
          drawNeonLine(x1L, y1L, x2L, y2L, 0.22 * neonFade);
          drawNeonLine(x1R, y1R, x2R, y2R, 0.22 * neonFade);
          drawNeonDot(dotCX, dotCY, dotR, 0.4 * neonFade);
        }

        // Watermark (permanent)
        drawWatermarkLine(x1L, y1L, x2L, y2L, watermarkOp);
        drawWatermarkLine(x1R, y1R, x2R, y2R, watermarkOp);
        drawWatermarkDot(dotCX, dotCY, dotR + 3, watermarkOp * 1.2);

        // Energy pulse rings (every ~6 seconds after lock)
        if (elapsed - lastPulseTime > 6) {
          lastPulseTime = elapsed;
          ringArr.push({
            x: dotCX, y: dotCY,
            r: 10, alpha: 0.08,
            spd: 1.5, width: 1.2,
          });
        }
      }

      // ─── TRAIL PARTICLES ───
      for (let i = trailArr.length - 1; i >= 0; i--) {
        const t = trailArr[i];
        t.x += t.vx;
        t.y += t.vy;
        t.vx *= 0.97;
        t.vy *= 0.97;
        t.life -= 0.012;
        if (t.life <= 0) { trailArr.splice(i, 1); continue; }
        ctx.fillStyle = `rgba(${t.color},${t.alpha * t.life})`;
        ctx.beginPath();
        ctx.arc(t.x, t.y, t.size, 0, Math.PI * 2);
        ctx.fill();
      }

      // ─── ENERGY RINGS ───
      for (let i = ringArr.length - 1; i >= 0; i--) {
        const r = ringArr[i];
        r.r += r.spd;
        r.alpha -= 0.0006;
        if (r.alpha <= 0 || r.r > W) { ringArr.splice(i, 1); continue; }
        ctx.strokeStyle = `rgba(0,255,136,${r.alpha})`;
        ctx.lineWidth = r.width;
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.globalCompositeOperation = "source-over";

      rafRef.current = requestAnimationFrame(render);
    };

    rafRef.current = requestAnimationFrame(render);

    return () => {
      window.removeEventListener("resize", resize);
      cancelAnimationFrame(rafRef.current);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      style={{
        position: "fixed",
        inset: 0,
        width: "100vw",
        height: "100vh",
        pointerEvents: "none",
        zIndex: 0,
      }}
    />
  );
}
