import { expect, test } from '@playwright/test';

test.describe('鲸研专业课核心冒烟测试与性能不变量', () => {
  test('首页首屏仅拉取 bootstrap.json，且不加载 KaTeX / ZIP / 全量 bundle.json', async ({ page }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    const requestedUrls: string[] = [];

    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => pageErrors.push(err.message));
    page.on('request', (req) => requestedUrls.push(req.url()));

    await page.goto('/#/', { waitUntil: 'networkidle' });

    await expect(page.locator('.hero-terminal')).toBeVisible();
    await expect(page.locator('.hero-title-main')).toContainText('鲸研专业课');
    // 全量 754 题计数由 bootstrap.json 中的 questionStubs 首屏精准呈现
    await expect(page.locator('.hero-telemetry-grid')).toContainText('754');

    expect(requestedUrls.some((u) => u.includes('/data/hhu-814/bootstrap.json'))).toBe(true);
    expect(requestedUrls.some((u) => u.includes('/data/hhu-814/bundle.json'))).toBe(false);
    expect(requestedUrls.some((u) => /\/assets\/katex-.*\.(js|css)/.test(u))).toBe(false);
    expect(requestedUrls.some((u) => /\/assets\/zip-.*\.js/.test(u))).toBe(false);

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('全局秒搜 (Ctrl+K) 自动触发全量索引并命中高频考点', async ({ page }) => {
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });

    await page.goto('/#/', { waitUntil: 'networkidle' });
    await page.keyboard.press('Control+k');

    const modal = page.locator('.gsearch-modal');
    await expect(modal).toBeVisible();

    const input = page.locator('.gsearch-input');
    await input.fill('伯努利');
    await expect(page.locator('.gsearch-item').first()).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(modal).toBeHidden();
    expect(consoleErrors).toEqual([]);
  });

  test('刷题页按需加载 KaTeX、草稿纸 IndexedDB 刷新持久化与公式笔记预览', async ({ page }) => {
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });

    await page.goto('/#/practice', { waitUntil: 'networkidle' });

    // 验证题目区 KaTeX 正常渲染
    await expect(page.locator('.studio-card')).toBeVisible();
    await expect(page.locator('.studio-card .katex').first()).toBeVisible();

    // 展开草稿纸、绘制一笔并等待自动保存至 IndexedDB
    await page.getByRole('button', { name: /展开手写草稿画板/ }).click();
    const canvas = page.locator('.sketchpad-canvas');
    await expect(canvas).toBeVisible();

    const box = await canvas.boundingBox();
    expect(box).not.toBeNull();
    if (box) {
      await page.mouse.move(box.x + 80, box.y + 80);
      await page.mouse.down();
      await page.mouse.move(box.x + 220, box.y + 160, { steps: 6 });
      await page.mouse.up();
    }

    await expect(page.locator('.sketchpad-save-badge')).toContainText('已自动保存至本地');

    // 刷新页面后重开草稿纸，确认笔迹从 IndexedDB 恢复
    await page.reload({ waitUntil: 'networkidle' });
    await page.getByRole('button', { name: /展开手写草稿画板/ }).click();
    await expect(page.locator('.sketchpad-canvas')).toBeVisible();
    await expect(page.locator('.sketchpad-save-badge')).toContainText('已自动保存至本地');
    await expect(page.getByRole('button', { name: /撤销/ })).toBeEnabled();

    // 打开私人笔记并验证 KaTeX 公式预览
    await page.getByRole('button', { name: /记录本题私人笔记|收起本题私人笔记/ }).click();
    const noteArea = page.locator('.math-note-editor textarea');
    await expect(noteArea).toBeVisible();
    await noteArea.fill('伯努利方程：$z + \\frac{p}{\\gamma} = C$');
    await page.getByRole('tab', { name: /公式预览/ }).click();
    await expect(page.locator('.note-preview-pane .katex').first()).toBeVisible();

    expect(consoleErrors).toEqual([]);
  });

  test('按年整卷直链 /#/year?year=2020 按需加载单年真题且不误跳最新年', async ({ page }) => {
    const consoleErrors: string[] = [];
    const requestedUrls: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('request', (req) => requestedUrls.push(req.url()));

    await page.goto('/#/year?year=2020', { waitUntil: 'networkidle' });

    await expect(page.locator('.exam-notice-box h2')).toContainText('2020');
    expect(page.url()).toContain('year=2020');
    expect(requestedUrls.some((u) => u.includes('/data/hhu-814/2020.json'))).toBe(true);
    expect(requestedUrls.some((u) => u.includes('/data/hhu-814/bundle.json'))).toBe(false);
    expect(consoleErrors).toEqual([]);
  });

  test('看板娘补给站懒加载样式并正常渲染', async ({ page }) => {
    const consoleErrors: string[] = [];
    const requestedUrls: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('request', (req) => requestedUrls.push(req.url()));

    await page.goto('/#/companion', { waitUntil: 'networkidle' });
    await expect(page.locator('.companion-hud-header')).toBeVisible();
    expect(requestedUrls.some((u) => /\/assets\/CompanionPage-.*\.css/.test(u))).toBe(true);
    expect(consoleErrors).toEqual([]);
  });
});
