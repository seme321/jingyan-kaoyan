import React, { useEffect, useState } from 'react';
import { RefreshCw, Sparkles, X } from 'lucide-react';
import { SW_UPDATE_EVENT, applyPendingSwUpdate } from '../utils/swUpdate';

export const SwUpdateBanner: React.FC = () => {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const onUpdate = () => setVisible(true);
    window.addEventListener(SW_UPDATE_EVENT, onUpdate);
    return () => window.removeEventListener(SW_UPDATE_EVENT, onUpdate);
  }, []);

  if (!visible) return null;

  return (
    <div className="sw-update-banner" role="status" aria-live="polite">
      <div className="sw-update-copy">
        <span className="sw-update-kicker">
          <Sparkles size={13} /> SYS // UPDATE READY
        </span>
        <strong>发现题库或功能新版本</strong>
      </div>
      <div className="sw-update-actions">
        <button
          type="button"
          className="btn btn-primary btn-xs"
          onClick={() => applyPendingSwUpdate()}
        >
          <RefreshCw size={12} /> 立即刷新更新
        </button>
        <button
          type="button"
          className="btn btn-secondary btn-xs"
          onClick={() => setVisible(false)}
          aria-label="稍后提醒"
        >
          <X size={12} /> 稍后
        </button>
      </div>
    </div>
  );
};
