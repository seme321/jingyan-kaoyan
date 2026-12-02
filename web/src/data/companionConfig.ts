import type { CardRarity, CardVariant, CodexCharacter, StageFrameId } from '../types';

export const CHECKIN_REWARDS = [20, 20, 50, 20, 20, 30, 100] as const;

export interface MissionDef {
  id: string;
  title: string;
  desc: string;
  target: number;
  rewardFish: number;
  link?: string;
  linkLabel?: string;
}

export const DAILY_MISSIONS: MissionDef[] = [
  {
    id: 'daily_practice_5',
    title: '热身开刷',
    desc: '今日完成 5 道不重复真题作答',
    target: 5,
    rewardFish: 30,
    link: '/practice',
    linkLabel: '去刷题',
  },
  {
    id: 'daily_master_or_big',
    title: '深度攻克',
    desc: '今日掌握 3 道题 或 完成 1 道计算/推导大题',
    target: 1,
    rewardFish: 40,
    link: '/practice?type=calc',
    linkLabel: '练大题',
  },
  {
    id: 'daily_wrong_or_note',
    title: '错题清剿',
    desc: '今日斩除 2 道错题 或 写下 1 条真题笔记（≥8字）',
    target: 1,
    rewardFish: 35,
    link: '/wrong-book',
    linkLabel: '清错题',
  },
  {
    id: 'daily_formula_5',
    title: '公式抽背',
    desc: '在公式手册 3D 闪卡模式下翻面核对 5 组公式',
    target: 5,
    rewardFish: 25,
    link: '/formulas',
    linkLabel: '背公式',
  },
  {
    id: 'daily_all_3',
    title: '每日满勤补给箱',
    desc: '完成上述任意 3 项每日任务即可开启',
    target: 3,
    rewardFish: 50,
  },
];

export const WEEKLY_MISSIONS: MissionDef[] = [
  {
    id: 'weekly_practice_40',
    title: '周度题海巡航',
    desc: '本周累计完成 40 道不重复真题作答',
    target: 40,
    rewardFish: 120,
    link: '/practice',
    linkLabel: '去刷题',
  },
  {
    id: 'weekly_mock_1',
    title: '全真考场演练',
    desc: '本周完成 1 场 180 分钟全真限时模考并交卷',
    target: 1,
    rewardFish: 180,
    link: '/mock',
    linkLabel: '去模考',
  },
  {
    id: 'weekly_days_5',
    title: '五日勤学打卡',
    desc: '本周累计有 5 天产生刷题或签到学习记录',
    target: 5,
    rewardFish: 150,
  },
];

export interface AchievementDef {
  id: string;
  title: string;
  desc: string;
  category: 'study' | 'mock' | 'codex';
  target: number;
  rewardFish: number;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'ach_first_q',
    title: '初试锋芒',
    desc: '累计完成第 1 道考研真题',
    category: 'study',
    target: 1,
    rewardFish: 40,
  },
  {
    id: 'ach_master_10',
    title: '渐入佳境',
    desc: '全站累计「完全掌握」10 道真题',
    category: 'study',
    target: 10,
    rewardFish: 60,
  },
  {
    id: 'ach_master_50',
    title: '流体力学入门',
    desc: '全站累计「完全掌握」50 道真题',
    category: 'study',
    target: 50,
    rewardFish: 120,
  },
  {
    id: 'ach_master_150',
    title: '半壁江山',
    desc: '全站累计「完全掌握」150 道真题',
    category: 'study',
    target: 150,
    rewardFish: 200,
  },
  {
    id: 'ach_master_300',
    title: '题海宗师',
    desc: '全站累计「完全掌握」300 道真题',
    category: 'study',
    target: 300,
    rewardFish: 300,
  },
  {
    id: 'ach_first_mock',
    title: '全真初体验',
    desc: '完成第 1 场 180 分钟全真模拟考试',
    category: 'mock',
    target: 1,
    rewardFish: 120,
  },
  {
    id: 'ach_mock_3',
    title: '身经百战',
    desc: '累计完成 3 场全真模拟考试',
    category: 'mock',
    target: 3,
    rewardFish: 200,
  },
  {
    id: 'ach_codex_5',
    title: '初遇搭档',
    desc: '累计解锁 5 张图鉴卡片（不含 SP 初始卡）',
    category: 'codex',
    target: 5,
    rewardFish: 80,
  },
  {
    id: 'ach_codex_14',
    title: '星港齐聚',
    desc: '累计解锁 14 张图鉴卡片',
    category: 'codex',
    target: 14,
    rewardFish: 180,
  },
  {
    id: 'ach_codex_30',
    title: '跨形态收藏家',
    desc: '累计解锁 30 张图鉴卡片',
    category: 'codex',
    target: 30,
    rewardFish: 260,
  },
  {
    id: 'ach_codex_42',
    title: '全图鉴制霸',
    desc: '集齐全部 14 位角色 × 3 种形态（42/42）',
    category: 'codex',
    target: 42,
    rewardFish: 500,
  },
];

