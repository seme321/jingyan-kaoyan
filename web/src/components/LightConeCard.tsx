import React, { useEffect, useRef, useState } from 'react';
import { RotateCw } from 'lucide-react';
import { playCardFlip } from '../utils/gachaAudio';

export interface LightConeCardProps {
  name: string;
  code?: string;
  subtitle?: string;
  variantLabel: string;
  rarity: 'R' | 'SR' | 'SSR' | 'SP';
  color: string;
  sprite: string;
  tags?: string[];
  hook?: string;
  serial?: string;
  bondLevel?: number;
  ownedCount?: number;
  isNew?: boolean;
  isEquipped?: boolean;
  isLocked?: boolean;
  bloomOnMount?: boolean;
  /** Play 100bcards-style flip-in reveal choreography on mount */
  revealFlip?: boolean;
  /** Rarity-calibrated reveal choreography ('standard' | 'sr' | 'ssr' slow-mo spin) */
  revealVariant?: 'none' | 'standard' | 'sr' | 'ssr';
  /** Gentle idle 3D cardstock sway when not hovered */
  idleSway?: boolean;
  /** Allow flipping the card 180deg to inspect its tactical back face */
  flippable?: boolean;
  size?: 'compact' | 'md' | 'hero';
  interactive?: boolean;
  footer?: React.ReactNode;
  onClick?: () => void;
  className?: string;
}

const STAR_COUNTS: Record<'R' | 'SR' | 'SSR' | 'SP', number> = {
  R: 3,
  SR: 4,
  SSR: 5,
  SP: 5,
};

