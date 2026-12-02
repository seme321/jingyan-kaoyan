import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Droplets, Gauge, Waves } from 'lucide-react';

type LabKey = 'profiles' | 'curved-gate' | 'pipe-hgl';
type SlopeType = 'M' | 'S' | 'C' | 'H' | 'A';

const SLOPE_PRESETS: Record<
  SlopeType,
  { name: string; desc: string; h0Ratio: number; bedDropPx: number }
> = {
  M: { name: 'M 缓坡 (0 < i < ik)', desc: 'h0 > hk，常考 M1 壅水、M2 降水、M3 急流壅水', h0Ratio: 1.48, bedDropPx: 14 },
  S: { name: 'S 陡坡 (i > ik)', desc: 'h0 < hk，常考 S1 壅水（伴水跃）、S2 降水、S3 急流降水', h0Ratio: 0.62, bedDropPx: 36 },
  C: { name: 'C 临界坡 (i = ik)', desc: 'h0 = hk，仅存在 C1、C3 两区，无 C2 区', h0Ratio: 1.0, bedDropPx: 24 },
  H: { name: 'H 平坡 (i = 0)', desc: 'h0 → ∞，不存在 1 区，仅 H2 降水与 H3 壅水', h0Ratio: 99, bedDropPx: 0 },
  A: { name: 'A 逆坡 (i < 0)', desc: '逆向抬升底坡，不存在 1 区，仅 A2 降水与 A3 壅水', h0Ratio: 99, bedDropPx: -18 },
};

