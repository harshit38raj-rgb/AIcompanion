import { useEffect, useRef } from "react";
import { gamingAudio } from "../audio/gamingSynth.ts";

export type BackdropFxMode = "full" | "subtle" | "off";

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  glyph: string;
  phase: number;
}

interface PulseWave {
  radius: number;
  alpha: number;
}

const GLYPHS = ["0", "1", "◇", "▸", "+"];

function createParticles(
  count: number,
  width: number,
  height: number
): Particle[] {
  const list: Particle[] = [];
  for (let i = 0; i < count; i += 1) {
    list.push({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 0.22,
      vy: -(0.24 + Math.random() * 0.58),
      size: 1.4 + Math.random() * 2.4,
      alpha: 0.16 + Math.random() * 0.42,
      glyph: i % 5 === 0 ? GLYPHS[i % GLYPHS.length] : "",
      phase: Math.random() * Math.PI * 2
    });
  }
  return list;
}

export function GamingBackdrop({ fxMode }: { fxMode: BackdropFxMode }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reducedMotion =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let cachedSkyGrad: CanvasGradient | null = null;
    let cachedHaloGrad: CanvasGradient | null = null;
    let cachedHaloRadius = 1;

    const rebuildCachedResources = () => {
      const horizonY = height * 0.48;
      const centerX = width * 0.5;

      const sky = ctx.createRadialGradient(
        centerX,
        height * 0.34,
        20,
        centerX,
        height * 0.45,
        Math.max(width, height) * 0.85
      );
      sky.addColorStop(0, "rgba(18, 52, 16, 0.34)");
      sky.addColorStop(0.45, "rgba(6, 18, 7, 0.24)");
      sky.addColorStop(1, "rgba(0, 0, 0, 0.96)");
      cachedSkyGrad = sky;

      cachedHaloRadius = Math.max(120, Math.min(width, height) * 0.28);
      const halo = ctx.createRadialGradient(0, 0, 8, 0, 0, cachedHaloRadius);
      halo.addColorStop(0, "rgba(57, 255, 20, 0.28)");
      halo.addColorStop(0.55, "rgba(22, 163, 74, 0.12)");
      halo.addColorStop(1, "rgba(0, 0, 0, 0)");
      cachedHaloGrad = halo;

      void horizonY;
    };

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.font = "600 11px 'IBM Plex Mono', monospace";
      rebuildCachedResources();
    };

    resize();
    window.addEventListener("resize", resize);

    const particleCount = fxMode === "full" ? 60 : fxMode === "subtle" ? 24 : 0;
    const particles =
      particleCount > 0 ? createParticles(particleCount, width, height) : [];
    const pulseWaves: PulseWave[] = [];
    let lastBeatTrigger = 0;
    let gridScroll = 0;
    let rafId = 0;
    let lastTime = performance.now();

    const drawFrame = (now: number, staticOnly = false) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      ctx.clearRect(0, 0, width, height);

      if (cachedSkyGrad) {
        ctx.fillStyle = cachedSkyGrad;
        ctx.fillRect(0, 0, width, height);
      }

      if (fxMode === "off") {
        return;
      }

      const energy = gamingAudio.getEnergy();
      const intensity = fxMode === "subtle" ? 0.45 : 1;
      const bassBoost = energy.isPlaying
        ? energy.bass
        : 0.12 + 0.06 * Math.sin(now * 0.0014);
      const midBoost = energy.isPlaying
        ? energy.mid
        : 0.1 + 0.05 * Math.cos(now * 0.0018);
      const beatPulse = energy.isPlaying ? energy.beatPulse : 0.15;

      const horizonY = height * 0.48;
      const centerX = width * 0.5;

      if (
        !staticOnly &&
        energy.isPlaying &&
        beatPulse > 0.72 &&
        now - lastBeatTrigger > 260
      ) {
        lastBeatTrigger = now;
        pulseWaves.push({ radius: 36, alpha: 0.38 * intensity });
      }

      // 1. Cyber horizon glow (uses cached radial gradient scaled smoothly)
      if (cachedHaloGrad) {
        const scale = 0.86 + bassBoost * 0.34 * intensity;
        ctx.save();
        ctx.translate(centerX, horizonY);
        ctx.scale(scale, scale);
        ctx.globalAlpha = Math.min(1, (0.7 + beatPulse * 0.35) * intensity);
        ctx.fillStyle = cachedHaloGrad;
        ctx.beginPath();
        ctx.arc(0, 0, cachedHaloRadius, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Rotating geometric vault reticle rings
      ctx.save();
      ctx.translate(centerX, horizonY);
      const ringAngle = staticOnly ? 0 : now * 0.00028;
      for (let r = 0; r < 2; r += 1) {
        const radius = (115 + r * 72) * (1 + bassBoost * 0.06 * intensity);
        ctx.save();
        ctx.rotate(ringAngle * (r === 0 ? 1 : -0.7));
        ctx.strokeStyle = `rgba(57, 255, 20, ${(0.14 - r * 0.04 + beatPulse * 0.08) * intensity})`;
        ctx.lineWidth = 1.2;
        ctx.setLineDash(r === 0 ? [10, 14] : [4, 18]);
        ctx.beginPath();
        ctx.arc(0, 0, radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();

      // Expanding beat pulse waves
      for (let i = pulseWaves.length - 1; i >= 0; i -= 1) {
        const wave = pulseWaves[i];
        if (!staticOnly) {
          wave.radius += dt * (210 + bassBoost * 160);
          wave.alpha -= dt * 0.24;
        }
        if (wave.alpha <= 0.01) {
          pulseWaves.splice(i, 1);
          continue;
        }
        ctx.strokeStyle = `rgba(57, 255, 20, ${wave.alpha})`;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(centerX, horizonY, wave.radius, 0, Math.PI * 2);
        ctx.stroke();
      }

      // 2. Perspective floor grid receding to horizon
      if (!staticOnly) {
        gridScroll =
          (gridScroll + dt * (0.42 + bassBoost * 0.85 * intensity)) % 1;
      }

      ctx.save();
      ctx.beginPath();
      ctx.rect(0, horizonY, width, height - horizonY);
      ctx.clip();

      const rows = 14;
      for (let i = 0; i < rows; i += 1) {
        const progress = (i + gridScroll) / rows;
        const depth = Math.pow(progress, 2.15);
        const y = horizonY + depth * (height - horizonY);
        const alpha = (0.04 + depth * (0.2 + bassBoost * 0.14)) * intensity;
        ctx.strokeStyle = `rgba(57, 255, 20, ${alpha})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }

      const spokes = 18;
      const spread = width * 1.45;
      for (let i = -spokes; i <= spokes; i += 1) {
        const ratio = i / spokes;
        const bottomX = centerX + ratio * spread;
        const alpha =
          (0.08 + (1 - Math.min(1, Math.abs(ratio))) * 0.14) * intensity;
        ctx.strokeStyle = `rgba(57, 255, 20, ${alpha})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(centerX, horizonY);
        ctx.lineTo(bottomX, height);
        ctx.stroke();
      }
      ctx.restore();

      // Horizon laser line
      ctx.strokeStyle = `rgba(57, 255, 20, ${(0.28 + beatPulse * 0.25) * intensity})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, horizonY);
      ctx.lineTo(width, horizonY);
      ctx.stroke();

      // 3. Symmetrical Audio-Reactive Horizon Equalizer Wave
      const barCount = 44;
      const barSpan = width / barCount;
      for (let i = 0; i < barCount; i += 1) {
        const distFromCenter = Math.abs(i - barCount / 2) / (barCount / 2);
        const waveOffset = Math.sin(now * 0.004 + i * 0.45) * 0.5 + 0.5;
        const dynamicHeight =
          (8 +
            waveOffset * 26 * (0.4 + midBoost * 1.5) +
            (1 - distFromCenter) * bassBoost * 42) *
          intensity;
        const x = i * barSpan + barSpan * 0.25;
        const barW = Math.max(2, barSpan * 0.45);
        const barAlpha = (0.14 + (1 - distFromCenter) * 0.22) * intensity;

        ctx.fillStyle = `rgba(57, 255, 20, ${barAlpha})`;
        ctx.fillRect(x, horizonY - dynamicHeight, barW, dynamicHeight);
      }

      // 4. Floating neon particles & binary/vault sparks
      for (let i = 0; i < particles.length; i += 1) {
        const p = particles[i];
        if (!staticOnly) {
          const speedScale = 1 + bassBoost * 1.3 * intensity;
          p.x += p.vx * speedScale;
          p.y += p.vy * speedScale;
          p.phase += dt * 2.2;

          if (p.y < -20) {
            p.y = height + 20;
            p.x = Math.random() * width;
          }
          if (p.x < -20) p.x = width + 20;
          if (p.x > width + 20) p.x = -20;
        }

        const twinkle = 0.65 + 0.35 * Math.sin(p.phase);
        const alpha = p.alpha * twinkle * intensity;
        ctx.fillStyle = `rgba(57, 255, 20, ${alpha})`;

        if (p.glyph) {
          ctx.fillText(p.glyph, p.x, p.y);
        } else {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    };

    if (reducedMotion || fxMode === "off") {
      drawFrame(performance.now(), true);
      return () => {
        window.removeEventListener("resize", resize);
      };
    }

    const handleVisibility = () => {
      if (!document.hidden) {
        lastTime = performance.now();
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);

    const tick = (now: number) => {
      if (!document.hidden) {
        drawFrame(now, false);
      }
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [fxMode]);

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-0 pointer-events-none overflow-hidden"
    >
      <canvas ref={canvasRef} className="block w-full h-full" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(0,0,0,0.42)_0%,rgba(0,0,0,0.72)_100%)]" />
    </div>
  );
}
