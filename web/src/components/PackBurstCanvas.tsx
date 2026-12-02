import React, { useEffect, useRef } from 'react';

export interface PackBurstEvent {
  seq: number;
  rarity: 'R' | 'SR' | 'SSR';
  kind: 'rip' | 'reveal' | 'ssr_reveal';
  /** Normalized viewport origin (0..1), defaults to center */
  originX?: number;
  originY?: number;
}

interface PackBurstCanvasProps {
  burstEvent: PackBurstEvent | null;
  reducedMotion?: boolean;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rot: number;
  vrot: number;
  alpha: number;
  life: number;
  maxLife: number;
  drag: number;
  gravity: number;
  color: string;
  shape: 'diamond' | 'shard' | 'spark' | 'ring_dot';
  twinklePhase: number;
}

interface Shockwave {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
  lineWidth: number;
  color: string;
  delay: number;
}

const PALETTES: Record<'R' | 'SR' | 'SSR', string[]> = {
  R: ['#38d2fc', '#7dd3fc', '#e0f2fe', '#60a5fa', '#ffffff'],
  SR: ['#c084fc', '#e879f9', '#a78bfa', '#38d2fc', '#ffffff'],
  SSR: ['#facc15', '#fde047', '#fef08a', '#fb923c', '#f472b6', '#38d2fc', '#ffffff'],
};