export const LightConeCard: React.FC<LightConeCardProps> = ({
  name,
  code,
  subtitle,
  variantLabel,
  rarity,
  color,
  sprite,
  tags,
  hook,
  serial,
  bondLevel = 1,
  ownedCount,
  isNew = false,
  isEquipped = false,
  isLocked = false,
  bloomOnMount = false,
  revealFlip = false,
  revealVariant = 'none',
  idleSway = false,
  flippable = false,
  size = 'md',
  interactive = true,
  footer,
  onClick,
  className = '',
}) => {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, mx: 50, my: 50, hovering: false });
  const [flipped, setFlipped] = useState(false);

  const effectiveReveal =
    revealVariant !== 'none' ? revealVariant : revealFlip ? 'standard' : 'none';

  const [revealSettled, setRevealSettled] = useState<boolean>(effectiveReveal === 'none');

  useEffect(() => {
    if (effectiveReveal === 'none') {
      setRevealSettled(true);
      return;
    }
    setRevealSettled(false);
    const ms = effectiveReveal === 'ssr' ? 1300 : effectiveReveal === 'sr' ? 800 : 660;
    const timer = window.setTimeout(() => {
      setRevealSettled(true);
    }, ms);
    return () => window.clearTimeout(timer);
  }, [effectiveReveal]);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!interactive || !revealSettled || e.pointerType !== 'mouse' || !stageRef.current) return;
    if ((e.target as HTMLElement | null)?.closest('.lc-flip-btn')) return;
    const rect = stageRef.current.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const px = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    const py = Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height));
    const ry = (px - 0.5) * 24; // ±12deg
    const rx = (0.5 - py) * 20; // ±10deg
    setTilt({
      rx: Number(rx.toFixed(2)),
      ry: Number(ry.toFixed(2)),
      mx: Number((px * 100).toFixed(1)),
      my: Number((py * 100).toFixed(1)),
      hovering: true,
    });
  };

  const handlePointerLeave = () => {
    if (!interactive) return;
    setTilt({ rx: 0, ry: 0, mx: 50, my: 50, hovering: false });
  };

  const handleToggleFlip = (e: React.MouseEvent) => {
    e.stopPropagation();
    playCardFlip();
    setFlipped((v) => !v);
  };

  const starCount = STAR_COUNTS[rarity];
  const displayVariantLabel =
    size === 'compact' ? variantLabel.split('·')[0].trim() : variantLabel;
  const isOathFoil = !isLocked && bondLevel >= 10;
  const isShimmerFoil = !isLocked && bondLevel >= 6 && bondLevel < 10;

  const stageStyle = {
    '--card-accent': color || '#22c7f2',
    '--rx': `${tilt.rx}deg`,
    '--ry': `${tilt.ry}deg`,
    '--mx': `${tilt.mx}%`,
    '--my': `${tilt.my}%`,
  } as React.CSSProperties;

  return (
    <div
      ref={stageRef}
      className={`lc-stage size-${size} rarity-${rarity} ${
        tilt.hovering && revealSettled ? 'is-hovering' : ''
      } ${onClick ? 'is-clickable' : ''} ${footer ? 'has-footer' : ''} ${
        flippable && !isLocked ? 'is-flippable' : ''
      } ${
        idleSway && revealSettled && !tilt.hovering && !flipped ? 'is-swaying' : ''
      } ${!revealSettled && effectiveReveal !== 'none' ? `is-reveal-${effectiveReveal}` : ''} ${
        flipped ? 'is-flipped' : ''
      } ${isOathFoil ? 'is-oath-foil' : ''} ${isShimmerFoil ? 'is-shimmer-foil' : ''} ${className}`.trim()}
      style={stageStyle}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
    >
      {/* Stable 2D-plane Flip Trigger (immune to 3D tilt/preserve-3d hit-test drift) */}
      {flippable && !isLocked && (
        <button
          type="button"
          className={`lc-flip-btn ${flipped ? 'is-flipped-active' : ''}`}
          onPointerDown={(e) => e.stopPropagation()}
          onPointerUp={(e) => e.stopPropagation()}
          onClick={handleToggleFlip}
          title={flipped ? '翻回正面' : '翻转查看卡背档案'}
          aria-label={flipped ? '翻回正面' : '翻转查看卡背档案'}
          aria-pressed={flipped}
        >
          <RotateCw size={13} />
        </button>
      )}
      <div className="lc-card-3d">
        {/* Layer 0 & 1: Stacked translucent acrylic slabs for physical Light Cone depth */}
        <div className="lc-slab-back" aria-hidden="true" />
        <div className="lc-slab-mid" aria-hidden="true" />

        {/* Physical Cardstock Thickness Edges (100bcards-inspired Z-stack edges) */}
        <i className="lc-edge" style={{ '--ez': '-1.5px' } as React.CSSProperties} aria-hidden="true" />
        <i className="lc-edge" style={{ '--ez': '-3px' } as React.CSSProperties} aria-hidden="true" />
        <i className="lc-edge" style={{ '--ez': '-4.5px' } as React.CSSProperties} aria-hidden="true" />
        <i className="lc-edge" style={{ '--ez': '-6px' } as React.CSSProperties} aria-hidden="true" />

        {/* Layer 2: Clipped artwork plate + volumetric pillars + aurora + prismatic micro-glitter */}
        <div className="lc-face">
          <div className="lc-face-clip">
            <div className="lc-blueprint-grid" aria-hidden="true" />
            <div className="lc-paper-grain" aria-hidden="true" />
            <div className="lc-pillars" aria-hidden="true">
              <span className="lc-pillar p1" />
              <span className="lc-pillar p2" />
              <span className="lc-pillar p3" />
            </div>
            <div className="lc-aurora" aria-hidden="true" />
            <div className="lc-motes" aria-hidden="true">
              <span className="lc-mote m1" />
              <span className="lc-mote m2" />
              <span className="lc-mote m3" />
              <span className="lc-mote m4" />
            </div>

            <div className="lc-sprite-wrap">
              <img
                src={sprite}
                alt={isLocked ? `${name} 未解锁` : `${name} ${variantLabel}`}
                className={`lc-sprite ${isLocked ? 'locked-silhouette' : ''}`}
                loading="lazy"
              />
            </div>

            <div className="lc-holo" aria-hidden="true" />
            <div className="lc-prismatic" aria-hidden="true" />
            <div className="lc-glitter" aria-hidden="true" />
            <div className="lc-glare" aria-hidden="true" />
            {bloomOnMount && <div className="lc-bloom-wash" aria-hidden="true" />}
          </div>

          {onClick && !flipped && (
            <button
              type="button"
              className="lc-card-hitarea"
              onClick={onClick}
              aria-label={`查看 ${name} ${variantLabel} 特写`}
            />
          )}
        </div>

        {/* Layer 3: Floating PRTS x Light Cone HUD Chrome */}
        <div className="lc-chrome">
          <div className="lc-top-bar">
            <div className="lc-top-left">
              <span className={`rarity-tag rarity-${rarity}`}>{rarity}</span>
              {code && size !== 'compact' && <span className="lc-code">{code}</span>}
              <span className="lc-stars" aria-label={`${starCount} 星`}>
                {Array.from({ length: starCount }).map((_, idx) => (
                  <span key={idx} className="lc-star-glyph">
                    ✦
                  </span>
                ))}
              </span>
            </div>
            <div className="lc-top-right">
              {isNew && <span className="new-tag">NEW!</span>}
              {isEquipped && <span className="equipped-tag">看板中</span>}
              {isOathFoil && <span className="lc-oath-pill">✦ 誓约</span>}
            </div>
          </div>

          <div className="lc-nameplate">
            <div className="lc-name-row">
              <strong className="lc-name">{name}</strong>
              <span className="lc-variant-chip">{displayVariantLabel}</span>
            </div>
            {subtitle && size !== 'compact' && <div className="lc-subtitle">{subtitle}</div>}
            {serial && !isLocked && size !== 'compact' && (
              <div className="lc-serial-row">
                <span>NO. {serial}</span>
                {bondLevel > 1 && <span>信赖 Lv.{bondLevel}</span>}
              </div>
            )}
            {tags && tags.length > 0 && size === 'hero' && (
              <div className="lc-tags">
                {tags.slice(0, 3).map((t) => (
                  <span key={t}>{t}</span>
                ))}
              </div>
            )}
            {footer && <div className="lc-footer">{footer}</div>}
          </div>
        </div>

        {/* Physical 3D Card Back Face (visible when flipped or during 180deg flip-in reveal) */}
        <div className="lc-back" aria-hidden={!flipped}>
          <div className="lc-back-inner">
            <div className="lc-back-top">
              <span className="lc-back-kicker">JINGYAN // ARCHIVE SLAB</span>
            </div>

            <div className="lc-back-crest">
              <span className={`rarity-tag rarity-${rarity}`}>{rarity}</span>
              <strong>{name}</strong>
              <span className="lc-back-sub">{variantLabel}</span>
              <div className="lc-back-stars">
                {'✦'.repeat(starCount)}
              </div>
            </div>

            {hook && <blockquote className="lc-back-quote">「{hook}」</blockquote>}

            <div className="lc-back-meta">
              <div>
                <span>ARCHIVE ID</span>
                <strong>{code || 'PRTS'}</strong>
              </div>
              <div>
                <span>SERIAL NO.</span>
                <strong>{serial || 'JY-814-00000'}</strong>
              </div>
              <div>
                <span>BOND LV.</span>
                <strong>Lv.{bondLevel}</strong>
              </div>
              {ownedCount !== undefined && (
                <div>
                  <span>COLLECTED</span>
                  <strong>×{ownedCount}</strong>
                </div>
              )}
            </div>

            <div className="lc-back-foot">DEEP-SEA COLLECTOR EDITION · PRTS VERIFIED</div>
          </div>
        </div>
      </div>
    </div>
  );
};
