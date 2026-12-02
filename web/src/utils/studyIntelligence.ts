import type {
  ChapterInfo,
  CourseMeta,
  ExamPaper,
  ExamSection,
  Question,
  QuestionRecord,
} from '../types';

export const SRS_INTERVAL_DAYS = [1, 3, 7, 15, 30] as const;
export const DAY_MS = 86_400_000;

export function getNextReviewTimestamp(stage: number, now = Date.now()): number {
  const idx = Math.max(0, Math.min(SRS_INTERVAL_DAYS.length - 1, Math.floor(stage)));
  return now + SRS_INTERVAL_DAYS[idx] * DAY_MS;
}

export function isQuestionDueForReview(rec: QuestionRecord, now = Date.now()): boolean {
  if (!rec.inWrongBook) return false;
  const dueAt = rec.nextReviewAt ?? (rec.updatedAt > 0 ? rec.updatedAt + DAY_MS : 0);
  return dueAt <= now;
}

export function formatReviewCountdown(
  rec: QuestionRecord,
  now = Date.now()
): { label: string; isDue: boolean; overdueDays: number; stage: number } {
  const stage = rec.reviewStage ?? 0;
  const dueAt = rec.nextReviewAt ?? (rec.updatedAt > 0 ? rec.updatedAt + DAY_MS : now);
  const diff = dueAt - now;
  if (diff <= 0) {
    const overdueDays = Math.max(0, Math.floor(-diff / DAY_MS));
    return {
      label: overdueDays > 0 ? `已逾期 ${overdueDays} 天 · 待复查` : '今日到期 · 建议重刷',
      isDue: true,
      overdueDays,
      stage,
    };
  }
  const daysLeft = Math.ceil(diff / DAY_MS);
  return {
    label: `第 ${stage + 1} 轮 · ${daysLeft} 天后复习`,
    isDue: false,
    overdueDays: 0,
    stage,
  };
}

export function findRelatedQuestions(
  target: Question,
  allQuestions: Question[],
  getRecord: (id: string) => QuestionRecord,
  limit = 3
): Question[] {
  const targetKps = new Set(target.kps);
  const scored: Array<{ q: Question; score: number }> = [];

  for (const q of allQuestions) {
    if (q.id === target.id) continue;
    let score = 0;
    if (target.method && q.method === target.method) score += 5;
    for (const kp of q.kps) {
      if (targetKps.has(kp)) score += 4;
    }
    if (q.chapter === target.chapter) score += 3;
    if (q.type === target.type) score += 2;
    if (score === 0) continue;

    const rec = getRecord(q.id);
    if (rec.inWrongBook || rec.status === 'wrong' || rec.status === 'partial') {
      score += 1.5;
    } else if (rec.status === 'unseen') {
      score += 0.8;
    }
    scored.push({ q, score });
  }

  scored.sort((a, b) => b.score - a.score || b.q.year - a.q.year || a.q.no - b.q.no);
  return scored.slice(0, limit).map((item) => item.q);
}

export interface ChapterRoiItem {
  chapter: number;
  name: string;
  totalQuestions: number;
  unmasteredCount: number;
  masteredCount: number;
  partialCount: number;
  wrongCount: number;
  avgScorePerYear: number;
  masteryRate: number;
  expectedGain: number;
}

export function computeChapterRoi(
  chapters: ChapterInfo[],
  allQuestions: Question[],
  getRecord: (id: string) => QuestionRecord
): ChapterRoiItem[] {
  const yearSet = new Set(allQuestions.map((q) => q.year));
  const yearCount = Math.max(1, yearSet.size);

  const items: ChapterRoiItem[] = chapters.map((ch) => {
    const qs = allQuestions.filter((q) => q.chapter === ch.chapter);
    const totalScore = qs.reduce((sum, q) => sum + q.score, 0);
    let masteredCount = 0;
    let partialCount = 0;
    let wrongCount = 0;

    for (const q of qs) {
      const st = getRecord(q.id).status;
      if (st === 'mastered') masteredCount++;
      else if (st === 'partial') partialCount++;
      else if (st === 'wrong') wrongCount++;
    }

    const totalQuestions = qs.length;
    const unmasteredCount = Math.max(0, totalQuestions - masteredCount);
    const masteryRate =
      totalQuestions > 0 ? (masteredCount + 0.5 * partialCount) / totalQuestions : 0;
    const avgScorePerYear = totalQuestions > 0 ? +(totalScore / yearCount).toFixed(1) : 0;
    const expectedGain = +(avgScorePerYear * (1 - masteryRate)).toFixed(1);

    return {
      chapter: ch.chapter,
      name: ch.name,
      totalQuestions,
      unmasteredCount,
      masteredCount,
      partialCount,
      wrongCount,
      avgScorePerYear,
      masteryRate,
      expectedGain,
    };
  });

  return items.sort((a, b) => b.expectedGain - a.expectedGain || b.avgScorePerYear - a.avgScorePerYear);
}

export type SmartMockPreset = 'weak-150' | 'sprint-30' | 'big-60';

function getQuestionPriorityScore(q: Question, rec: QuestionRecord): number {
  let base = 10;
  if (rec.status === 'wrong') base = 42;
  else if (rec.status === 'partial') base = 32;
  else if (rec.inWrongBook) base = 28;
  else if (rec.status === 'unseen') base = 18;
  else base = 3;
  return base + Math.min(8, q.year - 2015) * 0.25 + Math.random() * 6;
}

