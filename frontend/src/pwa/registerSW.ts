/**
 * Registers the PWA service worker in production builds and dispatches
 * a custom window event (`mdecorator:sw-update`) when a new version is ready.
 */
export function registerServiceWorker(): void {
  if (!import.meta.env.PROD || typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    return;
  }

  window.addEventListener('load', () => {
    const swUrl = `${import.meta.env.BASE_URL}sw.js`;
    navigator.serviceWorker
      .register(swUrl, { updateViaCache: 'none' })
      .then((registration) => {
        if (registration.waiting && navigator.serviceWorker.controller) {
          window.dispatchEvent(new CustomEvent('mdecorator:sw-update', { detail: registration }));
        }

        registration.addEventListener('updatefound', () => {
          const installing = registration.installing;
          if (!installing) return;
          installing.addEventListener('statechange', () => {
            if (installing.state === 'installed' && navigator.serviceWorker.controller) {
              window.dispatchEvent(new CustomEvent('mdecorator:sw-update', { detail: registration }));
            }
          });
        });
      })
      .catch(() => {
        // SW registration is progressive enhancement; ignore unsupported contexts.
      });
  });
}

/**
 * Prompts a waiting service worker to activate and reloads once it takes control.
 */
export function applyServiceWorkerUpdate(registration: ServiceWorkerRegistration | null): void {
  if (!registration?.waiting) {
    window.location.reload();
    return;
  }
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloaded) return;
    reloaded = true;
    window.location.reload();
  });
  registration.waiting.postMessage({ type: 'SKIP_WAITING' });
}