export type PackId = 'starter' | 'deluxe' | 'variant';

export interface PackDef {
  id: PackId;
  name: string;
  subtitle: string;
  costFish: number;
  cardCount: number;
  badge: string;
  guaranteeLabel: string;
  ratesLabel: string;
}

export const PACK_DEFS: PackDef[] = [
  {
    id: 'starter',
    name: '深海入门卡包',
    subtitle: '3 连寻访 · 每日日常即可轻松开包',
    costFish: 80,
    cardCount: 3,
    badge: 'STANDARD SUPPLY',
    guaranteeLabel: '保底 ≥ 1 张 SR 或 SSR',
    ratesLabel: 'R 60% / SR 32% / SSR 8%（10抽必出SSR）',
  },
  {
    id: 'deluxe',
    name: '星港典藏卡包',
    subtitle: '5 连寻访 · 直出标准版完整立绘',
    costFish: 200,
    cardCount: 5,
    badge: 'PREMIUM CRATE',
    guaranteeLabel: '保底 ≥ 1 张 SSR 标准版',
    ratesLabel: 'R 35% / SR 45% / SSR 20%（未收录高权重）',
  },
  {
    id: 'variant',
    name: '形态定向卡包',
    subtitle: '3 连定向 UP · 精准补全指定体型图鉴',
    costFish: 150,
    cardCount: 3,
    badge: 'TARGETED UP',
    guaranteeLabel: '可自选 Q版 / 中间体型 / 标准版 专场',
    ratesLabel: '所选形态概率大幅提升，含未收录权重倾斜',
  },
];

export const VARIANT_LABELS: Record<CardVariant, string> = {
  chibi: 'Q版 · R',
  medium: '中间体型版 · SR',
  standard: '标准版 · SSR',
};

export const VARIANT_RARITY: Record<CardVariant, 'R' | 'SR' | 'SSR'> = {
  chibi: 'R',
  medium: 'SR',
  standard: 'SSR',
};

export const SELECTOR_COST_FISH = 450;
export const SELECTOR_COST_VOUCHERS = 15;

export const DUPLICATE_REFUND: Record<
  'R' | 'SR' | 'SSR',
  { fish: number; bond: number; vouchers: number }
> = {
  R: { fish: 20, bond: 20, vouchers: 1 },
  SR: { fish: 45, bond: 40, vouchers: 2 },
  SSR: { fish: 100, bond: 80, vouchers: 3 },
};

export interface GiftItemDef {
  id: string;
  name: string;
  costFish: number;
  bondGain: number;
  desc: string;
}

export const GIFT_ITEMS: GiftItemDef[] = [
  {
    id: 'dried_fish',
    name: '烤小鱼干',
    costFish: 30,
    bondGain: 35,
    desc: '酥脆解馋的陪读零嘴，适合日常培养默契',
  },
  {
    id: 'study_tea',
    name: '书房热茶',
    costFish: 50,
    bondGain: 65,
    desc: '温热提神的熬夜刷题伴侣，大幅增加信赖度',
  },
  {
    id: 'blueprint_note',
    name: '蓝图手账本',
    costFish: 80,
    bondGain: 115,
    desc: 'PRTS 制式笔记本，记录并肩攻克真题的时光',
  },
];

export const BOND_LEVEL_THRESHOLDS = [0, 40, 100, 180, 280, 400, 550, 730, 950, 1200] as const;

