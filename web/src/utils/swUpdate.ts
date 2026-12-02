export const SW_UPDATE_EVENT = 'jingyan:sw-update-available';

let waitingWorker: ServiceWorker | null = null;
let initialized = false;
let reloading = false;
let lastCheckAt = 0;

function notifyUpdateAvailable(worker: ServiceWorker | null) {
  if (!worker) return;
  waitingWorker = worker;
  window.dispatchEvent(new CustomEvent(SW_UPDATE_EVENT));
}

export function applyPendingSwUpdate(): void {
  if (!('serviceWorker' in navigator)) return;
  const target = waitingWorker;
  if (!target) {
    window.location.reload();
    return;
  }

  const onControllerChange = () => {
    if (reloading) return;
    reloading = true;
    window.location.reload();
  };

  navigator.serviceWorker.addEventListener('controllerchange', onControllerChange, { once: true });
  target.postMessage({ type: 'SKIP_WAITING' });
}

export function registerAppServiceWorker(): void {
  if (initialized || !('serviceWorker' in navigator) || !import.meta.env.PROD) return;
  initialized = true;

  window.addEventListener('load', () => {
    const hadController = Boolean(navigator.serviceWorker.controller);

    navigator.serviceWorker
      .register('./sw.js')
      .then((registration) => {
        lastCheckAt = Date.now();

        if (registration.waiting && hadController) {
          notifyUpdateAvailable(registration.waiting);
        }

        registration.addEventListener('updatefound', () => {
          const installing = registration.installing;
          if (!installing) return;
          installing.addEventListener('statechange', () => {
            if (installing.state === 'installed' && navigator.serviceWorker.controller) {
              notifyUpdateAvailable(registration.waiting ?? installing);
            }
          });
        });

        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState !== 'visible') return;
          const now = Date.now();
          if (now - lastCheckAt < 10 * 60 * 1000) return;
          lastCheckAt = now;
          registration.update().catch(() => {
            // Ignore silent update check failures
          });
        });
      })
      .catch(() => {
        // Ignore SW errors in restricted environments
      });
  });
}
