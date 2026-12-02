import '../styles/companion.css';
import '../styles/gacha.css';
import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Award,
  CalendarCheck2,
  Check,
  CheckCircle2,
  Clock,
  Crown,
  ExternalLink,
  Fish,
  Frame,
  Gift,
  Heart,
  Info,
  Layers,
  LayoutGrid,
  Lock,
  PackageOpen,
  Search,
  ShoppingBag,
  Sparkles,
  Ticket,
  TrendingUp,
  Trophy,
  UserCheck,
  X,
} from 'lucide-react';
import {
  useCompanion,
  type OpenPackOptions,
  type PackOpenResult,
  type SupplyChestReward,
} from '../context/CompanionContext';
import type { CardVariant, CodexCharacter, StageFrameId } from '../types';
import {
  BOND_PERKS,
  CHECKIN_REWARDS,
  DUPLICATE_REFUND,
  GIFT_ITEMS,
  PACK_DEFS,
  RARITY_ORDER,
  SELECTOR_COST_FISH,
  SELECTOR_COST_VOUCHERS,
  STAGE_FRAMES,
  getBondLevelInfo,
  getRotatingShelfState,
  type PackId,
  type RotatingShelfOffer,
} from '../data/companionConfig';
import { BoosterPack3D } from '../components/BoosterPack3D';
import { CharacterRadarChart } from '../components/CharacterRadarChart';
import { LightConeCard } from '../components/LightConeCard';
import { LevelUpModal, SupplyChestModal } from '../components/LevelUpModal';
import { PackOpeningModal } from '../components/PackOpeningModal';
import { CharacterDetailModal } from '../components/CharacterDetailModal';
import { SelectorTicketModal } from '../components/SelectorTicketModal';
import { playUiTick } from '../utils/gachaAudio';

