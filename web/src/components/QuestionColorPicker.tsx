import React, { useEffect, useRef, useState } from 'react';
import { Check, Palette, RotateCcw } from 'lucide-react';
import type { QuestionColorTag } from '../types';
import { QUESTION_COLOR_MAP, QUESTION_COLOR_PRESETS } from '../utils/colorTags';

interface QuestionColorPickerProps {
  value?: QuestionColorTag;
  onChange: (next: QuestionColorTag | null) => void;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  showShortcutHints?: boolean;
  size?: 'md' | 'sm';
  titleSuffix?: string;
}

export const QuestionColorPicker: React.FC<QuestionColorPickerProps> = ({
  value,
  onChange,
  open: controlledOpen,
  onOpenChange,
  showShortcutHints = false,
  size = 'md',
  titleSuffix = '',
}) => {
  const [internalOpen, setInternalOpen] = useState(false);
  const [alignLeft, setAlignLeft] = useState(false);
  const isControlled = controlledOpen !== undefined;
  const isOpen = isControlled ? controlledOpen : internalOpen;

  const setOpen = (next: boolean) => {
    if (!isControlled) {
      setInternalOpen(next);
    }
    onOpenChange?.(next);
  };

  const wrapRef = useRef<HTMLDivElement | null>(null);
  const onOpenChangeRef = useRef(onOpenChange);
  onOpenChangeRef.current = onOpenChange;

  useEffect(() => {
    if (!isOpen) return;

    const updateAlignment = () => {
      const rect = wrapRef.current?.getBoundingClientRect();
      if (!rect) return;
      setAlignLeft(rect.right < 280 && window.innerWidth - rect.left >= 272);
    };
    updateAlignment();

    const close = () => {
      if (!isControlled) {
        setInternalOpen(false);
      }
      onOpenChangeRef.current?.(false);
    };

    const handlePointerDown = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node | null;
      if (wrapRef.current && target && !wrapRef.current.contains(target)) {
        close();
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        close();
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown, { passive: true });
    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', updateAlignment);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', updateAlignment);
    };
  }, [isOpen, isControlled]);

  const activePreset = value ? QUESTION_COLOR_MAP[value] : null;
  const iconSize = size === 'sm' ? 15 : 16;

  const triggerTitle = activePreset
    ? `标注颜色：${activePreset.shortLabel}${titleSuffix}（点击切换或清除）`
    : `题目标注颜色${titleSuffix}`;

  const handleSelect = (id: QuestionColorTag) => {
    if (value === id) {
      onChange(null);
    } else {
      onChange(id);
    }
  };

  return (
    <div ref={wrapRef} className="color-picker-anchor">
      <button
        type="button"
        className={`icon-action-btn color-tag-trigger ${value ? 'has-color-tag' : ''} ${
          isOpen ? 'picker-open' : ''
        }`}
        data-color-tag={value}
        onClick={() => setOpen(!isOpen)}
        aria-expanded={isOpen}
        aria-haspopup="dialog"
        aria-label={triggerTitle}
        title={triggerTitle}
      >
        <Palette size={iconSize} />
        {value && <span className="color-trigger-gem" aria-hidden="true" />}
      </button>

      {isOpen && (
        <div
          className={`color-tag-popover ${alignLeft ? 'align-left' : ''}`}
          role="dialog"
          aria-label="选择题目颜色标注"
          data-color-tag={value}
        >
          <div className="color-pop-header">
            <span className="color-pop-kicker">COLOR TAG // 题目标注</span>
            <span
              className={`color-pop-current ${value ? 'has-color-tag' : ''}`}
              data-color-tag={value}
            >
              {activePreset ? (
                <>
                  <i className="color-pop-dot" aria-hidden="true" />
                  {activePreset.shortLabel}
                </>
              ) : (
                '跟随状态'
              )}
            </span>
          </div>

          <div className="color-swatch-grid">
            {QUESTION_COLOR_PRESETS.map((preset) => {
              const isSelected = value === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  className={`color-swatch-btn ${isSelected ? 'active' : ''}`}
                  data-color-tag={preset.id}
                  onClick={() => handleSelect(preset.id)}
                  title={
                    isSelected
                      ? `取消「${preset.shortLabel}」标注`
                      : `标注为「${preset.shortLabel}」${showShortcutHints ? ` (按 ${preset.keyHint})` : ''}`
                  }
                  aria-pressed={isSelected}
                >
                  <span className="color-swatch-core">
                    {isSelected ? (
                      <Check size={13} strokeWidth={3} />
                    ) : showShortcutHints ? (
                      <span className="color-swatch-key">{preset.keyHint}</span>
                    ) : null}
                  </span>
                  <span className="color-swatch-label">{preset.shortLabel}</span>
                </button>
              );
            })}
          </div>

          <div className="color-pop-footer">
            {value ? (
              <button
                type="button"
                className="color-pop-reset"
                onClick={() => onChange(null)}
              >
                <RotateCcw size={12} />
                <span>恢复默认（跟随掌握度）</span>
                {showShortcutHints && <kbd>0</kbd>}
              </button>
            ) : (
              <span className="color-pop-hint">点击色块即时切换题号矩阵颜色</span>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
