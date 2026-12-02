import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ChevronLeft,
  ChevronRight,
  Eraser,
  FilePlus2,
  Grid,
  Hand,
  Image as ImageIcon,
  Maximize2,
  Minimize2,
  PenTool,
  Redo2,
  RotateCcw,
  Scan,
  Trash2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { QuestionFigure } from '../types';

interface SketchPadProps {
  questionId: string;
  questionLabel?: string;
  figures?: QuestionFigure[];
  resolveAsset?: (src: string) => string;
  compact?: boolean;
}

interface StrokePoint {
  x: number;
  y: number;
  p: number;
}

interface SketchStroke {
  points: StrokePoint[];
  colorId: string;
  width: number;
  isEraser: boolean;
}

interface SketchPage {
  id: string;
  strokes: SketchStroke[];
  redoStack: SketchStroke[];
  bgSrc: string | null;
}

interface CameraState {
  zoom: number;
  panX: number;
  panY: number;
}

interface SavedSketchSession {
  pages: SketchPage[];
  pageIdx: number;
  camera: CameraState;
}

const PAGE_W = 1600;
const PAGE_H = 1200;
const MIN_ZOOM = 0.3;
const MAX_ZOOM = 3.0;
const MAX_CACHED_SESSIONS = 25;

const SESSION_CACHE = new Map<string, SavedSketchSession>();

const INK_PALETTE = [
  { id: 'cyan', label: '战术青', color: '#22c7f2' },
  { id: 'red', label: '批注红', color: '#ef4444' },
  { id: 'amber', label: '警示黄', color: '#f59e0b' },
  { id: 'ink', label: '黑白墨', color: 'auto' },
] as const;

type ToolMode = 'pen' | 'eraser' | 'hand';

