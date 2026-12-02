import React, { useRef, useState } from 'react';
import { Eye, NotebookPen, PenLine, Trash2 } from 'lucide-react';
import { MathText } from './MathText';

interface MathNoteEditorProps {
  value: string;
  onChange: (next: string) => void;
  label?: string;
  placeholder?: string;
  rows?: number;
  onClear?: () => void;
  className?: string;
}

const FORMULA_SNIPPETS: Array<{ label: string; insert: string; cursorBack?: number }> = [
  { label: '$...$', insert: '$$', cursorBack: 1 },
  { label: '$$...$$', insert: '\n$$\n\n$$\n', cursorBack: 4 },
  { label: '\\frac{}{}', insert: '\\frac{}{}', cursorBack: 3 },
  { label: '\\gamma', insert: '\\gamma ' },
  { label: '\\alpha', insert: '\\alpha ' },
  { label: 'h_w', insert: 'h_w ' },
];

export const MathNoteEditor: React.FC<MathNoteEditorProps> = ({
  value,
  onChange,
  label = '我的复习笔记（支持 $LaTeX$ 公式）',
  placeholder = '记录卡壳步骤、易混公式（如 $z + \\frac{p}{\\gamma} + \\frac{\\alpha v^2}{2g} = C$）或二刷提醒…',
  rows = 3,
  onClear,
  className = '',
}) => {
  const [mode, setMode] = useState<'edit' | 'preview'>('edit');
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const handleInsertSnippet = (insert: string, cursorBack = 0) => {
    const el = textareaRef.current;
    if (!el) {
      onChange(`${value}${insert}`);
      return;
    }
    const start = el.selectionStart ?? value.length;
    const end = el.selectionEnd ?? value.length;
    const nextValue = `${value.slice(0, start)}${insert}${value.slice(end)}`;
    onChange(nextValue);

    const nextPos = start + insert.length - cursorBack;
    window.requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(nextPos, nextPos);
    });
  };

  return (
    <div className={`personal-note-box math-note-editor ${className}`}>
      <div className="note-box-head">
        <span className="note-box-label">
          <NotebookPen size={13} /> {label}
        </span>
        <div className="note-head-actions">
          <div className="note-mode-pills" role="tablist" aria-label="笔记模式">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'edit'}
              className={`note-mode-btn ${mode === 'edit' ? 'active' : ''}`}
              onClick={() => setMode('edit')}
            >
              <PenLine size={12} /> 编辑
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'preview'}
              className={`note-mode-btn ${mode === 'preview' ? 'active' : ''}`}
              onClick={() => setMode('preview')}
            >
              <Eye size={12} /> 公式预览
            </button>
          </div>
          {onClear && value.trim().length > 0 && (
            <button type="button" className="btn-inline-danger" onClick={onClear}>
              <Trash2 size={12} /> 删除笔记
            </button>
          )}
        </div>
      </div>

      {mode === 'edit' ? (
        <>
          <div className="note-snippet-bar" aria-label="快捷公式插入">
            {FORMULA_SNIPPETS.map((item) => (
              <button
                key={item.label}
                type="button"
                className="note-snippet-btn"
                onClick={() => handleInsertSnippet(item.insert, item.cursorBack)}
                title={`插入 ${item.label}`}
              >
                {item.label}
              </button>
            ))}
          </div>
          <textarea
            ref={textareaRef}
            rows={rows}
            placeholder={placeholder}
            value={value}
            onChange={(e) => onChange(e.target.value)}
          />
        </>
      ) : (
        <div className="note-preview-pane">
          {value.trim() ? (
            <MathText text={value} />
          ) : (
            <span className="note-preview-empty">暂无笔记内容，切回「编辑」即可输入文字或 $LaTeX$ 公式。</span>
          )}
        </div>
      )}
    </div>
  );
};
