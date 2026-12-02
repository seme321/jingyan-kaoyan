import type { CardRarity } from '../types';
import { getCharacterStudyStats } from '../data/companionConfig';

export interface CardPosterPayload {
  charId: string;
  name: string;
  code: string;
  subtitle: string;
  variantLabel: string;
  rarity: CardRarity;
  color: string;
  sprite: string;
  serial: string;
  bondLevel: number;
  hook: string;
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawRoundedRect(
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

export async function exportCharacterCardPng(payload: CardPosterPayload): Promise<boolean> {
  try {
    const W = 760;
    const H = 1080;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    if (!ctx) return false;

    const accent = payload.color || '#22c7f2';
    const rarityBorder =
      payload.rarity === 'SSR'
        ? '#facc15'
        : payload.rarity === 'SR'
          ? '#c084fc'
          : payload.rarity === 'SP'
            ? '#38d2fc'
            : '#60a5fa';

    // 1. Deep-sea obsidian gradient card stock backdrop
    const bgGrad = ctx.createLinearGradient(0, 0, W, H);
    bgGrad.addColorStop(0, '#091122');
    bgGrad.addColorStop(0.5, '#111e38');
    bgGrad.addColorStop(1, '#060a14');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // Subtle blueprint grid
    ctx.strokeStyle = 'rgba(148, 186, 224, 0.06)';
    ctx.lineWidth = 1;
    for (let x = 24; x < W; x += 28) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
      ctx.stroke();
    }
    for (let y = 24; y < H; y += 28) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }

    // Radial character aura
    const aura = ctx.createRadialGradient(W * 0.5, H * 0.36, 20, W * 0.5, H * 0.36, 360);
    aura.addColorStop(0, `${accent}55`);
    aura.addColorStop(0.55, `${rarityBorder}18`);
    aura.addColorStop(1, 'transparent');
    ctx.fillStyle = aura;
    ctx.fillRect(0, 0, W, H);

    // Holographic diagonal ribbon sheen
    const sheen = ctx.createLinearGradient(0, 120, W, H - 140);
    sheen.addColorStop(0, 'transparent');
    sheen.addColorStop(0.35, 'rgba(56, 210, 252, 0.08)');
    sheen.addColorStop(0.5, 'rgba(192, 132, 252, 0.12)');
    sheen.addColorStop(0.65, 'rgba(250, 204, 21, 0.10)');
    sheen.addColorStop(1, 'transparent');
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, W, H);

    // Outer metallic frame
    drawRoundedRect(ctx, 24, 24, W - 48, H - 48, 14);
    ctx.strokeStyle = rarityBorder;
    ctx.lineWidth = 3;
    ctx.stroke();

    drawRoundedRect(ctx, 34, 34, W - 68, H - 68, 10);
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Top bar: rarity badge + code + serial
    drawRoundedRect(ctx, 52, 52, 96, 36, 4);
    ctx.fillStyle = rarityBorder;
    ctx.fill();
    ctx.fillStyle = payload.rarity === 'SSR' || payload.rarity === 'SP' ? '#090d13' : '#ffffff';
    ctx.font = 'bold 20px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(payload.rarity, 100, 71);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#cbd5e1';
    ctx.font = 'bold 18px monospace';
    ctx.fillText(`${payload.code}  //  信赖 Lv.${payload.bondLevel}`, 164, 71);

    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(226, 238, 252, 0.72)';
    ctx.font = '600 16px monospace';
    ctx.fillText(`NO. ${payload.serial}`, W - 54, 71);

    // Character artwork
    const img = await loadImage(payload.sprite);
    if (img) {
      const boxX = 64;
      const boxY = 108;
      const boxW = W - 128;
      const boxH = 540;
      const scale = Math.min(boxW / img.width, boxH / img.height);
      const dw = img.width * scale;
      const dh = img.height * scale;
      const dx = boxX + (boxW - dw) / 2;
      const dy = boxY + (boxH - dh) / 2;
      ctx.save();
      ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
      ctx.shadowBlur = 26;
      ctx.shadowOffsetY = 12;
      ctx.drawImage(img, dx, dy, dw, dh);
      ctx.restore();
    }

    // Bottom Dossier Glass Panel
    drawRoundedRect(ctx, 48, 668, W - 96, 354, 10);
    ctx.fillStyle = 'rgba(7, 13, 25, 0.86)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Accent bar on panel
    ctx.fillStyle = accent;
    ctx.fillRect(48, 668, 6, 354);

    // Left text block
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 38px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillText(payload.name, 76, 724);

    ctx.fillStyle = rarityBorder;
    ctx.font = 'bold 18px monospace';
    ctx.fillText(payload.variantLabel, 76, 756);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '500 18px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillText(payload.subtitle.slice(0, 24), 76, 792);

    // Quote wrap
    const quote = `「${payload.hook || payload.subtitle}」`;
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '500 17px "PingFang SC", "Microsoft YaHei", sans-serif';
    const maxLineChars = 19;
    const lines: string[] = [];
    for (let i = 0; i < quote.length && lines.length < 3; i += maxLineChars) {
      lines.push(quote.slice(i, i + maxLineChars));
    }
    lines.forEach((ln, idx) => {
      ctx.fillText(ln, 76, 842 + idx * 28);
    });

    // Mini 6-axis radar on bottom-right of panel
    const stats = getCharacterStudyStats(payload.charId, payload.rarity, payload.bondLevel);
    const rcx = W - 168;
    const rcy = 828;
    const rr = 82;

    for (const ratio of [0.35, 0.68, 1]) {
      ctx.beginPath();
      stats.axes.forEach((_, idx) => {
        const rad = ((idx * 60 - 90) * Math.PI) / 180;
        const px = rcx + rr * ratio * Math.cos(rad);
        const py = rcy + rr * ratio * Math.sin(rad);
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.closePath();
      ctx.strokeStyle = 'rgba(214, 230, 248, 0.18)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    ctx.beginPath();
    stats.axes.forEach((a, idx) => {
      const norm = Math.min(1, Math.max(0.2, a.value / 108));
      const rad = ((idx * 60 - 90) * Math.PI) / 180;
      const px = rcx + rr * norm * Math.cos(rad);
      const py = rcy + rr * norm * Math.sin(rad);
      if (idx === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.fillStyle = `${accent}44`;
    ctx.fill();
    ctx.strokeStyle = stats.hasUrBreakthrough ? '#facc15' : accent;
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.font = 'bold 14px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    stats.axes.forEach((a, idx) => {
      const rad = ((idx * 60 - 90) * Math.PI) / 180;
      const lx = rcx + (rr + 22) * Math.cos(rad);
      const ly = rcy + (rr + 22) * Math.sin(rad);
      ctx.fillStyle = a.tier === 'UR' ? '#fde047' : '#cbd5e1';
      ctx.fillText(`${a.label}${a.value}`, lx, ly);
    });

    // Footer watermark
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(148, 163, 184, 0.72)';
    ctx.font = '600 14px monospace';
    ctx.fillText(`JINGYAN HYDRO // 综合评分 ${stats.totalScore}`, 76, 992);

    ctx.textAlign = 'right';
    ctx.fillText('jingyan.h0mura.de5.net', W - 74, 992);

    const dataUrl = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `${payload.name}_${payload.rarity}_${payload.serial}.png`;
    a.click();
    return true;
  } catch {
    return false;
  }
}
