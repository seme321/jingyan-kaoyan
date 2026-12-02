import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronRight, Sparkles } from 'lucide-react';
import type { BoosterPackSkin } from '../data/companionConfig';
import { playFoilRipBurst, playFoilTearTick } from '../utils/gachaAudio';

export interface BoosterPack3DProps {
  skin: BoosterPackSkin;
  title: string;
  subtitle?: string;
  cardCount: number;
  emblemSrc?: string;
  badgeText?: string;
  size?: 'mini' | 'md' | 'hero';
  /** Enable interactive drag-to-tear seal mechanics */
  tearable?: boolean;
  /** Rarity light leak color during tear */
  highestRarity?: 'R' | 'SR' | 'SSR';
  /** Trigger instant rip programmatically (e.g. Space / Quick Tear button) */
  triggerInstantRip?: number;
  onRipStart?: () => void;
  onRipComplete?: () => void;
  className?: string;
}

const SKIN_EMBLEM_GLYPHS: Record<BoosterPackSkin, string> = {
  starter: '◈',
  deluxe: '✦',
  variant: '❖',
  free: '✧',
  crimson: '⬡',
  aurora: '❂',
};

export const BoosterPack3D: React.FC<BoosterPack3DProps> = ({
  skin,
  title,
  subtitle,
  cardCount,
  emblemSrc,
  badgeText,
  size = 'md',
  tearable = false,
  highestRarity = 'R',
  triggerInstantRip = 0,
  onRipStart,
  onRipComplete,
  className = '',
}) => {
  const packRef = useRef<HTMLDivElement | null>(null);
  const ripDoneRef = useRef(false);
  const ripTimerRef = useRef<number | null>(null);
  const lastSoundStepRef = useRef(0);
  const dragStartRef = useRef<{ x: number; width: number } | null>(null);

  const [tilt, setTilt] = useState({ rx: 0, ry: 0, mx: 50, my: 50, hovering: false });
  const [tear, setTear] = useState(0); // 0..1
  const [isDragging, setIsDragging] = useState(false);
  const [isRipped, setIsRipped] = useState(false);

  const completeRip = useCallback(() => {
    if (ripDoneRef.current) return;
    ripDoneRef.current = true;
    setIsDragging(false);
    setTear(1);
    setIsRipped(true);
    playFoilRipBurst(highestRarity);
    onRipStart?.();
    if (ripTimerRef.current !== null) {
      window.clearTimeout(ripTimerRef.current);
    }
    ripTimerRef.current = window.setTimeout(() => {
      onRipComplete?.();
    }, 520);
  }, [highestRarity, onRipStart, onRipComplete]);

  useEffect(() => {
    return () => {
      if (ripTimerRef.current !== null) {
        window.clearTimeout(ripTimerRef.current);
      }
    };
  }, []);

  // Support external instant-rip trigger (button / keyboard)
  useEffect(() => {
    if (!tearable || triggerInstantRip <= 0 || ripDoneRef.current) return;
    completeRip();
  }, [tearable, triggerInstantRip, completeRip]);

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isDragging || isRipped || e.pointerType !== 'mouse' || !packRef.current) return;
    const rect = packRef.current.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const px = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    const py = Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height));
    setTilt({
      rx: Number(((0.5 - py) * 18).toFixed(2)),
      ry: Number(((px - 0.5) * 22).toFixed(2)),
      mx: Number((px * 100).toFixed(1)),
      my: Number((py * 100).toFixed(1)),
      hovering: true,
    });
  };

  const handleStagePointerLeave = () => {
    if (isDragging) return;
    setTilt({ rx: 0, ry: 0, mx: 50, my: 50, hovering: false });
  };

  // Drag-to-tear interaction along top foil strip (or anywhere on pack in tearable mode)
  const handleTearPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!tearable || ripDoneRef.current || !packRef.current) return;
    e.stopPropagation();
    const rect = packRef.current.getBoundingClientRect();
    const width = Math.max(120, rect.width * 0.78);
    dragStartRef.current = { x: e.clientX, width };
    lastSoundStepRef.current = 0;
    setIsDragging(true);
    setTilt({ rx: 3, ry: -4, mx: 30, my: 22, hovering: true });
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore if capture unsupported
    }
    playFoilTearTick(0.08);
  };

  const handleTearPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging || !dragStartRef.current || ripDoneRef.current) return;
    e.stopPropagation();
    const delta = e.clientX - dragStartRef.current.x;
    const progress = Math.min(1, Math.max(0, delta / dragStartRef.current.width));
    setTear(progress);
    setTilt({
      rx: Number((4 - progress * 6).toFixed(2)),
      ry: Number((-6 + progress * 14).toFixed(2)),
      mx: Number((15 + progress * 75).toFixed(1)),
      my: 18,
      hovering: true,
    });

    const soundStep = Math.floor(progress * 11);
    if (soundStep > lastSoundStepRef.current) {
      lastSoundStepRef.current = soundStep;
      playFoilTearTick(progress);
    }

    if (progress >= 0.72) {
      completeRip();
    }
  };

  const handleTearPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging) return;
    e.stopPropagation();
    setIsDragging(false);
    dragStartRef.current = null;
    if (!ripDoneRef.current) {
      if (tear >= 0.62) {
        completeRip();
      } else {
        setTear(0);
        setTilt({ rx: 0, ry: 0, mx: 50, my: 50, hovering: false });
      }
    }
  };

  const styleVars = {
    '--bp-rx': `${tilt.rx}deg`,
    '--bp-ry': `${tilt.ry}deg`,
    '--bp-mx': `${tilt.mx}%`,
    '--bp-my': `${tilt.my}%`,
    '--tear': tear.toFixed(3),
    '--tear-pct': `${Math.round(tear * 100)}%`,
  } as React.CSSProperties;

  return (
    <div
      ref={packRef}
      className={`bp-stage size-${size} skin-${skin} leak-${highestRarity} ${
        tilt.hovering ? 'is-hovering' : ''
      } ${tearable ? 'is-tearable' : ''} ${isDragging ? 'is-dragging' : ''} ${
        isRipped ? 'is-ripped' : ''
      } ${className}`.trim()}
      style={styleVars}
      onPointerMove={handleStagePointerMove}
      onPointerLeave={handleStagePointerLeave}
    >
      <div className="bp-pouch-3d">
        {/* Ambient outer energy halo (intensifies as user tears open the foil!) */}
        <div className="bp-outer-glow" aria-hidden="true" />

        {/* Detached / Peeling Top Foil Cap */}
        <div className="bp-top-cap">
          <div className="bp-crimp bp-crimp-top" aria-hidden="true" />
          <div className="bp-cap-body">
            <span className="bp-cap-code">PRTS // SEALED</span>
            <span className="bp-cap-count">{cardCount}张</span>
          </div>
          <div className="bp-foil-glare" aria-hidden="true" />
        </div>

        {/* Glowing Tear Seam / Inner Energy Slit */}
        <div className="bp-tear-seam" aria-hidden="true">
          <div className="bp-seam-dash" />
          <div className="bp-seam-beam" />
        </div>

        {/* Main Foil Pouch Body */}
        <div className="bp-body">
          <div className="bp-body-pattern" aria-hidden="true" />
          <div className="bp-foil-sheen" aria-hidden="true" />
          <div className="bp-foil-glitter" aria-hidden="true" />
          <div className="bp-foil-glare" aria-hidden="true" />

          <div className="bp-body-inner">
            {badgeText && size !== 'mini' && <span className="bp-top-badge">{badgeText}</span>}

            <div className="bp-emblem-ring">
              <div className="bp-emblem-orbit" aria-hidden="true" />
              {emblemSrc ? (
                <img src={emblemSrc} alt="" className="bp-emblem-img" />
              ) : (
                <span className="bp-emblem-glyph" aria-hidden="true">
                  {SKIN_EMBLEM_GLYPHS[skin]}
                </span>
              )}
            </div>

            <div className="bp-title-plate">
              <strong className="bp-title">{title}</strong>
              {subtitle && size !== 'mini' && <span className="bp-subtitle">{subtitle}</span>}
            </div>

            <div className="bp-rarity-dots" aria-hidden="true">
              <i className="rd-r" />
              <i className="rd-sr" />
              <i className="rd-ssr" />
            </div>
          </div>

          <div className="bp-crimp bp-crimp-bot" aria-hidden="true" />
        </div>

        {/* Interactive Swipe-to-Tear Strip Overlay */}
        {tearable && !isRipped && (
          <div
            className="bp-tear-hitstrip"
            onPointerDown={handleTearPointerDown}
            onPointerMove={handleTearPointerMove}
            onPointerUp={handleTearPointerUp}
            onPointerCancel={handleTearPointerUp}
            role="slider"
            aria-label="向右滑动撕开卡包封口"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(tear * 100)}
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowRight') {
                e.preventDefault();
                completeRip();
              }
            }}
          >
            <span className="bp-tear-knob" style={{ left: `calc(8% + ${tear * 84}%)` }}>
              <ChevronRight size={15} strokeWidth={3} />
            </span>
            {!isDragging && tear < 0.05 && (
              <span className="bp-tear-cue">向右划开封口 ➔</span>
            )}
          </div>
        )}

        {/* Burst particles when rip completes */}
        {isRipped && (
          <div className="bp-rip-burst" aria-hidden="true">
            <Sparkles size={26} />
          </div>
        )}
      </div>
    </div>
  );
};
