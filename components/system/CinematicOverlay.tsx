"use client";

/**
 * ═══════════════════════════════════════════════════════════════════════════
 *  CINEMATIC BRAND REVEAL — InterviewAI
 * ═══════════════════════════════════════════════════════════════════════════
 *
 *  This is a MOMENT. An artificial intelligence assembling itself.
 *
 *  The atmosphere already exists when this begins.
 *  The logo EMERGES from that atmosphere.
 *
 *  PHASES:
 *    1. ABSOLUTE VOID (0–1200ms) — Pure black. 1% green haze. "Did it freeze?"
 *    2. CONSCIOUSNESS (1200–2500ms) — Organic particles across entire screen
 *    3. ENERGY STORM (2500–3800ms) — Vortex. Lightning. Aurora. Chaos.
 *    4. LEFT STROKE (3800–5000ms) — Comet from -150vw, spline arc, massive trail
 *    5. RIGHT STROKE (5000–6200ms) — Mirror from +150vw
 *    6. DOT CREATION (6200–7400ms) — Spiral compression → star birth → BOOM
 *    7. THE LOCK (7400–8200ms) — Snap. Flash. Shockwave. Debris. Climax.
 *    8. GOD MODE (8200–9000ms) — Logo alive. Neural pulses. Energy ripples.
 *    9. FADE (9000–10000ms) — Dissolve into atmosphere. Homepage emerges.
 *
 * ═══════════════════════════════════════════════════════════════════════════
 */

import React, { useEffect, useRef, useState } from "react";

const T = {
  CONSCIOUSNESS: 1200,
  STORM: 2500,
  LEFT_STROKE: 3800,
  RIGHT_STROKE: 5000,
  DOT_CREATION: 6200,
  LOCK: 7400,
  GOD_MODE: 8200,
  FADE: 9000,
  END: 10000,
} as const;

interface Props {
  onComplete: () => void;
}

