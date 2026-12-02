export interface StudyReportPayload {
  courseName: string;
  school: string;
  code: string;
  daysLeft: number;
  examYear: number;
  mascotName: string;
  mascotCode: string;
  mascotSprite: string;
  accentColor: string;
  practiced: number;
  total: number;
  mastered: number;
  wrongBook: number;
  mockCount: number;
  streakDays: number;
  quote: string;
  topChapters: Array<{ name: string; pct: number }>;
}

function loadImg(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export async function exportStudyReportPng(payload: StudyReportPayload): Promise<boolean> {
  try {
    const W = 840;
    const H = 1120;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    if (!ctx) return false;

    const accent = payload.accentColor || '#22c7f2';

    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#070f1e');
    bg.addColorStop(0.55, '#0e1b33');
    bg.addColorStop(1, '#050912');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = 'rgba(148, 186, 224, 0.06)';
    ctx.lineWidth = 1;
    for (let x = 28; x < W; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
      ctx.stroke();
    }
    for (let y = 28; y < H; y += 32) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }

    const glow = ctx.createRadialGradient(W * 0.72, 260, 20, W * 0.72, 260, 320);
    glow.addColorStop(0, `${accent}44`);
    glow.addColorStop(1, 'transparent');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    // Outer frame
    roundRect(ctx, 26, 26, W - 52, H - 52, 14);
    ctx.strokeStyle = 'rgba(56, 210, 252, 0.55)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Header badge
    ctx.fillStyle = '#f4c430';
    roundRect(ctx, 52, 52, 200, 32, 4);
    ctx.fill();
    ctx.fillStyle = '#09111e';
    ctx.font = 'bold 16px monospace';
    ctx.textBaseline = 'middle';
    ctx.fillText(`JINGYAN // ${payload.code} REPORT`, 66, 68);

    ctx.fillStyle = '#93c5fd';
    ctx.font = 'bold 18px monospace';
    ctx.textAlign = 'right';
    ctx.fillText(`${payload.examYear} 考研倒计时 T-${payload.daysLeft} DAYS`, W - 52, 68);
    ctx.textAlign = 'left';

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 34px sans-serif';
    ctx.fillText(payload.courseName, 52, 128);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '18px sans-serif';
    ctx.fillText(`今日备考战报 · 看板干员 ${payload.mascotName} (${payload.mascotCode}) 护航`, 52, 166);

    // Mascot artwork on right
    const img = await loadImg(payload.mascotSprite);
    if (img) {
      const boxW = 290;
      const boxH = 310;
      const scale = Math.min(boxW / img.width, boxH / img.height);
      const dw = img.width * scale;
      const dh = img.height * scale;
      ctx.drawImage(img, W - 52 - boxW + (boxW - dw) / 2, 178 + (boxH - dh) / 2, dw, dh);
    }

    // 4 KPI Cards on left
    const masteryPct = payload.total > 0 ? Math.round((payload.mastered / payload.total) * 100) : 0;
    const progressPct = payload.total > 0 ? Math.round((payload.practiced / payload.total) * 100) : 0;
    const kpis = [
      { label: '已刷真题进度', val: `${payload.practiced} / ${payload.total}`, sub: `${progressPct}%`, color: '#38d2fc' },
      { label: '完全掌握率', val: `${masteryPct}%`, sub: `${payload.mastered} 题已斩`, color: '#10b981' },
      { label: '全真模考 / 打卡', val: `${payload.mockCount} 场`, sub: `连续 ${payload.streakDays} 天`, color: '#f4c430' },
      { label: '待攻克错题', val: `${payload.wrongBook} 题`, sub: payload.wrongBook === 0 ? '已清零' : '稳步推进中', color: '#f87171' },
    ];

    kpis.forEach((k, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const kx = 52 + col * 218;
      const ky = 212 + row * 124;
      roundRect(ctx, kx, ky, 204, 108, 8);
      ctx.fillStyle = 'rgba(15, 25, 45, 0.85)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.fillStyle = '#94a3b8';
      ctx.font = '14px sans-serif';
      ctx.fillText(k.label, kx + 16, ky + 28);

      ctx.fillStyle = k.color;
      ctx.font = 'bold 28px monospace';
      ctx.fillText(k.val, kx + 16, ky + 62);

      ctx.fillStyle = '#cbd5e1';
      ctx.font = '13px sans-serif';
      ctx.fillText(k.sub, kx + 16, ky + 88);
    });

    // Top chapters progress
    roundRect(ctx, 52, 505, W - 104, 320, 10);
    ctx.fillStyle = 'rgba(12, 20, 38, 0.86)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(56, 210, 252, 0.25)';
    ctx.stroke();

    ctx.fillStyle = '#38d2fc';
    ctx.font = 'bold 16px monospace';
    ctx.fillText('CHAPTER MASTERY // 核心章节掌握进度', 76, 542);

    payload.topChapters.slice(0, 5).forEach((ch, idx) => {
      const cy = 582 + idx * 46;
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '16px sans-serif';
      ctx.fillText(ch.name, 76, cy);

      const barX = 330;
      const barW = 360;
      roundRect(ctx, barX, cy - 8, barW, 14, 7);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
      ctx.fill();

      const fillW = Math.max(8, Math.round((barW * Math.min(100, ch.pct)) / 100));
      roundRect(ctx, barX, cy - 8, fillW, 14, 7);
      ctx.fillStyle = ch.pct >= 80 ? '#10b981' : accent;
      ctx.fill();

      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 15px monospace';
      ctx.textAlign = 'right';
      ctx.fillText(`${ch.pct}%`, W - 76, cy);
      ctx.textAlign = 'left';
    });

    // Mascot quote box
    roundRect(ctx, 52, 855, W - 104, 128, 10);
    ctx.fillStyle = 'rgba(18, 29, 52, 0.88)';
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = '#f4c430';
    ctx.font = 'bold 15px monospace';
    ctx.fillText(`${payload.mascotName} // BRIEFING`, 76, 890);

    ctx.fillStyle = '#f8fafc';
    ctx.font = '18px sans-serif';
    const qText = payload.quote.slice(0, 42);
    ctx.fillText(`「${qText}${payload.quote.length > 42 ? '…' : ''}」`, 76, 934);

    // Footer
    ctx.fillStyle = '#64748b';
    ctx.font = '14px monospace';
    ctx.fillText('鲸研专业课 · https://jingyan.h0mura.de5.net', 52, H - 56);
    ctx.textAlign = 'right';
    ctx.fillText(new Date().toLocaleDateString('zh-CN'), W - 52, H - 56);

    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = `鲸研备考战报_${payload.code}_${new Date().toISOString().slice(0, 10)}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    return true;
  } catch {
    return false;
  }
}
