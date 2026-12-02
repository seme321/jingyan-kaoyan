import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Check,
  Fish,
  Gift,
  SkipForward,
  Sparkles,
  Ticket,
  UserCheck,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { PackOpenResult, PullResultItem } from '../context/CompanionContext';
import { useStudy } from '../context/StudyContext';
import { BoosterPack3D } from './BoosterPack3D';
import { LightConeCard } from './LightConeCard';
import { PackBurstCanvas, type PackBurstEvent } from './PackBurstCanvas';
import {
  isGachaMuted,
  playCardFling,
  playCardReveal,
  playSsrSlowMoFlip,
  playUiTick,
  setGachaMuted,
  stopWarpAudio,
} from '../utils/gachaAudio';

interface PackOpeningModalProps {
  result: PackOpenResult | null;
  equippedCardId: string;
  canOpenAgain: boolean;
  onClose: () => void;
  onEquipCard: (cardId: string) => void;
  onOpenAgain: () => void;
}

type CinemaPhase = 'tear' | 'stack' | 'summary';

const RARITY_STAR_COUNTS: Record<'R' | 'SR' | 'SSR', number> = {
  R: 3,
  SR: 4,
  SSR: 5,
};

function getPrefersReducedMotion(animatedBg: boolean | undefined): boolean {
  if (animatedBg === false) return true;
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }
  return false;
}

