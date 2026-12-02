import type { QuestionColorTag } from '../types';

export interface QuestionColorPreset {
  id: QuestionColorTag;
  name: string;
  shortLabel: string;
  code: string;
  /** Preview swatch hex for dark/light neutral display */
  swatch: string;
  keyHint: string;
}

export const QUESTION_COLOR_PRESETS: readonly QuestionColorPreset[] = [
  { id: 'red', name: '绯红标注', shortLabel: '绯红', code: 'TAG-R', swatch: '#f43f5e', keyHint: '1' },
  { id: 'orange', name: '熔橙标注', shortLabel: '熔橙', code: 'TAG-O', swatch: '#fb923c', keyHint: '2' },
  { id: 'gold', name: '鎏金标注', shortLabel: '鎏金', code: 'TAG-Y', swatch: '#facc15', keyHint: '3' },
  { id: 'emerald', name: '翡翠标注', shortLabel: '翡翠', code: 'TAG-G', swatch: '#34d399', keyHint: '4' },
  { id: 'cyan', name: '深海青标注', shortLabel: '深海青', code: 'TAG-C', swatch: '#22d3ee', keyHint: '5' },
  { id: 'blue', name: '钴蓝标注', shortLabel: '钴蓝', code: 'TAG-B', swatch: '#60a5fa', keyHint: '6' },
  { id: 'purple', name: '星云紫标注', shortLabel: '星云紫', code: 'TAG-P', swatch: '#c084fc', keyHint: '7' },
  { id: 'pink', name: '霓虹粉标注', shortLabel: '霓虹粉', code: 'TAG-M', swatch: '#f472b6', keyHint: '8' },
] as const;

export const QUESTION_COLOR_MAP: Record<QuestionColorTag, QuestionColorPreset> =
  QUESTION_COLOR_PRESETS.reduce(
    (acc, item) => {
      acc[item.id] = item;
      return acc;
    },
    {} as Record<QuestionColorTag, QuestionColorPreset>
  );

export function isQuestionColorTag(value: unknown): value is QuestionColorTag {
  return typeof value === 'string' && value in QUESTION_COLOR_MAP;
}