function formatCountdownMs(ms: number): string {
  const sec = Math.max(0, Math.floor(ms / 1000));
  const mm = String(Math.floor(sec / 60)).padStart(2, '0');
  const ss = String(sec % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

type CompanionTab = 'missions' | 'shop' | 'codex' | 'stage';

export const CompanionPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const rawTab = searchParams.get('tab');
  const activeTab: CompanionTab =
    rawTab === 'shop' || rawTab === 'codex' || rawTab === 'stage' ? rawTab : 'missions';

  const {
    catalog,
    companion,
    effectiveOwnedCards,
    activeMascot,
    dailyMissions,
    weeklyMissions,
    achievements,
    claimableCount,
    unlockedCodexCount,
    totalCodexCharacters,
    totalCodexCards,
    displayCheckInStreak,
    collectorInfo,
    pendingChests,
    favoriteCards,
    claimedShelfKeys,
    levelUpEvent,
    dismissLevelUp,
    dailyCheckIn,
    claimDailyMission,
    claimWeeklyMission,
    claimAchievement,
    claimAllRewards,
    openPack,
    openSupplyChest,
    toggleFavoriteCard,
    getCardSerial,
    redeemSelector,
    giftCharacter,
    equipMascot,
    setApplyGlobally,
    buyFrame,
    equipFrame,
    getBondKey,
  } = useCompanion();

  // Collector rates popover & Supply Chest modal state
  const [ratesInfoOpen, setRatesInfoOpen] = useState(false);
  const [chestReward, setChestReward] = useState<SupplyChestReward | null>(null);
  const [achCategory, setAchCategory] = useState<'all' | 'study' | 'mock' | 'codex'>('all');

  // Rotating market shelf countdown clock (1s tick)
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);
  const shelfState = useMemo(() => getRotatingShelfState(nowMs), [nowMs]);
  const shelfCountdown = formatCountdownMs(shelfState.nextResetAt - nowMs);

  // Shop state
  const [activeBanner, setActiveBanner] = useState<PackId | 'selector'>('deluxe');
  const [showcaseIdx, setShowcaseIdx] = useState(0);
  const [targetVariant, setTargetVariant] = useState<CardVariant>('standard');
  const [lastPackMeta, setLastPackMeta] = useState<{
    packId: PackId;
    variant: CardVariant;
    isShelf?: boolean;
  }>({
    packId: 'starter',
    variant: 'standard',
  });
  const [packResult, setPackResult] = useState<PackOpenResult | null>(null);
  const [shopFeedback, setShopFeedback] = useState<string | null>(null);
  const [selectorOpen, setSelectorOpen] = useState(false);

  // Codex filter & view mode state
  const [codexVariantFilter, setCodexVariantFilter] = useState<'all' | CardVariant>('all');
  const [codexLockFilter, setCodexLockFilter] = useState<'all' | 'unlocked' | 'locked' | 'fav'>('all');
  const [codexViewMode, setCodexViewMode] = useState<'grid' | 'binder'>('grid');
  const [codexQuery, setCodexQuery] = useState('');
  const [detailTarget, setDetailTarget] = useState<{
    char: CodexCharacter;
    variant: CardVariant;
  } | null>(null);

  // Stage quick gift feedback
  const [stageMsg, setStageMsg] = useState<string | null>(null);

  const switchTab = (next: CompanionTab) => {
    setSearchParams({ tab: next }, { replace: true });
  };

  useEffect(() => {
    if (!shopFeedback) return;
    const t = window.setTimeout(() => setShopFeedback(null), 2600);
    return () => window.clearTimeout(t);
  }, [shopFeedback]);

  const handleOpenPack = (
    packId: PackId,
    variantChoice: CardVariant = targetVariant,
    options?: OpenPackOptions
  ) => {
    const res = openPack(packId, variantChoice, options);
    if (!res.ok) {
      setShopFeedback(res.message ?? '兑换失败');
      return;
    }
    if (res.result) {
      setLastPackMeta({ packId, variant: variantChoice, isShelf: Boolean(options?.shelfKey) });
      setPackResult(res.result);
    }
  };

  const handleOpenShelfOffer = (offer: RotatingShelfOffer) => {
    handleOpenPack(offer.packId, offer.targetVariant ?? 'standard', {
      overrideCostFish: offer.costFish,
      overrideCardCount: offer.cardCount,
      customPackName: offer.title,
      skin: offer.skin,
      shelfKey: offer.slotKey,
      featuredCharIds: offer.featuredCharIds,
    });
  };

  const handleOpenChest = () => {
    const res = openSupplyChest();
    if (!res.ok) {
      setShopFeedback(res.message ?? '暂无可开启的补给箱');
      return;
    }
    if (res.reward) {
      setChestReward(res.reward);
    }
  };

  const canOpenLastAgain = useMemo(() => {
    if (lastPackMeta.isShelf) return false;
    const def = PACK_DEFS.find((p) => p.id === lastPackMeta.packId);
    return Boolean(def && companion.fish >= def.costFish);
  }, [companion.fish, lastPackMeta.isShelf, lastPackMeta.packId]);

  const gachaPoolChars = useMemo(() => {
    if (!catalog) return [];
    const pool = catalog.characters.filter(
      (c) => !(c.sourcePackId && c.unlockMode === 'direct')
    );
    return pool.length > 0 ? pool : catalog.characters;
  }, [catalog]);

  const bannerShowcaseChars = useMemo(() => {
    if (gachaPoolChars.length === 0) return [];
    const preferredIds = ['gemini', 'deepseek', 'chatgpt', 'claude', 'kimi', 'qwen'];
    const picked: CodexCharacter[] = [];
    const seen = new Set<string>();
    for (const id of preferredIds) {
      const found = gachaPoolChars.find((c) => c.id === id);
      if (found && !seen.has(found.id)) {
        seen.add(found.id);
        picked.push(found);
      }
    }
    for (const c of gachaPoolChars) {
      if (picked.length >= 6) break;
      if (!seen.has(c.id)) {
        seen.add(c.id);
        picked.push(c);
      }
    }
    return picked;
  }, [gachaPoolChars]);

  const showcaseVariant: CardVariant =
    activeBanner === 'starter'
      ? 'medium'
      : activeBanner === 'variant'
        ? targetVariant
        : 'standard';

  const activeShowcaseChar =
    bannerShowcaseChars.length > 0
      ? bannerShowcaseChars[showcaseIdx % bannerShowcaseChars.length]
      : null;

  const activeShowcaseAsset = activeShowcaseChar
    ? activeShowcaseChar.variants[showcaseVariant]
    : null;

  const activePackDef =
    activeBanner === 'selector'
      ? null
      : PACK_DEFS.find((p) => p.id === activeBanner) ?? PACK_DEFS[1];

  const encounteredCharCount = useMemo(() => {
    if (!catalog) return 0;
    return catalog.characters.filter((c) =>
      (['standard', 'medium', 'chibi'] as CardVariant[]).some(
        (v) => (effectiveOwnedCards[c.variants[v].cardId] ?? 0) > 0
      )
    ).length;
  }, [catalog, effectiveOwnedCards]);

  const codexCards = useMemo(() => {
    if (!catalog) return [];
    const kw = codexQuery.trim().toLowerCase();

    return catalog.characters
      .map((c) => {
        const ownedVariants: CardVariant[] = (['standard', 'medium', 'chibi'] as CardVariant[]).filter(
          (v) => (effectiveOwnedCards[c.variants[v].cardId] ?? 0) > 0
        );
        const equippedVariant = companion.equippedCardId.startsWith(`${c.id}:`)
          ? (companion.equippedCardId.split(':')[1] as CardVariant)
          : null;
        const displayVariant: CardVariant =
          codexVariantFilter !== 'all'
            ? codexVariantFilter
            : equippedVariant && ownedVariants.includes(equippedVariant)
              ? equippedVariant
              : ownedVariants[0] ?? 'standard';
        const asset = c.variants[displayVariant];
        const isUnlocked =
          codexVariantFilter === 'all'
            ? ownedVariants.length > 0
            : (effectiveOwnedCards[asset.cardId] ?? 0) > 0;
        const isFav =
          codexVariantFilter === 'all'
            ? (['standard', 'medium', 'chibi'] as CardVariant[]).some((v) =>
                favoriteCards.includes(c.variants[v].cardId)
              )
            : favoriteCards.includes(asset.cardId);
        return {
          char: c,
          displayVariant,
          asset,
          ownedVariants,
          isUnlocked,
          isFav,
        };
      })
      .filter((item) => {
        if (codexLockFilter === 'unlocked' && !item.isUnlocked) return false;
        if (codexLockFilter === 'locked' && item.isUnlocked) return false;
        if (codexLockFilter === 'fav' && !item.isFav) return false;
        if (!kw) return true;
        const c = item.char;
        return (
          c.name.toLowerCase().includes(kw) ||
          c.subtitle.toLowerCase().includes(kw) ||
          c.visual.toLowerCase().includes(kw) ||
          c.aliases.some((a) => a.toLowerCase().includes(kw)) ||
          c.tags.some((t) => t.toLowerCase().includes(kw))
        );
      });
  }, [
    catalog,
    codexLockFilter,
    codexQuery,
    codexVariantFilter,
    companion.equippedCardId,
    effectiveOwnedCards,
    favoriteCards,
  ]);

  // All unlocked equippable cards for Stage quick switch
  const unlockedRoster = useMemo(() => {
    const items: Array<{
      cardId: string;
      name: string;
      sub: string;
      rarity: 'SP' | 'SSR' | 'SR' | 'R';
      avatar: string;
      color: string;
      bondLevel: number;
    }> = [];

    if (catalog) {
      for (const sp of catalog.spCards) {
        const xp = companion.bonds[getBondKey(sp.id)] ?? 0;
        items.push({
          cardId: sp.id,
          name: sp.name.replace(/（.*?）/, ''),
          sub: sp.id === 'sp:dafeyu' ? '经典四姿态' : sp.sourcePackId ? '工坊特绘' : '协研特绘',
          rarity: 'SP',
          avatar: sp.avatar,
          color: sp.color,
          bondLevel: getBondLevelInfo(xp).level,
        });
      }
      for (const c of catalog.characters) {
        for (const v of ['standard', 'medium', 'chibi'] as CardVariant[]) {
          const asset = c.variants[v];
          if ((effectiveOwnedCards[asset.cardId] ?? 0) > 0) {
            const xp = companion.bonds[c.id] ?? 0;
            items.push({
              cardId: asset.cardId,
              name: c.name,
              sub: asset.label,
              rarity: asset.rarity,
              avatar: asset.avatar,
              color: c.color,
              bondLevel: getBondLevelInfo(xp).level,
            });
          }
        }
      }
    }
    return items.sort((a, b) => RARITY_ORDER[b.rarity] - RARITY_ORDER[a.rarity]);
  }, [catalog, companion.bonds, effectiveOwnedCards, getBondKey]);

  const activeBondInfo = getBondLevelInfo(activeMascot.bondXp);
  const nextCheckInDayIdx = companion.daily.checkedIn
    ? Math.max(0, (displayCheckInStreak - 1) % 7)
    : displayCheckInStreak % 7;

  return (
    <div className="page-container">
      {/* Top Companion Command Header */}
      <section className="page-header-card companion-hud-header">
        <div className="companion-hud-top">
          <div className="companion-active-mini">
            <img
              src={activeMascot.avatar}
              alt={activeMascot.name}
              className="companion-mini-avatar"
              style={{ borderColor: activeMascot.color }}
            />
            <div>
              <div className="page-kicker">SUPPLY & OPERATOR HUB // 养成与补给中心</div>
              <h1 className="page-title">
                <Fish size={22} className="text-yellow" /> 补给站 · 角色图鉴与看板娘养成
              </h1>
              <p className="page-desc">
                当前看板娘：<strong>{activeMascot.name}</strong>（{activeMascot.rarity} ·{' '}
                {activeMascot.variantLabel} · 信赖 Lv.{activeMascot.bondLevel}）｜
                刷题赚取小鱼干，开启卡包收集全部 42 张角色图鉴并随时替换看板娘
              </p>
            </div>
          </div>

          <div className="companion-currency-strip">
            <div className="currency-pill fish">
              <Fish size={16} />
              <div>
                <span>小鱼干</span>
                <strong>{companion.fish}</strong>
              </div>
            </div>
            <div className="currency-pill voucher">
              <Ticket size={16} />
              <div>
                <span>寻访凭证</span>
                <strong>{companion.vouchers}</strong>
              </div>
            </div>
            <div className="currency-pill codex">
              <Layers size={16} />
              <div>
                <span>图鉴进度</span>
                <strong>{unlockedCodexCount} / {totalCodexCards}</strong>
              </div>
            </div>
            <button
              type="button"
              className={`currency-pill chest-btn ${pendingChests > 0 ? 'has-chests' : ''}`}
              onClick={handleOpenChest}
              title={
                pendingChests > 0
                  ? `点击开启惊喜补给箱（剩余 ${pendingChests} 个）`
                  : '每开满 3 包或收藏家升级可获赠惊喜补给箱'
              }
            >
              <Gift size={16} />
              <div>
                <span>惊喜补给箱</span>
                <strong>{pendingChests}</strong>
              </div>
              {pendingChests > 0 && <span className="chest-pulse-dot">{pendingChests}</span>}
            </button>
          </div>
        </div>

        {/* Collector Rank Segmented XP Bar & Live Luck Bonus Strip (100bcards-inspired) */}
        <div className="collector-rank-strip">
          <div className="collector-rank-left">
            <span className="collector-lv-badge">
              <Award size={13} /> Lv.{collectorInfo.level}
            </span>
            <strong className="collector-title">{collectorInfo.title}</strong>
            <div
              className="collector-xp-segments"
              aria-label={`收藏家经验进度 ${collectorInfo.progressPct}%`}
            >
              {Array.from({ length: 10 }).map((_, idx) => {
                const filled = collectorInfo.progressPct >= (idx + 1) * 10;
                const partial =
                  !filled && collectorInfo.progressPct > idx * 10;
                return (
                  <span
                    key={idx}
                    className={`collector-seg ${filled ? 'filled' : partial ? 'partial' : ''}`}
                  />
                );
              })}
            </div>
            <span className="collector-xp-text">
              {collectorInfo.nextFloor !== null
                ? `${collectorInfo.xp} / ${collectorInfo.nextFloor} XP`
                : `${collectorInfo.xp} XP (MAX)`}
            </span>
          </div>

          <div className="collector-rank-right">
            <span className="collector-luck-pill">
              <TrendingUp size={12} />
              SSR 爆率增益 <strong>+{collectorInfo.ssrBonusPct}%</strong>
            </span>
            <button
              type="button"
              className={`collector-info-btn ${ratesInfoOpen ? 'active' : ''}`}
              onClick={() => setRatesInfoOpen((v) => !v)}
              aria-expanded={ratesInfoOpen}
              title="查看收藏家等级成长与实时爆率说明"
            >
              <Info size={13} /> 概率与成长
            </button>
          </div>
        </div>

        {ratesInfoOpen && (
          <div className="collector-rates-drawer">
            <div className="collector-rates-head">
              <span className="hud-code">COLLECTOR PROTOCOL // 等级幸运增益与补给箱机制</span>
              <button
                type="button"
                className="radar-pop-close"
                onClick={() => setRatesInfoOpen(false)}
                aria-label="关闭概率说明"
              >
                <X size={14} />
              </button>
            </div>
            <div className="collector-rates-grid">
              <div>
                <strong>经验获取</strong>
                <p>每抽 1 张卡 +8 XP，每解锁 1 张新档案额外 +12 XP，开启补给箱 +14~25 XP。</p>
              </div>
              <div>
                <strong>实时概率增益（当前 Lv.{collectorInfo.level}）</strong>
                <p>
                  每升 1 级永久提升 <strong>+0.6% SSR</strong> 与 <strong>+0.8% SR</strong> 权重（满级 Lv.15 享 +8.4% SSR 幸运加成）。
                </p>
              </div>
              <div>
                <strong>惊喜补给箱来源</strong>
                <p>每次收藏家升级赠送 1 个，且每累计拆封 3 包卡额外空投 1 个，开启随机掉落鱼干与凭证！</p>
              </div>
            </div>
          </div>
        )}

        <div className="companion-nav-tabs" role="tablist" aria-label="养成中心模块">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'missions'}
            className={`companion-tab-btn ${activeTab === 'missions' ? 'active' : ''}`}
            onClick={() => switchTab('missions')}
          >
            <CalendarCheck2 size={15} />
            <span>每日任务与成就</span>
            {claimableCount > 0 && <span className="tab-badge">{claimableCount}</span>}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'shop'}
            className={`companion-tab-btn ${activeTab === 'shop' ? 'active' : ''}`}
            onClick={() => switchTab('shop')}
          >
            <ShoppingBag size={15} />
            <span>小鱼干兑换商店</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'codex'}
            className={`companion-tab-btn ${activeTab === 'codex' ? 'active' : ''}`}
            onClick={() => switchTab('codex')}
          >
            <Sparkles size={15} />
            <span>角色图鉴 ({unlockedCodexCount}/{totalCodexCards})</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'stage'}
            className={`companion-tab-btn ${activeTab === 'stage' ? 'active' : ''}`}
            onClick={() => switchTab('stage')}
          >
            <Heart size={15} />
            <span>看板娘委任与养成</span>
          </button>
        </div>
      </section>

      {/* TAB 1: DAILY MISSIONS, CHECKIN & ACHIEVEMENTS */}
      {activeTab === 'missions' && (
        <div className="companion-tab-content">
          {claimableCount > 0 && (
            <div className="claim-all-banner">
              <div>
                <strong>有 {claimableCount} 项补给奖励等待领取</strong>
                <span>一次领取所有已完成的签到、每日/周常任务与成就奖励</span>
              </div>
              <button
                type="button"
                className="btn btn-tactical"
                onClick={() => claimAllRewards()}
              >
                <Sparkles size={15} /> 一键全部领取
              </button>
            </div>
          )}

          {/* 7-Day Check-In Panel */}
          <section className="card-panel">
            <div className="panel-head-flex">
              <div>
                <h2 className="panel-title">
                  <CalendarCheck2 size={18} className="text-yellow" /> 每日研友签到补给（7 日循环）
                </h2>
                <p className="panel-sub-copy">
                  当前连续签到：<strong>{displayCheckInStreak}</strong> 天
                  {displayCheckInStreak === 0 && companion.checkInStreak > 0 && !companion.daily.checkedIn
                    ? '（今日签到开启新一轮 7 日连签）'
                    : ''}
                  {' '}· 今日微掉落额度：
                  <strong>{companion.daily.microDropEarned} / 50</strong> 小鱼干 · 伴学经验：
                  <strong>{companion.daily.bondDropEarned} / 20</strong> EXP
                </p>
              </div>
              <button
                type="button"
                className={`btn ${companion.daily.checkedIn ? 'btn-secondary' : 'btn-tactical'}`}
                disabled={companion.daily.checkedIn}
                onClick={() => dailyCheckIn()}
              >
                {companion.daily.checkedIn ? (
                  <>
                    <Check size={15} /> 今日已签到
                  </>
                ) : (
                  <>
                    <Fish size={15} /> 立即签到 (+{CHECKIN_REWARDS[nextCheckInDayIdx]} 鱼干)
                  </>
                )}
              </button>
            </div>

            <div className="checkin-strip">
              {CHECKIN_REWARDS.map((reward, idx) => {
                const cycleLen = displayCheckInStreak % 7;
                const filledCount =
                  companion.daily.checkedIn && cycleLen === 0 && displayCheckInStreak > 0
                    ? 7
                    : cycleLen;
                const isPast = idx < filledCount;
                const isTodaySlot = !companion.daily.checkedIn && idx === nextCheckInDayIdx;
                return (
                  <div
                    key={idx}
                    className={`checkin-day ${isPast ? 'done' : ''} ${isTodaySlot ? 'ready' : ''} ${
                      idx === 6 || idx === 2 ? 'bonus' : ''
                    }`}
                  >
                    <span className="checkin-day-lbl">DAY {idx + 1}</span>
                    <div className="checkin-val">
                      <Fish size={14} /> +{reward}
                    </div>
                    <span className="checkin-status">
                      {isPast ? '已领' : isTodaySlot ? '可签到' : idx === 6 ? '周大奖' : '待解锁'}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Daily & Weekly Missions */}
          <div className="missions-two-col">
            <section className="card-panel">
              <div className="panel-head-flex">
                <h2 className="panel-title">
                  <Sparkles size={18} className="text-sky" /> 每日备考任务（00:00 重置）
                </h2>
                <span className="hud-code">DAILY // {companion.daily.date}</span>
              </div>

              <div className="missions-stack">
                {dailyMissions.map((m) => {
                  const pct = Math.min(100, Math.round((m.current / m.target) * 100));
                  return (
                    <div key={m.id} className={`mission-row ${m.claimed ? 'claimed' : ''}`}>
                      <div className="mission-info">
                        <div className="mission-title-line">
                          <strong>{m.title}</strong>
                          <span className="mission-reward">
                            <Fish size={12} /> +{m.rewardFish}
                          </span>
                        </div>
                        <p className="mission-desc">{m.desc}</p>
                        <div className="mission-prog-wrap">
                          <div className="progress-bar-track">
                            <div
                              className={`progress-seg ${m.done ? 'mastered' : 'partial'}`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <span className="mission-prog-txt">{m.progressText}</span>
                        </div>
                      </div>

                      <div className="mission-action">
                        {m.claimed ? (
                          <span className="mission-done-chip">
                            <CheckCircle2 size={14} /> 已领取
                          </span>
                        ) : m.done ? (
                          <button
                            type="button"
                            className="btn btn-tactical btn-sm"
                            onClick={() => claimDailyMission(m.id)}
                          >
                            领取 +{m.rewardFish}
                          </button>
                        ) : m.link ? (
                          <Link to={m.link} className="btn btn-secondary btn-sm">
                            {m.linkLabel}
                          </Link>
                        ) : (
                          <span className="hud-code">进行中</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            <section className="card-panel">
              <div className="panel-head-flex">
                <h2 className="panel-title">
                  <Trophy size={18} className="text-yellow" /> 每周挑战（周一 00:00 重置）
                </h2>
                <span className="hud-code">WEEKLY // {companion.weekly.weekKey}</span>
              </div>

              <div className="missions-stack">
                {weeklyMissions.map((m) => {
                  const pct = Math.min(100, Math.round((m.current / m.target) * 100));
                  return (
                    <div key={m.id} className={`mission-row ${m.claimed ? 'claimed' : ''}`}>
                      <div className="mission-info">
                        <div className="mission-title-line">
                          <strong>{m.title}</strong>
                          <span className="mission-reward">
                            <Fish size={12} /> +{m.rewardFish}
                          </span>
                        </div>
                        <p className="mission-desc">{m.desc}</p>
                        <div className="mission-prog-wrap">
                          <div className="progress-bar-track">
                            <div
                              className={`progress-seg ${m.done ? 'mastered' : 'partial'}`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <span className="mission-prog-txt">{m.progressText}</span>
                        </div>
                      </div>

                      <div className="mission-action">
                        {m.claimed ? (
                          <span className="mission-done-chip">
                            <CheckCircle2 size={14} /> 已领取
                          </span>
                        ) : m.done ? (
                          <button
                            type="button"
                            className="btn btn-tactical btn-sm"
                            onClick={() => claimWeeklyMission(m.id)}
                          >
                            领取 +{m.rewardFish}
                          </button>
                        ) : m.link ? (
                          <Link to={m.link} className="btn btn-secondary btn-sm">
                            {m.linkLabel}
                          </Link>
                        ) : (
                          <span className="hud-code">累计中</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>

          {/* One-time Milestones (Trophy Wall with 5-Pip Tier Indicators) */}
          <section className="card-panel">
            <div className="panel-head-flex">
              <div>
                <h2 className="panel-title">
                  <Award size={18} className="text-purple" /> 全站里程碑奖杯墙（跨板块自动累计）
                </h2>
                <p className="panel-sub-copy">
                  历史已做题与模考记录已自动计入，达成阶段里程碑可领取大额小鱼干奖励
                </p>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.55rem' }}>
                <div className="seg-group" role="group" aria-label="奖杯分类筛选">
                  {(
                    [
                      ['all', '全部'],
                      ['study', '刷题'],
                      ['mock', '模考'],
                      ['codex', '收藏'],
                    ] as const
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      className={`seg-btn ${achCategory === key ? 'active' : ''}`}
                      onClick={() => setAchCategory(key)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <span className="hud-code">
                  已达成 {achievements.filter((a) => a.done).length} / {achievements.length}
                </span>
              </div>
            </div>

            <div className="achievements-grid">
              {achievements
                .filter((a) => achCategory === 'all' || a.category === achCategory)
                .map((a) => {
                  const pct = Math.min(100, Math.round((a.current / a.target) * 100));
                  const litPips = Math.floor(pct / 20);
                  return (
                    <div
                      key={a.id}
                      className={`achievement-card ${a.done ? 'done' : ''} ${a.claimed ? 'claimed' : ''}`}
                    >
                      <div className="ach-top">
                        <strong>{a.title}</strong>
                        <span className="mission-reward">
                          <Fish size={12} /> +{a.rewardFish}
                        </span>
                      </div>
                      <p className="ach-desc">{a.desc}</p>
                      <div className="ach-tier-pips" aria-hidden="true">
                        {Array.from({ length: 5 }).map((_, pIdx) => (
                          <span key={pIdx} className={`ach-pip ${pIdx < litPips ? 'lit' : ''}`} />
                        ))}
                      </div>
                      <div className="ach-foot">
                        <div className="ach-bar-box">
                          <div className="progress-bar-track">
                            <div
                              className={`progress-seg ${a.done ? 'mastered' : 'partial'}`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <span>
                            {a.current} / {a.target}
                          </span>
                        </div>
                        {a.claimed ? (
                          <span className="mission-done-chip">已领</span>
                        ) : a.done ? (
                          <button
                            type="button"
                            className="btn btn-tactical btn-sm"
                            onClick={() => claimAchievement(a.id)}
                          >
                            领取
                          </button>
                        ) : (
                          <span className="hud-code">{pct}%</span>
                        )}
                      </div>
                    </div>
                  );
                })}
            </div>
          </section>
        </div>
      )}

      {/* TAB 2: EXCHANGE SHOP & PRTS WARP BANNER HUB */}
      {activeTab === 'shop' && (
        <div className="companion-tab-content">
          {shopFeedback && <div className="feedback-banner err">{shopFeedback}</div>}

          {/* Rotating Market Shelf (100bcards-inspired 30-min countdown + Free Sample Booster Pack!) */}
          <section className="card-panel rotating-shelf-panel">
            <div className="panel-head-flex">
              <div>
                <div className="page-kicker">ROTATING MARKET // 限时轮换货架</div>
                <h2 className="panel-title">
                  <Sparkles size={18} className="text-yellow" /> 星港特惠卡包货架（含每期免费体验包）
                </h2>
              </div>
              <div className="shelf-countdown-pill" title="每 30 分钟自动轮换特惠卡包并刷新免费单抽包领取资格">
                <Clock size={13} />
                <span>货架重置</span>
                <strong>{shelfCountdown}</strong>
              </div>
            </div>

            <div className="rotating-shelf-grid">
              {shelfState.offers.map((offer) => {
                const claimed = claimedShelfKeys.includes(offer.slotKey);
                const affordable = companion.fish >= offer.costFish;
                return (
                  <div
                    key={offer.slotKey}
                    className={`shelf-offer-card skin-${offer.skin} ${claimed ? 'is-claimed' : ''}`}
                    style={{ '--offer-accent': offer.accentColor } as React.CSSProperties}
                  >
                    <div className="shelf-offer-pouch">
                      <BoosterPack3D
                        skin={offer.skin}
                        title={offer.title.replace('包', '')}
                        cardCount={offer.cardCount}
                        size="mini"
                      />
                    </div>
                    <div className="shelf-offer-info">
                      <div className="shelf-offer-top">
                        <span className={`shelf-offer-badge ${offer.isFree ? 'is-free' : ''}`}>
                          {offer.badge}
                        </span>
                        <span className="hud-code">{offer.cardCount} 张 / 包</span>
                      </div>
                      <h3>{offer.title}</h3>
                      <p>{offer.subtitle}</p>
                      <div className="shelf-offer-foot">
                        <div className="shelf-price">
                          {offer.isFree ? (
                            <strong className="text-emerald">FREE 免费</strong>
                          ) : (
                            <>
                              <Fish size={13} className="text-yellow" />
                              <strong>{offer.costFish}</strong>
                              {offer.originalCostFish && (
                                <del>{offer.originalCostFish}</del>
                              )}
                            </>
                          )}
                        </div>
                        <button
                          type="button"
                          className={`btn btn-sm ${
                            claimed
                              ? 'btn-secondary'
                              : offer.isFree
                                ? 'btn-tactical'
                                : affordable
                                  ? 'btn-primary'
                                  : 'btn-secondary'
                          }`}
                          disabled={claimed || !affordable}
                          onClick={() => handleOpenShelfOffer(offer)}
                        >
                          {claimed
                            ? '本轮已领'
                            : offer.isFree
                              ? '免费手撕 1 包'
                              : affordable
                                ? '手撕此包'
                                : '鱼干不足'}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <section
            className={`warp-hub banner-${activeBanner}`}
            style={
              {
                '--banner-accent': activeShowcaseChar?.color ?? 'var(--primary)',
              } as React.CSSProperties
            }
          >
            {/* Left Banner Switcher Rail */}
            <aside className="warp-banner-rail" aria-label="跃迁卡池列表">
              {(['deluxe', 'starter', 'variant'] as PackId[]).map((pid, railIdx) => {
                const pack = PACK_DEFS.find((p) => p.id === pid);
                if (!pack) return null;
                const selected = activeBanner === pid;
                const railChar =
                  bannerShowcaseChars.length > 0
                    ? bannerShowcaseChars[railIdx % bannerShowcaseChars.length]
                    : null;
                const railAvatar =
                  railChar?.variants[
                    pid === 'starter' ? 'medium' : pid === 'variant' ? targetVariant : 'standard'
                  ].avatar;
                return (
                  <button
                    key={pid}
                    type="button"
                    className={`warp-rail-item rail-${pid} ${selected ? 'active' : ''}`}
                    onClick={() => {
                      playUiTick();
                      setActiveBanner(pid);
                      setShowcaseIdx(railIdx);
                    }}
                  >
                    <div className="warp-rail-thumb">
                      {railAvatar ? (
                        <img src={railAvatar} alt="" />
                      ) : (
                        <PackageOpen size={18} />
                      )}
                    </div>
                    <div className="warp-rail-meta">
                      <span className="warp-rail-tag">{pack.cardCount} 连 · {pid === 'variant' ? '定向 UP' : pid === 'deluxe' ? 'SSR 保底' : '日常补给'}</span>
                      <strong>{pack.name}</strong>
                      <small>
                        <Fish size={11} /> {pack.costFish} 鱼干
                      </small>
                    </div>
                  </button>
                );
              })}

              <button
                type="button"
                className={`warp-rail-item rail-selector ${
                  activeBanner === 'selector' ? 'active' : ''
                }`}
                onClick={() => {
                  playUiTick();
                  setActiveBanner('selector');
                  setShowcaseIdx(3);
                }}
              >
                <div className="warp-rail-thumb">
                  {bannerShowcaseChars[3 % Math.max(1, bannerShowcaseChars.length)] ? (
                    <img
                      src={
                        bannerShowcaseChars[3 % bannerShowcaseChars.length].variants.standard.avatar
                      }
                      alt=""
                    />
                  ) : (
                    <Ticket size={18} />
                  )}
                </div>
                <div className="warp-rail-meta">
                  <span className="warp-rail-tag">100% 未收录</span>
                  <strong>未收录自选档案</strong>
                  <small>
                    <Ticket size={11} /> {SELECTOR_COST_VOUCHERS} 凭证 / {SELECTOR_COST_FISH} 鱼干
                  </small>
                </div>
              </button>
            </aside>

            {/* Right Main Banner Showcase Stage */}
            <div className="warp-banner-stage ak-brackets">
              <div className="warp-stage-grid-bg" aria-hidden="true" />
              <div className="warp-stage-ripples" aria-hidden="true" />

              {/* Left Info & Controls Column */}
              <div className="warp-banner-info">
                <div className="warp-banner-kicker-row">
                  <span className="warp-banner-pill">
                    {activePackDef ? activePackDef.badge : 'DIRECT RECRUIT // 定向自选'}
                  </span>
                  <span className="warp-count-chip">
                    {activePackDef
                      ? `${activePackDef.cardCount} 张 / 包`
                      : `剩余未收录 ${Math.max(0, totalCodexCards - unlockedCodexCount)} 张`}
                  </span>
                </div>

                <h2 className="warp-banner-title">
                  {activePackDef ? activePackDef.name : '未收录角色自选档案'}
                </h2>
                <p className="warp-banner-sub">
                  {activePackDef
                    ? activePackDef.subtitle
                    : '拒绝卡 41/42！直接从任意尚未解锁的图鉴档案中挑选 1 张带回家。'}
                </p>

                {/* Embedded 10-Pull SSR Pity Telemetry Meter */}
                <div className="warp-pity-meter">
                  <div className="warp-pity-top">
                    <span className="hud-code">SSR HARD PITY // 10 抽保底</span>
                    <span className="warp-pity-nums">
                      还差 <strong>{Math.max(1, 10 - companion.pityCounter)}</strong> 抽 · 已开{' '}
                      {companion.totalPacksOpened} 包
                    </span>
                  </div>
                  <div className="warp-pity-pips" aria-label={`保底进度 ${companion.pityCounter}/9`}>
                    {Array.from({ length: 10 }).map((_, i) => (
                      <span
                        key={i}
                        className={`pity-cell ${
                          i < companion.pityCounter ? 'filled' : i === 9 ? 'capstone' : ''
                        }`}
                      />
                    ))}
                  </div>
                </div>

                {/* Guarantee & Rates Box */}
                <div className="warp-rates-box">
                  <strong>
                    {activePackDef
                      ? activePackDef.guaranteeLabel
                      : `支持 ${SELECTOR_COST_FISH} 小鱼干 或 ${SELECTOR_COST_VOUCHERS} 寻访凭证兑换`}
                  </strong>
                  <span>
                    {activePackDef
                      ? activePackDef.ratesLabel
                      : '重复抽卡自动返还小鱼干、信赖与寻访凭证，可快速凑齐自选'}
                  </span>
                </div>

                {/* Variant Selector for Targeted UP Banner */}
                {activeBanner === 'variant' && (
                  <div className="pack-variant-picker">
                    <span className="hud-code">选择本次定向 UP 形态（右侧立绘实时联动）：</span>
                    <div className="seg-group">
                      {(['chibi', 'medium', 'standard'] as CardVariant[]).map((v) => (
                        <button
                          key={v}
                          type="button"
                          className={`seg-btn ${targetVariant === v ? 'active' : ''}`}
                          onClick={() => {
                            playUiTick();
                            setTargetVariant(v);
                          }}
                        >
                          {v === 'chibi' ? 'Q版 R' : v === 'medium' ? '中间 SR' : '标准 SSR'}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Featured Character Preview Strip */}
                {bannerShowcaseChars.length > 0 && (
                  <div className="warp-featured-strip">
                    <div className="warp-featured-head">
                      <span className="hud-code">
                        卡池代表立绘预览（共 {gachaPoolChars.length} 位角色）
                      </span>
                    </div>
                    <div className="warp-featured-avatars">
                      {bannerShowcaseChars.map((ch, idx) => {
                        const isCur = idx === showcaseIdx % bannerShowcaseChars.length;
                        return (
                          <button
                            key={ch.id}
                            type="button"
                            className={`warp-avatar-btn ${isCur ? 'active' : ''}`}
                            style={{ '--av-accent': ch.color } as React.CSSProperties}
                            onClick={() => {
                              playUiTick();
                              setShowcaseIdx(idx);
                            }}
                            title={`预览 ${ch.name}`}
                            aria-label={`预览 ${ch.name} 立绘`}
                          >
                            <img src={ch.variants[showcaseVariant].avatar} alt={ch.name} />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Right Oversized Cutout Showcase + Primary Warp CTA */}
              <div className="warp-banner-art">
                <div className="warp-art-backdrop-halo" aria-hidden="true" />
                <div className="warp-art-pillar" aria-hidden="true" />

                {activeShowcaseChar && activeShowcaseAsset ? (
                  <div
                    key={`${activeBanner}-${activeShowcaseChar.id}-${showcaseVariant}`}
                    className="warp-art-figure-wrap"
                  >
                    <img
                      src={activeShowcaseAsset.sprite}
                      alt={`${activeShowcaseChar.name} ${activeShowcaseAsset.label}`}
                      className="warp-art-cutout"
                    />
                    <div className="warp-art-nameplate">
                      <div className="warp-art-np-top">
                        <span className={`rarity-tag rarity-${activeShowcaseAsset.rarity}`}>
                          {activeShowcaseAsset.rarity}
                        </span>
                        <span className="warp-art-code">{activeShowcaseChar.code}</span>
                        <span className="warp-art-stars">
                          {activeShowcaseAsset.rarity === 'SSR'
                            ? '✦✦✦✦✦'
                            : activeShowcaseAsset.rarity === 'SR'
                              ? '✦✦✦✦'
                              : '✦✦✦'}
                        </span>
                      </div>
                      <div className="warp-art-np-name">
                        <strong>{activeShowcaseChar.name}</strong>
                        <span>{activeShowcaseAsset.label}</span>
                      </div>
                      <p className="warp-art-np-sub">{activeShowcaseChar.subtitle}</p>
                    </div>
                  </div>
                ) : (
                  <div className="warp-art-loading">正在同步星港立绘投影…</div>
                )}

                {/* Bottom-Right Primary Warp CTA */}
                <div className="warp-banner-cta">
                  {activePackDef ? (
                    (() => {
                      const affordable = companion.fish >= activePackDef.costFish;
                      const deficit = activePackDef.costFish - companion.fish;
                      const starterPack = PACK_DEFS.find((p) => p.id === 'starter');
                      const canSwitchStarter =
                        !affordable &&
                        activePackDef.id !== 'starter' &&
                        Boolean(starterPack && companion.fish >= starterPack.costFish);
                      return (
                        <>
                          <div className="warp-cta-left">
                            <div className="warp-cta-cost">
                              <Fish size={16} className="text-yellow" />
                              <strong>{activePackDef.costFish}</strong>
                              <span>
                                小鱼干 · 余额 {companion.fish}
                              </span>
                            </div>
                            {canSwitchStarter && starterPack && (
                              <button
                                type="button"
                                className="warp-quick-switch-btn"
                                onClick={() => {
                                  playUiTick();
                                  setActiveBanner('starter');
                                  setShowcaseIdx(1);
                                }}
                              >
                                当前余额可抽入门 3 连 ({starterPack.costFish}鱼干) →
                              </button>
                            )}
                          </div>
                          <button
                            type="button"
                            className={`btn btn-lg ${
                              affordable ? 'btn-tactical' : 'btn-secondary'
                            } warp-cta-btn`}
                            disabled={!affordable}
                            onClick={() => handleOpenPack(activePackDef.id, targetVariant)}
                          >
                            <PackageOpen size={16} />
                            {affordable
                              ? `手撕 ${activePackDef.cardCount} 连金属箔卡包`
                              : `小鱼干不足（差 ${deficit}）`}
                          </button>
                        </>
                      );
                    })()
                  ) : (
                    <>
                      <div className="warp-cta-cost">
                        <Ticket size={16} className="text-sky" />
                        <strong>{SELECTOR_COST_VOUCHERS}</strong>
                        <span>凭证 / {SELECTOR_COST_FISH} 鱼干</span>
                      </div>
                      <button
                        type="button"
                        className="btn btn-lg btn-primary warp-cta-btn"
                        disabled={unlockedCodexCount >= totalCodexCards}
                        onClick={() => setSelectorOpen(true)}
                      >
                        <Sparkles size={16} />
                        {unlockedCodexCount >= totalCodexCards
                          ? '已全图鉴制霸'
                          : '挑选未收录档案'}
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>
          </section>

          {/* Stage Frames Shop */}
          <section className="card-panel">
            <div className="panel-head-flex">
              <div>
                <h2 className="panel-title">
                  <Frame size={18} className="text-sky" /> 主页看板娘展台装饰框
                </h2>
                <p className="panel-sub-copy">
                  解锁个性化 PRTS 战术边框，装点首页右侧看板娘展台视觉氛围
                </p>
              </div>
            </div>
            <div className="frames-shop-grid">
              {STAGE_FRAMES.map((fr) => {
                const owned = companion.ownedFrames.includes(fr.id);
                const equipped = companion.equippedFrame === fr.id;
                return (
                  <div
                    key={fr.id}
                    className={`frame-shop-item frame-${fr.id} ${equipped ? 'equipped' : ''}`}
                  >
                    <div className="frame-item-head">
                      <strong>{fr.name}</strong>
                      {equipped ? (
                        <span className="status-chip ready">EQUIPPED</span>
                      ) : owned ? (
                        <span className="status-chip planned">OWNED</span>
                      ) : (
                        <span className="mission-reward">
                          <Fish size={12} /> {fr.costFish}
                        </span>
                      )}
                    </div>
                    <p>{fr.desc}</p>
                    <button
                      type="button"
                      className={`btn btn-sm ${
                        equipped ? 'btn-secondary' : owned ? 'btn-primary' : 'btn-tactical'
                      }`}
                      disabled={equipped || (!owned && companion.fish < fr.costFish)}
                      onClick={() =>
                        owned ? equipFrame(fr.id as StageFrameId) : buyFrame(fr.id as StageFrameId)
                      }
                    >
                      {equipped ? '使用中' : owned ? '立即装备' : `解锁 (${fr.costFish} 鱼干)`}
                    </button>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Economy Transparency Box */}
          <section className="card-panel economy-note-panel">
            <span className="hud-code">SUPPLY PROTOCOL // 重复卡转化与保底细则</span>
            <div className="economy-rules-row">
              <span>
                重复 <strong>R (Q版)</strong> → +{DUPLICATE_REFUND.R.fish} 鱼干 / +
                {DUPLICATE_REFUND.R.bond} 信赖 / +{DUPLICATE_REFUND.R.vouchers} 凭证
              </span>
              <span>
                重复 <strong>SR (中间体型)</strong> → +{DUPLICATE_REFUND.SR.fish} 鱼干 / +
                {DUPLICATE_REFUND.SR.bond} 信赖 / +{DUPLICATE_REFUND.SR.vouchers} 凭证
              </span>
              <span>
                重复 <strong>SSR (标准版)</strong> → +{DUPLICATE_REFUND.SSR.fish} 鱼干 / +
                {DUPLICATE_REFUND.SSR.bond} 信赖 / +{DUPLICATE_REFUND.SSR.vouchers} 凭证
              </span>
            </div>
          </section>
        </div>
      )}

      {/* TAB 3: CHARACTER CODEX (14x3 + 2 SP) */}
      {activeTab === 'codex' && (
        <div className="companion-tab-content">
          {/* SP Cards Section */}
          {catalog && (
            <section className="card-panel">
              <div className="panel-head-flex">
                <div>
                  <span className="hud-code">SPECIAL COMMEMORATION // 本站初始及协研纪念角色</span>
                  <h2 className="panel-title">
                    <Crown size={18} className="text-yellow" /> SP 特别限定看板娘（默认已解锁）
                  </h2>
                </div>
              </div>
              <div className="sp-cards-grid">
                {catalog.spCards.map((sp) => {
                  const isEquipped = companion.equippedCardId === sp.id;
                  const bondLv = getBondLevelInfo(companion.bonds[getBondKey(sp.id)] ?? 0).level;
                  return (
                    <article
                      key={sp.id}
                      className={`sp-codex-card ${isEquipped ? 'equipped' : ''}`}
                      style={{ '--card-accent': sp.color } as React.CSSProperties}
                    >
                      <div className="sp-art-box">
                        <img src={sp.sprite} alt={sp.name} />
                      </div>
                      <div className="sp-meta-box">
                        <div className="sp-meta-top">
                          <span className="rarity-tag rarity-SP">SP</span>
                          <span className="hud-code">{sp.code}</span>
                          <span className="bond-mini-tag">Lv.{bondLv}</span>
                        </div>
                        <h3>{sp.name}</h3>
                        <p className="sp-role">{sp.role}</p>
                        <p className="sp-bio">{sp.bio}</p>
                        <div className="sp-actions">
                          <button
                            type="button"
                            className={`btn btn-sm ${isEquipped ? 'btn-secondary' : 'btn-tactical'}`}
                            disabled={isEquipped}
                            onClick={() => equipMascot(sp.id)}
                          >
                            {isEquipped ? (
                              <>
                                <Check size={14} /> 当前看板娘
                              </>
                            ) : (
                              <>
                                <UserCheck size={14} /> 委任为主页看板
                              </>
                            )}
                          </button>
                          <Link to="/about?section=codex" className="btn btn-ghost btn-sm">
                            鸣谢详情 →
                          </Link>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          )}

          {/* Main 14 x 3 Collectible Gallery */}
          <section className="card-panel">
            <div className="codex-progress-strip">
              <div className="codex-progress-meta">
                <span>
                  已相遇 <strong>{encounteredCharCount}</strong> / {totalCodexCharacters} 位角色 · 全形态收录{' '}
                  <strong>{unlockedCodexCount}</strong> / {totalCodexCards} 张
                </span>
                <span className="hud-code">
                  COLLECTION // {totalCodexCards > 0 ? Math.round((unlockedCodexCount / totalCodexCards) * 100) : 0}%
                </span>
              </div>
              <div className="progress-bar-track">
                <div
                  className="progress-seg mastered"
                  style={{
                    width: `${totalCodexCards > 0 ? Math.round((unlockedCodexCount / totalCodexCards) * 100) : 0}%`,
                  }}
                />
              </div>
            </div>

            <div className="codex-filter-bar">
              <div className="codex-filter-left">
                <div className="seg-group" role="group" aria-label="按体型筛选">
                  <button
                    type="button"
                    className={`seg-btn ${codexVariantFilter === 'all' ? 'active' : ''}`}
                    onClick={() => setCodexVariantFilter('all')}
                  >
                    全角色 ({totalCodexCharacters})
                  </button>
                  <button
                    type="button"
                    className={`seg-btn ${codexVariantFilter === 'chibi' ? 'active' : ''}`}
                    onClick={() => setCodexVariantFilter('chibi')}
                  >
                    Q版 · R
                  </button>
                  <button
                    type="button"
                    className={`seg-btn ${codexVariantFilter === 'medium' ? 'active' : ''}`}
                    onClick={() => setCodexVariantFilter('medium')}
                  >
                    中间体型 · SR
                  </button>
                  <button
                    type="button"
                    className={`seg-btn ${codexVariantFilter === 'standard' ? 'active' : ''}`}
                    onClick={() => setCodexVariantFilter('standard')}
                  >
                    标准版 · SSR
                  </button>
                </div>

                <div className="seg-group" role="group" aria-label="按解锁状态筛选">
                  <button
                    type="button"
                    className={`seg-btn ${codexLockFilter === 'all' ? 'active' : ''}`}
                    onClick={() => setCodexLockFilter('all')}
                  >
                    全部
                  </button>
                  <button
                    type="button"
                    className={`seg-btn ${codexLockFilter === 'unlocked' ? 'active' : ''}`}
                    onClick={() => setCodexLockFilter('unlocked')}
                  >
                    已解锁
                  </button>
                  <button
                    type="button"
                    className={`seg-btn ${codexLockFilter === 'locked' ? 'active' : ''}`}
                    onClick={() => setCodexLockFilter('locked')}
                  >
                    未解锁
                  </button>
                  <button
                    type="button"
                    className={`seg-btn ${codexLockFilter === 'fav' ? 'active' : ''}`}
                    onClick={() => setCodexLockFilter('fav')}
                  >
                    <Heart size={12} fill={codexLockFilter === 'fav' ? 'currentColor' : 'none'} /> 心动 ({favoriteCards.length})
                  </button>
                </div>

                <div className="seg-group" role="group" aria-label="图鉴展示模式">
                  <button
                    type="button"
                    className={`seg-btn ${codexViewMode === 'grid' ? 'active' : ''}`}
                    onClick={() => setCodexViewMode('grid')}
                    title="标准档案网格视图"
                  >
                    <LayoutGrid size={13} /> 档案网格
                  </button>
                  <button
                    type="button"
                    className={`seg-btn ${codexViewMode === 'binder' ? 'active' : ''}`}
                    onClick={() => setCodexViewMode('binder')}
                    title="3D 实体卡砖卡册视图（支持悬停折光与翻看卡背）"
                  >
                    <Sparkles size={13} /> 3D 卡册
                  </button>
                </div>
              </div>

              <div className="search-input-wrap">
                <Search size={15} />
                <input
                  type="text"
                  placeholder="搜索角色、别名（如白龙娘/海螺娘）、特征…"
                  value={codexQuery}
                  onChange={(e) => setCodexQuery(e.target.value)}
                />
              </div>
            </div>

            {!catalog ? (
              <div className="empty-mini">正在加载角色图鉴档案…</div>
            ) : codexCards.length === 0 ? (
              <div className="empty-mini">没有符合当前筛选条件的角色档案。</div>
            ) : codexViewMode === 'binder' ? (
              <div className="codex-binder-grid">
                {codexCards.map(({ char, displayVariant, asset, isUnlocked, isFav }) => {
                  const isEquipped = companion.equippedCardId === asset.cardId;
                  const bondLv = getBondLevelInfo(companion.bonds[char.id] ?? 0).level;
                  const serial = getCardSerial(asset.cardId);
                  return (
                    <div key={char.id} className="codex-binder-slot">
                      <LightConeCard
                        name={char.name}
                        code={char.code}
                        subtitle={char.subtitle}
                        variantLabel={asset.label}
                        rarity={asset.rarity}
                        color={char.color}
                        sprite={asset.sprite}
                        hook={char.hook}
                        serial={serial}
                        bondLevel={bondLv}
                        ownedCount={effectiveOwnedCards[asset.cardId] ?? 0}
                        isEquipped={isEquipped}
                        isLocked={!isUnlocked}
                        flippable={isUnlocked}
                        interactive={isUnlocked}
                        size="compact"
                        onClick={() => setDetailTarget({ char, variant: displayVariant })}
                        footer={
                          <div className="binder-slot-bar">
                            <span className="binder-serial">
                              {isUnlocked ? `NO. ${serial}` : 'LOCKED'}
                            </span>
                            {isUnlocked && (
                              <button
                                type="button"
                                className={`binder-fav-btn ${isFav ? 'is-fav' : ''}`}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  toggleFavoriteCard(asset.cardId);
                                }}
                                title={isFav ? '取消心动收藏' : '加入心动收藏'}
                                aria-label={isFav ? '取消心动收藏' : '加入心动收藏'}
                              >
                                <Heart size={13} fill={isFav ? 'currentColor' : 'none'} />
                              </button>
                            )}
                          </div>
                        }
                      />
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="codex-gallery-grid">
                {codexCards.map(({ char, displayVariant, asset, ownedVariants, isUnlocked, isFav }) => {
                  const isEquipped = companion.equippedCardId === asset.cardId;
                  const bondLv = getBondLevelInfo(companion.bonds[char.id] ?? 0).level;
                  return (
                    <article
                      key={char.id}
                      className={`codex-gallery-card ${isUnlocked ? 'unlocked' : 'locked'} ${
                        isEquipped ? 'equipped' : ''
                      }`}
                      style={{ '--card-accent': char.color } as React.CSSProperties}
                      onClick={() => setDetailTarget({ char, variant: displayVariant })}
                    >
                      <div className="codex-gallery-art">
                        <img
                          src={asset.sprite}
                          alt={isUnlocked ? char.name : `${char.name} 未解锁`}
                          className={!isUnlocked ? 'locked-silhouette' : ''}
                          loading="lazy"
                        />
                        <div className="codex-card-badges">
                          <span className={`rarity-tag rarity-${asset.rarity}`}>
                            {asset.rarity}
                          </span>
                          {isEquipped && <span className="equipped-tag">看板中</span>}
                          {!isUnlocked && (
                            <span className="locked-tag">
                              <Lock size={11} /> LOCKED
                            </span>
                          )}
                        </div>
                        {isUnlocked && (
                          <button
                            type="button"
                            className={`codex-card-heart ${isFav ? 'is-fav' : ''}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleFavoriteCard(asset.cardId);
                            }}
                            title={isFav ? '取消心动收藏' : '加入心动收藏'}
                            aria-label={isFav ? '取消心动收藏' : '加入心动收藏'}
                          >
                            <Heart size={14} fill={isFav ? 'currentColor' : 'none'} />
                          </button>
                        )}
                        {/* 3 Variant Unlock Pips */}
                        <div className="codex-variant-pips" title="Q版 / 中间体型 / 标准版 解锁进度">
                          {(['chibi', 'medium', 'standard'] as CardVariant[]).map((v) => {
                            const hasV = ownedVariants.includes(v);
                            return (
                              <span key={v} className={`v-pip ${hasV ? 'on' : ''}`}>
                                {v === 'chibi' ? 'Q' : v === 'medium' ? '中' : '标'}
                              </span>
                            );
                          })}
                        </div>
                      </div>

                      <div className="codex-gallery-body">
                        <div className="codex-gallery-head">
                          <span className="hud-code">{char.code}</span>
                          {isUnlocked && <span className="bond-mini-tag">信赖 Lv.{bondLv}</span>}
                        </div>
                        <h3>{char.name}</h3>
                        <p className="codex-gallery-sub">{char.subtitle}</p>
                        <div className="codex-tags">
                          {char.tags.map((t) => (
                            <span key={t}>{t}</span>
                          ))}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          <section className="card-panel codex-attribution-bar" aria-label="图鉴资料来源与许可声明">
            <div className="codex-attr-head">
              <span className="hud-code">PROVENANCE // 来源核验与许可边界</span>
              <Link to="/about" className="inline-contact-link">
                查看完整署名与合规声明 →
              </Link>
            </div>
            <p className="codex-attr-text">
              本图鉴 14 位 AI 拟人角色设定板与社区资料来源整理自开源项目{' '}
              <a
                href="https://github.com/HABAI182/ai-girls-atlas"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-contact-link"
              >
                HABAI182 / AI Girls Atlas <ExternalLink size={12} style={{ verticalAlign: '-1px' }} />
              </a>
              （AI MUSE / AI_2Dgirls_Gallery 企划，特别致谢「Creeper-北极之光」提供初始参考图，以及上善无形、ZipZipPipe 等社区创作者）。社区研究说明遵循{' '}
              <a
                href="https://creativecommons.org/licenses/by/4.0/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-contact-link"
              >
                CC BY 4.0
              </a>{' '}
              署名（本站补充了考研水力学台词并进行了单视角抠图与 WebP 适配）；角色图像沿用逐条来源与各自许可边界，不对外主张统一 CC 或商业许可，仅限非商业学习陪伴展示。
            </p>
          </section>
        </div>
      )}

      {/* TAB 4: MASCOT STAGE & BOND NURTURING */}
      {activeTab === 'stage' && (
        <div className="companion-tab-content">
          <div className="stage-management-grid">
            {/* Active Mascot Live Preview & Feeding */}
            <section
              className={`card-panel active-stage-card frame-${companion.equippedFrame} ${
                activeBondInfo.level >= 10
                  ? 'bond-tier-10'
                  : activeBondInfo.level >= 6
                    ? 'bond-tier-6'
                    : ''
              }`}
              style={{ '--operator-accent': activeMascot.color } as React.CSSProperties}
            >
              <div className="panel-head-flex">
                <div>
                  <span className="hud-code">
                    ACTIVE ASSISTANT // {activeMascot.code} · {activeMascot.rarity}
                    {activeBondInfo.level >= 10 && ' · ✦ 上岸誓约'}
                    {activeBondInfo.level >= 6 && activeBondInfo.level < 10 && ' · ✦ 默契流光'}
                  </span>
                  <h2 className="panel-title">
                    {activeMascot.name}（{activeMascot.variantLabel}）
                    {activeBondInfo.level >= 10 && (
                      <span className="oath-chip">✦ 上岸誓约</span>
                    )}
                  </h2>
                </div>
                <Link to="/" className="btn btn-secondary btn-sm">
                  返回首页查看效果 →
                </Link>
              </div>

              <div className="stage-preview-row">
                <div className="stage-preview-visual">
                  <img src={activeMascot.sprite} alt={activeMascot.name} className="mascot-float" />
                </div>

                <div className="stage-preview-stats">
                  <div className="bond-strip">
                    <div className="bond-strip-top">
                      <span className="bond-lv">
                        <Heart size={15} className="text-coral" /> 默契信赖{' '}
                        <strong>Lv.{activeBondInfo.level}</strong>
                      </span>
                      <span className="hud-code">
                        {activeBondInfo.nextFloor !== null
                          ? `${activeBondInfo.xp} / ${activeBondInfo.nextFloor} EXP`
                          : `${activeBondInfo.xp} EXP (MAX)`}
                      </span>
                    </div>
                    <div className="progress-bar-track">
                      <div
                        className="progress-seg mastered"
                        style={{ width: `${activeBondInfo.progressPct}%` }}
                      />
                    </div>
                  </div>

                  <div className="stage-perks-grid">
                    {BOND_PERKS.map((pk) => {
                      const unlocked = activeBondInfo.level >= pk.level;
                      return (
                        <div key={pk.level} className={`perk-chip ${unlocked ? 'unlocked' : ''}`}>
                          <strong>Lv.{pk.level}</strong>
                          <span>{pk.label}</span>
                          <em>{unlocked ? '已激活' : '未解锁'}</em>
                        </div>
                      );
                    })}
                  </div>

                  <div className="stage-feed-box">
                    <span className="hud-code">
                      投喂「{activeMascot.name}」提升默契（余额 {companion.fish} 小鱼干）
                    </span>
                    <div className="bond-gift-btns">
                      {GIFT_ITEMS.map((g) => (
                        <button
                          key={g.id}
                          type="button"
                          className="btn btn-secondary btn-sm"
                          disabled={companion.fish < g.costFish}
                          onClick={() => {
                            const r = giftCharacter(activeMascot.cardId, g.id);
                            setStageMsg(r.message);
                            window.setTimeout(() => setStageMsg(null), 2000);
                          }}
                          title={g.desc}
                        >
                          <Gift size={13} /> {g.name} ({g.costFish}鱼干 · +{g.bondGain}EXP)
                        </button>
                      ))}
                    </div>
                    {stageMsg && <span className="bond-gift-feedback">{stageMsg}</span>}
                  </div>
                </div>
              </div>

              {/* Live 6-Axis Radar Chart linked to Active Mascot Bond Growth */}
              <div className="stage-radar-wrap">
                <CharacterRadarChart
                  charId={activeMascot.bondKey}
                  charName={activeMascot.name}
                  rarity={activeMascot.rarity}
                  bondLevel={activeBondInfo.level}
                  accentColor={activeMascot.color}
                  allCharacters={catalog?.characters}
                />
              </div>

              {/* Global Scope Toggle */}
              <div className="stage-scope-row">
                <div>
                  <div className="setting-label">看板娘替换作用范围</div>
                  <div className="setting-desc">
                    开启「全站同步替换」后，刷题判题提示条、加载页、模考结算页也会一并换为当前委任角色
                  </div>
                </div>
                <div className="seg-group">
                  <button
                    type="button"
                    className={`seg-btn ${companion.applyGlobally ? 'active' : ''}`}
                    onClick={() => setApplyGlobally(true)}
                  >
                    全站同步替换（推荐）
                  </button>
                  <button
                    type="button"
                    className={`seg-btn ${!companion.applyGlobally ? 'active' : ''}`}
                    onClick={() => setApplyGlobally(false)}
                  >
                    仅替换首页展台
                  </button>
                </div>
              </div>
            </section>

            {/* Quick Switch Roster */}
            <section className="card-panel">
              <div className="panel-head-flex">
                <div>
                  <h2 className="panel-title">
                    <UserCheck size={18} className="text-sky" /> 已解锁看板娘快捷切换 ({unlockedRoster.length})
                  </h2>
                  <p className="panel-sub-copy">点击任意已解锁卡片立即更换站内陪伴角色</p>
                </div>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => switchTab('shop')}
                >
                  去卡包商店解锁更多 →
                </button>
              </div>

              <div className="roster-switch-grid">
                {unlockedRoster.map((item) => {
                  const active = companion.equippedCardId === item.cardId;
                  return (
                    <button
                      key={item.cardId}
                      type="button"
                      className={`roster-switch-card ${active ? 'active' : ''}`}
                      style={{ '--card-accent': item.color } as React.CSSProperties}
                      onClick={() => equipMascot(item.cardId)}
                    >
                      <img src={item.avatar} alt={item.name} />
                      <div className="roster-switch-meta">
                        <div className="roster-top-tags">
                          <span className={`rarity-tag rarity-${item.rarity}`}>{item.rarity}</span>
                          <span className="bond-mini-tag">Lv.{item.bondLevel}</span>
                        </div>
                        <strong>{item.name}</strong>
                        <small>{item.sub}</small>
                      </div>
                      {active && (
                        <span className="roster-active-mark">
                          <Check size={14} />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </section>
          </div>
        </div>
      )}

      {/* Modals */}
      <PackOpeningModal
        result={packResult}
        equippedCardId={companion.equippedCardId}
        canOpenAgain={canOpenLastAgain}
        onClose={() => setPackResult(null)}
        onEquipCard={(cid) => equipMascot(cid)}
        onOpenAgain={() => handleOpenPack(lastPackMeta.packId, lastPackMeta.variant)}
      />

      <CharacterDetailModal
        character={detailTarget?.char ?? null}
        allCharacters={catalog?.characters}
        initialVariant={detailTarget?.variant ?? 'standard'}
        ownedCards={effectiveOwnedCards}
        favoriteCards={favoriteCards}
        cardSerials={companion.cardSerials}
        bondXp={detailTarget ? companion.bonds[detailTarget.char.id] ?? 0 : 0}
        fishBalance={companion.fish}
        equippedCardId={companion.equippedCardId}
        onClose={() => setDetailTarget(null)}
        onEquip={(cid) => equipMascot(cid)}
        onGift={(charId, giftId) => giftCharacter(charId, giftId)}
        onToggleFavorite={(cid) => toggleFavoriteCard(cid)}
      />

      <SelectorTicketModal
        open={selectorOpen}
        characters={catalog?.characters ?? []}
        ownedCards={effectiveOwnedCards}
        fishBalance={companion.fish}
        vouchersBalance={companion.vouchers}
        onClose={() => setSelectorOpen(false)}
        onRedeem={(cid, payWith) => redeemSelector(cid, payWith)}
      />

      <LevelUpModal
        event={!packResult && !chestReward ? levelUpEvent : null}
        onClose={dismissLevelUp}
      />

      <SupplyChestModal
        reward={chestReward}
        remainingChests={pendingChests}
        onClose={() => setChestReward(null)}
        onOpenAnother={handleOpenChest}
      />
    </div>
  );
};
