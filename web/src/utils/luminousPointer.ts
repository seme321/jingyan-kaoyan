const POINTER_TARGET_SELECTOR = [
  '.arch-card',
  '.year-dossier-card',
  '.chapter-card',
  '.method-card',
  '.formula-card',
  '.smart-mock-btn',
  '.roi-card',
  '.ws-card',
  '.broadcast-bar',
  '.sketchpad-shell',
].join(', ');

let initialized = false;

export function initLuminousPointerTracking(): void {
  if (initialized || typeof window === 'undefined' || typeof document === 'undefined') return;
  initialized = true;

  const isCoarsePointer =
    typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
  const prefersReducedMotion =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (isCoarsePointer || prefersReducedMotion) return;

  let rafId: number | null = null;
  let lastX = 0;
  let lastY = 0;
  let lastTarget: HTMLElement | null = null;

  const updatePointer = () => {
    rafId = null;
    if (!lastTarget) return;
    if (document.documentElement.getAttribute('data-motion') === 'reduced') return;
    const rect = lastTarget.getBoundingClientRect();
    lastTarget.style.setProperty('--lux-mx', `${Math.round(lastX - rect.left)}px`);
    lastTarget.style.setProperty('--lux-my', `${Math.round(lastY - rect.top)}px`);
  };

  document.addEventListener(
    'pointermove',
    (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      const el = e.target instanceof Element ? e.target.closest(POINTER_TARGET_SELECTOR) : null;
      if (!(el instanceof HTMLElement)) {
        lastTarget = null;
        return;
      }
      lastTarget = el;
      lastX = e.clientX;
      lastY = e.clientY;
      if (rafId === null) {
        rafId = window.requestAnimationFrame(updatePointer);
      }
    },
    { passive: true }
  );
}