export const BOND_PERKS: Array<{ level: number; label: string }> = [
  { level: 2, label: '解锁全套专属考研陪读语录' },
  { level: 4, label: '刷题判题气泡激活「默契连携」专属微光' },
  { level: 6, label: '主页展台解锁信赖流光徽章' },
  { level: 10, label: '满绊「上岸誓约」金色纪念印记' },
];

export function getBondLevelInfo(xp: number): {
  level: number;
  xp: number;
  currentFloor: number;
  nextFloor: number | null;
  progressPct: number;
} {
  let level = 1;
  for (let i = 0; i < BOND_LEVEL_THRESHOLDS.length; i++) {
    if (xp >= BOND_LEVEL_THRESHOLDS[i]) {
      level = i + 1;
    }
  }
  const currentFloor = BOND_LEVEL_THRESHOLDS[level - 1] ?? 0;
  const nextFloor =
    level < BOND_LEVEL_THRESHOLDS.length ? BOND_LEVEL_THRESHOLDS[level] : null;
  const progressPct =
    nextFloor === null
      ? 100
      : Math.min(100, Math.max(0, Math.round(((xp - currentFloor) / (nextFloor - currentFloor)) * 100)));
  return { level, xp, currentFloor, nextFloor, progressPct };
}

export interface StageFrameDef {
  id: StageFrameId;
  name: string;
  costFish: number;
  desc: string;
}

export const STAGE_FRAMES: StageFrameDef[] = [
  {
    id: 'default',
    name: 'PRTS 标准战术框',
    costFish: 0,
    desc: '默认深海工程终端双色角标边框',
  },
  {
    id: 'abyssal',
    name: '深海流线波纹',
    costFish: 120,
    desc: '青蓝水力学流线扫描与深海柔光边栏',
  },
  {
    id: 'starlight',
    name: '星港观测矩阵',
    costFish: 160,
    desc: '星芒紫青双色角标与点阵观测光晕',
  },
  {
    id: 'hazard',
    name: '罗德岛警戒条纹',
    costFish: 180,
    desc: '工业黄黑警戒带与高能作战台边框',
  },
];

export const RARITY_ORDER: Record<CardRarity, number> = {
  SP: 4,
  SSR: 3,
  SR: 2,
  R: 1,
};

/* ============================================================================
   COLLECTOR LEVEL SYSTEM (Inspired by 100bcards.com progressive drop-rate growth)
   ============================================================================ */
export const COLLECTOR_LEVEL_THRESHOLDS = [
  0, 30, 75, 135, 210, 300, 410, 540, 690, 860, 1060, 1290, 1550, 1850, 2200,
] as const;

export const COLLECTOR_TITLES = [
  '见习收集者',
  '档案整理员',
  '深海寻访员',
  '星港记录官',
  '全息鉴赏家',
  '流光收藏家',
  '典藏策展人',
  '蓝图守护者',
  '星海领航员',
  '传说卡册师',
  '白金鉴卡师',
  '秘银编纂者',
  '棱镜大师',
  '星环观测宗师',
  '千亿星海典藏家',
] as const;

export interface CollectorLevelInfo {
  level: number;
  maxLevel: number;
  title: string;
  xp: number;
  currentFloor: number;
  nextFloor: number | null;
  progressPct: number;
  ssrBonusPct: number;
  srBonusPct: number;
}

export function getCollectorLevelInfo(xp: number): CollectorLevelInfo {
  const safeXp = Math.max(0, Math.floor(xp));
  let level = 1;
  for (let i = 0; i < COLLECTOR_LEVEL_THRESHOLDS.length; i++) {
    if (safeXp >= COLLECTOR_LEVEL_THRESHOLDS[i]) {
      level = i + 1;
    }
  }
  const maxLevel = COLLECTOR_LEVEL_THRESHOLDS.length;
  const currentFloor = COLLECTOR_LEVEL_THRESHOLDS[level - 1] ?? 0;
  const nextFloor = level < maxLevel ? COLLECTOR_LEVEL_THRESHOLDS[level] : null;
  const progressPct =
    nextFloor === null
      ? 100
      : Math.min(100, Math.max(0, Math.round(((safeXp - currentFloor) / (nextFloor - currentFloor)) * 100)));
  const ssrBonusPct = Number(((level - 1) * 0.6).toFixed(1));
  const srBonusPct = Number(((level - 1) * 0.8).toFixed(1));
  return {
    level,
    maxLevel,
    title: COLLECTOR_TITLES[level - 1] ?? COLLECTOR_TITLES[COLLECTOR_TITLES.length - 1],
    xp: safeXp,
    currentFloor,
    nextFloor,
    progressPct,
    ssrBonusPct,
    srBonusPct,
  };
}

