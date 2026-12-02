import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  Bookmark,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Eye,
  EyeOff,
  Flag,
  Grid,
  HelpCircle,
  Link2,
  Maximize2,
  Minimize2,
  NotebookPen,
  PenTool,
  Shuffle,
  X,
} from 'lucide-react';
import { useData } from '../context/DataContext';
import { useStudy } from '../context/StudyContext';
import { useCompanionOptional } from '../context/CompanionContext';
import { Mascot, MascotTip } from '../components/Mascot';
import { MathText } from '../components/MathText';
import { FigureGallery } from '../components/FigureGallery';
import { QuestionColorPicker } from '../components/QuestionColorPicker';
import { ErrataReportModal } from '../components/ErrataReportModal';
import { MathNoteEditor } from '../components/MathNoteEditor';
const SketchPad = lazy(() =>
  import('../components/SketchPad').then((m) => ({ default: m.SketchPad }))
);
import { findRelatedQuestions, isQuestionDueForReview } from '../utils/studyIntelligence';
import {
  QUESTION_TYPE_LABELS,
  type Question,
  type QuestionColorTag,
  type QuestionType,
} from '../types';
import {
  isQuestionColorTag,
  QUESTION_COLOR_MAP,
  QUESTION_COLOR_PRESETS,
} from '../utils/colorTags';

