import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const webRoot = path.resolve(__dirname, '..');
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'jingyan-unit-'));

try {
  await esbuild.build({
    entryPoints: {
      account: path.join(webRoot, 'src/utils/account.ts'),
      studyIntelligence: path.join(webRoot, 'src/utils/studyIntelligence.ts'),
    },
    outdir: tmpDir,
    bundle: true,
    format: 'esm',
    platform: 'node',
    outExtension: { '.js': '.mjs' },
  });

  const testFiles = fs
    .readdirSync(path.join(__dirname, 'unit'))
    .filter((f) => f.endsWith('.test.mjs'))
    .sort()
    .map((f) => path.join(__dirname, 'unit', f));

  const res = spawnSync(process.execPath, ['--test', ...testFiles], {
    stdio: 'inherit',
    env: {
      ...process.env,
      TEST_BUNDLE_DIR: tmpDir,
    },
  });

  process.exitCode = res.status ?? 1;
} finally {
  fs.rmSync(tmpDir, { recursive: true, force: true });
}
