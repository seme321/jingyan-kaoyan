import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Award, Fish, Gift, Sparkles, Ticket, TrendingUp } from 'lucide-react';
import type { CollectorLevelUpEvent, SupplyChestReward } from '../context/CompanionContext';
import { playChestOpen, playLevelUpFanfare } from '../utils/gachaAudio';

interface LevelUpModalProps {
  event: CollectorLevelUpEvent | null;
  onClose: () => void;
}

export const LevelUpModal: React.FC<LevelUpModalProps> = ({ event, onClose }) => {
  useEffect(() => {
    if (!event) return;
    playLevelUpFanfare();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [event, onClose]);

  if (!event) return null;

  return createPortal(
    <div className="ceremony-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label="收藏家等级提升">
      <div className="ceremony-sunbeams" aria-hidden="true" />
      <div className="ceremony-card levelup-card ak-brackets" onClick={(e) => e.stopPropagation()}>
        <span className="hud-code ceremony-kicker">COLLECTOR RANK UP // 收藏家晋升</span>

        <div className="ceremony-crest">
          <Award size={32} />
          <div className="ceremony-lv-row">
            <span className="lv-old">Lv.{event.fromLevel}</span>
            <span className="lv-arrow">➔</span>
            <strong className="lv-new">Lv.{event.toLevel}</strong>
          </div>
        </div>

        <h2 className="ceremony-title">{event.newTitle}</h2>
        <p className="ceremony-sub">开包与图鉴收录为你带来了全新的寻访幸运增幅！</p>

        <div className="ceremony-perks">
          <div className="ceremony-perk-row highlight">
            <TrendingUp size={15} />
            <span>SSR 标准版爆率永久增益</span>
            <strong>+{event.newSsrBonusPct}%</strong>
          </div>
          <div className="ceremony-perk-row">
            <Sparkles size={15} />
            <span>SR 中间体型爆率增益</span>
            <strong>+{event.newSrBonusPct}%</strong>
          </div>
          {event.chestsAwarded > 0 && (
            <div className="ceremony-perk-row chest">
              <Gift size={15} />
              <span>晋升赠礼 · 惊喜补给箱</span>
              <strong>+{event.chestsAwarded} 个</strong>
            </div>
          )}
        </div>

        <button type="button" className="btn btn-tactical btn-lg ceremony-btn" onClick={onClose}>
          <Sparkles size={16} /> 收下晋升增益
        </button>
      </div>
    </div>,
    document.body
  );
};

interface SupplyChestModalProps {
  reward: SupplyChestReward | null;
  remainingChests: number;
  onClose: () => void;
  onOpenAnother: () => void;
}

export const SupplyChestModal: React.FC<SupplyChestModalProps> = ({
  reward,
  remainingChests,
  onClose,
  onOpenAnother,
}) => {
  useEffect(() => {
    if (!reward) return;
    playChestOpen();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [reward, onClose]);

  if (!reward) return null;

  return createPortal(
    <div className="ceremony-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label="惊喜补给箱开启结果">
      <div className={`ceremony-sunbeams rarity-${reward.rarity}`} aria-hidden="true" />
      <div
        className={`ceremony-card chest-card rarity-${reward.rarity} ak-brackets`}
        onClick={(e) => e.stopPropagation()}
      >
        <span className="hud-code ceremony-kicker">SUPPLY DROP // 空投补给解封</span>
        <div className="ceremony-chest-burst">
          <Gift size={36} />
          <span className={`rarity-tag rarity-${reward.rarity}`}>{reward.rarity}</span>
        </div>
        <h2 className="ceremony-title">{reward.headline}</h2>

        <div className="chest-rewards-grid">
          <div className="chest-reward-pill fish">
            <Fish size={18} />
            <strong>+{reward.fish}</strong>
            <span>小鱼干</span>
          </div>
          <div className="chest-reward-pill voucher">
            <Ticket size={18} />
            <strong>+{reward.vouchers}</strong>
            <span>寻访凭证</span>
          </div>
          <div className="chest-reward-pill xp">
            <Sparkles size={18} />
            <strong>+{reward.collectorXp}</strong>
            <span>收藏家经验</span>
          </div>
        </div>

        <div className="ceremony-btn-row">
          {remainingChests > 0 && (
            <button
              type="button"
              className="btn btn-tactical"
              onClick={onOpenAnother}
            >
              <Gift size={15} /> 再开 1 个（剩余 {remainingChests}）
            </button>
          )}
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            收下补给
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
