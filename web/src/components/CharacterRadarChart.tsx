import React, { useMemo, useState } from 'react';
import { Sparkles, X } from 'lucide-react';
import type { CardRarity, CodexCharacter } from '../types';
import {
  getCharacterStudyStats,
  type StudyStatAxis,
  type StudyStatKey,
} from '../data/companionConfig';

interface CharacterRadarChartProps {
  charId: string;
  charName: string;
  rarity: CardRarity;
  bondLevel: number;
  accentColor: string;
  /** Optional full character list to calculate live per-stat roster rank */
  allCharacters?: CodexCharacter[];
  compact?: boolean;
}

const MAX_DISPLAY_VAL = 108;

function polarToCartesian(cx: number, cy: number, radius: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + radius * Math.cos(rad),
    y: cy + radius * Math.sin(rad),
  };
}

export const CharacterRadarChart: React.FC<CharacterRadarChartProps> = ({
  charId,
  charName,
  rarity,
  bondLevel,
  accentColor,
  allCharacters,
  compact = false,
}) => {
  const [selectedKey, setSelectedKey] = useState<StudyStatKey | null>(null);

  const profile = useMemo(
    () => getCharacterStudyStats(charId, rarity, bondLevel),
    [charId, rarity, bondLevel]
  );

  // Rank each stat across all characters in the roster (at same rarity & bond baseline for fair comparison)
  const rankMap = useMemo(() => {
    const out: Partial<Record<StudyStatKey, { rank: number; total: number }>> = {};
    const ids = Array.from(
      new Set([
        ...(allCharacters?.map((c) => c.id) ?? []),
        'dafeyu',
        'sp:gemini',
        charId,
      ])
    );
    const total = ids.length;
    const allProfiles = ids.map((id) => ({
      id,
      stats: getCharacterStudyStats(id, rarity, bondLevel),
    }));
    for (const axis of profile.axes) {
      const higher = allProfiles.filter((item) => {
        const match = item.stats.axes.find((a) => a.key === axis.key);
        return (match?.value ?? 0) > axis.value;
      }).length;
      out[axis.key] = { rank: higher + 1, total };
    }
    return out;
  }, [allCharacters, bondLevel, charId, profile.axes, rarity]);

  const selectedAxis: StudyStatAxis | null = selectedKey
    ? profile.axes.find((a) => a.key === selectedKey) ?? null
    : null;

  const cx = 120;
  const cy = 112;
  const maxR = compact ? 66 : 74;

  const gridRings = [0.33, 0.66, 1].map((ratio) =>
    profile.axes
      .map((_, idx) => {
        const pt = polarToCartesian(cx, cy, maxR * ratio, idx * 60);
        return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
      })
      .join(' ')
  );

  const vertices = profile.axes.map((axis, idx) => {
    const angle = idx * 60;
    const norm = Math.min(1, Math.max(0.18, axis.value / MAX_DISPLAY_VAL));
    const pt = polarToCartesian(cx, cy, maxR * norm, angle);
    const outer = polarToCartesian(cx, cy, maxR, angle);
    const labelPt = polarToCartesian(cx, cy, maxR + (compact ? 21 : 24), angle);
    return { axis, pt, outer, labelPt };
  });

  const dataPolygon = vertices.map((v) => `${v.pt.x.toFixed(1)},${v.pt.y.toFixed(1)}`).join(' ');

  return (
    <div
      className={`radar-card ${compact ? 'is-compact' : ''} ${
        profile.hasUrBreakthrough ? 'has-ur' : ''
      }`}
      style={{ '--radar-accent': accentColor } as React.CSSProperties}
    >
      <div className="radar-header">
        <div className="radar-head-left">
          <span className="hud-code">STUDY MATRIX // 伴学六维</span>
          {profile.hasUrBreakthrough && (
            <span className="ur-prism-chip">
              <Sparkles size={11} /> UR 突破
            </span>
          )}
        </div>
        <div className="radar-total-score" title="六维能力综合评分（随形态与信赖升级动态提升）">
          <span>综合</span>
          <strong>{profile.totalScore}</strong>
        </div>
      </div>

      <div className="radar-svg-wrap">
        <svg
          viewBox="0 0 240 226"
          className="radar-svg"
          role="img"
          aria-label={`${charName} 六维伴学能力雷达图，综合评分 ${profile.totalScore}`}
        >
          <defs>
            <linearGradient id={`radar-ur-${charId}`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#38d2fc" />
              <stop offset="35%" stopColor="#c084fc" />
              <stop offset="70%" stopColor="#f472b6" />
              <stop offset="100%" stopColor="#facc15" />
            </linearGradient>
          </defs>

          {/* Concentric Hex Rings */}
          {gridRings.map((pts, rIdx) => (
            <polygon
              key={rIdx}
              points={pts}
              className={`radar-grid-ring ring-${rIdx}`}
            />
          ))}

          {/* Spokes */}
          {vertices.map(({ axis, outer }) => (
            <line
              key={`spoke-${axis.key}`}
              x1={cx}
              y1={cy}
              x2={outer.x}
              y2={outer.y}
              className="radar-spoke"
            />
          ))}

          {/* Data Area Polygon */}
          <polygon
            points={dataPolygon}
            className="radar-data-poly"
            stroke={profile.hasUrBreakthrough ? `url(#radar-ur-${charId})` : 'var(--radar-accent)'}
          />

          {/* Interactive Vertices & Labels */}
          {vertices.map(({ axis, pt, labelPt }) => {
            const isSelected = selectedKey === axis.key;
            const isUr = axis.tier === 'UR';
            return (
              <g
                key={axis.key}
                className={`radar-vertex-group tier-${axis.tier} ${isSelected ? 'selected' : ''}`}
                onClick={() => setSelectedKey((cur) => (cur === axis.key ? null : axis.key))}
                role="button"
                tabIndex={0}
                aria-label={`${axis.label} ${axis.value} 分（${axis.tier}），点击查看详情与排行`}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setSelectedKey((cur) => (cur === axis.key ? null : axis.key));
                  }
                }}
              >
                {isUr && <circle cx={pt.x} cy={pt.y} r={10} className="radar-ur-halo" />}
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={isSelected ? 6 : isUr ? 5.2 : 4.2}
                  className="radar-dot"
                />
                <text
                  x={labelPt.x}
                  y={labelPt.y - 3}
                  textAnchor="middle"
                  className="radar-lbl-name"
                >
                  {axis.label}
                </text>
                <text
                  x={labelPt.x}
                  y={labelPt.y + 10}
                  textAnchor="middle"
                  className={`radar-lbl-val tier-${axis.tier}`}
                >
                  {axis.value}
                </text>
              </g>
            );
          })}
        </svg>

        {!selectedAxis && (
          <div className="radar-tip-line">点击任意维度查看评分构成与全站搭档排行 · 投喂信赖可突破 95 激活 UR 虹光</div>
        )}
      </div>

      {/* Clickable Vertex Rank & Breakdown Popover */}
      {selectedAxis && (
        <div className={`radar-detail-pop tier-${selectedAxis.tier}`}>
          <div className="radar-pop-head">
            <div className="radar-pop-title">
              <span className={`talent-tier-pill tier-${selectedAxis.tier}`}>
                {selectedAxis.tier}
              </span>
              <strong>
                {selectedAxis.label} · {selectedAxis.value} 分
              </strong>
              {rankMap[selectedAxis.key] && (
                <span className="radar-rank-chip">
                  全站第 {rankMap[selectedAxis.key]!.rank} / {rankMap[selectedAxis.key]!.total} 名
                </span>
              )}
            </div>
            <button
              type="button"
              className="radar-pop-close"
              onClick={() => setSelectedKey(null)}
              aria-label="关闭维度详情"
            >
              <X size={13} />
            </button>
          </div>
          <p className="radar-pop-desc">{selectedAxis.desc}</p>
          <div className="radar-pop-formula">
            <span>基础 {selectedAxis.base}</span>
            <span>+</span>
            <span>形态 +{selectedAxis.rarityBonus}</span>
            <span>+</span>
            <span>信赖(Lv.{bondLevel}) +{selectedAxis.bondBonus}</span>
          </div>
        </div>
      )}
    </div>
  );
};
