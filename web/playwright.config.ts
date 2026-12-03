import fs from 'node:fs';
import { chromium, defineConfig } from '@playwright/test';

function resolveChromiumLaunch(): { executablePath?: string; channel?: string } {
  try {
    const bundled = chromium.executablePath();
    if (bundled && fs.existsSync(bundled)) {
      return { executablePath: bundled };
    }
  } catch {
    // Fall through to system browser channels
  }

  const systemCandidates = [
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  ];
  for (const exe of systemCandidates) {
    if (fs.existsSync(exe)) {
      return { executablePath: exe };
    }
  }
  return {};
}

const launch = resolveChromiumLaunch();

export default defineConfig({
  testDir: './tests/e2e',
  timeout: 45_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:4179',
    viewport: { width: 1366, height: 860 },
    headless: true,
    launchOptions: launch.executablePath ? { executablePath: launch.executablePath } : undefined,
  },
  webServer: {
    command: 'npx vite preview --port 4179 --host 127.0.0.1 --strictPort',
    url: 'http://127.0.0.1:4179/',
    reuseExistingServer: !process.env.CI,
    timeout: 30_000,
  },
});