export const PracticePage: React.FC = () => {
  const { currentCourse, allQuestions, yearsMeta, papersByYear, chapters, chapterMap, resolveCourseAsset } =
    useData();
  const {
    state,
    getRecord,
    recordAttempt,
    toggleFavorite,
    setQuestionColorTag,
    saveQuestionNote,
    saveQuestionDraft,
    trackQuestionReviewed,
    updateSettings,
  } = useStudy();
  const companionCtx = useCompanionOptional();
  const [searchParams, setSearchParams] = useSearchParams();
  const railRef = useRef<HTMLDivElement | null>(null);

  const availableTypes = useMemo(
    () => Array.from(new Set(allQuestions.map((q) => q.type))),
    [allQuestions]
  );

  const rawYear = searchParams.get('year') ? Number(searchParams.get('year')) : 0;
  const rawChapter = searchParams.get('chapter') ? Number(searchParams.get('chapter')) : 0;
  const rawType = (searchParams.get('type') as QuestionType | 'all') || 'all';
  const rawPool = searchParams.get('pool') || 'all';
  const rawColor = searchParams.get('color') || '';

  const yearFilter = rawYear && papersByYear[rawYear] ? rawYear : 0;
  const chapterFilter = rawChapter && chapterMap[rawChapter] ? rawChapter : 0;
  const typeFilter: QuestionType | 'all' =
    rawType !== 'all' && availableTypes.includes(rawType) ? rawType : 'all';
  const poolFilter: 'all' | 'unmastered' | 'wrong' | 'due' | 'fav' | 'colored' =
    rawPool === 'unmastered' ||
    rawPool === 'wrong' ||
    rawPool === 'due' ||
    rawPool === 'fav' ||
    rawPool === 'colored'
      ? rawPool
      : 'all';
  const colorFilter: QuestionColorTag | '' = isQuestionColorTag(rawColor) ? rawColor : '';
  const kpFilter = searchParams.get('kp') || '';
  const methodFilter = searchParams.get('method') || '';
  const paramQid = searchParams.get('qid') || '';

  const [shuffledIds, setShuffledIds] = useState<string[] | null>(null);
  const [railExpanded, setRailExpanded] = useState(false);
  const [focusMode, setFocusMode] = useState(false);
  const [sketchOpen, setSketchOpen] = useState(false);
  const [errataTarget, setErrataTarget] = useState<Question | null>(null);
  const [colorPickerOpen, setColorPickerOpen] = useState(false);
  const [spotlightColor, setSpotlightColor] = useState<QuestionColorTag | null>(null);
  const [colorPulse, setColorPulse] = useState<{ qid: string; seq: number } | null>(null);
  const colorPulseTimerRef = useRef<number | null>(null);
  const colorPulseSeqRef = useRef(0);

  useEffect(() => {
    setShuffledIds(null);
  }, [currentCourse.id]);

  const updateFilters = useCallback(
    (patch: Record<string, string | number | null>) => {
      const next = new URLSearchParams(searchParams);
      next.delete('qid');
      for (const [k, v] of Object.entries(patch)) {
        if (v === null || v === '' || v === 0 || v === '0' || v === 'all') {
          next.delete(k);
        } else {
          next.set(k, String(v));
        }
      }
      setShuffledIds(null);
      setSearchParams(next, { replace: true });
    },
    [searchParams, setSearchParams]
  );

  const baseQueue = useMemo(() => {
    let list: Question[] = allQuestions;
    if (yearFilter > 0) list = list.filter((q) => q.year === yearFilter);
    if (chapterFilter > 0) list = list.filter((q) => q.chapter === chapterFilter);
    if (typeFilter !== 'all') list = list.filter((q) => q.type === typeFilter);
    if (kpFilter) list = list.filter((q) => q.kps.includes(kpFilter));
    if (methodFilter) list = list.filter((q) => q.method === methodFilter);
    if (poolFilter === 'unmastered') {
      list = list.filter((q) => getRecord(q.id).status !== 'mastered');
    } else if (poolFilter === 'wrong') {
      list = list.filter((q) => getRecord(q.id).inWrongBook);
    } else if (poolFilter === 'due') {
      list = list.filter((q) => isQuestionDueForReview(getRecord(q.id)));
    } else if (poolFilter === 'fav') {
      list = list.filter((q) => getRecord(q.id).favorite);
    } else if (poolFilter === 'colored') {
      list = list.filter((q) => Boolean(getRecord(q.id).colorTag));
    }
    if (colorFilter) {
      list = list.filter((q) => getRecord(q.id).colorTag === colorFilter);
    }
    if (shuffledIds) {
      const orderMap = new Map(shuffledIds.map((id, i) => [id, i]));
      list = [...list].sort((a, b) => (orderMap.get(a.id) ?? 999) - (orderMap.get(b.id) ?? 999));
    }
    return list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    allQuestions,
    yearFilter,
    chapterFilter,
    typeFilter,
    kpFilter,
    methodFilter,
    poolFilter,
    colorFilter,
    shuffledIds,
  ]);

  const queueStats = useMemo(() => {
    let mastered = 0;
    let partial = 0;
    let wrong = 0;
    for (const q of baseQueue) {
      const st = getRecord(q.id).status;
      if (st === 'mastered') mastered++;
      else if (st === 'partial') partial++;
      else if (st === 'wrong') wrong++;
    }
    return { mastered, partial, wrong, total: baseQueue.length };
  }, [baseQueue, getRecord]);

  const queueColorSummary = useMemo(() => {
    const counts: Partial<Record<QuestionColorTag, number>> = {};
    let total = 0;
    for (const q of baseQueue) {
      const tag = getRecord(q.id).colorTag;
      if (tag) {
        counts[tag] = (counts[tag] ?? 0) + 1;
        total++;
      }
    }
    return { counts, total };
  }, [baseQueue, getRecord]);

  useEffect(() => {
    if (spotlightColor && !queueColorSummary.counts[spotlightColor]) {
      setSpotlightColor(null);
    }
  }, [spotlightColor, queueColorSummary]);

  useEffect(() => {
    return () => {
      if (colorPulseTimerRef.current !== null) {
        window.clearTimeout(colorPulseTimerRef.current);
      }
    };
  }, []);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [judgePicked, setJudgePicked] = useState<boolean | null>(null);
  const [choicePicked, setChoicePicked] = useState<string>('');
  const [peekTags, setPeekTags] = useState(false);
  const [noteOpen, setNoteOpen] = useState(false);

  useEffect(() => {
    if (paramQid && baseQueue.length > 0) {
      const idx = baseQueue.findIndex((q) => q.id === paramQid);
      if (idx >= 0) {
        setCurrentIndex(idx);
        return;
      }
    }
    setCurrentIndex(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    paramQid,
    yearFilter,
    chapterFilter,
    typeFilter,
    kpFilter,
    methodFilter,
    poolFilter,
    colorFilter,
    currentCourse.id,
  ]);

  useEffect(() => {
    if (baseQueue.length > 0 && currentIndex >= baseQueue.length) {
      setCurrentIndex(baseQueue.length - 1);
    }
  }, [baseQueue.length, currentIndex]);

  useEffect(() => {
    if (!railExpanded) return;
    const rail = railRef.current;
    if (!rail) return;
    const activeDot = rail.querySelector<HTMLElement>('.q-rail-dot.current');
    if (!activeDot) return;
    const dotTop = activeDot.offsetTop;
    const dotBottom = dotTop + activeDot.offsetHeight;
    if (dotTop < rail.scrollTop) {
      rail.scrollTop = Math.max(0, dotTop - 4);
    } else if (dotBottom > rail.scrollTop + rail.clientHeight) {
      rail.scrollTop = dotBottom - rail.clientHeight + 4;
    }
  }, [currentIndex, baseQueue.length, railExpanded]);

  const currentQuestion = baseQueue[currentIndex] ?? null;

  useEffect(() => {
    setRevealed(false);
    setJudgePicked(null);
    setChoicePicked('');
    setPeekTags(false);
    setColorPickerOpen(false);
    if (currentQuestion) {
      const rec = getRecord(currentQuestion.id);
      setNoteOpen(Boolean(rec.note));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentQuestion?.id]);

  const handleColorTagChange = useCallback(
    (qid: string, nextColor: QuestionColorTag | null) => {
      setQuestionColorTag(qid, nextColor);
      colorPulseSeqRef.current += 1;
      setColorPulse({ qid, seq: colorPulseSeqRef.current });
      if (colorPulseTimerRef.current !== null) {
        window.clearTimeout(colorPulseTimerRef.current);
      }
      colorPulseTimerRef.current = window.setTimeout(() => {
        setColorPulse(null);
        colorPulseTimerRef.current = null;
      }, 720);
    },
    [setQuestionColorTag]
  );

  const goPrev = useCallback(() => {
    setCurrentIndex((idx) => (idx > 0 ? idx - 1 : idx));
  }, []);

  const goNext = useCallback(() => {
    setCurrentIndex((idx) => (idx + 1 < baseQueue.length ? idx + 1 : idx));
  }, [baseQueue.length]);

  const toggleRevealed = useCallback(() => {
    if (!revealed && currentQuestion) {
      trackQuestionReviewed(currentQuestion.id);
    }
    setRevealed((v) => !v);
  }, [currentQuestion, revealed, trackQuestionReviewed]);

  const handleJudgeAnswer = useCallback(
    (choice: boolean) => {
      if (!currentQuestion || currentQuestion.type !== 'judge') return;
      setJudgePicked(choice);
      setRevealed(true);
      const isCorrect = choice === currentQuestion.judgeAnswer;
      recordAttempt(currentQuestion.id, isCorrect ? 'mastered' : 'wrong', { judgeChoice: choice });
    },
    [currentQuestion, recordAttempt]
  );

  const handleSingleChoice = useCallback(
    (label: string) => {
      if (!currentQuestion || currentQuestion.type !== 'single_choice') return;
      setChoicePicked(label);
      setRevealed(true);
      const ans = (currentQuestion.choiceAnswer ?? '').trim().toUpperCase();
      const isCorrect = label.toUpperCase() === ans;
      recordAttempt(currentQuestion.id, isCorrect ? 'mastered' : 'wrong', { choice: label });
    },
    [currentQuestion, recordAttempt]
  );

  const handleSelfRate = useCallback(
    (status: 'mastered' | 'partial' | 'wrong') => {
      if (!currentQuestion) return;
      const curRec = getRecord(currentQuestion.id);
      recordAttempt(currentQuestion.id, status, { draft: curRec.userDraft });
      if (currentIndex + 1 < baseQueue.length) {
        setCurrentIndex((idx) => idx + 1);
      }
    },
    [currentQuestion, getRecord, recordAttempt, currentIndex, baseQueue.length]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (document.querySelector('.sketchpad-fullscreen-backdrop')) return;
      if (!currentQuestion) return;

      if (colorPickerOpen && !e.ctrlKey && !e.metaKey && !e.altKey) {
        if (e.key === '0') {
          e.preventDefault();
          handleColorTagChange(currentQuestion.id, null);
          return;
        }
        const digit = Number(e.key);
        if (digit >= 1 && digit <= QUESTION_COLOR_PRESETS.length) {
          e.preventDefault();
          const preset = QUESTION_COLOR_PRESETS[digit - 1];
          const curTag = getRecord(currentQuestion.id).colorTag;
          handleColorTagChange(currentQuestion.id, curTag === preset.id ? null : preset.id);
          return;
        }
      }

      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goPrev();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        goNext();
      } else if (e.key === ' ') {
        e.preventDefault();
        toggleRevealed();
      } else if (e.key.toLowerCase() === 'c' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        setColorPickerOpen((v) => !v);
      } else if (e.key.toLowerCase() === 's' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        toggleFavorite(currentQuestion.id);
      } else if (currentQuestion.type === 'judge' && !revealed) {
        if (e.key === '1' || e.key.toLowerCase() === 't') handleJudgeAnswer(true);
        else if (e.key === '2' || e.key.toLowerCase() === 'f') handleJudgeAnswer(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    currentQuestion,
    revealed,
    colorPickerOpen,
    goPrev,
    goNext,
    toggleFavorite,
    toggleRevealed,
    handleJudgeAnswer,
    handleColorTagChange,
    getRecord,
  ]);

  const handleShuffle = () => {
    const ids = baseQueue.map((q) => q.id);
    for (let i = ids.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [ids[i], ids[j]] = [ids[j], ids[i]];
    }
    setShuffledIds(ids);
    setCurrentIndex(0);
  };

  const clearSpecialFilters = useCallback(() => {
    setShuffledIds(null);
    setSearchParams({}, { replace: true });
  }, [setSearchParams]);

  if (allQuestions.length === 0) {
    return (
      <div className="practice-shell">
        <div className="empty-state-card">
          <Mascot pose="study" size={140} />
          <span className="hud-code">MODULE // PENDING_IMPORT</span>
          <h3>「{currentCourse.name}」真题包待导入</h3>
          <p>当前板块考纲与核心公式已就绪，导入第一套真题 JSON 后即可开始逐题刷题。</p>
          <div className="hero-cta-row">
            <Link to="/chapters" className="btn btn-secondary">
              浏览考纲章节
            </Link>
            <Link to="/formulas" className="btn btn-primary">
              背诵核心公式
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const rec = currentQuestion ? getRecord(currentQuestion.id) : null;
  const chInfo = currentQuestion ? chapterMap[currentQuestion.chapter] : null;
  const tagsVisible = !state.settings.hideTagsBeforeAnswer || revealed || peekTags;
  const totalQ = Math.max(1, queueStats.total);

  return (
    <div className="practice-shell">
      {!focusMode && (
        <div className="practice-filter-bar">
          <div className="filter-selects">
            <select
              className="ui-select"
              value={yearFilter}
              onChange={(e) => updateFilters({ year: Number(e.target.value) })}
              aria-label="按年份筛选"
            >
              <option value={0}>全部年份 ({allQuestions.length}题)</option>
              {yearsMeta
                .filter((ym) => ym.status === 'ready')
                .map((ym) => (
                  <option key={ym.year} value={ym.year}>
                    {ym.year} 真题 ({ym.questionCount}题)
                  </option>
                ))}
            </select>

            <select
              className="ui-select"
              value={chapterFilter}
              onChange={(e) => updateFilters({ chapter: Number(e.target.value) })}
              aria-label="按章节筛选"
            >
              <option value={0}>全部章节 ({chapters.length}章)</option>
              {chapters.map((c) => (
                <option key={c.chapter} value={c.chapter}>
                  第 {c.chapter} 章 · {c.name}
                </option>
              ))}
            </select>

            <select
              className="ui-select"
              value={typeFilter}
              onChange={(e) => updateFilters({ type: e.target.value })}
              aria-label="按题型筛选"
            >
              <option value="all">全部题型</option>
              {availableTypes.map((tp) => (
                <option key={tp} value={tp}>
                  {QUESTION_TYPE_LABELS[tp] ?? tp}
                </option>
              ))}
            </select>

            <select
              className="ui-select"
              value={poolFilter}
              onChange={(e) => updateFilters({ pool: e.target.value })}
              aria-label="按范围筛选"
            >
              <option value="all">全部题目</option>
              <option value="unmastered">仅刷未掌握</option>
              <option value="wrong">仅刷错题本</option>
              <option value="due">今日到期复习 (SRS)</option>
              <option value="fav">仅刷收藏夹</option>
              <option value="colored">仅刷已标注颜色</option>
            </select>

            {(kpFilter || methodFilter) && (
              <button
                type="button"
                className="active-filter-chip"
                onClick={() => updateFilters({ kp: null, method: null })}
              >
                <span>{kpFilter ? `考点：${kpFilter}` : `方法：${methodFilter}`}</span>
                <X size={13} />
              </button>
            )}

            {colorFilter && (
              <button
                type="button"
                className="active-filter-chip color-filter-chip"
                data-color-tag={colorFilter}
                onClick={() => updateFilters({ color: null })}
                title="点击清除颜色筛选"
              >
                <i className="color-chip-dot" aria-hidden="true" />
                <span>标注：{QUESTION_COLOR_MAP[colorFilter].shortLabel}</span>
                <X size={13} />
              </button>
            )}
          </div>

          <div className="filter-right-tools">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() =>
                updateSettings({ hideTagsBeforeAnswer: !state.settings.hideTagsBeforeAnswer })
              }
            >
              {state.settings.hideTagsBeforeAnswer ? <EyeOff size={14} /> : <Eye size={14} />}
              {state.settings.hideTagsBeforeAnswer ? '答前藏考点' : '始终显考点'}
            </button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={handleShuffle}>
              <Shuffle size={14} /> 乱序
            </button>
          </div>
        </div>
      )}

      {baseQueue.length === 0 ? (
        <div className="empty-state-card">
          <Mascot pose="think" size={130} />
          <span className="hud-code">QUEUE // EMPTY</span>
          <h3>当前筛选条件下暂无题目</h3>
          <p>可能是该范围题目已全部掌握，或尚未添加收藏 / 错题。</p>
          <button type="button" className="btn btn-primary" onClick={clearSpecialFilters}>
            重置筛选条件
          </button>
        </div>
      ) : (
        currentQuestion &&
        rec && (
          <>
            {/* Compact Queue HUD Strip + Collapsible Matrix Drawer */}
            <div className="queue-hud-bar">
              <div className="queue-hud-top">
                <div className="queue-hud-left">
                  <span className="hud-code">QUEUE //</span>
                  <span className="queue-counter-big">
                    {String(currentIndex + 1).padStart(2, '0')} / {baseQueue.length}
                  </span>
                  <span className="queue-mini-stats">
                    <span className="text-emerald">掌握 {queueStats.mastered}</span>
                    <span>·</span>
                    <span className="text-amber">半会 {queueStats.partial}</span>
                    <span>·</span>
                    <span className="text-coral">错题 {queueStats.wrong}</span>
                  </span>
                  {companionCtx && (
                    <Link
                      to="/companion"
                      className={`queue-mission-chip ${companionCtx.todayPracticedCount >= 5 ? 'done' : ''}`}
                      title="查看今日小鱼干任务与奖励"
                    >
                      今日任务 {Math.min(5, companionCtx.todayPracticedCount)}/5
                      {companionCtx.claimableCount > 0 && (
                        <span className="queue-mission-dot">{companionCtx.claimableCount}可领</span>
                      )}
                    </Link>
                  )}
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setRailExpanded((v) => !v)}
                    aria-expanded={railExpanded}
                  >
                    <Grid size={13} />
                    题号矩阵
                    {railExpanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => setFocusMode((v) => !v)}
                    title={focusMode ? '退出专注模式，显示顶部筛选栏' : '进入专注模式，隐藏顶部筛选干扰'}
                  >
                    {focusMode ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
                    {focusMode ? '显示筛选' : '专注'}
                  </button>
                </div>
              </div>

              <div className="queue-progress-rail" title="当前题单掌握进度分布">
                <div className="progress-seg mastered" style={{ width: `${(queueStats.mastered / totalQ) * 100}%` }} />
                <div className="progress-seg partial" style={{ width: `${(queueStats.partial / totalQ) * 100}%` }} />
                <div className="progress-seg wrong" style={{ width: `${(queueStats.wrong / totalQ) * 100}%` }} />
              </div>

              {railExpanded && (
                <div className="q-rail-drawer">
                  {queueColorSummary.total > 0 && (
                    <div className="q-rail-color-bar">
                      <span className="q-rail-color-kicker">
                        COLOR // 已标注 {queueColorSummary.total}
                      </span>
                      <div className="q-rail-color-pills">
                        {QUESTION_COLOR_PRESETS.filter(
                          (preset) => (queueColorSummary.counts[preset.id] ?? 0) > 0
                        ).map((preset) => {
                          const cnt = queueColorSummary.counts[preset.id] ?? 0;
                          const isSpotlight = spotlightColor === preset.id;
                          return (
                            <button
                              key={preset.id}
                              type="button"
                              className={`q-rail-color-pill ${isSpotlight ? 'active' : ''}`}
                              data-color-tag={preset.id}
                              onClick={() =>
                                setSpotlightColor((cur) => (cur === preset.id ? null : preset.id))
                              }
                              title={
                                isSpotlight
                                  ? `取消高亮「${preset.shortLabel}」题目`
                                  : `在矩阵中高亮「${preset.shortLabel}」题目`
                              }
                            >
                              <i className="color-chip-dot" aria-hidden="true" />
                              <span>{preset.shortLabel}</span>
                              <span className="q-rail-color-cnt">{cnt}</span>
                            </button>
                          );
                        })}
                      </div>
                      {spotlightColor && (
                        <div className="q-rail-spotlight-actions">
                          {colorFilter !== spotlightColor && (
                            <button
                              type="button"
                              className="q-rail-spotlight-btn"
                              data-color-tag={spotlightColor}
                              onClick={() => {
                                const target = spotlightColor;
                                setSpotlightColor(null);
                                updateFilters({ color: target });
                              }}
                            >
                              仅刷此色
                            </button>
                          )}
                          <button
                            type="button"
                            className="q-rail-spotlight-clear"
                            onClick={() => setSpotlightColor(null)}
                          >
                            取消高亮
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  <div ref={railRef} className="q-rail">
                    {baseQueue.map((q, idx) => {
                      const r = getRecord(q.id);
                      const tagPreset = r.colorTag ? QUESTION_COLOR_MAP[r.colorTag] : null;
                      const isCurrent = idx === currentIndex;
                      const isPulsing = colorPulse?.qid === q.id;
                      const pulseCls = isPulsing
                        ? colorPulse.seq % 2 === 0
                          ? 'color-pulse-a'
                          : 'color-pulse-b'
                        : '';
                      const spotlightCls = spotlightColor
                        ? r.colorTag === spotlightColor
                          ? 'spotlight-match'
                          : 'spotlight-dim'
                        : '';
                      return (
                        <button
                          key={q.id}
                          type="button"
                          className={`q-rail-dot ${isCurrent ? 'current' : ''} status-${r.status} ${
                            r.colorTag ? 'has-color-tag' : ''
                          } ${pulseCls} ${spotlightCls}`}
                          data-color-tag={r.colorTag}
                          onClick={() => setCurrentIndex(idx)}
                          title={`${q.year} 第 ${q.no} 题：${q.title}${
                            tagPreset ? ` · [${tagPreset.name}]` : ''
                          }`}
                        >
                          {yearFilter === 0 && baseQueue.length > 30
                            ? `${String(q.year).slice(-2)}·${q.no}`
                            : q.no}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Academic Precision Question Studio Card */}
            <article
              className={`studio-card ${rec.colorTag ? 'has-color-tag' : ''} ${
                colorPulse?.qid === currentQuestion.id
                  ? colorPulse.seq % 2 === 0
                    ? 'card-color-sweep-a'
                    : 'card-color-sweep-b'
                  : ''
              }`}
              data-color-tag={rec.colorTag}
            >
              <div className="studio-header">
                <div className="q-meta-left">
                  <span className="q-year-pill">{currentQuestion.year} 真题</span>
                  <span className="q-no-badge">
                    T{String(currentQuestion.no).padStart(2, '0')} · {QUESTION_TYPE_LABELS[currentQuestion.type]}
                  </span>
                  <span className="q-score-badge">{currentQuestion.score} 分</span>
                  <span className="q-diff-badge">难度 {'★'.repeat(currentQuestion.difficulty)}</span>

                  {rec.colorTag && (
                    <button
                      type="button"
                      className="q-color-meta-pill"
                      data-color-tag={rec.colorTag}
                      onClick={() => setColorPickerOpen((v) => !v)}
                      title="点击切换或清除标注颜色"
                    >
                      <i className="color-chip-dot" aria-hidden="true" />
                      {QUESTION_COLOR_MAP[rec.colorTag].shortLabel}
                    </button>
                  )}

                  {tagsVisible ? (
                    <>
                      {chInfo && (
                        <Link
                          to={`/practice?chapter=${currentQuestion.chapter}`}
                          className="q-tag chapter-tag"
                        >
                          第{currentQuestion.chapter}章 · {chInfo.name}
                        </Link>
                      )}
                      {currentQuestion.kps.map((kp) => (
                        <Link
                          key={kp}
                          to={`/practice?kp=${encodeURIComponent(kp)}`}
                          className="q-tag kp-tag"
                        >
                          {kp}
                        </Link>
                      ))}
                      <Link
                        to={`/practice?method=${encodeURIComponent(currentQuestion.method)}`}
                        className="q-tag method-tag"
                      >
                        方法：{currentQuestion.method}
                      </Link>
                    </>
                  ) : (
                    <button
                      type="button"
                      className="peek-tags-btn"
                      onClick={() => setPeekTags(true)}
                    >
                      <HelpCircle size={13} /> 提示考点与方法
                    </button>
                  )}
                </div>

                <div className="q-meta-right">
                  <QuestionColorPicker
                    value={rec.colorTag}
                    onChange={(next) => handleColorTagChange(currentQuestion.id, next)}
                    open={colorPickerOpen}
                    onOpenChange={setColorPickerOpen}
                    showShortcutHints
                    titleSuffix=" (快捷键 C)"
                  />
                  <button
                    type="button"
                    className={`icon-action-btn ${rec.favorite ? 'fav-active' : ''}`}
                    onClick={() => toggleFavorite(currentQuestion.id)}
                    title="收藏本题 (快捷键 S)"
                  >
                    <Bookmark size={16} fill={rec.favorite ? 'currentColor' : 'none'} />
                  </button>
                  <button
                    type="button"
                    className={`icon-action-btn ${noteOpen ? 'note-active' : ''}`}
                    onClick={() => setNoteOpen((v) => !v)}
                    title="记录本题私人笔记"
                  >
                    <NotebookPen size={16} />
                  </button>
                </div>
              </div>

              <div key={currentQuestion.id} className="q-switch-fade">
                {currentQuestion.note && (
                  <div className="q-calc-const-note">
                    <MathText text={currentQuestion.note} inline />
                  </div>
                )}

                <div className="studio-stem">
                  <MathText text={currentQuestion.stem} />
                </div>

                {currentQuestion.figures.length > 0 && (
                  <FigureGallery figures={currentQuestion.figures} variant="exam" />
                )}
              </div>

              {/* Interactive Answering Zone */}
              {currentQuestion.type === 'judge' ? (
                <div className="judge-action-zone">
                  <button
                    type="button"
                    className={`judge-choice-btn ${
                      judgePicked === true
                        ? currentQuestion.judgeAnswer === true
                          ? 'correct'
                          : 'wrong'
                        : revealed && currentQuestion.judgeAnswer === true
                          ? 'correct-outline'
                          : ''
                    }`}
                    onClick={() => handleJudgeAnswer(true)}
                  >
                    <Check size={17} /> 正确（√） <kbd>1</kbd>
                  </button>
                  <button
                    type="button"
                    className={`judge-choice-btn ${
                      judgePicked === false
                        ? currentQuestion.judgeAnswer === false
                          ? 'correct'
                          : 'wrong'
                        : revealed && currentQuestion.judgeAnswer === false
                          ? 'correct-outline'
                          : ''
                    }`}
                    onClick={() => handleJudgeAnswer(false)}
                  >
                    <X size={17} /> 错误（×） <kbd>2</kbd>
                  </button>

                  {judgePicked !== null && (
                    <MascotTip
                      pose={judgePicked === currentQuestion.judgeAnswer ? 'cheer' : 'think'}
                      tone={judgePicked === currentQuestion.judgeAnswer ? 'ok' : 'warn'}
                      size={64}
                      className="judge-mascot-tip"
                    >
                      {judgePicked === currentQuestion.judgeAnswer
                        ? companionCtx &&
                          !companionCtx.activeMascot.isDefaultDafeyu &&
                          companionCtx.companion.applyGlobally
                          ? companionCtx.activeMascot.judgeOkQuote
                          : '判断正确！本题已归档为已掌握，继续保持节奏～'
                        : companionCtx &&
                            !companionCtx.activeMascot.isDefaultDafeyu &&
                            companionCtx.companion.applyGlobally
                          ? companionCtx.activeMascot.judgeWarnQuote
                          : '判断失误！已自动同步至错题本，展开下方精解核查陷阱吧。'}
                    </MascotTip>
                  )}
                </div>
              ) : currentQuestion.type === 'single_choice' && currentQuestion.options ? (
                <div className="choice-options-grid interactive">
                  {currentQuestion.options.map((opt) => {
                    const ans = (currentQuestion.choiceAnswer ?? '').trim().toUpperCase();
                    const optLabel = opt.label.trim().toUpperCase();
                    const picked = choicePicked.trim().toUpperCase() === optLabel;
                    const cls = picked
                      ? optLabel === ans
                        ? 'correct'
                        : 'wrong'
                      : revealed && optLabel === ans
                        ? 'correct-outline'
                        : '';
                    return (
                      <button
                        key={opt.label}
                        type="button"
                        className={`choice-opt-btn ${cls}`}
                        onClick={() => handleSingleChoice(opt.label)}
                      >
                        <span className="opt-badge">{opt.label}</span>
                        <MathText text={opt.text} inline />
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="subjective-draft-zone">
                  <textarea
                    className="draft-textarea"
                    rows={['calc', 'proof', 'short'].includes(currentQuestion.type) ? 3 : 2}
                    placeholder={
                      ['calc', 'proof'].includes(currentQuestion.type)
                        ? '手算草稿核对区：可先在纸上演算，在此记下各问最终得数或关键方程再对答案…'
                        : '在此输入你的答案或分析要点，再展开标准解析比对…'
                    }
                    value={rec.userDraft ?? ''}
                    onChange={(e) => saveQuestionDraft(currentQuestion.id, e.target.value)}
                  />
                </div>
              )}

              <div className="sketch-trigger-row">
                <button
                  type="button"
                  className={`btn btn-secondary btn-sm ${sketchOpen ? 'active' : ''}`}
                  onClick={() => setSketchOpen((v) => !v)}
                >
                  <PenTool size={14} /> {sketchOpen ? '收起手写草稿画板' : '展开手写草稿画板（支持载入题图涂画）'}
                </button>
              </div>

              {sketchOpen && (
                <Suspense fallback={<div className="sketchpad-loading">正在初始化矢量草稿画板…</div>}>
                  <SketchPad
                    courseId={currentCourse.id}
                    questionId={currentQuestion.id}
                    questionLabel={`${currentQuestion.year}·T${currentQuestion.no} ${currentQuestion.title}`}
                    figures={currentQuestion.figures}
                    resolveAsset={resolveCourseAsset}
                  />
                </Suspense>
              )}

              <div className="studio-action-bar">
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={currentIndex === 0}
                  onClick={goPrev}
                >
                  <ChevronLeft size={16} /> 上一题
                </button>

                <button
                  type="button"
                  className={revealed ? 'btn btn-secondary' : 'btn btn-tactical'}
                  onClick={toggleRevealed}
                >
                  {revealed ? '收起答案与解析 (Space)' : '展开参考答案与规范解析 (Space)'}
                </button>

                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={currentIndex + 1 >= baseQueue.length}
                  onClick={goNext}
                >
                  下一题 <ChevronRight size={16} />
                </button>
              </div>

              {noteOpen && (
                <MathNoteEditor
                  label="我的本题心得 / 易错笔记（自动保存 · 支持 $LaTeX$ 公式）"
                  rows={2}
                  placeholder="记录自己卡壳的步骤、易混公式（如 $z + \\frac{p}{\\gamma} + \\frac{\\alpha v^2}{2g} = C$）或二刷提醒…"
                  value={rec.note ?? ''}
                  onChange={(next) => saveQuestionNote(currentQuestion.id, next)}
                  onClear={() => saveQuestionNote(currentQuestion.id, '')}
                />
              )}

              {revealed && (
                <div className="q-solution-panel studio-sol">
                  <div className="sol-topic-row">
                    <span className="sol-topic-title">
                      核心考点：<MathText text={currentQuestion.title} inline />
                    </span>
                    <div className="sol-topic-actions">
                      <span className="ai-gen-notice">AI 辅助精解与自拟采分点 · 仅供学习参考</span>
                      <button
                        type="button"
                        className="errata-inline-btn"
                        onClick={() => setErrataTarget(currentQuestion)}
                      >
                        <Flag size={12} /> 发现勘误？
                      </button>
                    </div>
                  </div>

                  <div className="sol-answer-box">
                    <span className="sol-badge">ANSWER // 参考答案</span>
                    <div className="sol-answer-content">
                      <MathText text={currentQuestion.answer} />
                    </div>
                  </div>

                  <div className="self-eval-box">
                    <span className="self-eval-prompt">EVAL // 对照答案自评掌握度（同步错题本并触发 +5 小鱼干掉落）：</span>
                    <div className="self-eval-btns">
                      <button
                        type="button"
                        className={`eval-btn mastered ${rec.status === 'mastered' ? 'selected' : ''}`}
                        onClick={() => handleSelfRate('mastered')}
                      >
                        ✓ 完全掌握
                      </button>
                      <button
                        type="button"
                        className={`eval-btn partial ${rec.status === 'partial' ? 'selected' : ''}`}
                        onClick={() => handleSelfRate('partial')}
                      >
                        ~ 半会·需巩固
                      </button>
                      <button
                        type="button"
                        className={`eval-btn wrong ${rec.status === 'wrong' ? 'selected' : ''}`}
                        onClick={() => handleSelfRate('wrong')}
                      >
                        ✗ 不会·入错题本
                      </button>
                    </div>
                  </div>

                  {currentQuestion.rubric && (
                    <div className="sol-rubric-preview">
                      <div className="sol-section-label">
                        RUBRIC // 步骤采分点参考（满分 {currentQuestion.score} 分）
                      </div>
                      <ul className="rubric-list">
                        {currentQuestion.rubric.map((rItem, i) => (
                          <li key={i}>
                            <span className="rubric-pts">+{String(rItem.pts).padStart(2, '0')} 分</span>
                            <MathText text={rItem.label} inline />
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div className="sol-detail-box">
                    <div className="sol-section-label">DERIVATION // 规范推导与详细解析</div>
                    <MathText text={currentQuestion.analysis} />
                    {currentQuestion.analysisFigures.length > 0 && (
                      <FigureGallery figures={currentQuestion.analysisFigures} variant="solution" />
                    )}
                  </div>

                  {currentQuestion.pitfalls && (
                    <div className="sol-pitfall-box">
                      <div className="pitfall-title">
                        <AlertTriangle size={15} /> CAUTION // 考点与易错提示
                      </div>
                      <MathText text={currentQuestion.pitfalls} />
                    </div>
                  )}

                  {(() => {
                    const related = findRelatedQuestions(currentQuestion, allQuestions, getRecord, 3);
                    if (related.length === 0) return null;
                    return (
                      <div className="related-questions-box">
                        <div className="sol-section-label">
                          <Link2 size={13} /> RELATED // 同考点 / 同方法历年母题推荐
                        </div>
                        <div className="related-questions-grid">
                          {related.map((rq) => {
                            const rRec = getRecord(rq.id);
                            return (
                              <Link
                                key={rq.id}
                                to={`/practice?qid=${encodeURIComponent(rq.id)}`}
                                className="related-q-card"
                              >
                                <div className="related-q-top">
                                  <span className="hud-code">
                                    {rq.year}·T{rq.no}
                                  </span>
                                  <span className="q-score-badge">{rq.score} 分</span>
                                  {rRec.status !== 'unseen' && (
                                    <span className={`q-status ${rRec.status}`}>
                                      {rRec.status === 'mastered'
                                        ? '掌握'
                                        : rRec.status === 'partial'
                                          ? '半会'
                                          : '错题'}
                                    </span>
                                  )}
                                </div>
                                <div className="related-q-title">
                                  <MathText text={rq.title} inline />
                                </div>
                                <span className="related-q-method">方法：{rq.method}</span>
                              </Link>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })()}
                </div>
              )}

              <div className="shortcut-footer">
                SHORTCUTS // <kbd>←</kbd> <kbd>→</kbd> 切题 · <kbd>Space</kbd> 显隐解析 · 判断题{' '}
                <kbd>1</kbd>/<kbd>2</kbd> · <kbd>C</kbd> 标注颜色 · <kbd>S</kbd> 收藏
              </div>
            </article>
          </>
        )
      )}

      <ErrataReportModal
        question={errataTarget}
        course={currentCourse}
        onClose={() => setErrataTarget(null)}
      />
    </div>
  );
};