/* ============================================================================
   BOOSTER PACK SKINS & ROTATING SHELF (30-Min Cycle + Free Sample Pack)
   ============================================================================ */
export type BoosterPackSkin = 'starter' | 'deluxe' | 'variant' | 'free' | 'crimson' | 'aurora';

export interface RotatingShelfOffer {
  slotKey: string;
  offerId: string;
  title: string;
  subtitle: string;
  badge: string;
  skin: BoosterPackSkin;
  packId: PackId;
  targetVariant?: CardVariant;
  cardCount: number;
  costFish: number;
  originalCostFish?: number;
  isFree?: boolean;
  featuredCharIds?: string[];
  accentColor: string;
}

export interface RotatingShelfState {
  windowId: number;
  nextResetAt: number;
  offers: RotatingShelfOffer[];
}

const SHELF_WINDOW_MS = 30 * 60 * 1000; // 30 minutes per shelf refresh

const ROTATING_THEMED_POOL: Array<Omit<RotatingShelfOffer, 'slotKey'>> = [
  {
    offerId: 'logic_duel',
    title: '推导双核特选包',
    subtitle: '高权重聚焦逻辑严谨系陪读搭档（含保底 SR+）',
    badge: '限时 85 折',
    skin: 'crimson',
    packId: 'starter',
    cardCount: 3,
    costFish: 68,
    originalCostFish: 80,
    featuredCharIds: ['deepseek', 'claude', 'gemini', 'chatgpt'],
    accentColor: '#f43f5e',
  },
  {
    offerId: 'aurora_elite',
    title: '星环典藏特惠包',
    subtitle: '5 连必出标准 SSR · 限时折扣直省 30 小鱼干',
    badge: '超值 85 折',
    skin: 'deluxe',
    packId: 'deluxe',
    cardCount: 5,
    costFish: 170,
    originalCostFish: 200,
    accentColor: '#f4c430',
  },
  {
    offerId: 'aurora_prism',
    title: '虹彩极光灵感包',
    subtitle: '3 连高概率标准版 UP · 易出未收录搭档',
    badge: '高爆 UP',
    skin: 'aurora',
    packId: 'variant',
    targetVariant: 'standard',
    cardCount: 3,
    costFish: 128,
    originalCostFish: 150,
    featuredCharIds: ['kimi', 'qwen', 'doubao', 'minimax', 'grok'],
    accentColor: '#22d3ee',
  },
  {
    offerId: 'chibi_festival',
    title: 'Q版萌系轻享包',
    subtitle: '3 连必出 Q 版萌系搭档 · 附赠额外 1 枚寻访凭证',
    badge: '萌系专场',
    skin: 'variant',
    packId: 'variant',
    targetVariant: 'chibi',
    cardCount: 3,
    costFish: 110,
    originalCostFish: 150,
    accentColor: '#a78bfa',
  },
  {
    offerId: 'night_owl',
    title: '深夜刷题护航包',
    subtitle: '3 连快速补给 · 聚焦长文本与夜间陪读人气角色',
    badge: '夜航补给',
    skin: 'starter',
    packId: 'starter',
    cardCount: 3,
    costFish: 65,
    originalCostFish: 80,
    featuredCharIds: ['kimi', 'deepseek', 'claude', 'glm', 'wenxin'],
    accentColor: '#38d2fc',
  },
];

