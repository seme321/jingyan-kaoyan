import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const bundleDir = process.env.TEST_BUNDLE_DIR;
if (!bundleDir) {
  throw new Error('TEST_BUNDLE_DIR is required. Run via `npm run test:unit`.');
}

const {
  DAY_MS,
  getNextReviewTimestamp,
  isQuestionDueForReview,
  formatReviewCountdown,
  findRelatedQuestions,
  computeChapterRoi,
  generateSmartMockPaper,
} = await import(pathToFileURL(path.join(bundleDir, 'studyIntelligence.mjs')).href);

const SAMPLE_QUESTIONS = [
  {
    id: '2026-01',
    year: 2026,
    no: 1,
    type: 'judge',
    score: 2,
    title: '伯努利方程适用条件',
    stem: '恒定元流伯努利方程适用于不可压缩理想流体。',
    note: '',
    figures: [],
    shortAnswer: '对',
    judgeAnswer: true,
    answer: '对',
    analysis: '满足恒定、不可压缩、理想流体及质量力只有重力。',
    analysisFigures: [],
    pitfalls: '',
    chapter: 3,
    kps: ['伯努利方程', '能量方程'],
    method: '概念辨析',
    difficulty: 2,
  },
  {
    id: '2025-05',
    year: 2025,
    no: 5,
    type: 'calc',
    score: 15,
    title: '有压管路能量方程计算',
    stem: '求管路流量与测压管水头。',
    note: '',
    figures: [],
    shortAnswer: '',
    judgeAnswer: null,
    answer: 'Q = 0.05 m^3/s',
    analysis: '列能量方程求解。',
    analysisFigures: [],
    pitfalls: '',
    chapter: 3,
    kps: ['伯努利方程', '沿程水头损失'],
    method: '能量方程法',
    difficulty: 4,
  },
  {
    id: '2024-08',
    year: 2024,
    no: 8,
    type: 'calc',
    score: 20,
    title: '明渠非均匀流水面线分析',
    stem: '定性绘制缓坡渠道水面线。',
    note: '',
    figures: [],
    shortAnswer: '',
    judgeAnswer: null,
    answer: 'M1 型雍水曲线',
    analysis: '判断坡度与水深分区。',
    analysisFigures: [],
    pitfalls: '',
    chapter: 7,
    kps: ['水面线', '临界水深'],
    method: '明渠水面线法',
    difficulty: 4,
  },
];

const EMPTY_REC = {
  status: 'unseen',
  inWrongBook: false,
  favorite: false,
  attempts: 0,
  wrongCount: 0,
  updatedAt: 0,
};

test('SRS interval scheduling and due detection behave deterministically', () => {
  const now = 1_700_000_000_000;
  assert.equal(getNextReviewTimestamp(0, now), now + 1 * DAY_MS);
  assert.equal(getNextReviewTimestamp(2, now), now + 7 * DAY_MS);
  assert.equal(getNextReviewTimestamp(99, now), now + 30 * DAY_MS);

  const dueRec = {
    ...EMPTY_REC,
    inWrongBook: true,
    reviewStage: 1,
    nextReviewAt: now - 2 * DAY_MS,
    updatedAt: now - 5 * DAY_MS,
  };
  assert.equal(isQuestionDueForReview(dueRec, now), true);
  const dueInfo = formatReviewCountdown(dueRec, now);
  assert.equal(dueInfo.isDue, true);
  assert.equal(dueInfo.overdueDays, 2);

  const futureRec = {
    ...EMPTY_REC,
    inWrongBook: true,
    reviewStage: 2,
    nextReviewAt: now + 4 * DAY_MS,
    updatedAt: now,
  };
  assert.equal(isQuestionDueForReview(futureRec, now), false);
  const futureInfo = formatReviewCountdown(futureRec, now);
  assert.equal(futureInfo.isDue, false);
  assert.match(futureInfo.label, /4 天后复习/);
});

test('findRelatedQuestions prioritizes shared knowledge points and chapters', () => {
  const related = findRelatedQuestions(
    SAMPLE_QUESTIONS[0],
    SAMPLE_QUESTIONS,
    () => EMPTY_REC,
    2
  );
  assert.equal(related.length, 1);
  assert.equal(related[0].id, '2025-05');
});

test('computeChapterRoi ranks unmastered high-score chapters first', () => {
  const chapters = [
    { chapter: 3, name: '水动力学基础', weight: '25%', coreKps: [], keyMethods: [] },
    { chapter: 7, name: '明渠非均匀流', weight: '20%', coreKps: [], keyMethods: [] },
  ];
  const records = {
    '2026-01': { ...EMPTY_REC, status: 'mastered' },
    '2025-05': { ...EMPTY_REC, status: 'mastered' },
    '2024-08': { ...EMPTY_REC, status: 'wrong', inWrongBook: true },
  };
  const roi = computeChapterRoi(chapters, SAMPLE_QUESTIONS, (id) => records[id] ?? EMPTY_REC);
  assert.equal(roi[0].chapter, 7);
  assert.ok(roi[0].expectedGain > roi[1].expectedGain);
});

test('generateSmartMockPaper builds valid sectioned exam paper for sprint-30 and big-60', () => {
  const course = {
    id: 'hhu-814',
    name: '河海大学 · 814 水力学',
    shortLabel: '河海 814',
    school: '河海大学',
    code: '814',
    subject: '水力学',
    category: '水利',
    examMetaBadge: '814',
    status: 'ready',
    description: '',
  };
  const paper = generateSmartMockPaper('big-60', course, SAMPLE_QUESTIONS, undefined, () => EMPTY_REC);
  assert.equal(paper.questions.length, 2);
  assert.equal(paper.totalScore, 35);
  assert.ok(paper.sections.length >= 1);
});