export function CinematicOverlay({ onComplete }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const rafRef = useRef(0);
  const startRef = useRef(0);
  const onCompleteRef = useRef(onComplete);
  const [fading, setFading] = useState(false);

  useEffect(() => { onCompleteRef.current = onComplete; });

  // ─── SOUND SYNTHESIS ───────────────────────────────────────────────
  const audioCtxRef = useRef<AudioContext | null>(null);
  const soundPlayed = useRef<Record<string, boolean>>({});

  const playSound = (type: "charge" | "crackle" | "boom" | "hum") => {
    if (soundPlayed.current[type]) return;
    soundPlayed.current[type] = true;
    try {
      if (!audioCtxRef.current) {
        audioCtxRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
      }
      const ac = audioCtxRef.current;
      if (ac.state === "suspended") ac.resume();

      if (type === "charge") {
        const osc = ac.createOscillator();
        const gain = ac.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(35, ac.currentTime);
        osc.frequency.exponentialRampToValueAtTime(280, ac.currentTime + 3);
        gain.gain.setValueAtTime(0.001, ac.currentTime);
        gain.gain.linearRampToValueAtTime(0.18, ac.currentTime + 2.5);
        gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + 3);
        osc.connect(gain).connect(ac.destination);
        osc.start(); osc.stop(ac.currentTime + 3);
      }
      if (type === "crackle") {
        const buf = ac.createBuffer(1, ac.sampleRate * 0.12, ac.sampleRate);
        const d = buf.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
        const src = ac.createBufferSource();
        src.buffer = buf;
        const filt = ac.createBiquadFilter();
        filt.type = "bandpass"; filt.frequency.value = 5000;
        const g = ac.createGain();
        g.gain.setValueAtTime(0.04, ac.currentTime);
        g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + 0.12);
        src.connect(filt).connect(g).connect(ac.destination);
        src.start();
      }
      if (type === "boom") {
        const osc = ac.createOscillator();
        const g = ac.createGain();
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(100, ac.currentTime);
        osc.frequency.exponentialRampToValueAtTime(25, ac.currentTime + 2);
        const filt = ac.createBiquadFilter();
        filt.type = "lowpass"; filt.frequency.value = 80;
        g.gain.setValueAtTime(0.35, ac.currentTime);
        g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + 2);
        osc.connect(filt).connect(g).connect(ac.destination);
        osc.start(); osc.stop(ac.currentTime + 2);
      }
    } catch (_) {}
  };

  // ─── MAIN CANVAS ENGINE ────────────────────────────────────────────
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let W = window.innerWidth;
    let H = window.innerHeight;

    const resize = () => {
      W = window.innerWidth; H = window.innerHeight;
      canvas.width = W * dpr; canvas.height = H * dpr;
      canvas.style.width = W + "px"; canvas.style.height = H + "px";
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.scale(dpr, dpr);
    };
    resize();
    window.addEventListener("resize", resize);

    // ─── PARTICLE TYPES ──────────────────────────────────────────────
    type P = {
      x: number; y: number; vx: number; vy: number;
      size: number; alpha: number; color: string;
      life: number; decay: number;
    };
    type Spiral = P & { angle: number; radius: number; spd: number };
    type Ring = { x: number; y: number; r: number; a: number; spd: number; w: number };

    const dust: P[] = [];
    const trailL: P[] = [];
    const trailR: P[] = [];
    const spirals: Spiral[] = [];
    const debris: P[] = [];
    const rings: Ring[] = [];

    let flash = 0;
    let shake = 0;
    let lockFired = false;
    let fadeStarted = false;
    let done = false;
    let chargeStarted = false;

    const colors = ["0,255,136", "182,255,0", "0,229,255", "100,255,218"];
    const pick = () => colors[Math.floor(Math.random() * colors.length)];

    const mkDust = (): P => ({
      x: Math.random() * W, y: Math.random() * H,
      vx: (Math.random() - 0.5) * 0.6,
      vy: (Math.random() - 0.5) * 0.6 - 0.06,
      size: 0.6 + Math.random() * 2.2,
      alpha: 0.08 + Math.random() * 0.35,
      color: pick(), life: 1, decay: 0.001 + Math.random() * 0.002,
    });

    const mkTrail = (x: number, y: number, bvx: number, bvy: number): P => {
      const a = Math.atan2(bvy, bvx) + Math.PI + (Math.random() - 0.5) * 1.2;
      const s = Math.hypot(bvx, bvy) * (0.4 + Math.random());
      return {
        x, y,
        vx: Math.cos(a) * s + (Math.random() - 0.5) * 3,
        vy: Math.sin(a) * s + (Math.random() - 0.5) * 3,
        size: 1.0 + Math.random() * 3.5,
        alpha: 0.95, color: pick(), life: 1,
        decay: 0.01 + Math.random() * 0.015,
      };
    };

    const mkDebris = (x: number, y: number): P => {
      const a = Math.random() * Math.PI * 2;
      const s = 3 + Math.random() * 14;
      return {
        x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
        size: 1.0 + Math.random() * 4,
        alpha: 1, color: pick(), life: 1,
        decay: 0.008 + Math.random() * 0.008,
      };
    };

    const mkSpiral = (cx: number, cy: number): Spiral => {
      const a = Math.random() * Math.PI * 2;
      const r = 140 + Math.random() * 300;
      return {
        x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r,
        vx: 0, vy: 0,
        size: 0.5 + Math.random() * 2.5,
        alpha: 0.8, color: pick(), life: 1,
        decay: 0.0015,
        angle: a, radius: r, spd: 0.015 + Math.random() * 0.025,
      };
    };

    // Bezier curve helper
    const bz = (a: number, b: number, c: number, d: number, t: number) => {
      const u = 1 - t;
      return u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d;
    };
    const easeOut = (t: number) => 1 - Math.pow(1 - t, 3.5);
    const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

    // Drawing helpers
    const drawLine = (x1: number, y1: number, x2: number, y2: number, op: number) => {
      ctx.save(); ctx.lineCap = "round";
      ctx.shadowColor = "#00FF88"; ctx.shadowBlur = 40;
      ctx.strokeStyle = `rgba(0,255,136,${0.5 * op})`; ctx.lineWidth = 28;
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      ctx.shadowBlur = 12;
      ctx.strokeStyle = `rgba(0,255,136,${0.85 * op})`; ctx.lineWidth = 14;
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = `rgba(255,255,255,${0.95 * op})`; ctx.lineWidth = 3.5;
      ctx.stroke();
      ctx.restore();
    };

    const drawDot = (cx: number, cy: number, r: number, op: number) => {
      ctx.save();
      ctx.shadowColor = "#00FF88"; ctx.shadowBlur = 50;
      ctx.fillStyle = `rgba(0,255,136,${0.55 * op})`;
      ctx.beginPath(); ctx.arc(cx, cy, r + 6, 0, Math.PI * 2); ctx.fill();
      ctx.shadowBlur = 15;
      ctx.fillStyle = `rgba(0,255,136,${0.85 * op})`;
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = `rgba(255,255,255,${0.98 * op})`;
      ctx.beginPath(); ctx.arc(cx, cy, r * 0.45, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    };

    // ─── RENDER LOOP ─────────────────────────────────────────────────
    const draw = (now: number) => {
      if (!startRef.current) startRef.current = now;
      const e = now - startRef.current;

      const phase =
        e < T.CONSCIOUSNESS ? "void" :
        e < T.STORM ? "consciousness" :
        e < T.LEFT_STROKE ? "storm" :
        e < T.RIGHT_STROKE ? "left_stroke" :
        e < T.DOT_CREATION ? "right_stroke" :
        e < T.LOCK ? "dot_creation" :
        e < T.GOD_MODE ? "lock" :
        e < T.FADE ? "god_mode" :
        e < T.END ? "fade" : "done";

      if (phase === "done") {
        if (!done) { done = true; onCompleteRef.current(); }
        return;
      }

      const cx = W / 2;
      const cy = H * 0.42;

      // Logo coordinates
      const logoSize = Math.min(W * 0.42, 240);
      const toX = (v: number) => cx + (v - 50) * (logoSize / 100);
      const toY = (v: number) => cy + (v - 50) * (logoSize / 100);
      const x1L = toX(25), y1L = toY(20), x2L = toX(46), y2L = toY(62);
      const x1R = toX(75), y1R = toY(20), x2R = toX(54), y2R = toY(62);
      const dotX = toX(50), dotY = toY(74);
      const dotR = (logoSize / 100) * 6;

      // ─── SCREEN SHAKE ──────────────────────────────────────────────
      if (overlayRef.current) {
        if (shake > 0.12) {
          overlayRef.current.style.transform =
            `translate(${(Math.random() - 0.5) * shake}px,${(Math.random() - 0.5) * shake}px)`;
          shake *= 0.9;
        } else if (shake > 0) {
          overlayRef.current.style.transform = "";
          shake = 0;
        }
      }

      ctx.clearRect(0, 0, W, H);

      // ═══ LAYER 0: ATMOSPHERIC GREEN HAZE (always on) ═══════════════
      const hazeStr =
        phase === "void" ? 0.008 :
        phase === "consciousness" ? 0.025 :
        phase === "storm" ? 0.065 :
        phase === "left_stroke" || phase === "right_stroke" ? 0.05 :
        phase === "dot_creation" ? 0.08 :
        0.04;
      const hazeVal = hazeStr + Math.sin(now * 0.0008) * 0.005;
      const haze = ctx.createRadialGradient(cx, cy, 20, cx, cy, W * 0.6);
      haze.addColorStop(0, `rgba(0,255,136,${hazeVal})`);
      haze.addColorStop(0.35, `rgba(16,185,129,${hazeVal * 0.4})`);
      haze.addColorStop(0.7, `rgba(0,50,30,${hazeVal * 0.15})`);
      haze.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = haze;
      ctx.fillRect(0, 0, W, H);

      ctx.globalCompositeOperation = "lighter";

      // ═══ PHASE 1: ABSOLUTE VOID — "did the website freeze?" ════════
      if (phase === "void") {
        // Nothing. Just the 1% haze. Tension.
      }

      // ═══ PHASE 2: CONSCIOUSNESS — organic particles everywhere ═════
      if (phase !== "void") {
        // Trigger charge sound at start of consciousness
        if (!chargeStarted) {
          chargeStarted = true;
          playSound("charge");
        }

        const maxDust = phase === "storm" ? 600 : 400;
        if (dust.length < maxDust && Math.random() > 0.03) {
          dust.push(mkDust());
        }

        // Storm mechanics: vortex pull + swirl
        const isStorm = phase === "storm" || phase === "left_stroke" ||
                        phase === "right_stroke" || phase === "dot_creation";

        for (let i = dust.length - 1; i >= 0; i--) {
          const p = dust[i];
          if (isStorm) {
            const dx = cx - p.x, dy = cy - p.y;
            const dist = Math.max(40, Math.hypot(dx, dy));
            const pull = 180 / (dist);
            const ang = Math.atan2(dy, dx);
            // Inward pull + tangential swirl
            p.vx += Math.cos(ang) * pull * 0.025 + Math.cos(ang + Math.PI / 2) * pull * 0.04;
            p.vy += Math.sin(ang) * pull * 0.025 + Math.sin(ang + Math.PI / 2) * pull * 0.04;
            p.vx *= 0.985; p.vy *= 0.985;
          }
          p.x += p.vx; p.y += p.vy;
          p.life -= p.decay;
          if (p.life <= 0 || p.x < -50 || p.x > W + 50 || p.y < -50 || p.y > H + 50) {
            dust.splice(i, 1); continue;
          }
          ctx.fillStyle = `rgba(${p.color},${p.alpha * p.life})`;
          ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
        }
      }

      // ═══ PHASE 3: ENERGY STORM — lightning arcs ════════════════════
      if (phase === "storm") {
        // Jagged lightning from random screen edges toward center
        if (Math.random() > 0.9) {
          playSound("crackle");
          const startX = Math.random() > 0.5 ? Math.random() * W : (Math.random() > 0.5 ? 0 : W);
          const startY = Math.random() > 0.5 ? Math.random() * H : (Math.random() > 0.5 ? 0 : H);
          ctx.beginPath();
          ctx.moveTo(startX, startY);
          let lx = startX, ly = startY;
          const segs = 8 + Math.floor(Math.random() * 6);
          for (let s = 1; s <= segs; s++) {
            const t = s / segs;
            lx = startX + (cx - startX) * t + (Math.random() - 0.5) * 120 * (1 - t);
            ly = startY + (cy - startY) * t + (Math.random() - 0.5) * 120 * (1 - t);
            ctx.lineTo(lx, ly);
          }
          ctx.strokeStyle = `rgba(0,255,136,${0.25 + Math.random() * 0.25})`;
          ctx.lineWidth = 1.5 + Math.random() * 1.5;
          ctx.stroke();
          // White core
          ctx.strokeStyle = `rgba(255,255,255,${0.15 + Math.random() * 0.1})`;
          ctx.lineWidth = 0.7;
          ctx.stroke();
        }

        // Aurora wave
        for (let w = 0; w < 3; w++) {
          const baseY = H * (0.2 + w * 0.25);
          ctx.beginPath(); ctx.moveTo(0, baseY);
          for (let x = 0; x <= W; x += 15) {
            const y = baseY + Math.sin(x * 0.003 + now * 0.0005 + w * 2) * 45
                            + Math.cos(x * 0.001 + now * 0.0003) * 25;
            ctx.lineTo(x, y);
          }
          ctx.lineTo(W, baseY + 100); ctx.lineTo(0, baseY + 100); ctx.closePath();
          ctx.fillStyle = `rgba(0,255,136,${0.006 + Math.sin(now * 0.0004 + w) * 0.002})`;
          ctx.fill();
        }
      }

      // ═══ PHASE 4: LEFT STROKE — hunting from -150vw ════════════════
      if (phase === "left_stroke") {
        const rawT = clamp((e - T.LEFT_STROKE) / (T.RIGHT_STROKE - T.LEFT_STROKE), 0, 1);
        const t = easeOut(rawT);

        // Massive cubic bezier arc from far left
        const headX = bz(-W * 0.5, W * 0.15, W * 0.38, x2L, t);
        const headY = bz(cy - H * 0.4, H * 0.85, H * 0.1, y2L, t);

        // Draw progressive line from tip to head
        const tailX = bz(-W * 0.5, W * 0.15, W * 0.38, x1L, Math.max(0, t - 0.35));
        const tailY = bz(cy - H * 0.4, H * 0.85, H * 0.1, y1L, Math.max(0, t - 0.35));
        drawLine(tailX, tailY, headX, headY, 1);

        // Comet head glow
        ctx.save();
        ctx.shadowColor = "#00FF88"; ctx.shadowBlur = 25;
        ctx.fillStyle = "rgba(255,255,255,0.9)";
        ctx.beginPath(); ctx.arc(headX, headY, 8, 0, Math.PI * 2); ctx.fill();
        ctx.restore();

        // Massive trail spray
        const vx = (x2L - x1L) / 30;
        const vy = (y2L - y1L) / 30;
        for (let i = 0; i < 6; i++) trailL.push(mkTrail(headX, headY, vx, vy));
      } else if (e >= T.RIGHT_STROKE) {
        drawLine(x1L, y1L, x2L, y2L, 1);
      }

      // ═══ PHASE 5: RIGHT STROKE — hunting from +150vw ═══════════════
      if (phase === "right_stroke") {
        const rawT = clamp((e - T.RIGHT_STROKE) / (T.DOT_CREATION - T.RIGHT_STROKE), 0, 1);
        const t = easeOut(rawT);

        const headX = bz(W * 1.5, W * 0.85, W * 0.62, x2R, t);
        const headY = bz(cy - H * 0.4, H * 0.85, H * 0.1, y2R, t);

        const tailX = bz(W * 1.5, W * 0.85, W * 0.62, x1R, Math.max(0, t - 0.35));
        const tailY = bz(cy - H * 0.4, H * 0.85, H * 0.1, y1R, Math.max(0, t - 0.35));
        drawLine(tailX, tailY, headX, headY, 1);

        ctx.save();
        ctx.shadowColor = "#00FF88"; ctx.shadowBlur = 25;
        ctx.fillStyle = "rgba(255,255,255,0.9)";
        ctx.beginPath(); ctx.arc(headX, headY, 8, 0, Math.PI * 2); ctx.fill();
        ctx.restore();

        const vx = (x2R - x1R) / 30;
        const vy = (y2R - y1R) / 30;
        for (let i = 0; i < 6; i++) trailR.push(mkTrail(headX, headY, vx, vy));
      } else if (e >= T.DOT_CREATION) {
        drawLine(x1R, y1R, x2R, y2R, 1);
      }

      // Draw all trail particles
      for (const arr of [trailL, trailR]) {
        for (let i = arr.length - 1; i >= 0; i--) {
          const p = arr[i];
          p.x += p.vx; p.y += p.vy; p.life -= p.decay;
          if (p.life <= 0) { arr.splice(i, 1); continue; }
          ctx.fillStyle = `rgba(${p.color},${p.alpha * p.life})`;
          ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
        }
      }

      // ═══ PHASE 6: DOT CREATION — spiral compression star birth ═════
      if (phase === "dot_creation") {
        const progress = clamp((e - T.DOT_CREATION) / (T.LOCK - T.DOT_CREATION), 0, 1);

        if (spirals.length < 400 && Math.random() > 0.02) {
          for (let i = 0; i < 3; i++) spirals.push(mkSpiral(dotX, dotY));
        }

        // Force ALL remaining dust particles inward
        for (const p of dust) {
          const dx = dotX - p.x, dy = dotY - p.y;
          const dist = Math.max(5, Math.hypot(dx, dy));
          const pull = 600 / (dist * dist);
          p.vx += (dx / dist) * pull;
          p.vy += (dy / dist) * pull;
          p.vx *= 0.97; p.vy *= 0.97;
          if (dist < 15) p.life = 0;
        }

        // Growing core glow
        const coreR = 5 + (1 - progress) * 50;
        ctx.fillStyle = `rgba(0,255,136,${progress * 0.15})`;
        ctx.beginPath(); ctx.arc(dotX, dotY, coreR, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = `rgba(255,255,255,${progress * progress * 0.2})`;
        ctx.beginPath(); ctx.arc(dotX, dotY, coreR * 0.3, 0, Math.PI * 2); ctx.fill();

        // Final dot emerges
        drawDot(dotX, dotY, dotR * progress, progress);

        if (progress > 0.85) {
          flash = Math.max(flash, (progress - 0.85) * 3);
        }
      }

      // Spiral particles
      for (let i = spirals.length - 1; i >= 0; i--) {
        const sp = spirals[i];
        sp.radius -= 4.5 + (1 - sp.radius / 450) * 5;
        sp.angle += sp.spd * 2;
        sp.x = dotX + Math.cos(sp.angle) * sp.radius;
        sp.y = dotY + Math.sin(sp.angle) * sp.radius;
        sp.life -= sp.decay;
        if (sp.radius <= 3 || sp.life <= 0) { spirals.splice(i, 1); continue; }
        ctx.fillStyle = `rgba(${sp.color},${sp.alpha * sp.life})`;
        ctx.beginPath(); ctx.arc(sp.x, sp.y, sp.size, 0, Math.PI * 2); ctx.fill();
      }

      // ═══ PHASE 7: THE LOCK — climax snap ═══════════════════════════
      if ((phase === "lock" || phase === "god_mode") && !lockFired) {
        lockFired = true;
        flash = 2.0;
        shake = 50;
        playSound("boom");

        // Triple shockwaves
        rings.push({ x: dotX, y: dotY, r: 8, a: 1.0, spd: 20, w: 5 });
        rings.push({ x: dotX, y: dotY, r: 25, a: 0.7, spd: 14, w: 8 });
        rings.push({ x: dotX, y: dotY, r: 45, a: 0.4, spd: 9, w: 3 });

        // Massive debris explosion
        for (let i = 0; i < 300; i++) debris.push(mkDebris(dotX, dotY));

        spirals.length = 0;
      }

      if (phase === "lock" || phase === "god_mode" || phase === "fade") {
        drawDot(dotX, dotY, dotR, 1);
        drawLine(x1L, y1L, x2L, y2L, 1);
        drawLine(x1R, y1R, x2R, y2R, 1);
      }

      // ═══ PHASE 8: GOD MODE — logo alive, neural pulses ════════════
      if (phase === "god_mode") {
        if (Math.random() > 0.6) {
          rings.push({
            x: dotX, y: dotY,
            r: 12 + Math.random() * 8,
            a: 0.1, spd: 1.5 + Math.random() * 1.5, w: 1.2,
          });
        }
      }

      // Debris particles
      for (let i = debris.length - 1; i >= 0; i--) {
        const p = debris[i];
        p.x += p.vx; p.y += p.vy;
        p.vx *= 0.965; p.vy *= 0.965;
        p.life -= p.decay;
        if (p.life <= 0) { debris.splice(i, 1); continue; }
        ctx.fillStyle = `rgba(${p.color},${p.alpha * p.life})`;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
      }

      ctx.globalCompositeOperation = "source-over";

      // Shockwave rings
      for (let i = rings.length - 1; i >= 0; i--) {
        const r = rings[i];
        r.r += r.spd; r.a -= 0.014;
        if (r.a <= 0 || r.r > W * 1.5) { rings.splice(i, 1); continue; }
        ctx.strokeStyle = `rgba(0,255,136,${r.a})`; ctx.lineWidth = r.w;
        ctx.beginPath(); ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = `rgba(0,229,255,${r.a * 0.3})`; ctx.lineWidth = r.w + 3;
        ctx.beginPath(); ctx.arc(r.x, r.y, r.r + 18, 0, Math.PI * 2); ctx.stroke();
      }

      // Screen flash
      if (flash > 0.002) {
        flash -= 0.03;
        const op = clamp(flash, 0, 1);
        const fg = ctx.createRadialGradient(cx, cy, 10, cx, cy, W * 0.85);
        fg.addColorStop(0, `rgba(255,255,255,${op * 0.98})`);
        fg.addColorStop(0.15, `rgba(200,255,220,${op * 0.7})`);
        fg.addColorStop(0.4, `rgba(0,255,136,${op * 0.4})`);
        fg.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = fg;
        ctx.fillRect(0, 0, W, H);
      }

      // ═══ PHASE 9: FADE ═════════════════════════════════════════════
      if (phase === "fade" && !fadeStarted) {
        fadeStarted = true;
        setFading(true);
      }

      rafRef.current = requestAnimationFrame(draw);
    };

    rafRef.current = requestAnimationFrame(draw);

    return () => {
      window.removeEventListener("resize", resize);
      cancelAnimationFrame(rafRef.current);
    };
  }, []);

  return (
    <div
      ref={overlayRef}
      className="fixed inset-0 z-[99999] overflow-hidden"
      style={{
        background: "#000000",
        opacity: fading ? 0 : 1,
        transition: fading ? "opacity 1.8s cubic-bezier(0.16, 1, 0.3, 1)" : "none",
        willChange: "transform, opacity",
      }}
    >
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />
    </div>
  );
}
