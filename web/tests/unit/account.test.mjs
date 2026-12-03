import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const bundleDir = process.env.TEST_BUNDLE_DIR;
if (!bundleDir) {
  throw new Error('TEST_BUNDLE_DIR is required. Run via `npm run test:unit`.');
}

const {
  mergeMultiCourseState,
  hasMeaningfulStudyData,
  summarizeStudyState,
} = await import(pathToFileURL(path.join(bundleDir, 'account.mjs')).href);

function makeState(records, extraSlice = {}) {
  return {
    courses: {
      'hhu-814': {
        records,
        favoriteFormulas: [],
        practiceLogs: [],
        mockHistory: [],
        activeMock: null,
        ...extraSlice,
      },
    },
    settings: {
      theme: 'dark',
      fontSize: 'md',
      fontFamily: 'sans',
      hideTagsBeforeAnswer: true,
      softDiagramInDark: true,
    },
  };
}

test('preserves SRS reviewStage when another device only updates colorTag later', () => {
  const local = makeState({
    q1: {
      status: 'partial',
      inWrongBook: true,
      favorite: false,
      attempts: 2,
      wrongCount: 1,
      reviewStage: 2,
      nextReviewAt: 50_000,
      attemptUpdatedAt: 1000,
      updatedAt: 1000,
    },
  });
  const remote = makeState({
    q1: {
      status: 'wrong',
      inWrongBook: true,
      favorite: false,
      attempts: 1,
      wrongCount: 1,
      reviewStage: 0,
      nextReviewAt: 20_000,
      colorTag: 'purple',
      attemptUpdatedAt: 900,
      tagUpdatedAt: 2000,
      updatedAt: 2000,
    },
  });

  const merged = mergeMultiCourseState(local, remote).courses['hhu-814'].records.q1;
  assert.equal(merged.reviewStage, 2);
  assert.equal(merged.nextReviewAt, 50_000);
  assert.equal(merged.colorTag, 'purple');
  assert.equal(merged.attempts, 2);
});

test('keeps note from one device and newer attempt status from another device', () => {
  const local = makeState({
    q2: {
      status: 'unseen',
      inWrongBook: false,
      favorite: false,
      attempts: 0,
      wrongCount: 0,
      note: '$H = z + \\frac{p}{\\gamma}$',
      noteUpdatedAt: 1000,
      updatedAt: 1000,
    },
  });
  const remote = makeState({
    q2: {
      status: 'mastered',
      inWrongBook: false,
      favorite: true,
      attempts: 1,
      wrongCount: 0,
      attemptUpdatedAt: 2000,
      updatedAt: 2000,
    },
  });

  const merged = mergeMultiCourseState(local, remote).courses['hhu-814'].records.q2;
  assert.equal(merged.note, '$H = z + \\frac{p}{\\gamma}$');
  assert.equal(merged.status, 'mastered');
  assert.equal(merged.favorite, true);
});

test('concatenates conflicting non-empty notes with identical timestamps', () => {
  const local = makeState({
    q3: {
      status: 'wrong',
      inWrongBook: true,
      favorite: false,
      attempts: 1,
      wrongCount: 1,
      note: '注意压力体虚实',
      noteUpdatedAt: 3000,
      updatedAt: 3000,
    },
  });
  const remote = makeState({
    q3: {
      status: 'wrong',
      inWrongBook: true,
      favorite: false,
      attempts: 1,
      wrongCount: 1,
      note: '铅垂分力方向向上',
      noteUpdatedAt: 3000,
      updatedAt: 3000,
    },
  });

  const merged = mergeMultiCourseState(local, remote).courses['hhu-814'].records.q3;
  assert.equal(merged.note, '注意压力体虚实\n---\n铅垂分力方向向上');
});

test('clears nextReviewAt after question is removed from wrong book', () => {
  const local = makeState({
    q4: {
      status: 'wrong',
      inWrongBook: true,
      favorite: false,
      attempts: 1,
      wrongCount: 1,
      reviewStage: 1,
      nextReviewAt: 80_000,
      attemptUpdatedAt: 1000,
      updatedAt: 1000,
    },
  });
  const remote = makeState({
    q4: {
      status: 'mastered',
      inWrongBook: false,
      favorite: false,
      attempts: 2,
      wrongCount: 1,
      reviewStage: 2,
      attemptUpdatedAt: 2000,
      updatedAt: 2000,
    },
  });

  const merged = mergeMultiCourseState(local, remote).courses['hhu-814'].records.q4;
  assert.equal(merged.inWrongBook, false);
  assert.equal(merged.nextReviewAt, undefined);
  assert.equal(merged.reviewStage, 2);
});

test('deduplicates practiceLogs and summarizes multi-course state accurately', () => {
  const a = makeState(
    {
      q1: { status: 'wrong', inWrongBook: true, favorite: false, attempts: 1, wrongCount: 1, note: '易错点', updatedAt: 100 },
    },
    {
      practiceLogs: [
        { id: 'log-1', qid: 'q1', result: 'wrong', timestamp: 100 },
        { id: 'log-2', qid: 'q2', result: 'mastered', timestamp: 200 },
      ],
    }
  );
  const b = makeState(
    {},
    {
      practiceLogs: [
        { id: 'log-2', qid: 'q2', result: 'mastered', timestamp: 200 },
        { id: 'log-3', qid: 'q3', result: 'partial', timestamp: 300 },
      ],
    }
  );

  const merged = mergeMultiCourseState(a, b);
  assert.equal(merged.courses['hhu-814'].practiceLogs.length, 3);
  assert.equal(merged.courses['hhu-814'].practiceLogs[0].id, 'log-3');
  assert.equal(hasMeaningfulStudyData(merged), true);

  const summary = summarizeStudyState(merged);
  assert.equal(summary.courseCount, 1);
  assert.equal(summary.attemptedCount, 1);
  assert.equal(summary.wrongCount, 1);
  assert.equal(summary.noteCount, 1);
});