export const PackOpeningModal: React.FC<PackOpeningModalProps> = ({
  result,
  equippedCardId,
  canOpenAgain,
  onClose,
  onEquipCard,
  onOpenAgain,
}) => {
  const { state } = useStudy();
  const reducedMotion = getPrefersReducedMotion(state.settings.animatedBg);

  const [phase, setPhase] = useState<CinemaPhase>('tear');
  const phaseRef = useRef<CinemaPhase>('tear');
  phaseRef.current = phase;

  const [isEmerging, setIsEmerging] = useState(false);
  const [revealIdx, setRevealIdx] = useState(0);
  const [sessionSeq, setSessionSeq] = useState(0);
  const [flashToken, setFlashToken] = useState(0);
  const [instantRipToken, setInstantRipToken] = useState(0);
  const [inspectPull, setInspectPull] = useState<PullResultItem | null>(null);
  const [muted, setMuted] = useState<boolean>(() => isGachaMuted());
  const [burstEvent, setBurstEvent] = useState<PackBurstEvent | null>(null);
  const burstSeqRef = useRef(0);

  // Physical card swipe & fling-off state
  const [dragState, setDragState] = useState<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false,
  });
  const dragOriginRef = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const [flingingCard, setFlingingCard] = useState<{
    pull: PullResultItem;
    dir: 'left' | 'right';
    token: number;
  } | null>(null);
  const [isExitingToSummary, setIsExitingToSummary] = useState(false);
  const flingTimerRef = useRef<number | null>(null);
  const summaryTimerRef = useRef<number | null>(null);
  const flingSeqRef = useRef(0);

  const clearTimers = useCallback(() => {
    if (flingTimerRef.current !== null) {
      window.clearTimeout(flingTimerRef.current);
      flingTimerRef.current = null;
    }
    if (summaryTimerRef.current !== null) {
      window.clearTimeout(summaryTimerRef.current);
      summaryTimerRef.current = null;
    }
  }, []);

  const triggerBurst = useCallback(
    (
      rarity: 'R' | 'SR' | 'SSR',
      kind: 'rip' | 'reveal' | 'ssr_reveal',
      originX?: number,
      originY?: number
    ) => {
      burstSeqRef.current += 1;
      setBurstEvent({
        seq: burstSeqRef.current,
        rarity,
        kind,
        originX,
        originY,
      });
    },
    []
  );

  const highestRarity: 'R' | 'SR' | 'SSR' = useMemo(() => {
    if (!result) return 'R';
    if (result.pulls.some((p) => p.rarity === 'SSR')) return 'SSR';
    if (result.pulls.some((p) => p.rarity === 'SR')) return 'SR';
    return 'R';
  }, [result]);

  useEffect(() => {
    if (!result) {
      stopWarpAudio();
      clearTimers();
      return;
    }
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    clearTimers();
    phaseRef.current = 'tear';
    setPhase('tear');
    setIsEmerging(false);
    setRevealIdx(0);
    setInspectPull(null);
    setFlingingCard(null);
    setIsExitingToSummary(false);
    setDragState({ x: 0, y: 0, active: false });
    setInstantRipToken(0);
    setSessionSeq((s) => s + 1);
    setFlashToken((t) => t + 1);

    return () => {
      document.body.style.overflow = prevOverflow;
      stopWarpAudio();
      clearTimers();
    };
  }, [result, clearTimers]);

  const triggerCardRevealFeedback = useCallback(
    (pull: PullResultItem) => {
      const isWide = typeof window !== 'undefined' && window.innerWidth > 980;
      const ox = isWide ? 0.66 : 0.5;
      const oy = isWide ? 0.48 : 0.36;
      if (pull.rarity === 'SSR') {
        stopWarpAudio();
        playSsrSlowMoFlip();
        triggerBurst('SSR', 'ssr_reveal', ox, oy);
      } else {
        playCardReveal(pull.rarity, pull.isNew);
        triggerBurst(pull.rarity, 'reveal', ox, oy);
      }
    },
    [triggerBurst]
  );

  const handleRipStart = useCallback(() => {
    setIsEmerging(true);
    triggerBurst(highestRarity, 'rip', 0.5, 0.36);
  }, [highestRarity, triggerBurst]);

  const enterStackFromTear = useCallback(() => {
    if (!result || phaseRef.current !== 'tear') return;
    phaseRef.current = 'stack';
    setIsEmerging(false);
    setPhase('stack');
    setRevealIdx(0);
    setFlashToken((t) => t + 1);
    const first = result.pulls[0];
    if (first) {
      triggerCardRevealFeedback(first);
    }
  }, [result, triggerCardRevealFeedback]);

  const skipToSummary = useCallback(() => {
    clearTimers();
    phaseRef.current = 'summary';
    stopWarpAudio();
    playUiTick();
    setIsEmerging(false);
    setInspectPull(null);
    setFlingingCard(null);
    setIsExitingToSummary(false);
    setDragState({ x: 0, y: 0, active: false });
    setPhase('summary');
  }, [clearTimers]);

  const handleClose = useCallback(() => {
    clearTimers();
    stopWarpAudio();
    onClose();
  }, [clearTimers, onClose]);

  const handleAdvanceStack = useCallback(
    (flingDir: 'left' | 'right' = 'left') => {
      if (!result) return;
      if (inspectPull) {
        playUiTick();
        setInspectPull(null);
        return;
      }

      if (isExitingToSummary) return;

      const outgoing = result.pulls[revealIdx];
      setDragState({ x: 0, y: 0, active: false });

      if (revealIdx < result.pulls.length - 1) {
        const nextIdx = revealIdx + 1;
        const nextPull = result.pulls[nextIdx];

        if (outgoing && !reducedMotion) {
          flingSeqRef.current += 1;
          setFlingingCard({ pull: outgoing, dir: flingDir, token: flingSeqRef.current });
          if (flingTimerRef.current !== null) window.clearTimeout(flingTimerRef.current);
          flingTimerRef.current = window.setTimeout(() => {
            setFlingingCard(null);
            flingTimerRef.current = null;
          }, 380);
        }

        playCardFling();
        setRevealIdx(nextIdx);
        setFlashToken((t) => t + 1);
        if (nextPull) {
          triggerCardRevealFeedback(nextPull);
        }
      } else {
        // Fling final card gracefully into Summary
        if (outgoing && !reducedMotion) {
          playCardFling();
          setIsExitingToSummary(true);
          flingSeqRef.current += 1;
          setFlingingCard({ pull: outgoing, dir: flingDir, token: flingSeqRef.current });
          if (summaryTimerRef.current !== null) window.clearTimeout(summaryTimerRef.current);
          summaryTimerRef.current = window.setTimeout(() => {
            phaseRef.current = 'summary';
            setFlingingCard(null);
            setIsExitingToSummary(false);
            setPhase('summary');
            summaryTimerRef.current = null;
          }, 260);
        } else {
          phaseRef.current = 'summary';
          playUiTick();
          setPhase('summary');
        }
      }
    },
    [inspectPull, isExitingToSummary, reducedMotion, result, revealIdx, triggerCardRevealFeedback]
  );

  // Pointer drag/swipe handler on the active top card in stack mode
  const handleCardPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (inspectPull || phase !== 'stack') return;
    const target = e.target as HTMLElement | null;
    // Allow buttons inside the card (e.g. 180deg flip button) to work cleanly
    if (target && target.closest('button')) return;
    e.stopPropagation();
    dragOriginRef.current = { x: e.clientX, y: e.clientY, moved: false };
    setDragState({ x: 0, y: 0, active: true });
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore if capture unsupported
    }
  };

  const handleCardPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragOriginRef.current) return;
    const dx = e.clientX - dragOriginRef.current.x;
    const dy = e.clientY - dragOriginRef.current.y;
    if (Math.abs(dx) > 8 || Math.abs(dy) > 8) {
      dragOriginRef.current.moved = true;
    }
    if (dragOriginRef.current.moved) {
      setDragState({ x: dx, y: dy, active: true });
    }
  };

  const handleCardPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragOriginRef.current) return;
    e.stopPropagation();
    const dx = e.clientX - dragOriginRef.current.x;
    const moved = dragOriginRef.current.moved;
    dragOriginRef.current = null;

    if (!moved) {
      // Crisp tap/click on card advances cleanly
      handleAdvanceStack('left');
      return;
    }

    if (Math.abs(dx) >= 72) {
      handleAdvanceStack(dx < 0 ? 'left' : 'right');
    } else {
      setDragState({ x: 0, y: 0, active: false });
    }
  };

  const handleCardPointerCancel = () => {
    dragOriginRef.current = null;
    setDragState({ x: 0, y: 0, active: false });
  };

  const toggleMute = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    setMuted((prev) => {
      const next = !prev;
      setGachaMuted(next);
      return next;
    });
  }, []);

  useEffect(() => {
    if (!result) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (inspectPull) {
          setInspectPull(null);
        } else if (phase === 'summary') {
          handleClose();
        } else {
          skipToSummary();
        }
        return;
      }

      const target = e.target as HTMLElement | null;
      if (target && target.closest('button, a, input, select, textarea')) return;

      if (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowRight') {
        e.preventDefault();
        if (phase === 'tear') {
          setInstantRipToken((n) => n + 1);
        } else if (phase === 'stack' || inspectPull) {
          handleAdvanceStack('left');
        }
      } else if (e.key === 'ArrowLeft' && phase === 'stack' && !inspectPull) {
        e.preventDefault();
        handleAdvanceStack('right');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleAdvanceStack, handleClose, inspectPull, phase, result, skipToSummary]);

  if (!result) return null;

  const activeRevealPull =
    inspectPull ?? (phase === 'stack' ? result.pulls[revealIdx] ?? null : null);
  const remainingCards =
    !inspectPull && phase === 'stack'
      ? result.pulls.slice(revealIdx + 1, revealIdx + 4)
      : [];
  const nextPeekRarity = remainingCards[0]?.rarity ?? null;
  const newCount = result.pulls.filter((p) => p.isNew).length;
  const totalVouchersGained = result.totalRefundVouchers + result.bonusVouchers;

  const dragProgress = Math.min(1, Math.abs(dragState.x) / 140);
  const dragTransformStyle = {
    '--drag-x': `${dragState.x}px`,
    '--drag-y': `${Math.round(dragState.y * 0.22)}px`,
    '--drag-rot': `${(dragState.x * 0.045).toFixed(2)}deg`,
    '--drag-prog': dragProgress.toFixed(3),
  } as React.CSSProperties;

  const revealVariant: 'none' | 'standard' | 'sr' | 'ssr' = reducedMotion
    ? 'none'
    : activeRevealPull?.rarity === 'SSR'
      ? 'ssr'
      : activeRevealPull?.rarity === 'SR'
        ? 'sr'
        : 'standard';

  return createPortal(
    <div
      className={`warp-cinema-backdrop phase-${inspectPull ? 'stack' : phase} rarity-${highestRarity}`}
      role="dialog"
      aria-modal="true"
      aria-label={`${result.packName} 拆包解封`}
    >
      {/* Fullscreen Physics Particle & Shockwave Overlay (Zero Idle Cost) */}
      <PackBurstCanvas burstEvent={burstEvent} reducedMotion={reducedMotion} />

      {/* Persistent Top Cinema Control Bar */}
      <header className="warp-cinema-topbar">
        <div className="warp-topbar-left">
          <span className="warp-protocol-badge">PRTS PACK // {result.packName}</span>
          {phase === 'stack' && !inspectPull && (
            <div
              className="warp-progress-pips"
              aria-label={`第 ${revealIdx + 1} 张，共 ${result.pulls.length} 张`}
            >
              {result.pulls.map((p, idx) => (
                <span
                  key={`${p.cardId}-${idx}`}
                  className={`warp-pip rarity-${p.rarity} ${
                    idx === revealIdx ? 'current' : idx < revealIdx ? 'seen' : ''
                  }`}
                />
              ))}
              <span className="warp-pip-count">
                {revealIdx + 1} / {result.pulls.length}
              </span>
            </div>
          )}
          {inspectPull && (
            <span className="warp-inspect-chip">档案特写预览 · {inspectPull.charName}</span>
          )}
        </div>

        <div className="warp-topbar-actions">
          <button
            type="button"
            className="warp-pill-btn icon-only"
            onClick={toggleMute}
            aria-label={muted ? '开启拆包音效' : '静音拆包音效'}
            title={muted ? '开启拆包音效' : '静音拆包音效'}
          >
            {muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
          </button>

          {inspectPull ? (
            <button
              type="button"
              className="warp-pill-btn"
              onClick={(e) => {
                e.stopPropagation();
                playUiTick();
                setInspectPull(null);
              }}
            >
              <ArrowLeft size={14} /> 返回总览
            </button>
          ) : phase !== 'summary' ? (
            <button
              type="button"
              className="warp-pill-btn"
              onClick={(e) => {
                e.stopPropagation();
                skipToSummary();
              }}
            >
              跳过 <SkipForward size={14} />
            </button>
          ) : (
            <button
              type="button"
              className="warp-pill-btn icon-only"
              onClick={handleClose}
              aria-label="关闭拆包结算"
            >
              <X size={16} />
            </button>
          )}
        </div>
      </header>

      {/* PHASE 1: Seamless Physical Booster Pack Drag-to-Tear -> Pouch Dropout & Deck Emerge */}
      {phase === 'tear' && !inspectPull && (
        <div
          className={`pack-tear-theater rarity-${highestRarity} ${
            isEmerging ? 'is-emerging' : ''
          }`}
        >
          <div className="pack-tear-bg" aria-hidden="true">
            <div className="pack-tear-grid" />
            <div className="pack-tear-halo" />
            {isEmerging && <div className="pack-emerge-flash" />}
          </div>

          <div className="pack-tear-center">
            <div className={`pack-tear-eyebrow ${isEmerging ? 'fade-out' : ''}`}>
              <span>SEALED ARCHIVE POUCH // 实体金属箔卡包</span>
              {result.ssrLuckBonusPct > 0 && (
                <span className="pack-luck-pill">
                  收藏家幸运 +{result.ssrLuckBonusPct}% SSR
                </span>
              )}
            </div>

            <div className="pack-emerge-assembly">
              {/* Rising 3D Card Deck Silhouette emerging directly out of the torn pouch mouth! */}
              {isEmerging && (
                <div
                  className={`pack-rising-deck rarity-${result.pulls[0]?.rarity ?? highestRarity}`}
                  aria-hidden="true"
                >
                  <div className="rising-deck-aura" />
                  <div className="rising-deck-slab back-2" />
                  <div className="rising-deck-slab back-1" />
                  <div className="rising-deck-slab front">
                    <span className="rising-deck-emblem">✦</span>
                    <span className="rising-deck-code">PRTS ARCHIVE</span>
                  </div>
                </div>
              )}

              <div className={`pack-pouch-holder ${isEmerging ? 'dropout' : ''}`}>
                <BoosterPack3D
                  key={`tear-${sessionSeq}`}
                  skin={result.skin}
                  title={result.packName}
                  subtitle={`内含 ${result.pulls.length} 张实体档案光锥卡`}
                  cardCount={result.pulls.length}
                  badgeText={highestRarity === 'SSR' ? 'HIGH-ENERGY SIGNAL' : 'ARCHIVE SEALED'}
                  size="hero"
                  tearable
                  highestRarity={highestRarity}
                  triggerInstantRip={instantRipToken}
                  onRipStart={handleRipStart}
                  onRipComplete={enterStackFromTear}
                />
              </div>
            </div>

            <div className={`pack-tear-actions ${isEmerging ? 'fade-out' : ''}`}>
              <p className="pack-tear-instruction">
                按住顶部激光封口 <strong>向右划开</strong>，实体卡堆将直接从袋口升起
              </p>
              <button
                type="button"
                className="btn btn-tactical btn-sm pack-quick-rip-btn"
                onClick={() => setInstantRipToken((n) => n + 1)}
              >
                <Sparkles size={14} /> 一键撕开封口 (Space)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PHASE 2: Physical 3D Layered Card Stack + Swipe/Click Fling + SSR Slow-Mo Reversal */}
      {activeRevealPull && (
        <div
          key={`stage-${sessionSeq}`}
          className={`warp-reveal-stage stack-theater rarity-${activeRevealPull.rarity} ${
            activeRevealPull.rarity === 'SSR' && !reducedMotion
              ? flashToken % 2 === 0
                ? 'is-ssr-impact-a'
                : 'is-ssr-impact-b'
              : ''
          }`}
          style={{ '--card-accent': activeRevealPull.color } as React.CSSProperties}
          onClick={() => handleAdvanceStack('left')}
        >
          {/* Ambient Collector Table Backdrop */}
          <div className="warp-reveal-bg" aria-hidden="true">
            <div className="warp-reveal-aurora" />
            <div className="warp-reveal-pillars">
              <span className="wrp p1" />
              <span className="wrp p2" />
              <span className="wrp p3" />
            </div>
            <div className="warp-reveal-reticle" />
            {activeRevealPull.rarity === 'SSR' && !reducedMotion && (
              <div key={`rays-${flashToken}`} className="ssr-prism-rays" />
            )}
          </div>

          {/* Rarity-Tuned Flash Dissolve (Crisp for R/SR, Blazing Liquid Gold for SSR) */}
          {!reducedMotion && (
            <div
              key={`flash-${flashToken}`}
              className="warp-whiteout-flash"
              aria-hidden="true"
            />
          )}

          <div className="warp-reveal-content">
            {/* Left Floating Nameplate HUD */}
            <div
              key={`hud-${activeRevealPull.cardId}-${inspectPull ? 'inspect' : revealIdx}`}
              className="warp-reveal-hud"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="warp-hud-badges">
                <span className="warp-archive-pill">ARCHIVE // {activeRevealPull.code}</span>
                <span className={`rarity-tag rarity-${activeRevealPull.rarity}`}>
                  {activeRevealPull.rarity}
                </span>
                <span className="warp-serial-pill">NO. {activeRevealPull.serial}</span>
                {activeRevealPull.isNew ? (
                  <span className="new-tag">NEW!</span>
                ) : (
                  <span className="warp-dup-pill">已收录 · 自动转化</span>
                )}
              </div>

              <div className="warp-nameplate-block">
                <div className="warp-nameplate-stem" aria-hidden="true">
                  <i className="stem-node" />
                  <span className="stem-line" />
                </div>

                <div className="warp-nameplate-main">
                  <div className="warp-char-title-row">
                    <h2 className="warp-char-name">{activeRevealPull.charName}</h2>
                    <span className="warp-variant-pill">{activeRevealPull.variantLabel}</span>
                  </div>

                  <div
                    className="warp-stars-row"
                    aria-label={`${RARITY_STAR_COUNTS[activeRevealPull.rarity]} 星`}
                  >
                    {Array.from({ length: RARITY_STAR_COUNTS[activeRevealPull.rarity] }).map(
                      (_, sIdx) => (
                        <span
                          key={sIdx}
                          className="warp-star-item"
                          style={{ '--star-idx': sIdx } as React.CSSProperties}
                        >
                          ✦
                        </span>
                      )
                    )}
                  </div>

                  {activeRevealPull.subtitle && (
                    <p className="warp-char-sub">{activeRevealPull.subtitle}</p>
                  )}

                  {activeRevealPull.tags.length > 0 && (
                    <div className="warp-char-tags">
                      {activeRevealPull.tags.slice(0, 3).map((tag) => (
                        <span key={tag}>{tag}</span>
                      ))}
                    </div>
                  )}

                  {activeRevealPull.hook && (
                    <blockquote className="warp-char-hook">「{activeRevealPull.hook}」</blockquote>
                  )}

                  <div className="warp-hud-actions">
                    <button
                      type="button"
                      className={`btn btn-sm ${
                        equippedCardId === activeRevealPull.cardId
                          ? 'btn-secondary'
                          : 'btn-tactical'
                      }`}
                      disabled={equippedCardId === activeRevealPull.cardId}
                      onClick={(e) => {
                        e.stopPropagation();
                        onEquipCard(activeRevealPull.cardId);
                      }}
                    >
                      {equippedCardId === activeRevealPull.cardId ? (
                        <>
                          <Check size={14} /> 已委任看板娘
                        </>
                      ) : (
                        <>
                          <UserCheck size={14} /> 设为看板娘
                        </>
                      )}
                    </button>

                    {!inspectPull && (
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm stack-next-inline-btn"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleAdvanceStack('left');
                        }}
                      >
                        {revealIdx < result.pulls.length - 1 ? (
                          <>
                            下一张 ({revealIdx + 1}/{result.pulls.length}) <ArrowRight size={14} />
                          </>
                        ) : (
                          <>
                            查看开包总览 <ArrowRight size={14} />
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Center-Right 3D Physical Card Stack Arena */}
            <div className="warp-reveal-visual stack-arena" style={dragTransformStyle}>
              {/* SSR Halo & Astrolabe behind the stack */}
              {activeRevealPull.rarity === 'SSR' && (
                <>
                  <div className="warp-ssr-back-halo" aria-hidden="true" />
                  <div className="warp-ssr-astrolabe" aria-hidden="true" />
                </>
              )}

              {/* Upcoming Peeking Deck Cards Underneath (with Rarity Edge Preview!) */}
              {remainingCards
                .slice()
                .reverse()
                .map((peekPull, revIdx) => {
                  const depth = remainingCards.length - revIdx; // 1 = immediately beneath top card
                  return (
                    <div
                      key={`peek-${peekPull.cardId}-${revealIdx + depth}`}
                      className={`stack-under-card depth-${depth} rarity-${peekPull.rarity} ${
                        dragState.active && Math.abs(dragState.x) > 12 ? 'peeking-lift' : ''
                      }`}
                      aria-hidden="true"
                    >
                      <div className="stack-under-edge" />
                      {depth === 1 && peekPull.rarity === 'SSR' && (
                        <span className="stack-ssr-peek-badge">✦ SSR</span>
                      )}
                    </div>
                  );
                })}

              {/* Outgoing Physically Flung Card Ghost */}
              {flingingCard && (
                <div
                  key={`fling-${flingingCard.token}`}
                  className={`stack-flinging-ghost fling-${flingingCard.dir}`}
                  aria-hidden="true"
                >
                  <LightConeCard
                    name={flingingCard.pull.charName}
                    code={flingingCard.pull.code}
                    variantLabel={flingingCard.pull.variantLabel}
                    rarity={flingingCard.pull.rarity}
                    color={flingingCard.pull.color}
                    sprite={flingingCard.pull.sprite}
                    serial={flingingCard.pull.serial}
                    bondLevel={flingingCard.pull.bondLevel}
                    interactive={false}
                    size="hero"
                  />
                </div>
              )}

              {/* Active Top Draggable / Swipable 3D Card */}
              {!isExitingToSummary && (
                <div
                  key={`top-${activeRevealPull.cardId}-${inspectPull ? 'inspect' : revealIdx}`}
                  className={`stack-top-draggable ${
                    dragState.active && Math.abs(dragState.x) > 8 ? 'is-dragging' : ''
                  } ${activeRevealPull.rarity === 'SSR' ? 'is-ssr' : ''}`}
                  onClick={(e) => e.stopPropagation()}
                  onPointerDown={handleCardPointerDown}
                  onPointerMove={handleCardPointerMove}
                  onPointerUp={handleCardPointerUp}
                  onPointerCancel={handleCardPointerCancel}
                >
                  <LightConeCard
                    name={activeRevealPull.charName}
                    code={activeRevealPull.code}
                    subtitle={activeRevealPull.subtitle}
                    variantLabel={activeRevealPull.variantLabel}
                    rarity={activeRevealPull.rarity}
                    color={activeRevealPull.color}
                    sprite={activeRevealPull.sprite}
                    tags={activeRevealPull.tags}
                    hook={activeRevealPull.hook}
                    serial={activeRevealPull.serial}
                    bondLevel={activeRevealPull.bondLevel}
                    isNew={activeRevealPull.isNew}
                    isEquipped={equippedCardId === activeRevealPull.cardId}
                    bloomOnMount={!reducedMotion}
                    revealVariant={revealVariant}
                    idleSway={!reducedMotion}
                    flippable
                    interactive={!reducedMotion && !dragState.active}
                    size="hero"
                  />

                  {!inspectPull && dragState.active && Math.abs(dragState.x) > 36 && (
                    <div
                      className={`stack-swipe-stamp ${dragState.x < 0 ? 'left' : 'right'}`}
                      aria-hidden="true"
                    >
                      {revealIdx < result.pulls.length - 1 ? '下一张 ➔' : '查看总览 ➔'}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Bottom-Right Conversion / Unlock Toast */}
          <div className="warp-reveal-toast">
            {activeRevealPull.isNew ? (
              <span className="toast-new">
                <Sparkles size={14} /> 首次收录 · 铸造编号 NO. {activeRevealPull.serial}
              </span>
            ) : (
              <span className="toast-dup">
                重复转化 · +{activeRevealPull.refundFish} 小鱼干 · +{activeRevealPull.refundBond}{' '}
                信赖 · +{activeRevealPull.refundVouchers} 凭证
              </span>
            )}
          </div>

          {/* Bottom Center Swipe / Next-Card Peek Prompt */}
          <div className="warp-reveal-prompt">
            {inspectPull ? (
              '悬停欣赏 3D 卡砖厚边 · 点击空白处返回本次总览'
            ) : revealIdx < result.pulls.length - 1 ? (
              <span className="stack-prompt-line">
                左右划走卡面或点击切下一张 ({revealIdx + 1} / {result.pulls.length})
                {nextPeekRarity === 'SSR' && (
                  <strong className="stack-next-ssr-alert"> · 下一张检测到金色高能信号！</strong>
                )}
              </span>
            ) : (
              '划走最后一张卡或点击查看本次开包总览'
            )}
          </div>
        </div>
      )}

      {/* PHASE 3: Multi-Pull Light Cone Summary Grid */}
      {phase === 'summary' && !inspectPull && (
        <div className="warp-summary-backdrop" onClick={handleClose}>
          <div className="warp-summary-panel ak-brackets" onClick={(e) => e.stopPropagation()}>
            <div className="warp-summary-head">
              <div>
                <div className="page-kicker">PACK UNSEALED // 档案解封总览</div>
                <h3 className="warp-summary-title">
                  {result.packName} · {result.pulls.length} 连结果
                  <span className={`rarity-tag rarity-${highestRarity}`}>
                    最高 {highestRarity}
                  </span>
                </h3>
              </div>
              <span className="warp-summary-tip">悬停欣赏 3D 厚度卡砖折光 · 点击卡面重温翻牌特写</span>
            </div>

            <div className={`warp-summary-grid cols-${result.pulls.length}`}>
              {result.pulls.map((pull, idx) => {
                const isEquipped = equippedCardId === pull.cardId;
                return (
                  <div
                    key={`${pull.cardId}-${idx}`}
                    className="warp-summary-slot"
                    style={{ '--slot-idx': idx } as React.CSSProperties}
                  >
                    <LightConeCard
                      name={pull.charName}
                      code={pull.code}
                      variantLabel={pull.variantLabel}
                      rarity={pull.rarity}
                      color={pull.color}
                      sprite={pull.sprite}
                      serial={pull.serial}
                      bondLevel={pull.bondLevel}
                      isNew={pull.isNew}
                      isEquipped={isEquipped}
                      bloomOnMount={!reducedMotion}
                      interactive={!reducedMotion}
                      size="compact"
                      onClick={() => {
                        setFlashToken((t) => t + 1);
                        setInspectPull(pull);
                        triggerCardRevealFeedback(pull);
                      }}
                      footer={
                        <div className="warp-slot-footer">
                          {!pull.isNew && (
                            <div className="gacha-refund-row">
                              <span>+{pull.refundFish} 鱼干</span>
                              <span>+{pull.refundBond} 信赖</span>
                              <span>+{pull.refundVouchers} 凭证</span>
                            </div>
                          )}
                          <button
                            type="button"
                            className={`btn btn-sm ${
                              isEquipped ? 'btn-secondary' : 'btn-tactical'
                            } gacha-equip-btn`}
                            disabled={isEquipped}
                            onClick={(e) => {
                              e.stopPropagation();
                              onEquipCard(pull.cardId);
                            }}
                          >
                            {isEquipped ? (
                              <>
                                <Check size={12} /> 已委任
                              </>
                            ) : (
                              <>
                                <UserCheck size={12} /> 设为看板娘
                              </>
                            )}
                          </button>
                        </div>
                      }
                    />
                  </div>
                );
              })}
            </div>

            <div className="pack-summary-bar">
              <div className="pack-summary-stats">
                <span>
                  本次新解锁 <strong className="text-yellow">{newCount}</strong> 张档案
                </span>
                <span className="pack-summary-chip xp">
                  <Award size={13} /> 收藏家经验 +{result.collectorXpGain}
                  {result.collectorLevelAfter > result.collectorLevelBefore && (
                    <strong> (UP Lv.{result.collectorLevelAfter}!)</strong>
                  )}
                </span>
                {result.bonusChests > 0 && (
                  <span className="pack-summary-chip chest">
                    <Gift size={13} /> 获赠惊喜补给箱 +{result.bonusChests}
                  </span>
                )}
                {result.totalRefundFish > 0 && (
                  <span className="pack-summary-chip">
                    <Fish size={13} /> 重复转化 +{result.totalRefundFish} 小鱼干
                  </span>
                )}
                {totalVouchersGained > 0 && (
                  <span className="pack-summary-chip">
                    <Ticket size={13} /> 寻访凭证 +{totalVouchersGained}
                  </span>
                )}
              </div>

              <div className="pack-summary-actions">
                {canOpenAgain && (
                  <button
                    type="button"
                    className="btn btn-tactical btn-sm"
                    onClick={() => {
                      playUiTick();
                      onOpenAgain();
                    }}
                  >
                    <Sparkles size={14} /> 再撕一包
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={handleClose}
                >
                  收下档案
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>,
    document.body
  );
};