export function getRotatingShelfState(nowMs = Date.now()): RotatingShelfState {
  const windowId = Math.floor(nowMs / SHELF_WINDOW_MS);
  const nextResetAt = (windowId + 1) * SHELF_WINDOW_MS;

  // Slot 0: Always offer 1 FREE tactile single-pull sample pack per refresh cycle!
  const freeOffer: RotatingShelfOffer = {
    slotKey: `shelf:${windowId}:free_sample`,
    offerId: 'free_sample',
    title: '星港免费体验包',
    subtitle: '每期免费领 1 包单抽 · 亲手撕开金属箔封口体验',
    badge: 'FREE · 限领 1 次',
    skin: 'free',
    packId: 'starter',
    cardCount: 1,
    costFish: 0,
    originalCostFish: 30,
    isFree: true,
    accentColor: '#10b981',
  };

  // Pick 2 distinct themed packs deterministically for this time window
  const idxA = windowId % ROTATING_THEMED_POOL.length;
  const idxB = (windowId * 2 + 2) % ROTATING_THEMED_POOL.length;
  const safeIdxB = idxB === idxA ? (idxA + 1) % ROTATING_THEMED_POOL.length : idxB;
  const offerA = ROTATING_THEMED_POOL[idxA];
  const offerB = ROTATING_THEMED_POOL[safeIdxB];

  return {
    windowId,
    nextResetAt,
    offers: [
      freeOffer,
      { ...offerA, slotKey: `shelf:${windowId}:${offerA.offerId}` },
      { ...offerB, slotKey: `shelf:${windowId}:${offerB.offerId}` },
    ],
  };
}

/* ============================================================================
   CHARACTER 6-AXIS STUDY RADAR STATS & TIERED TALENTS (100bcards-inspired)
   ============================================================================ */
export type StudyStatKey = 'derivation' | 'memory' | 'focus' | 'insight' | 'affinity' | 'luck';
export type StatTier = 'R' | 'SR' | 'SSR' | 'UR';

export interface StudyStatAxis {
  key: StudyStatKey;
  label: string;
  desc: string;
  base: number;
  rarityBonus: number;
  bondBonus: number;
  value: number;
  tier: StatTier;
}

export interface CharacterStudyStatsProfile {
  axes: StudyStatAxis[];
  totalScore: number;
  hasUrBreakthrough: boolean;
}

export const STUDY_STAT_META: Array<{ key: StudyStatKey; label: string; desc: string }> = [
  { key: 'derivation', label: '推导', desc: '伯努利与动量方程一步步推演的严谨度' },
  { key: 'memory', label: '记忆', desc: '概念辨析、经验公式与常数的精准速记' },
  { key: 'focus', label: '定力', desc: '180 分钟模考与深夜长战线的专注抗压' },
  { key: 'insight', label: '灵感', desc: '压轴大题切入点与多解构思的敏锐直觉' },
  { key: 'affinity', label: '亲和', desc: '卡壳时的情绪托举与并肩备考陪伴感' },
  { key: 'luck', label: '运势', desc: '考场避坑直觉与抽卡欧气幸运值' },
];

// Base 6-axis stat templates [derivation, memory, focus, insight, affinity, luck]
const SIGNATURE_BASE_STATS: Record<string, [number, number, number, number, number, number]> = {
  dafeyu: [76, 79, 82, 77, 89, 86],
  'sp:dafeyu': [76, 79, 82, 77, 89, 86],
  'sp:gemini': [87, 86, 84, 88, 80, 82],
  chatgpt: [80, 82, 78, 86, 85, 79],
  claude: [84, 83, 86, 85, 84, 76],
  deepseek: [90, 82, 85, 86, 74, 78],
  gemini: [85, 86, 81, 88, 79, 81],
  kimi: [78, 90, 88, 79, 81, 77],
  qwen: [82, 85, 83, 81, 82, 79],
  grok: [79, 75, 76, 87, 73, 90],
  glm: [84, 83, 85, 80, 77, 76],
  minimax: [76, 80, 77, 85, 86, 82],
  doubao: [75, 81, 79, 80, 89, 84],
  wenxin: [79, 86, 82, 78, 81, 78],
  hunyuan: [80, 81, 83, 82, 79, 81],
  spark: [81, 82, 84, 79, 80, 78],
  baichuan: [78, 84, 81, 80, 83, 79],
};

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function getBaseStatTuple(charId: string): [number, number, number, number, number, number] {
  const key = charId.toLowerCase();
  if (SIGNATURE_BASE_STATS[key]) return SIGNATURE_BASE_STATS[key];
  const h = hashSeed(key);
  return [
    72 + ((h >>> 0) % 17),
    72 + ((h >>> 4) % 17),
    72 + ((h >>> 8) % 17),
    72 + ((h >>> 12) % 17),
    72 + ((h >>> 16) % 17),
    72 + ((h >>> 20) % 17),
  ];
}