export const HydraulicsLab: React.FC = () => {
  const [activeLab, setActiveLab] = useState<LabKey>('profiles');

  // Lab 1: Open Channel 12 Profiles
  const [slopeType, setSlopeType] = useState<SlopeType>('M');
  const [hRatio, setHRatio] = useState<number>(1.82);

  // Lab 2: Curved Gate Hydrostatic Pressure
  const [gateShape, setGateShape] = useState<'concave' | 'convex'>('concave');
  const [waterDepth, setWaterDepth] = useState<number>(3.6);
  const [gateRadius, setGateRadius] = useState<number>(2.0);

  // Lab 3: Pipe TEL & HGL
  const [flowRate, setFlowRate] = useState<number>(75);
  const [throatRatio, setThroatRatio] = useState<number>(0.58);
  const [valveZeta, setValveZeta] = useState<number>(3.2);

  const profileInfo = useMemo(() => {
    const preset = SLOPE_PRESETS[slopeType];
    const h0 = preset.h0Ratio;
    const hk = 1.0;

    let zone: 1 | 2 | 3 = 1;
    if (slopeType === 'H' || slopeType === 'A') {
      zone = hRatio >= hk ? 2 : 3;
    } else if (slopeType === 'C') {
      zone = hRatio >= hk ? 1 : 3;
    } else if (slopeType === 'M') {
      zone = hRatio > h0 ? 1 : hRatio >= hk ? 2 : 3;
    } else {
      zone = hRatio > hk ? 1 : hRatio >= h0 ? 2 : 3;
    }

    const code = `${slopeType}${zone}`;
    const fr = Math.pow(hk / Math.max(0.25, hRatio), 1.5);
    const isRising = zone === 1 || zone === 3;
    const curveType = isRising ? '壅水曲线 (dh/ds > 0)' : '降水曲线 (dh/ds < 0)';
    const regime = fr < 0.98 ? 'Fr < 1 · 缓流' : fr > 1.02 ? 'Fr > 1 · 急流' : 'Fr ≈ 1 · 临界流';

    let jumpHint = '单调渐变流线，无需水跃衔接。';
    if (code === 'M3') jumpHint = '急流在缓坡上壅高，下游若遇缓流必发生水跃（M3 → M1）。';
    else if (code === 'S1') jumpHint = '上游若为陡坡急流，必先水跃跌入 S1 壅水段。';
    else if (code === 'M1') jumpHint = '典型闸前/坝前壅水曲线，向上游渐近 N-N 线，向下游趋向水平。';
    else if (code === 'S2') jumpHint = '常见于闸后或跌水进入陡坡段，急流加速并渐近 N-N 线。';

    return { preset, h0, hk, zone, code, fr, isRising, curveType, regime, jumpHint };
  }, [slopeType, hRatio]);

  const gateStats = useMemo(() => {
    const gamma = 9.81;
    const R = gateRadius;
    const H = Math.max(R, waterDepth);
    const hc = H - R / 2;
    const px = gamma * hc * R;
    const quarterCircleArea = (Math.PI * R * R) / 4;
    const rectTopArea = (H - R) * R;
    const pz =
      gateShape === 'concave'
        ? gamma * (rectTopArea + (R * R - quarterCircleArea))
        : gamma * (rectTopArea + quarterCircleArea);
    const pTotal = Math.hypot(px, pz);
    const angleDeg = (Math.atan2(pz, px) * 180) / Math.PI;
    return {
      H,
      R,
      px: +px.toFixed(1),
      pz: +pz.toFixed(1),
      pTotal: +pTotal.toFixed(1),
      angleDeg: +angleDeg.toFixed(1),
      isVirtual: gateShape === 'convex',
    };
  }, [gateShape, waterDepth, gateRadius]);

  const pipeStats = useMemo(() => {
    const g = 9.81;
    const d1 = 0.24;
    const d2 = d1 * throatRatio;
    const qM3 = flowRate / 1000;
    const v1 = qM3 / ((Math.PI * d1 * d1) / 4);
    const v2 = qM3 / ((Math.PI * d2 * d2) / 4);
    const hv1 = (v1 * v1) / (2 * g);
    const hv2 = (v2 * v2) / (2 * g);
    const hRes = 8.5;
    const axisY = 2.0;

    const tel1 = hRes - 0.5 * hv1;
    const hgl1 = tel1 - hv1;
    const tel2 = tel1 - 0.35 * hv2;
    const hgl2 = tel2 - hv2;
    const tel3 = tel2 - valveZeta * hv1 * 0.6;
    const hgl3 = tel3 - hv1;
    const hasVacuum = hgl2 < axisY;

    return {
      v1: +v1.toFixed(2),
      v2: +v2.toFixed(2),
      hv1: +hv1.toFixed(2),
      hv2: +hv2.toFixed(2),
      hRes,
      axisY,
      tel1,
      hgl1,
      tel2,
      hgl2,
      tel3,
      hgl3,
      hasVacuum,
    };
  }, [flowRate, throatRatio, valveZeta]);

  // SVG coordinate helpers for Lab 1
  const bedStartY = 210 - (slopeType === 'A' ? -10 : 0);
  const bedEndY = bedStartY + SLOPE_PRESETS[slopeType].bedDropPx;
  const scalePx = 56;
  const kLineStartY = bedStartY - scalePx;
  const kLineEndY = bedEndY - scalePx;
  const nLineStartY = bedStartY - Math.min(2.3, SLOPE_PRESETS[slopeType].h0Ratio) * scalePx;
  const nLineEndY = bedEndY - Math.min(2.3, SLOPE_PRESETS[slopeType].h0Ratio) * scalePx;

  const lowerBound =
    profileInfo.zone === 1
      ? Math.max(profileInfo.hk, profileInfo.h0)
      : profileInfo.zone === 2
        ? slopeType === 'M'
          ? profileInfo.hk
          : slopeType === 'S'
            ? profileInfo.h0
            : profileInfo.hk
        : 0.22;
  const upperBound =
    profileInfo.zone === 1
      ? 2.35
      : profileInfo.zone === 2
        ? slopeType === 'M'
          ? profileInfo.h0
          : slopeType === 'S'
            ? profileInfo.hk
            : 2.35
        : Math.min(profileInfo.hk, profileInfo.h0);

  const hStart = profileInfo.isRising
    ? Math.max(lowerBound + 0.06, hRatio - 0.34)
    : Math.min(upperBound - 0.04, hRatio + 0.28);

  const waterYStart = Math.max(24, Math.min(bedStartY - 8, bedStartY - hStart * scalePx));
  const waterYEnd = Math.max(24, Math.min(bedEndY - 8, bedEndY - hRatio * scalePx));
  const waterCtrlY = (waterYStart + waterYEnd) / 2 + (profileInfo.isRising ? 5 : -5);

  // SVG coordinate helpers for Lab 3
  const mapPipeY = (headMeters: number) => 228 - headMeters * 20;
  const pipeAxisPx = mapPipeY(pipeStats.axisY);

  return (
    <div className="hydraulics-lab-shell">
      <div className="lab-subtabs">
        <button
          type="button"
          className={`seg-btn ${activeLab === 'profiles' ? 'active' : ''}`}
          onClick={() => setActiveLab('profiles')}
        >
          <Waves size={14} /> 明渠 12 条水面线判别器
        </button>
        <button
          type="button"
          className={`seg-btn ${activeLab === 'curved-gate' ? 'active' : ''}`}
          onClick={() => setActiveLab('curved-gate')}
        >
          <Droplets size={14} /> 曲面静水压力体虚实演示
        </button>
        <button
          type="button"
          className={`seg-btn ${activeLab === 'pipe-hgl' ? 'active' : ''}`}
          onClick={() => setActiveLab('pipe-hgl')}
        >
          <Gauge size={14} /> 管路总水头线 & 测压管水头线
        </button>
      </div>

      {activeLab === 'profiles' && (
        <div className="lab-grid">
          <div className="lab-canvas-card">
            <div className="lab-canvas-head">
              <span className="hud-code">OPEN CHANNEL // 12 WATER SURFACE PROFILES</span>
              <span className="lab-curve-badge">{profileInfo.code} 曲线</span>
            </div>
            <svg viewBox="0 0 600 260" className="lab-svg" role="img" aria-label="明渠水面线动态示意图">
              <defs>
                <linearGradient id="labWaterFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="rgba(34, 199, 242, 0.36)" />
                  <stop offset="100%" stopColor="rgba(34, 199, 242, 0.08)" />
                </linearGradient>
              </defs>

              {/* Water Fill */}
              <path
                d={`M 48 ${waterYStart} Q 300 ${waterCtrlY} 552 ${waterYEnd} L 552 ${bedEndY} L 48 ${bedStartY} Z`}
                fill="url(#labWaterFill)"
              />

              {/* K-K Critical Line */}
              <line x1="48" y1={kLineStartY} x2="552" y2={kLineEndY} stroke="#f59e0b" strokeWidth="1.6" strokeDasharray="6 5" />
              <text x="54" y={kLineStartY - 6} fill="#f59e0b" fontSize="11" fontFamily="monospace">
                K-K 临界水深 hk
              </text>

              {/* N-N Normal Depth Line */}
              {(slopeType === 'M' || slopeType === 'S' || slopeType === 'C') && (
                <>
                  <line x1="48" y1={nLineStartY} x2="552" y2={nLineEndY} stroke="#10b981" strokeWidth="1.6" strokeDasharray="3 4" />
                  <text x="415" y={nLineStartY - 6} fill="#10b981" fontSize="11" fontFamily="monospace">
                    N-N 正常水深 h0
                  </text>
                </>
              )}

              {/* Water Surface Curve */}
              <path
                d={`M 48 ${waterYStart} Q 300 ${waterCtrlY} 552 ${waterYEnd}`}
                fill="none"
                stroke="#38d2fc"
                strokeWidth="3.2"
              />
              <text x="275" y={Math.min(waterYStart, waterYEnd) - 10} fill="#38d2fc" fontSize="13" fontWeight="700">
                {profileInfo.code} · {profileInfo.isRising ? '壅水 ↑' : '降水 ↓'}
              </text>

              {/* Channel Bed */}
              <line x1="48" y1={bedStartY} x2="552" y2={bedEndY} stroke="currentColor" strokeWidth="3" opacity="0.85" />
              <path
                d={`M 48 ${bedStartY} L 552 ${bedEndY} L 552 ${bedEndY + 14} L 48 ${bedStartY + 14} Z`}
                fill="currentColor"
                opacity="0.12"
              />
              <text x="54" y={Math.max(bedStartY, bedEndY) + 28} fill="currentColor" opacity="0.7" fontSize="11">
                渠底线 ({profileInfo.preset.name}) → 水流方向
              </text>
            </svg>
          </div>

          <div className="lab-controls-card">
            <div className="lab-control-group">
              <label>1. 选择渠底坡型（决定 h₀ 与 hₖ 相对位置）</label>
              <div className="lab-slope-pills">
                {(Object.keys(SLOPE_PRESETS) as SlopeType[]).map((st) => (
                  <button
                    key={st}
                    type="button"
                    className={`course-pill ${slopeType === st ? 'active' : ''}`}
                    onClick={() => setSlopeType(st)}
                  >
                    {st} 坡
                  </button>
                ))}
              </div>
              <p className="lab-hint">{profileInfo.preset.desc}</p>
            </div>

            <div className="lab-control-group">
              <label>
                2. 调节水深比 <code>h / hk = {hRatio.toFixed(2)}</code>
              </label>
              <input
                type="range"
                min={0.35}
                max={2.1}
                step={0.05}
                value={hRatio}
                onChange={(e) => setHRatio(Number(e.target.value))}
              />
            </div>

            <div className="lab-readout-grid">
              <div className="lab-stat">
                <span>曲线代号</span>
                <strong>{profileInfo.code}</strong>
              </div>
              <div className="lab-stat">
                <span>水深变化</span>
                <strong>{profileInfo.curveType}</strong>
              </div>
              <div className="lab-stat">
                <span>流态判别</span>
                <strong>{profileInfo.regime} (Fr={profileInfo.fr.toFixed(2)})</strong>
              </div>
            </div>

            <div className="lab-insight-box">
              <strong>考场判别口诀：</strong>
              <span>{profileInfo.jumpHint}</span>
            </div>

            <Link to="/practice?method=%E6%B0%B4%E9%9D%A2%E7%BA%BF%E5%AE%9A%E6%80%A7%E5%88%86%E6%9E%90" className="btn btn-tactical btn-sm">
              刷相关水面线真题 <ArrowRight size={14} />
            </Link>
          </div>
        </div>
      )}

      {activeLab === 'curved-gate' && (
        <div className="lab-grid">
          <div className="lab-canvas-card">
            <div className="lab-canvas-head">
              <span className="hud-code">HYDROSTATICS // CURVED SURFACE PRESSURE PRISM</span>
              <span className={`lab-curve-badge ${gateStats.isVirtual ? 'warn' : ''}`}>
                {gateStats.isVirtual ? '虚压力体 · Pz 向上' : '实压力体 · Pz 向下'}
              </span>
            </div>
            <svg viewBox="0 0 600 260" className="lab-svg" role="img" aria-label="曲面静水压力体示意图">
              {/* Water surface */}
              <line x1="60" y1={220 - gateStats.H * 34} x2="430" y2={220 - gateStats.H * 34} stroke="#38d2fc" strokeWidth="2.4" />
              <text x="68" y={212 - gateStats.H * 34} fill="#38d2fc" fontSize="12">
                自由液面 (H = {gateStats.H.toFixed(1)} m)
              </text>

              {/* Pressure Volume Polygon */}
              {gateShape === 'concave' ? (
                <path
                  d={`M 270 ${220 - gateStats.H * 34} L 270 ${220 - gateStats.R * 34} A ${gateStats.R * 34} ${gateStats.R * 34} 0 0 0 ${270 + gateStats.R * 34} 220 L ${270 + gateStats.R * 34} ${220 - gateStats.H * 34} Z`}
                  fill="rgba(34, 199, 242, 0.30)"
                  stroke="#22c7f2"
                  strokeWidth="1.5"
                />
              ) : (
                <path
                  d={`M 270 ${220 - gateStats.H * 34} L 270 ${220 - gateStats.R * 34} A ${gateStats.R * 34} ${gateStats.R * 34} 0 0 1 ${270 + gateStats.R * 34} 220 L ${270 + gateStats.R * 34} ${220 - gateStats.H * 34} Z`}
                  fill="rgba(239, 68, 68, 0.24)"
                  stroke="#ef4444"
                  strokeDasharray="5 4"
                  strokeWidth="1.8"
                />
              )}

              {/* Curved Quarter Arc Gate */}
              <path
                d={
                  gateShape === 'concave'
                    ? `M 270 ${220 - gateStats.R * 34} A ${gateStats.R * 34} ${gateStats.R * 34} 0 0 0 ${270 + gateStats.R * 34} 220`
                    : `M 270 ${220 - gateStats.R * 34} A ${gateStats.R * 34} ${gateStats.R * 34} 0 0 1 ${270 + gateStats.R * 34} 220`
                }
                fill="none"
                stroke="#f59e0b"
                strokeWidth="4.2"
              />

              {/* Px & Pz Arrows */}
              <line x1="210" y1={220 - (gateStats.R * 34) / 2} x2="264" y2={220 - (gateStats.R * 34) / 2} stroke="#38d2fc" strokeWidth="2.4" />
              <text x="150" y={224 - (gateStats.R * 34) / 2} fill="#38d2fc" fontSize="12" fontWeight="700">
                Px →
              </text>
              <text x={270 + (gateStats.R * 34) / 2 - 20} y={220 - (gateStats.H * 34) / 2} fill={gateStats.isVirtual ? '#f87171' : '#38d2fc'} fontSize="13" fontWeight="700">
                {gateStats.isVirtual ? 'Pz ↑ (虚)' : 'Pz ↓ (实)'}
              </text>

              {/* Ground */}
              <line x1="40" y1="220" x2="540" y2="220" stroke="currentColor" strokeWidth="2" opacity="0.6" />
            </svg>
          </div>

          <div className="lab-controls-card">
            <div className="lab-control-group">
              <label>1. 曲面相对水体凹凸形态</label>
              <div className="seg-group">
                <button
                  type="button"
                  className={`seg-btn ${gateShape === 'concave' ? 'active' : ''}`}
                  onClick={() => setGateShape('concave')}
                >
                  受压面在凹侧（实压力体）
                </button>
                <button
                  type="button"
                  className={`seg-btn ${gateShape === 'convex' ? 'active' : ''}`}
                  onClick={() => setGateShape('convex')}
                >
                  受压面在凸侧（虚压力体）
                </button>
              </div>
            </div>

            <div className="lab-control-group">
              <label>
                2. 上游水深 <code>H = {gateStats.H.toFixed(1)} m</code>
              </label>
              <input
                type="range"
                min={2.0}
                max={5.2}
                step={0.1}
                value={waterDepth}
                onChange={(e) => setWaterDepth(Number(e.target.value))}
              />
            </div>

            <div className="lab-control-group">
              <label>
                3. 圆弧半径 <code>R = {gateRadius.toFixed(1)} m</code>
              </label>
              <input
                type="range"
                min={1.2}
                max={3.0}
                step={0.1}
                value={gateRadius}
                onChange={(e) => setGateRadius(Number(e.target.value))}
              />
            </div>

            <div className="lab-readout-grid">
              <div className="lab-stat">
                <span>水平分力 Px</span>
                <strong>{gateStats.px} kN/m</strong>
              </div>
              <div className="lab-stat">
                <span>铅垂分力 Pz</span>
                <strong>{gateStats.pz} kN/m ({gateStats.isVirtual ? '↑' : '↓'})</strong>
              </div>
              <div className="lab-stat">
                <span>总压力 P / 倾角</span>
                <strong>{gateStats.pTotal} kN/m · {gateStats.angleDeg}°</strong>
              </div>
            </div>

            <Link to="/practice?chapter=2" className="btn btn-tactical btn-sm">
              去刷第 2 章静水力学真题 <ArrowRight size={14} />
            </Link>
          </div>
        </div>
      )}

      {activeLab === 'pipe-hgl' && (
        <div className="lab-grid">
          <div className="lab-canvas-card">
            <div className="lab-canvas-head">
              <span className="hud-code">PIPE FLOW // TEL (H) & HGL (Hp) VISUALIZER</span>
              <span className={`lab-curve-badge ${pipeStats.hasVacuum ? 'warn' : ''}`}>
                {pipeStats.hasVacuum ? '出现真空负压区！' : '全管段正压运行'}
              </span>
            </div>
            <svg viewBox="0 0 600 260" className="lab-svg" role="img" aria-label="管路总水头线与测压管水头线示意图">
              {/* Reservoir */}
              <rect x="30" y={mapPipeY(pipeStats.hRes)} width="70" height={240 - mapPipeY(pipeStats.hRes)} fill="rgba(34, 199, 242, 0.22)" stroke="#38d2fc" strokeWidth="1.5" />

              {/* Pipe Body */}
              <rect x="100" y={pipeAxisPx - 16} width="150" height="32" fill="rgba(148, 163, 184, 0.22)" stroke="currentColor" strokeWidth="1.6" />
              <rect
                x="250"
                y={pipeAxisPx - 16 * throatRatio}
                width="140"
                height={32 * throatRatio}
                fill={pipeStats.hasVacuum ? 'rgba(239, 68, 68, 0.26)' : 'rgba(148, 163, 184, 0.22)'}
                stroke={pipeStats.hasVacuum ? '#ef4444' : 'currentColor'}
                strokeWidth="1.6"
              />
              <rect x="390" y={pipeAxisPx - 16} width="170" height="32" fill="rgba(148, 163, 184, 0.22)" stroke="currentColor" strokeWidth="1.6" />
              {/* Valve marker */}
              <line x1="455" y1={pipeAxisPx - 24} x2="455" y2={pipeAxisPx + 24} stroke="#f59e0b" strokeWidth="3" />
              <text x="442" y={pipeAxisPx + 38} fill="#f59e0b" fontSize="11">
                阀门 ζ
              </text>

              {/* Pipe Axis */}
              <line x1="100" y1={pipeAxisPx} x2="560" y2={pipeAxisPx} stroke="currentColor" strokeDasharray="4 4" opacity="0.4" />

              {/* TEL */}
              <polyline
                points={`100,${mapPipeY(pipeStats.hRes)} 250,${mapPipeY(pipeStats.tel1)} 390,${mapPipeY(pipeStats.tel2)} 455,${mapPipeY(pipeStats.tel2 - 0.12)} 465,${mapPipeY(pipeStats.tel3)} 560,${mapPipeY(pipeStats.tel3 - 0.25)}`}
                fill="none"
                stroke="#f59e0b"
                strokeWidth="2.6"
              />
              <text x="112" y={mapPipeY(pipeStats.hRes) - 8} fill="#f59e0b" fontSize="11" fontWeight="700">
                总水头线 H (单调下降)
              </text>

              {/* HGL */}
              <polyline
                points={`100,${mapPipeY(pipeStats.hgl1)} 250,${mapPipeY(pipeStats.hgl1 - 0.15)} 258,${mapPipeY(pipeStats.hgl2)} 390,${mapPipeY(pipeStats.hgl2 - 0.15)} 400,${mapPipeY(pipeStats.hgl2 + (pipeStats.hv2 - pipeStats.hv1) * 0.72)} 455,${mapPipeY(pipeStats.hgl2 + (pipeStats.hv2 - pipeStats.hv1) * 0.68)} 465,${mapPipeY(pipeStats.hgl3)} 560,${mapPipeY(pipeStats.hgl3 - 0.25)}`}
                fill="none"
                stroke="#38d2fc"
                strokeWidth="2.6"
              />
              <text x="255" y={Math.min(pipeAxisPx - 14, mapPipeY(pipeStats.hgl2) - 8)} fill="#38d2fc" fontSize="11" fontWeight="700">
                测压管水头线 Hp (缩管急降·扩管回升)
              </text>
            </svg>
          </div>

          <div className="lab-controls-card">
            <div className="lab-control-group">
              <label>
                1. 管路流量 <code>Q = {flowRate} L/s</code>
              </label>
              <input
                type="range"
                min={25}
                max={120}
                step={5}
                value={flowRate}
                onChange={(e) => setFlowRate(Number(e.target.value))}
              />
            </div>

            <div className="lab-control-group">
              <label>
                2. 喉部管径比 <code>d₂ / d₁ = {throatRatio.toFixed(2)}</code>
              </label>
              <input
                type="range"
                min={0.42}
                max={0.95}
                step={0.03}
                value={throatRatio}
                onChange={(e) => setThroatRatio(Number(e.target.value))}
              />
            </div>

            <div className="lab-control-group">
              <label>
                3. 阀门局部阻力系数 <code>ζ = {valveZeta.toFixed(1)}</code>
              </label>
              <input
                type="range"
                min={0.5}
                max={8.0}
                step={0.5}
                value={valveZeta}
                onChange={(e) => setValveZeta(Number(e.target.value))}
              />
            </div>

            <div className="lab-readout-grid">
              <div className="lab-stat">
                <span>流速水头差</span>
                <strong>Δ(v²/2g) = {(pipeStats.hv2 - pipeStats.hv1).toFixed(2)} m</strong>
              </div>
              <div className="lab-stat">
                <span>缩管流速 v₂</span>
                <strong>{pipeStats.v2} m/s</strong>
              </div>
              <div className="lab-stat">
                <span>压力状态</span>
                <strong>{pipeStats.hasVacuum ? '喉部低于管轴 → 负压' : '测压管水头 > 0'}</strong>
              </div>
            </div>

            <Link to="/practice?chapter=4" className="btn btn-tactical btn-sm">
              去刷管流与水头线真题 <ArrowRight size={14} />
            </Link>
          </div>
        </div>
      )}
    </div>
  );
};

export default HydraulicsLab;
