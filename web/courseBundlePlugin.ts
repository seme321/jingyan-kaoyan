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

/**
 * Emits a single `data/<courseId>/bundle.json` asset per built-in course
 * during client production builds so DataContext can hydrate in 1 HTTP request.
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
          const papers: Record<number, unknown> = {};

          for (const ym of index.availableYears ?? []) {
            if (ym.status !== 'ready') continue;
            const cleanFile = ym.dataFile.replace(/^data\//, '');
            const paperPath = path.join(courseDir, cleanFile);
            if (fs.existsSync(paperPath)) {
              papers[ym.year] = JSON.parse(fs.readFileSync(paperPath, 'utf8'));
            }
          }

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