export function getStatTier(val: number): StatTier {
  if (val >= 95) return 'UR';
  if (val >= 88) return 'SSR';
  if (val >= 80) return 'SR';
  return 'R';
}

export function getCharacterStudyStats(
  charId: string,
  rarity: CardRarity,
  bondLevel: number
): CharacterStudyStatsProfile {
  const baseTuple = getBaseStatTuple(charId);
  const rarityBonus = rarity === 'SP' ? 6 : rarity === 'SSR' ? 5 : rarity === 'SR' ? 3 : 0;
  const bondBonus = Math.min(9, Math.max(0, bondLevel - 1)); // +0 at Lv.1 up to +9 at Lv.10

  const axes: StudyStatAxis[] = STUDY_STAT_META.map((meta, idx) => {
    const base = baseTuple[idx];
    const value = Math.min(108, base + rarityBonus + bondBonus);
    return {
      key: meta.key,
      label: meta.label,
      desc: meta.desc,
      base,
      rarityBonus,
      bondBonus,
      value,
      tier: getStatTier(value),
    };
  });

  const totalScore = axes.reduce((s, a) => s + a.value, 0);
  const hasUrBreakthrough = axes.some((a) => a.tier === 'UR');
  return { axes, totalScore, hasUrBreakthrough };
}

export interface CharacterTalentBadge {
  label: string;
  tier: StatTier;
  desc: string;
}

export function getCharacterTalents(
  char: Pick<CodexCharacter, 'id' | 'tags' | 'motif' | 'personality'>,
  rarity: CardRarity,
  bondLevel: number
): CharacterTalentBadge[] {
  const badges: CharacterTalentBadge[] = [];
  const stats = getCharacterStudyStats(char.id, rarity, bondLevel);
  const topAxis = [...stats.axes].sort((a, b) => b.value - a.value)[0];

  if (topAxis) {
    badges.push({
      label: `${topAxis.label}专精`,
      tier: topAxis.tier,
      desc: `擅长「${topAxis.label}」维度（当前 ${topAxis.value} 分）：${topAxis.desc}`,
    });
  }

  const primaryTags = (char.tags ?? []).slice(0, 2);
  primaryTags.forEach((tag, idx) => {
    const tier: StatTier =
      idx === 0
        ? rarity === 'SSR' || rarity === 'SP'
          ? 'SSR'
          : 'SR'
        : rarity === 'SSR'
          ? 'SR'
          : 'R';
    badges.push({
      label: tag,
      tier,
      desc: char.personality?.[idx] || `角色核心视觉与性格特征：${char.motif || tag}`,
    });
  });

  if (bondLevel >= 10) {
    badges.push({
      label: '上岸誓约',
      tier: 'UR',
      desc: '信赖满级 Lv.10 觉醒誓约棱镜彩箔，全维度属性大幅增幅',
    });
  } else if (bondLevel >= 6) {
    badges.push({
      label: '默契流光',
      tier: 'SSR',
      desc: '信赖 Lv.6 激活流光印记，卡面折射棱镜光效增强',
    });
  } else if (bondLevel >= 2) {
    badges.push({
      label: '并肩研友',
      tier: 'SR',
      desc: '信赖 Lv.2 已解锁全套专属考研陪读提示语录',
    });
  }

  return badges;
}

export function getFallbackCardSerial(cardId: string): string {
  const num = (hashSeed(`serial:${cardId}`) % 89999) + 10000;
  return `JY-814-${num}`;
}

export function mintCardSerial(cardId: string, sequenceHint: number): string {
  const mixed = hashSeed(`${cardId}:${sequenceHint}:${Date.now()}`) % 89999 + 10000;
  return `JY-814-${mixed}`;
}
