export type ServiceWorkerSupportState =
  'unsupported' | 'dev-skipped' | 'registering' | 'ready' | 'update-available' | 'failed';

export interface ServiceWorkerCallbacks {
  onStateChange: (
    state: ServiceWorkerSupportState,
    registration: ServiceWorkerRegistration | null,
  ) => void;
  onUpdateReady: (waitingWorker: ServiceWorker, registration: ServiceWorkerRegistration) => void;
}

function isProductionSwSupportedOrigin(): boolean {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return false;
  if (!import.meta.env.PROD) return false;
  const { protocol, hostname } = window.location;
  const isLocal = hostname === 'localhost' || hostname === '127.0.0.1';
  return protocol === 'https:' || isLocal;
}

export function registerEarthQuestServiceWorker(callbacks: ServiceWorkerCallbacks): () => void {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    callbacks.onStateChange('unsupported', null);
    return () => {};
  }

  if (
    !import.meta.env.PROD ||
    import.meta.hot ||
    window.top !== window ||
    /(^|\.)(aistudio\.google\.com|run\.app\.googleusercontent\.com|scf\.usercontent\.goog)$/.test(
      location.hostname,
    )
  ) {
    callbacks.onStateChange('dev-skipped', null);
    return () => {};
  }

  if (!isProductionSwSupportedOrigin()) {
    callbacks.onStateChange('unsupported', null);
    return () => {};
  }

  let cancelled = false;
  let activeRegistration: ServiceWorkerRegistration | null = null;
  let updateFoundHandler: (() => void) | null = null;

  callbacks.onStateChange('registering', null);

  const watchInstalling = (installing: ServiceWorker, reg: ServiceWorkerRegistration) => {
    installing.addEventListener('statechange', () => {
      if (cancelled) return;
      if (installing.state === 'activated') callbacks.onStateChange('ready', reg);
      if (installing.state === 'redundant')
        callbacks.onStateChange(reg.active ? 'ready' : 'failed', reg);
      if (installing.state === 'installed') {
        if (navigator.serviceWorker.controller) {
          callbacks.onStateChange('update-available', reg);
          callbacks.onUpdateReady(installing, reg);
        } else {
          callbacks.onStateChange('ready', reg);
        }
      }
    });
  };

  navigator.serviceWorker
    .register('./sw.js', { scope: './', updateViaCache: 'none' })
    .then((reg) => {
      if (cancelled) return;
      activeRegistration = reg;

      if (reg.waiting && navigator.serviceWorker.controller) {
        callbacks.onStateChange('update-available', reg);
        callbacks.onUpdateReady(reg.waiting, reg);
      } else if (reg.active) {
        callbacks.onStateChange('ready', reg);
      }

      if (reg.active?.state === 'activating') {
        const activating = reg.active;
        activating.addEventListener('statechange', () => {
          if (!cancelled && activating.state === 'activated') callbacks.onStateChange('ready', reg);
        });
      }
      if (reg.installing) {
        watchInstalling(reg.installing, reg);
      }

      updateFoundHandler = () => {
        if (cancelled || !reg.installing) return;
        watchInstalling(reg.installing, reg);
      };
      reg.addEventListener('updatefound', updateFoundHandler);
    })
    .catch(() => {
      if (!cancelled) {
        callbacks.onStateChange('failed', null);
      }
    });

  return () => {
    cancelled = true;
    if (activeRegistration && updateFoundHandler) {
      activeRegistration.removeEventListener('updatefound', updateFoundHandler);
    }
  };
}
