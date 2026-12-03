import fs from 'node:fs';
import path from 'node:path';
import type { Plugin } from 'vite';

interface CourseCatalogJson {
  courses?: Array<{ id: string }>;
}

interface IndexJson {
  availableYears?: Array<{
    year: number;
    status: string;
    dataFile: string;
  }>;
}

interface RawPaperJson {
  year: number;
  questions?: Array<{
    id: string;
    year: number;
    chapter: number;
    method: string;
    type: string;
    score: number;
  }>;
}

/**
 * Emits two assets per built-in course during client production builds:
 * 1. `data/<courseId>/bootstrap.json`: lightweight index + chapters + formulas +
 *    latest ready paper + compact questionStubs for instant first paint (~110-130 kB).
 * 2. `data/<courseId>/bundle.json`: full course papers for on-demand multi-year routes.
 */
export function courseBundlePlugin(): Plugin {
  let publicDir = path.resolve(process.cwd(), 'public');

  return {
    name: 'jingyan-course-bundle',
    configResolved(config) {
      publicDir = config.publicDir || path.resolve(config.root, 'public');
    },
    generateBundle() {
      const envName = (this as { environment?: { name?: string } }).environment?.name;
      if (envName === 'ssr') return;

      const coursesPath = path.join(publicDir, 'data', 'courses.json');
      if (!fs.existsSync(coursesPath)) return;

      try {
        const catalog = JSON.parse(fs.readFileSync(coursesPath, 'utf8')) as CourseCatalogJson;
        for (const course of catalog.courses ?? []) {
          const courseDir = path.join(publicDir, 'data', course.id);
          const indexPath = path.join(courseDir, 'index.json');
          const chaptersPath = path.join(courseDir, 'chapters.json');
          const formulasPath = path.join(courseDir, 'formulas.json');
          if (
            !fs.existsSync(indexPath) ||
            !fs.existsSync(chaptersPath) ||
            !fs.existsSync(formulasPath)
          ) {
            continue;
          }

          const index = JSON.parse(fs.readFileSync(indexPath, 'utf8')) as IndexJson;
          const chapters = JSON.parse(fs.readFileSync(chaptersPath, 'utf8'));
          const formulas = JSON.parse(fs.readFileSync(formulasPath, 'utf8'));
          const papers: Record<number, RawPaperJson> = {};

          const sortedYears = [...(index.availableYears ?? [])].sort((a, b) => b.year - a.year);
          let latestYear = 0;
          let latestPaper: RawPaperJson | null = null;
          const questionStubs: Array<{
            id: string;
            year: number;
            chapter: number;
            method: string;
            type: string;
            score: number;
          }> = [];

          for (const ym of sortedYears) {
            if (ym.status !== 'ready') continue;
            const cleanFile = ym.dataFile.replace(/^data\//, '');
            const paperPath = path.join(courseDir, cleanFile);
            if (!fs.existsSync(paperPath)) continue;

            const paper = JSON.parse(fs.readFileSync(paperPath, 'utf8')) as RawPaperJson;
            papers[ym.year] = paper;
            if (!latestPaper) {
              latestYear = ym.year;
              latestPaper = paper;
            }
            for (const q of paper.questions ?? []) {
              questionStubs.push({
                id: q.id,
                year: q.year ?? ym.year,
                chapter: q.chapter,
                method: q.method,
                type: q.type,
                score: q.score,
              });
            }
          }

          this.emitFile({
            type: 'asset',
            fileName: `data/${course.id}/bootstrap.json`,
            source: JSON.stringify({
              index,
              chapters,
              formulas,
              latestYear,
              latestPaper,
              questionStubs,
            }),
          });

          this.emitFile({
            type: 'asset',
            fileName: `data/${course.id}/bundle.json`,
            source: JSON.stringify({ index, chapters, formulas, papers }),
          });
        }
      } catch (err) {
        this.warn(
          `[courseBundlePlugin] Failed to emit course bundles: ${
            err instanceof Error ? err.message : String(err)
          }`
        );
      }
    },
  };
}