function createBlankPage(idx: number): SketchPage {
  return {
    id: `page-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
    strokes: [],
    redoStack: [],
    bgSrc: null,
  };
}

function clampZoom(z: number): number {
  return Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Number(z.toFixed(3))));
}

function getStrokeColor(colorId: string, isLight: boolean): string {
  if (colorId === 'ink') return isLight ? '#0f172a' : '#edf2f8';
  return INK_PALETTE.find((p) => p.id === colorId)?.color || '#22c7f2';
}

function drawStrokePath(
  ctx: CanvasRenderingContext2D,
  stroke: SketchStroke,
  isLight: boolean
) {
  const pts = stroke.points;
  if (pts.length === 0) return;

  ctx.save();
  ctx.globalCompositeOperation = stroke.isEraser ? 'destination-out' : 'source-over';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const color = stroke.isEraser ? '#000000' : getStrokeColor(stroke.colorId, isLight);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;

  const widthMul = stroke.isEraser ? 4.5 : 1;
  if (pts.length === 1) {
    ctx.beginPath();
    ctx.arc(pts[0].x, pts[0].y, (stroke.width * widthMul * pts[0].p) / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  for (let i = 1; i < pts.length; i++) {
    const prev = pts[i - 1];
    const curr = pts[i];
    ctx.beginPath();
    ctx.moveTo(prev.x, prev.y);
    ctx.lineTo(curr.x, curr.y);
    ctx.lineWidth = stroke.width * widthMul * ((prev.p + curr.p) * 0.5);
    ctx.stroke();
  }
  ctx.restore();
}

export const SketchPad: React.FC<SketchPadProps> = ({
  questionId,
  questionLabel,
  figures = [],
  resolveAsset,
  compact = false,
}) => {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const inkCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const bgCacheRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const activeStrokeRef = useRef<SketchStroke | null>(null);
  const panDragRef = useRef<{ startX: number; startY: number; origPanX: number; origPanY: number } | null>(null);
  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchRef = useRef<{ dist: number; midX: number; midY: number; origCam: CameraState } | null>(null);
  const rafRef = useRef<number | null>(null);

  const [pages, setPages] = useState<SketchPage[]>(() => {
    const cached = SESSION_CACHE.get(questionId);
    return cached ? cached.pages : [createBlankPage(1)];
  });
  const [pageIdx, setPageIdx] = useState<number>(() => {
    const cached = SESSION_CACHE.get(questionId);
    return cached ? Math.min(cached.pageIdx, Math.max(0, cached.pages.length - 1)) : 0;
  });
  const [camera, setCamera] = useState<CameraState>(() => {
    const cached = SESSION_CACHE.get(questionId);
    return cached ? cached.camera : { zoom: 1, panX: 16, panY: 16 };
  });

  const [tool, setTool] = useState<ToolMode>('pen');
  const [inkChoice, setInkChoice] = useState<string>('cyan');
  const [lineWidth, setLineWidth] = useState<number>(2.4);
  const [showGrid, setShowGrid] = useState(true);
  const [inlineHeight, setInlineHeight] = useState<number>(compact ? 340 : 460);
  const [fullscreen, setFullscreen] = useState(false);
  const [themeTick, setThemeTick] = useState(0);
  const [bgTick, setBgTick] = useState(0);

  const pagesRef = useRef(pages);
  pagesRef.current = pages;
  const pageIdxRef = useRef(pageIdx);
  pageIdxRef.current = pageIdx;
  const cameraRef = useRef(camera);
  cameraRef.current = camera;

  // Restore / save per-question session
  useEffect(() => {
    const cached = SESSION_CACHE.get(questionId);
    if (cached) {
      setPages(cached.pages);
      setPageIdx(Math.min(cached.pageIdx, Math.max(0, cached.pages.length - 1)));
      setCamera(cached.camera);
    } else {
      setPages([createBlankPage(1)]);
      setPageIdx(0);
      setCamera({ zoom: 1, panX: 16, panY: 16 });
    }
    activeStrokeRef.current = null;
  }, [questionId]);

  useEffect(() => {
    if (SESSION_CACHE.size >= MAX_CACHED_SESSIONS && !SESSION_CACHE.has(questionId)) {
      const oldestKey = SESSION_CACHE.keys().next().value;
      if (oldestKey !== undefined) SESSION_CACHE.delete(oldestKey);
    }
    SESSION_CACHE.set(questionId, { pages, pageIdx, camera });
  }, [questionId, pages, pageIdx, camera]);

  // Watch theme changes for adaptive ink & paper colors
  useEffect(() => {
    const obs = new MutationObserver(() => setThemeTick((t) => t + 1));
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => obs.disconnect();
  }, []);

  const currentPage = pages[pageIdx] ?? pages[0];

  // Preload background figure if current page has bgSrc
  useEffect(() => {
    const src = currentPage?.bgSrc;
    if (!src) return;
    const resolved = resolveAsset ? resolveAsset(src) : src;
    if (bgCacheRef.current.has(resolved)) return;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      bgCacheRef.current.set(resolved, img);
      setBgTick((t) => t + 1);
    };
    img.src = resolved;
  }, [currentPage?.bgSrc, resolveAsset]);

  const renderScene = useCallback(() => {
    const canvas = canvasRef.current;
    const viewport = viewportRef.current;
    if (!canvas || !viewport) return;

    const rect = viewport.getBoundingClientRect();
    const vw = Math.max(240, Math.round(rect.width));
    const vh = Math.max(220, Math.round(rect.height));
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const targetW = Math.round(vw * dpr);
    const targetH = Math.round(vh * dpr);

    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    if (!inkCanvasRef.current) {
      inkCanvasRef.current = document.createElement('canvas');
    }
    const inkCanvas = inkCanvasRef.current;
    if (inkCanvas.width !== targetW || inkCanvas.height !== targetH) {
      inkCanvas.width = targetW;
      inkCanvas.height = targetH;
    }

    const ctx = canvas.getContext('2d');
    const inkCtx = inkCanvas.getContext('2d');
    if (!ctx || !inkCtx) return;

    const isLight = document.documentElement.getAttribute('data-theme') === 'light';
    const cam = cameraRef.current;
    const page = pagesRef.current[pageIdxRef.current] ?? pagesRef.current[0];

    // 1. Desk backdrop
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = isLight ? '#d8e3ef' : '#050912';
    ctx.fillRect(0, 0, vw, vh);

    // 2. Virtual engineering paper sheet in world space
    ctx.save();
    ctx.translate(cam.panX, cam.panY);
    ctx.scale(cam.zoom, cam.zoom);

    ctx.shadowColor = isLight ? 'rgba(15, 23, 42, 0.16)' : 'rgba(0, 0, 0, 0.55)';
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 4;
    ctx.fillStyle = isLight ? '#ffffff' : '#0b1424';
    ctx.fillRect(0, 0, PAGE_W, PAGE_H);
    ctx.shadowColor = 'transparent';

    ctx.strokeStyle = isLight ? 'rgba(2, 132, 199, 0.35)' : 'rgba(56, 210, 252, 0.32)';
    ctx.lineWidth = 1.5 / cam.zoom;
    ctx.strokeRect(0, 0, PAGE_W, PAGE_H);

    // Clip grid & underlay to paper
    ctx.beginPath();
    ctx.rect(0, 0, PAGE_W, PAGE_H);
    ctx.clip();

    if (showGrid) {
      const step = 32;
      ctx.strokeStyle = isLight ? 'rgba(15, 65, 118, 0.08)' : 'rgba(56, 210, 252, 0.075)';
      ctx.lineWidth = 1 / cam.zoom;
      for (let x = step; x < PAGE_W; x += step) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, PAGE_H);
        ctx.stroke();
      }
      for (let y = step; y < PAGE_H; y += step) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(PAGE_W, y);
        ctx.stroke();
      }
    }

    if (page?.bgSrc) {
      const resolved = resolveAsset ? resolveAsset(page.bgSrc) : page.bgSrc;
      const bg = bgCacheRef.current.get(resolved);
      if (bg && bg.complete && bg.naturalWidth > 0) {
        const pad = 48;
        const maxW = PAGE_W * 0.55;
        const maxH = PAGE_H * 0.55;
        const scale = Math.min(maxW / bg.naturalWidth, maxH / bg.naturalHeight);
        const dw = bg.naturalWidth * scale;
        const dh = bg.naturalHeight * scale;
        ctx.save();
        ctx.globalAlpha = isLight ? 0.94 : 0.88;
        ctx.drawImage(bg, pad, pad, dw, dh);
        ctx.restore();
      }
    }
    ctx.restore();

    // 3. Render ink strokes onto offscreen inkCanvas (isolating eraser destination-out)
    inkCtx.setTransform(1, 0, 0, 1, 0, 0);
    inkCtx.clearRect(0, 0, inkCanvas.width, inkCanvas.height);

    inkCtx.save();
    inkCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    inkCtx.translate(cam.panX, cam.panY);
    inkCtx.scale(cam.zoom, cam.zoom);
    inkCtx.beginPath();
    inkCtx.rect(0, 0, PAGE_W, PAGE_H);
    inkCtx.clip();

    if (page) {
      for (const stroke of page.strokes) {
        drawStrokePath(inkCtx, stroke, isLight);
      }
    }
    if (activeStrokeRef.current) {
      drawStrokePath(inkCtx, activeStrokeRef.current, isLight);
    }
    inkCtx.restore();

    // 4. Composite ink layer onto main canvas
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(inkCanvas, 0, 0);
  }, [resolveAsset, showGrid]);

  const scheduleRender = useCallback(() => {
    if (rafRef.current !== null) return;
    rafRef.current = window.requestAnimationFrame(() => {
      rafRef.current = null;
      renderScene();
    });
  }, [renderScene]);

  useEffect(() => {
    renderScene();
  }, [pages, pageIdx, camera, showGrid, inlineHeight, fullscreen, themeTick, bgTick, renderScene]);

  useEffect(() => {
    const vp = viewportRef.current;
    if (!vp || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => scheduleRender());
    ro.observe(vp);
    return () => ro.disconnect();
  }, [fullscreen, scheduleRender]);

  // Zoom helpers
  const zoomAroundCenter = useCallback((nextZoomRaw: number, anchorX?: number, anchorY?: number) => {
    const vp = viewportRef.current;
    const rect = vp?.getBoundingClientRect();
    const cx = anchorX ?? (rect ? rect.width / 2 : 300);
    const cy = anchorY ?? (rect ? rect.height / 2 : 200);
    setCamera((cam) => {
      const nextZoom = clampZoom(nextZoomRaw);
      const wx = (cx - cam.panX) / cam.zoom;
      const wy = (cy - cam.panY) / cam.zoom;
      return {
        zoom: nextZoom,
        panX: cx - wx * nextZoom,
        panY: cy - wy * nextZoom,
      };
    });
  }, []);

  const fitPageToView = useCallback(() => {
    const vp = viewportRef.current;
    if (!vp) return;
    const rect = vp.getBoundingClientRect();
    const vw = Math.max(240, rect.width);
    const vh = Math.max(220, rect.height);
    const fitZoom = clampZoom(Math.min((vw - 24) / PAGE_W, (vh - 24) / PAGE_H));
    setCamera({
      zoom: fitZoom,
      panX: Math.round((vw - PAGE_W * fitZoom) / 2),
      panY: Math.round((vh - PAGE_H * fitZoom) / 2),
    });
  }, []);

  // Page & history operations
  const updateCurrentPage = useCallback((updater: (page: SketchPage) => SketchPage) => {
    setPages((prev) =>
      prev.map((p, idx) => (idx === pageIdxRef.current ? updater(p) : p))
    );
  }, []);

  const handleUndo = useCallback(() => {
    updateCurrentPage((p) => {
      if (p.strokes.length === 0) return p;
      const last = p.strokes[p.strokes.length - 1];
      return {
        ...p,
        strokes: p.strokes.slice(0, -1),
        redoStack: [...p.redoStack, last],
      };
    });
  }, [updateCurrentPage]);

  const handleRedo = useCallback(() => {
    updateCurrentPage((p) => {
      if (p.redoStack.length === 0) return p;
      const restored = p.redoStack[p.redoStack.length - 1];
      return {
        ...p,
        strokes: [...p.strokes, restored],
        redoStack: p.redoStack.slice(0, -1),
      };
    });
  }, [updateCurrentPage]);

  const handleClearPage = () => {
    updateCurrentPage((p) => ({
      ...p,
      strokes: [],
      redoStack: [],
    }));
  };

  const handleAddPage = () => {
    const newPage = createBlankPage(pages.length + 1);
    setPages((prev) => [...prev, newPage]);
    setPageIdx(pages.length);
  };

  const handleDeletePage = () => {
    if (pages.length <= 1) return;
    const cur = pageIdx;
    setPages((prev) => prev.filter((_, idx) => idx !== cur));
    setPageIdx((idx) => Math.max(0, idx >= pages.length - 1 ? pages.length - 2 : idx));
  };

  const handleCycleFigureBg = () => {
    if (figures.length === 0) return;
    updateCurrentPage((p) => {
      if (!p.bgSrc) return { ...p, bgSrc: figures[0].src };
      const curIdx = figures.findIndex((f) => f.src === p.bgSrc);
      if (curIdx >= 0 && curIdx + 1 < figures.length) {
        return { ...p, bgSrc: figures[curIdx + 1].src };
      }
      return { ...p, bgSrc: null };
    });
  };

  // Fullscreen keyboard shortcuts (Esc, Ctrl+Z, Ctrl+Y)
  useEffect(() => {
    if (!fullscreen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setFullscreen(false);
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [fullscreen, handleUndo, handleRedo]);

  // Pointer & Wheel Handlers
  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      sx: e.clientX - rect.left,
      sy: e.clientY - rect.top,
    };
  };

  const toWorldPoint = (sx: number, sy: number, cam: CameraState): StrokePoint => ({
    x: (sx - cam.panX) / cam.zoom,
    y: (sy - cam.panY) / cam.zoom,
    p: 1,
  });

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const { sx, sy } = getCanvasPoint(e);
    activePointersRef.current.set(e.pointerId, { x: sx, y: sy });

    if (activePointersRef.current.size === 2) {
      activeStrokeRef.current = null;
      panDragRef.current = null;
      const pts = Array.from(activePointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      pinchRef.current = {
        dist: Math.max(10, dist),
        midX: (pts[0].x + pts[1].x) / 2,
        midY: (pts[0].y + pts[1].y) / 2,
        origCam: cameraRef.current,
      };
      scheduleRender();
      return;
    }

    if (e.button === 1 || tool === 'hand') {
      e.currentTarget.setPointerCapture(e.pointerId);
      panDragRef.current = {
        startX: sx,
        startY: sy,
        origPanX: cameraRef.current.panX,
        origPanY: cameraRef.current.panY,
      };
      return;
    }

    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const worldPt = toWorldPoint(sx, sy, cameraRef.current);
    const pressure = e.pointerType === 'pen' && e.pressure > 0 ? 0.55 + e.pressure * 0.9 : 1;
    activeStrokeRef.current = {
      points: [{ ...worldPt, p: pressure }],
      colorId: inkChoice,
      width: lineWidth,
      isEraser: tool === 'eraser',
    };
    scheduleRender();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const { sx, sy } = getCanvasPoint(e);
    if (activePointersRef.current.has(e.pointerId)) {
      activePointersRef.current.set(e.pointerId, { x: sx, y: sy });
    }

    if (activePointersRef.current.size === 2 && pinchRef.current) {
      const pts = Array.from(activePointersRef.current.values());
      const dist = Math.max(10, Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y));
      const midX = (pts[0].x + pts[1].x) / 2;
      const midY = (pts[0].y + pts[1].y) / 2;
      const { origCam, dist: origDist, midX: origMidX, midY: origMidY } = pinchRef.current;
      const nextZoom = clampZoom(origCam.zoom * (dist / origDist));
      const wx = (origMidX - origCam.panX) / origCam.zoom;
      const wy = (origMidY - origCam.panY) / origCam.zoom;
      setCamera({
        zoom: nextZoom,
        panX: midX - wx * nextZoom,
        panY: midY - wy * nextZoom,
      });
      return;
    }

    if (panDragRef.current) {
      const dx = sx - panDragRef.current.startX;
      const dy = sy - panDragRef.current.startY;
      setCamera((prev) => ({
        ...prev,
        panX: panDragRef.current!.origPanX + dx,
        panY: panDragRef.current!.origPanY + dy,
      }));
      return;
    }

    if (!activeStrokeRef.current) return;
    const worldPt = toWorldPoint(sx, sy, cameraRef.current);
    const pressure = e.pointerType === 'pen' && e.pressure > 0 ? 0.55 + e.pressure * 0.9 : 1;
    activeStrokeRef.current.points.push({ ...worldPt, p: pressure });
    scheduleRender();
  };

  const handlePointerUpOrCancel = (e: React.PointerEvent<HTMLCanvasElement>) => {
    activePointersRef.current.delete(e.pointerId);
    if (activePointersRef.current.size < 2) {
      pinchRef.current = null;
    }
    if (panDragRef.current) {
      panDragRef.current = null;
    }
    if (activeStrokeRef.current) {
      const finished = activeStrokeRef.current;
      activeStrokeRef.current = null;
      updateCurrentPage((p) => ({
        ...p,
        strokes: [...p.strokes, finished],
        redoStack: [],
      }));
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      const rect = e.currentTarget.getBoundingClientRect();
      const factor = e.deltaY < 0 ? 1.12 : 0.89;
      zoomAroundCenter(cameraRef.current.zoom * factor, e.clientX - rect.left, e.clientY - rect.top);
      return;
    }
    if (fullscreen || Math.abs(e.deltaX) > 0 || e.shiftKey) {
      e.preventDefault();
      const dx = e.shiftKey ? e.deltaY : e.deltaX;
      const dy = e.shiftKey ? 0 : e.deltaY;
      setCamera((prev) => ({
        ...prev,
        panX: prev.panX - dx * 0.8,
        panY: prev.panY - dy * 0.8,
      }));
    }
  };

  // Bottom inline vertical resize drag
  const startResizeDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    const startY = e.clientY;
    const startH = inlineHeight;
    const onMove = (ev: PointerEvent) => {
      setInlineHeight(Math.max(280, Math.min(760, startH + (ev.clientY - startY))));
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const padContent = (
    <div className={`sketchpad-shell ${compact ? 'compact' : ''} ${fullscreen ? 'is-fullscreen' : ''}`}>
      <div className="sketchpad-toolbar">
        <div className="sketchpad-tools-left">
          <span className="hud-code">
            <PenTool size={12} /> {fullscreen && questionLabel ? questionLabel : 'SCRATCHPAD'}
          </span>

          <div className="sketch-mode-group">
            <button
              type="button"
              className={`btn btn-secondary btn-xs ${tool === 'pen' ? 'active' : ''}`}
              onClick={() => setTool('pen')}
              title="画笔工具"
            >
              <PenTool size={13} /> 画笔
            </button>
            <button
              type="button"
              className={`btn btn-secondary btn-xs ${tool === 'eraser' ? 'active' : ''}`}
              onClick={() => setTool('eraser')}
              title="橡皮擦（仅擦除笔迹，不损网格与底图）"
            >
              <Eraser size={13} /> 橡皮
            </button>
            <button
              type="button"
              className={`btn btn-secondary btn-xs ${tool === 'hand' ? 'active' : ''}`}
              onClick={() => setTool('hand')}
              title="拖拽移动草稿纸（也可用中键或双指拖动）"
            >
              <Hand size={13} /> 拖动画布
            </button>
          </div>

          <div className="sketch-color-row">
            {INK_PALETTE.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`sketch-ink-btn ${tool === 'pen' && inkChoice === item.id ? 'active' : ''}`}
                style={
                  item.color === 'auto'
                    ? undefined
                    : ({ '--ink': item.color } as React.CSSProperties)
                }
                onClick={() => {
                  setTool('pen');
                  setInkChoice(item.id);
                }}
                title={item.label}
                aria-label={item.label}
              />
            ))}
          </div>

          <div className="sketch-width-row">
            {[1.6, 2.6, 4.4].map((w, idx) => (
              <button
                key={w}
                type="button"
                className={`sketch-width-btn ${lineWidth === w ? 'active' : ''}`}
                onClick={() => setLineWidth(w)}
                title={['细线', '标准', '粗线'][idx]}
              >
                <span style={{ width: 4 + idx * 3, height: 4 + idx * 3 }} />
              </button>
            ))}
          </div>

          <button
            type="button"
            className={`btn btn-secondary btn-xs ${showGrid ? 'active' : ''}`}
            onClick={() => setShowGrid((v) => !v)}
            title="切换工程网格"
          >
            <Grid size={13} /> 网格
          </button>
        </div>

        <div className="sketchpad-tools-right">
          {/* Zoom Controls */}
          <div className="sketch-zoom-group">
            <button
              type="button"
              className="btn btn-secondary btn-xs"
              onClick={() => zoomAroundCenter(camera.zoom - 0.2)}
              title="缩小草稿纸"
              aria-label="缩小"
            >
              <ZoomOut size={13} />
            </button>
            <button
              type="button"
              className="sketch-zoom-readout"
              onClick={() => setCamera({ zoom: 1, panX: 16, panY: 16 })}
              title="点击重置为 100%"
            >
              {Math.round(camera.zoom * 100)}%
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-xs"
              onClick={() => zoomAroundCenter(camera.zoom + 0.2)}
              title="放大草稿纸"
              aria-label="放大"
            >
              <ZoomIn size={13} />
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-xs"
              onClick={fitPageToView}
              title="缩放适配整张 1600×1200 草稿纸"
            >
              <Scan size={13} /> 适配整页
            </button>
          </div>

          {figures.length > 0 && (
            <button
              type="button"
              className={`btn btn-secondary btn-xs ${currentPage?.bgSrc ? 'active' : ''}`}
              onClick={handleCycleFigureBg}
              title="将本题配图载入当前页做底图"
            >
              <ImageIcon size={13} /> {currentPage?.bgSrc ? '切换/卸底图' : '载入题图'}
            </button>
          )}

          <button
            type="button"
            className="btn btn-secondary btn-xs"
            disabled={!currentPage || currentPage.strokes.length === 0}
            onClick={handleUndo}
            title="撤销上一笔 (Ctrl+Z)"
          >
            <RotateCcw size={13} /> 撤销
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-xs"
            disabled={!currentPage || currentPage.redoStack.length === 0}
            onClick={handleRedo}
            title="重做 (Ctrl+Y)"
          >
            <Redo2 size={13} />
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-xs"
            onClick={handleClearPage}
            title="清空当前页笔迹"
          >
            <Trash2 size={13} /> 清空本页
          </button>

          <button
            type="button"
            className={`btn btn-xs ${fullscreen ? 'btn-tactical' : 'btn-primary'}`}
            onClick={() => setFullscreen((v) => !v)}
            title={fullscreen ? '退出全屏 (Esc)' : '全屏大空间演算'}
          >
            {fullscreen ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
            <span>{fullscreen ? '退出全屏' : '全屏演算'}</span>
          </button>
        </div>
      </div>

      {/* Interactive Zoomable Viewport */}
      <div
        ref={viewportRef}
        className={`sketchpad-viewport ${tool === 'hand' ? 'is-hand' : ''}`}
        style={fullscreen ? undefined : { height: inlineHeight }}
      >
        <canvas
          ref={canvasRef}
          className="sketchpad-canvas"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUpOrCancel}
          onPointerCancel={handlePointerUpOrCancel}
          onWheel={handleWheel}
        />
      </div>

      {/* Pagination & Sheet Controls Footer */}
      <div className="sketchpad-footer">
        <div className="sketchpad-pager">
          <button
            type="button"
            className="btn btn-secondary btn-xs"
            disabled={pageIdx === 0}
            onClick={() => setPageIdx((i) => Math.max(0, i - 1))}
          >
            <ChevronLeft size={13} /> 上一页
          </button>

          <div className="sketch-page-pills">
            {pages.map((p, idx) => (
              <button
                key={p.id}
                type="button"
                className={`sketch-page-dot ${idx === pageIdx ? 'active' : ''}`}
                onClick={() => setPageIdx(idx)}
                title={`第 ${idx + 1} 页`}
              >
                {idx + 1}
              </button>
            ))}
          </div>

          <span className="hud-code">
            第 {pageIdx + 1} / {pages.length} 页 · 1600×1200
          </span>

          <button
            type="button"
            className="btn btn-secondary btn-xs"
            disabled={pageIdx >= pages.length - 1}
            onClick={() => setPageIdx((i) => Math.min(pages.length - 1, i + 1))}
          >
            下一页 <ChevronRight size={13} />
          </button>

          <button
            type="button"
            className="btn btn-tactical btn-xs"
            onClick={handleAddPage}
          >
            <FilePlus2 size={13} /> 加一页
          </button>

          {pages.length > 1 && (
            <button
              type="button"
              className="btn btn-ghost-danger btn-xs"
              onClick={handleDeletePage}
              title="删除当前草稿页"
            >
              <Trash2 size={12} /> 删本页
            </button>
          )}
        </div>

        <span className="sketchpad-hint">
          提示：双指捏合 / Ctrl+滚轮缩放 · 中键或「拖动画布」移动 · 右下/底部可拉高
        </span>
      </div>

      {!fullscreen && (
        <div
          className="sketchpad-resize-handle"
          onPointerDown={startResizeDrag}
          title="上下拖拽调整草稿纸高度"
          aria-label="拖拽调整草稿纸高度"
        >
          <span />
        </div>
      )}
    </div>
  );

  if (fullscreen) {
    return createPortal(
      <div className="sketchpad-fullscreen-backdrop" role="dialog" aria-modal="true" aria-label="全屏草稿演算板">
        {padContent}
      </div>,
      document.body
    );
  }

  return padContent;
};