export function generateSmartMockPaper(
  preset: SmartMockPreset,
  course: CourseMeta,
  allQuestions: Question[],
  templatePaper: ExamPaper | undefined,
  getRecord: (id: string) => QuestionRecord
): ExamPaper {
  const scoredPool = allQuestions
    .map((q) => ({ q, p: getQuestionPriorityScore(q, getRecord(q.id)) }))
    .sort((a, b) => b.p - a.p)
    .map((item) => item.q);

  const usedIds = new Set<string>();
  const pickedSections: Array<{ id: string; title: string; description: string; items: Question[] }> = [];

  if (preset === 'sprint-30') {
    const smallTypes = new Set(['judge', 'single_choice', 'multi_choice', 'fill', 'term']);
    const smallPool = scoredPool.filter((q) => smallTypes.has(q.type));
    const chosen = (smallPool.length > 0 ? smallPool : scoredPool).slice(0, 15);
    chosen.forEach((q) => usedIds.add(q.id));
    pickedSections.push({
      id: 'smart-sprint',
      title: '一、高频小题极速专练',
      description: `精选 ${chosen.length} 道易错/未掌握客观与概念小题，限时 30 分钟。`,
      items: chosen,
    });
  } else if (preset === 'big-60') {
    const bigTypes = new Set(['calc', 'proof', 'short']);
    const bigPool = scoredPool.filter((q) => bigTypes.has(q.type));
    const chosen: Question[] = [];
    const seenChapters = new Set<number>();
    for (const q of bigPool) {
      if (!seenChapters.has(q.chapter)) {
        chosen.push(q);
        seenChapters.add(q.chapter);
        usedIds.add(q.id);
        if (chosen.length >= 3) break;
      }
    }
    if (chosen.length < 3) {
      for (const q of bigPool) {
        if (!usedIds.has(q.id)) {
          chosen.push(q);
          usedIds.add(q.id);
          if (chosen.length >= 3) break;
        }
      }
    }
    pickedSections.push({
      id: 'smart-big',
      title: '一、核心大题攻坚训练',
      description: `覆盖 ${seenChapters.size} 个核心章节的高分计算与推导题，限时 60 分钟。`,
      items: chosen,
    });
  } else {
    const templateSections = templatePaper?.sections ?? [];
    if (templateSections.length > 0 && templatePaper) {
      for (const sec of templateSections) {
        const refItems = templatePaper.questions.filter(
          (q) => q.no >= sec.range[0] && q.no <= sec.range[1]
        );
        const typeSet = new Set(refItems.map((q) => q.type));
        const targetCount = Math.max(1, refItems.length);
        const secChosen: Question[] = [];

        for (const q of scoredPool) {
          if (!usedIds.has(q.id) && (typeSet.size === 0 || typeSet.has(q.type))) {
            secChosen.push(q);
            usedIds.add(q.id);
            if (secChosen.length >= targetCount) break;
          }
        }
        if (secChosen.length < targetCount) {
          for (const q of scoredPool) {
            if (!usedIds.has(q.id)) {
              secChosen.push(q);
              usedIds.add(q.id);
              if (secChosen.length >= targetCount) break;
            }
          }
        }
        pickedSections.push({
          id: sec.id,
          title: sec.title,
          description: `薄弱优先抽选 ${secChosen.length} 题（原卷题型权重对齐）`,
          items: secChosen,
        });
      }
    } else {
      const chosen = scoredPool.slice(0, 20);
      pickedSections.push({
        id: 'smart-mixed',
        title: '一、综合薄弱押题卷',
        description: `优先从错题与未掌握池抽选 ${chosen.length} 题。`,
        items: chosen,
      });
    }
  }

  let seq = 1;
  const sections: ExamSection[] = [];
  const questions: Question[] = [];

  for (const sec of pickedSections) {
    if (sec.items.length === 0) continue;
    const startNo = seq;
    let secTotal = 0;
    for (const q of sec.items) {
      questions.push({ ...q, no: seq });
      secTotal += q.score;
      seq += 1;
    }
    sections.push({
      id: sec.id,
      title: sec.title,
      description: sec.description,
      range: [startNo, seq - 1],
      totalScore: secTotal,
    });
  }

  const totalScore = questions.reduce((sum, q) => sum + q.score, 0);
  const durationMinutes = preset === 'sprint-30' ? 30 : preset === 'big-60' ? 60 : 180;
  const labelMap: Record<SmartMockPreset, string> = {
    'weak-150': '智能薄弱押题全真卷',
    'sprint-30': '30 分钟小题极速专练',
    'big-60': '60 分钟大题攻坚专练',
  };

  return {
    year: 0,
    code: course.code,
    subject: `${course.subject} · ${labelMap[preset]}`,
    school: course.school,
    totalScore,
    durationMinutes,
    calculatorAllowed: templatePaper?.calculatorAllowed ?? false,
    examNotes: [
      `本卷由系统按「错题/半会 > 未刷 > 已掌握」优先级动态生成，共 ${questions.length} 题，满分 ${totalScore} 分。`,
      '所有作答与评分结果均实时回写至原历年真题记录与错题本，不影响原真题年份归档。',
    ],
    sections,
    questions,
  };
}
