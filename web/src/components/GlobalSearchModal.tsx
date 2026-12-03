import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, BookOpen, FileSpreadsheet, NotebookPen, Search, X } from 'lucide-react';
import { useData } from '../context/DataContext';
import { useStudy } from '../context/StudyContext';
import { QUESTION_TYPE_LABELS } from '../types';
import { QUESTION_COLOR_MAP } from '../utils/colorTags';

interface GlobalSearchModalProps {
  open: boolean;
  onClose: () => void;
}

type SearchScope = 'all' | 'questions' | 'formulas' | 'notes';

interface SearchResultItem {
  id: string;
  kind: 'question' | 'formula';
  title: string;
  meta: string;
  snippet: string;
  to: string;
  status?: 'unseen' | 'mastered' | 'partial' | 'wrong';
  colorTag?: string;
}

function cleanSnippet(raw: string): string {
  return raw
    .replace(/\$\$/g, ' ')
    .replace(/\$/g, '')
    .replace(/\\frac\{([^}]*)\}\{([^}]*)\}/g, '$1/$2')
    .replace(/\\[,;:!\s]+/g, ' ')
    .replace(/\\[a-zA-Z]+/g, ' ')
    .replace(/[{}]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function buildExcerpt(text: string, query: string): string {
  const clean = cleanSnippet(text);
  if (!clean) return '';
  const kw = query.trim().toLowerCase();
  if (!kw) return clean.slice(0, 88);
  const idx = clean.toLowerCase().indexOf(kw);
  if (idx < 0) return clean.slice(0, 88);
  const start = Math.max(0, idx - 24);
  const end = Math.min(clean.length, idx + kw.length + 54);
  return `${start > 0 ? '…' : ''}${clean.slice(start, end)}${end < clean.length ? '…' : ''}`;
}

function renderHighlighted(text: string, query: string): React.ReactNode {
  const kw = query.trim();
  if (!kw) return text;
  const lower = text.toLowerCase();
  const idx = lower.indexOf(kw.toLowerCase());
  if (idx < 0) return text;
  return (
    <>
      {text.slice(0, idx)}
      <mark className="gsearch-mark">{text.slice(idx, idx + kw.length)}</mark>
      {text.slice(idx + kw.length)}
    </>
  );
}

export const GlobalSearchModal: React.FC<GlobalSearchModalProps> = ({ open, onClose }) => {
  const { currentCourse, allQuestions, formulas, chapterMap, fullHydrated } = useData();
  const { getRecord } = useStudy();
  const navigate = useNavigate();

  const inputRef = useRef<HTMLInputElement | null>(null);
  const [query, setQuery] = useState('');
  const [scope, setScope] = useState<SearchScope>('all');
  const [activeIdx, setActiveIdx] = useState(0);

  useEffect(() => {
    if (!open) return;
    setActiveIdx(0);
    const id = window.setTimeout(() => {
      inputRef.current?.focus();
      inputRef.current?.select();
    }, 30);
    return () => window.clearTimeout(id);
  }, [open]);

  const results = useMemo<SearchResultItem[]>(() => {
    if (!open) return [];
    const rawKw = query.trim().toLowerCase();
    const tokens = rawKw.split(/\s+/).filter(Boolean);
    const items: Array<{ item: SearchResultItem; score: number }> = [];

    if (scope !== 'formulas') {
      for (const q of allQuestions) {
        const rec = getRecord(q.id);
        if (scope === 'notes' && !rec.note?.trim()) continue;

        const yearNo = `${q.year} T${q.no} 第${q.no}题`;
        const chName = chapterMap[q.chapter]?.name ?? '';
        const haystack = [
          q.id,
          yearNo,
          q.title,
          q.stem,
          q.answer,
          q.analysis,
          q.method,
          q.kps.join(' '),
          chName,
          rec.note ?? '',
        ]
          .join(' ')
          .toLowerCase();

        if (tokens.length > 0 && !tokens.every((t) => haystack.includes(t))) {
          continue;
        }

        let score = 1;
        if (tokens.length > 0) {
          const titleLower = q.title.toLowerCase();
          const stemLower = q.stem.toLowerCase();
          const noteLower = (rec.note ?? '').toLowerCase();
          for (const t of tokens) {
            if (q.id.toLowerCase().includes(t) || yearNo.toLowerCase().includes(t)) score += 12;
            if (titleLower.includes(t)) score += 8;
            if (q.kps.some((kp) => kp.toLowerCase().includes(t))) score += 6;
            if (noteLower.includes(t)) score += 5;
            if (stemLower.includes(t)) score += 3;
          }
        } else {
          score += q.year * 0.01;
          if (rec.inWrongBook) score += 2;
        }

        const primaryMatchText =
          tokens.length > 0 && rec.note && tokens.some((t) => rec.note!.toLowerCase().includes(t))
            ? `笔记：${rec.note}`
            : q.stem;

        items.push({
          score,
          item: {
            id: `q-${q.id}`,
            kind: 'question',
            title: `${q.year} · T${String(q.no).padStart(2, '0')} · ${cleanSnippet(q.title)}`,
            meta: `${QUESTION_TYPE_LABELS[q.type]} · ${q.score}分 · 第${q.chapter}章 ${chName}`,
            snippet: buildExcerpt(primaryMatchText, tokens[0] ?? ''),
            to: `/practice?qid=${encodeURIComponent(q.id)}`,
            status: rec.status,
            colorTag: rec.colorTag,
          },
        });
      }
    }

    if (scope === 'all' || scope === 'formulas') {
      for (const f of formulas) {
        const chName = chapterMap[f.chapter]?.name ?? '';
        const haystack = `${f.name} ${f.variables} ${f.note} ${f.latex} ${chName}`.toLowerCase();
        if (tokens.length > 0 && !tokens.every((t) => haystack.includes(t))) {
          continue;
        }
        let score = 2;
        for (const t of tokens) {
          if (f.name.toLowerCase().includes(t)) score += 10;
          if (f.note.toLowerCase().includes(t)) score += 4;
        }
        items.push({
          score,
          item: {
            id: `f-${f.id}`,
            kind: 'formula',
            title: f.name,
            meta: `核心公式 · 第${f.chapter}章 ${chName}`,
            snippet: buildExcerpt(`${f.note} ${f.variables}`, tokens[0] ?? ''),
            to: `/formulas?q=${encodeURIComponent(f.name)}`,
          },
        });
      }
    }

    items.sort((a, b) => b.score - a.score);
    return items.slice(0, 30).map((entry) => entry.item);
  }, [open, query, scope, allQuestions, formulas, chapterMap, getRecord]);

  useEffect(() => {
    setActiveIdx(0);
  }, [query, scope]);

  if (!open) return null;

  const jumpTo = (item: SearchResultItem) => {
    onClose();
    navigate(item.to);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIdx((i) => (results.length > 0 ? (i + 1) % results.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIdx((i) => (results.length > 0 ? (i - 1 + results.length) % results.length : 0));
    } else if (e.key === 'Enter' && results[activeIdx]) {
      e.preventDefault();
      jumpTo(results[activeIdx]);
    }
  };

  return createPortal(
    <div className="modal-backdrop gsearch-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label="全局真题与公式检索">
      <div className="gsearch-modal ak-brackets" onClick={(e) => e.stopPropagation()} onKeyDown={handleKeyDown}>
        <div className="gsearch-input-row">
          <Search size={18} className="text-sky" />
          <input
            ref={inputRef}
            type="text"
            className="gsearch-input"
            placeholder={`在「${currentCourse.shortLabel}」搜索真题题干、考点、公式或个人笔记（支持多词空格分词）…`}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          {query && (
            <button
              type="button"
              className="icon-action-btn"
              onClick={() => setQuery('')}
              aria-label="清空搜索"
            >
              <X size={15} />
            </button>
          )}
          <button type="button" className="icon-action-btn" onClick={onClose} aria-label="关闭搜索">
            <kbd>Esc</kbd>
          </button>
        </div>

        <div className="gsearch-scope-bar">
          <div className="seg-group">
            {(
              [
                ['all', '全部匹配'],
                ['questions', '历年真题'],
                ['formulas', '核心公式'],
                ['notes', '我的笔记'],
              ] as Array<[SearchScope, string]>
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                className={`seg-btn ${scope === key ? 'active' : ''}`}
                onClick={() => setScope(key)}
              >
                {label}
              </button>
            ))}
          </div>
          <span className="hud-code">FOUND // {results.length} 条</span>
        </div>

        <div className="gsearch-results">
          {results.length === 0 ? (
            <div className="gsearch-empty">
              <p>未找到匹配的真题、公式或笔记，可尝试缩短关键词（如「水跃」「压差计」「雷诺数」）。</p>
            </div>
          ) : (
            results.map((item, idx) => {
              const colorMeta = item.colorTag ? QUESTION_COLOR_MAP[item.colorTag as keyof typeof QUESTION_COLOR_MAP] : null;
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`gsearch-item ${idx === activeIdx ? 'active' : ''}`}
                  onMouseEnter={() => setActiveIdx(idx)}
                  onClick={() => jumpTo(item)}
                >
                  <div className="gsearch-item-icon">
                    {item.kind === 'formula' ? (
                      <FileSpreadsheet size={16} className="text-yellow" />
                    ) : scope === 'notes' ? (
                      <NotebookPen size={16} className="text-emerald" />
                    ) : (
                      <BookOpen size={16} className="text-sky" />
                    )}
                  </div>
                  <div className="gsearch-item-body">
                    <div className="gsearch-item-head">
                      <span className="gsearch-item-title">{renderHighlighted(item.title, query)}</span>
                      <span className="gsearch-item-badges">
                        {colorMeta && (
                          <span
                            className="gsearch-color-dot"
                            data-color-tag={item.colorTag}
                            title={colorMeta.name}
                          />
                        )}
                        {item.status && item.status !== 'unseen' && (
                          <span className={`q-status ${item.status}`}>
                            {item.status === 'mastered' ? '掌握' : item.status === 'partial' ? '半会' : '错题'}
                          </span>
                        )}
                      </span>
                    </div>
                    <div className="gsearch-item-meta">{item.meta}</div>
                    {item.snippet && (
                      <div className="gsearch-item-snippet">{renderHighlighted(item.snippet, query)}</div>
                    )}
                  </div>
                  <ArrowRight size={14} className="gsearch-item-arrow" />
                </button>
              );
            })
          )}
        </div>

        <div className="gsearch-footer">
          <span>
            {!fullHydrated
              ? '正在同步历年全量真题索引…'
              : (
                <>
                  <kbd>↑</kbd> <kbd>↓</kbd> 选择 · <kbd>Enter</kbd> 直达 · <kbd>Ctrl+K</kbd> 随时唤起
                </>
              )}
          </span>
        </div>
      </div>
    </div>,
    document.body
  );
};

export default GlobalSearchModal;