export const PackBurstCanvas: React.FC<PackBurstCanvasProps> = ({
  burstEvent,
  reducedMotion = false,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const particlesRef = useRef<Particle[]>([]);
  const shockwavesRef = useRef<Shockwave[]>([]);
  const rafRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number>(0);

  const ensureLoop = () => {
    if (rafRef.current !== null) return;
    lastTimeRef.current = performance.now();

    const tick = (now: number) => {
      const canvas = canvasRef.current;
      if (!canvas) {
        rafRef.current = null;
        return;
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        rafRef.current = null;
        return;
      }

      const dt = Math.min(0.05, Math.max(0.008, (now - lastTimeRef.current) / 1000));
      lastTimeRef.current = now;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, w, h);

      // Update & draw shockwaves
      const nextWaves: Shockwave[] = [];
      for (const sw of shockwavesRef.current) {
        if (sw.delay > 0) {
          sw.delay -= dt;
          nextWaves.push(sw);
          continue;
        }
        sw.radius += (sw.maxRadius - sw.radius) * Math.min(1, dt * 6.8) + dt * 110;
        const progress = sw.radius / sw.maxRadius;
        sw.alpha = Math.max(0, 1 - progress);
        if (sw.alpha > 0.015) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.strokeStyle = sw.color;
          ctx.globalAlpha = sw.alpha * 0.72;
          ctx.lineWidth = Math.max(1, sw.lineWidth * (1 - progress * 0.7));
          ctx.beginPath();
          ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
          nextWaves.push(sw);
        }
      }
      shockwavesRef.current = nextWaves;

      // Update & draw particles
      const nextParticles: Particle[] = [];
      for (const p of particlesRef.current) {
        p.life += dt;
        if (p.life >= p.maxLife) continue;

        const damp = Math.pow(p.drag, dt * 60);
        p.vx *= damp;
        p.vy = p.vy * damp + p.gravity * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.vrot * dt;

        const lifeRatio = p.life / p.maxLife;
        const fade = lifeRatio < 0.14 ? lifeRatio / 0.14 : Math.pow(1 - (lifeRatio - 0.14) / 0.86, 1.35);
        const twinkle = 0.7 + 0.3 * Math.sin(p.life * 16 + p.twinklePhase);
        const alpha = Math.max(0, Math.min(1, p.alpha * fade * twinkle));

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;

        if (p.shape === 'diamond') {
          const s = p.size;
          ctx.beginPath();
          ctx.moveTo(0, -s * 1.45);
          ctx.lineTo(s * 0.85, 0);
          ctx.lineTo(0, s * 1.45);
          ctx.lineTo(-s * 0.85, 0);
          ctx.closePath();
          ctx.fill();
        } else if (p.shape === 'shard') {
          const s = p.size;
          ctx.fillRect(-s * 1.4, -s * 0.38, s * 2.8, s * 0.76);
        } else if (p.shape === 'spark') {
          const s = p.size;
          ctx.strokeStyle = p.color;
          ctx.lineWidth = Math.max(1.2, s * 0.35);
          ctx.beginPath();
          ctx.moveTo(-s * 1.8, 0);
          ctx.lineTo(s * 1.8, 0);
          ctx.moveTo(0, -s * 1.8);
          ctx.lineTo(0, s * 1.8);
          ctx.stroke();
        } else {
          ctx.beginPath();
          ctx.arc(0, 0, p.size * 0.8, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();

        nextParticles.push(p);
      }
      particlesRef.current = nextParticles;
      ctx.restore();

      if (particlesRef.current.length > 0 || shockwavesRef.current.length > 0) {
        rafRef.current = window.requestAnimationFrame(tick);
      } else {
        rafRef.current = null;
      }
    };

    rafRef.current = window.requestAnimationFrame(tick);
  };

  useEffect(() => {
    if (!burstEvent || reducedMotion) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    const ox = (burstEvent.originX ?? 0.5) * w;
    const oy = (burstEvent.originY ?? 0.45) * h;
    const palette = PALETTES[burstEvent.rarity];
    const shapes: Particle['shape'][] = ['diamond', 'shard', 'spark', 'ring_dot'];

    if (burstEvent.kind === 'rip') {
      const count = burstEvent.rarity === 'SSR' ? 84 : burstEvent.rarity === 'SR' ? 54 : 34;
      for (let i = 0; i < count; i++) {
        // Fan upward and sideways out of the torn pouch seam
        const angle = -Math.PI * (0.12 + Math.random() * 0.76) + (Math.random() - 0.5) * 0.55;
        const speed = (180 + Math.random() * 440) * (burstEvent.rarity === 'SSR' ? 1.2 : 1);
        particlesRef.current.push({
          x: ox + (Math.random() - 0.5) * 140,
          y: oy + (Math.random() - 0.5) * 18,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 60,
          size: 2.5 + Math.random() * (burstEvent.rarity === 'SSR' ? 5.5 : 4),
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 11,
          alpha: 0.75 + Math.random() * 0.25,
          life: 0,
          maxLife: 0.75 + Math.random() * 0.75,
          drag: 0.945,
          gravity: 280,
          color: palette[i % palette.length],
          shape: shapes[i % shapes.length],
          twinklePhase: Math.random() * 6.28,
        });
      }
      shockwavesRef.current.push({
        x: ox,
        y: oy,
        radius: 18,
        maxRadius: burstEvent.rarity === 'SSR' ? 360 : 240,
        alpha: 0.95,
        lineWidth: burstEvent.rarity === 'SSR' ? 5 : 3,
        color: palette[0],
        delay: 0,
      });
    } else if (burstEvent.kind === 'ssr_reveal') {
      // Blazing SSR slow-motion burst + dual shockwave rings + floating golden embers
      const count = 98;
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.22;
        const speed = 130 + Math.random() * 540;
        particlesRef.current.push({
          x: ox + (Math.random() - 0.5) * 34,
          y: oy + (Math.random() - 0.5) * 44,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          size: 2.8 + Math.random() * 6.2,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 9,
          alpha: 0.82 + Math.random() * 0.18,
          life: 0,
          maxLife: 1.05 + Math.random() * 1.15,
          drag: 0.94,
          gravity: 75,
          color: palette[i % palette.length],
          shape: shapes[i % shapes.length],
          twinklePhase: Math.random() * 6.28,
        });
      }
      shockwavesRef.current.push(
        {
          x: ox,
          y: oy,
          radius: 26,
          maxRadius: Math.min(w, h) * 0.62,
          alpha: 1,
          lineWidth: 6,
          color: '#fde047',
          delay: 0,
        },
        {
          x: ox,
          y: oy,
          radius: 14,
          maxRadius: Math.min(w, h) * 0.46,
          alpha: 0.9,
          lineWidth: 3.5,
          color: '#f472b6',
          delay: 0.12,
        }
      );
    } else {
      // Crisp R / SR reveal radial sparkle burst
      const count = burstEvent.rarity === 'SR' ? 44 : 24;
      for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 90 + Math.random() * (burstEvent.rarity === 'SR' ? 320 : 210);
        particlesRef.current.push({
          x: ox + (Math.random() - 0.5) * 30,
          y: oy + (Math.random() - 0.5) * 40,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          size: 2.2 + Math.random() * 3.8,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 8,
          alpha: 0.72 + Math.random() * 0.25,
          life: 0,
          maxLife: 0.6 + Math.random() * 0.55,
          drag: 0.935,
          gravity: 55,
          color: palette[i % palette.length],
          shape: shapes[i % shapes.length],
          twinklePhase: Math.random() * 6.28,
        });
      }
      if (burstEvent.rarity === 'SR') {
        shockwavesRef.current.push({
          x: ox,
          y: oy,
          radius: 22,
          maxRadius: 260,
          alpha: 0.82,
          lineWidth: 3.5,
          color: '#c084fc',
          delay: 0,
        });
      }
    }

    ensureLoop();
  }, [burstEvent, reducedMotion]);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, []);

  if (reducedMotion) return null;

  return <canvas ref={canvasRef} className="pack-burst-canvas" aria-hidden="true" />;
};
