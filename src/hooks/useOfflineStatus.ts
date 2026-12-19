import { useCallback, useEffect, useRef, useState } from 'react';
import {
  OfflineCoreVerification,
  requestPersistentBrowserStorage,
  StorageEstimateSnapshot,
  verifyOfflineCoreCache,
  getStorageEstimateSnapshot,
} from '../pwa/offlineManager';
import { activateWaitingWorker, decideUpdateAction } from '../pwa/updateActivation';
import {
  registerEarthQuestServiceWorker,
  ServiceWorkerSupportState,
} from '../pwa/registerServiceWorker';

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export type OfflineReadinessBadge =
  | 'Preparing offline access'
  | 'Ready offline'
  | 'Offline service unavailable'
  | 'Offline files incomplete'
  | 'Repair required'
  | 'Update available';

export interface OfflineStatusState {
  isOnline: boolean;
  readinessLabel: OfflineReadinessBadge;
  swState: ServiceWorkerSupportState;
  coreVerification: OfflineCoreVerification;
  storageEstimate: StorageEstimateSnapshot;
  storageTemporary: boolean;
  updateAvailable: boolean;
  busy: boolean;
  repair: () => Promise<void>;
  updateDismissed: boolean;
  installPromptAvailable: boolean;
  isStandalone: boolean;
  isIosBrowser: boolean;
  triggerInstall: () => Promise<'accepted' | 'dismissed' | 'unavailable'>;
  dismissUpdateNotice: () => void;
  applyUpdate: () => Promise<'activated' | 'deferred' | 'reloaded'>;
  updatePending: boolean;
  requestPersistence: () => Promise<'granted' | 'denied' | 'unsupported'>;
  refreshStatus: () => Promise<void>;
}

function detectStandaloneMode(): boolean {
  if (typeof window === 'undefined') return false;
  const mq =
    typeof window.matchMedia === 'function'
      ? window.matchMedia('(display-mode: standalone)').matches
      : false;
  const navStandalone = Boolean((navigator as Navigator & { standalone?: boolean }).standalone);
  return mq || navStandalone;
}

function detectIosBrowser(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /iphone|ipad|ipod/i.test(navigator.userAgent);
}

export function useOfflineStatus(busy: boolean): OfflineStatusState {
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );
  const [swState, setSwState] = useState<ServiceWorkerSupportState>('registering');
  const [coreVerification, setCoreVerification] = useState<OfflineCoreVerification>({
    supported: false,
    ready: false,
    cacheName: null,
    cachedCount: 0,
    expectedCount: 0,
    missingAssets: [],
  });
  const [storageEstimate, setStorageEstimate] = useState<StorageEstimateSnapshot>({
    supported: false,
    usageBytes: null,
    quotaBytes: null,
    persisted: null,
  });
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const [updateDismissed, setUpdateDismissed] = useState(false);
  const [installPromptAvailable, setInstallPromptAvailable] = useState(false);
  const [isStandalone, setIsStandalone] = useState<boolean>(() => detectStandaloneMode());

  const registrationRef = useRef<ServiceWorkerRegistration | null>(null);
  const waitingRef = useRef<ServiceWorker | null>(null);
  const busyRef = useRef(busy);
  busyRef.current = busy;
  const [updatePending, setUpdatePending] = useState(false);
  const updatePendingRef = useRef(false);
  const [repairFailed, failed] = useState(false);
  const epoch = useRef(0);
  const [checking, setChecking] = useState(true);
  const installEventRef = useRef<BeforeInstallPromptEvent | null>(null);

  const check = useCallback(async (repair = false) => {
    const token = ++epoch.current;
    setChecking(true);
    setCoreVerification((old) => ({ ...old, ready: false, supported: false }));
    if (repair && !registrationRef.current?.active) {
      try {
        await registrationRef.current?.update();
      } catch {
        /* Show unavailable below */
      }
    }
    const [core, est] = await Promise.all([
      verifyOfflineCoreCache(registrationRef.current, repair),
      getStorageEstimateSnapshot(),
    ]);
    if (token !== epoch.current) return;
    setChecking(false);
    failed(repair && !core.ready);
    setCoreVerification(core);
    setStorageEstimate(est);
    setIsStandalone(detectStandaloneMode());
  }, []);

  const refreshStatus = useCallback(() => check(), [check]);
  useEffect(() => {
    const refresh = () => {
      if (!document.hidden) void refreshStatus();
    };
    const changed = (event: MessageEvent) => {
      if (event.data?.type === 'CORE_CHANGED') void refreshStatus();
    };
    const sw = navigator.serviceWorker;
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('focus', refresh);
    window.addEventListener('pageshow', refresh);
    sw?.addEventListener('controllerchange', refreshStatus);
    sw?.addEventListener('message', changed);
    return () => {
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('focus', refresh);
      window.removeEventListener('pageshow', refresh);
      sw?.removeEventListener('controllerchange', refreshStatus);
      sw?.removeEventListener('message', changed);
    };
  }, [refreshStatus]);
  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      installEventRef.current = e as BeforeInstallPromptEvent;
      setInstallPromptAvailable(true);
    };

    const handleAppInstalled = () => {
      installEventRef.current = null;
      setInstallPromptAvailable(false);
      setIsStandalone(true);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleAppInstalled);

    const cleanupSw = registerEarthQuestServiceWorker({
      onStateChange: (nextState, reg) => {
        registrationRef.current = reg;
        setSwState(nextState);
        if (nextState === 'ready' && !reg?.waiting) {
          setUpdateAvailable(false);
        }
        if (nextState === 'update-available') {
          setUpdateAvailable(true);
        }
        void refreshStatus();
      },
      onUpdateReady: (waiting, reg) => {
        registrationRef.current = reg;
        waitingRef.current = waiting;

        setUpdateAvailable(true);
        setUpdateDismissed(false);
      },
    });

    void refreshStatus();

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleAppInstalled);
      cleanupSw();
    };
  }, [refreshStatus]);

  const triggerInstall = useCallback(async (): Promise<'accepted' | 'dismissed' | 'unavailable'> => {
    const promptEvent = installEventRef.current;
    if (!promptEvent) return 'unavailable';
    try {
      await promptEvent.prompt();
      const choice = await promptEvent.userChoice;
      if (choice.outcome === 'accepted') {
        installEventRef.current = null;
        setInstallPromptAvailable(false);
        return 'accepted';
      }
      return 'dismissed';
    } catch {
      return 'unavailable';
    }
  }, []);

  // V7.42: tapping Update/Got it actually switches version. Busy (quiz,
  // journey, import) defers activation until the activity ends; otherwise
  // the waiting worker activates and the page reloads exactly once.
  const applyUpdate = useCallback(async (): Promise<'activated' | 'deferred' | 'reloaded'> => {
    const reg = registrationRef.current;
    if (!waitingRef.current && reg) {
      try { await reg.update(); } catch { /* fall through to reload */ }
      waitingRef.current = reg.waiting;
    }
    const action = decideUpdateAction(busyRef.current, Boolean(waitingRef.current));
    if (action === 'defer') {
      updatePendingRef.current = true;
      setUpdatePending(true);
      setUpdateDismissed(true);
      return 'deferred';
    }
    updatePendingRef.current = false;
    setUpdatePending(false);
    if (action === 'activate' && waitingRef.current) {
      activateWaitingWorker(waitingRef.current, {
        onControllerChange: (handler) =>
          navigator.serviceWorker?.addEventListener('controllerchange', handler, { once: true }),
        reload: () => window.location.reload(),
      });
      return 'activated';
    }
    window.location.reload();
    return 'reloaded';
  }, []);

  // Deferred update fires as soon as the quiz/journey/import finishes.
  useEffect(() => {
    if (!busy && updatePendingRef.current) void applyUpdate();
  }, [busy, applyUpdate]);

  const dismissUpdateNotice = useCallback(() => {
    setUpdateDismissed(true);
  }, []);

  const requestPersistence = useCallback(async () => {
    const outcome = await requestPersistentBrowserStorage();
    await refreshStatus();
    return outcome;
  }, [refreshStatus]);

  let readinessLabel: OfflineReadinessBadge = 'Preparing offline access';
  if (checking) readinessLabel = 'Preparing offline access';
  else if (coreVerification.ready)
    readinessLabel = updateAvailable ? 'Update available' : 'Ready offline';
  else if (repairFailed) readinessLabel = 'Repair required';
  else if (coreVerification.supported) readinessLabel = 'Offline files incomplete';
  else if (
    ['unsupported', 'failed', 'dev-skipped'].includes(swState) ||
    registrationRef.current?.active?.state === 'activated'
  )
    readinessLabel = 'Offline service unavailable';

  return {
    isOnline,
    busy,
    repair: () => check(true),
    readinessLabel,
    swState,
    coreVerification,
    storageEstimate,
    storageTemporary: storageEstimate.persisted === false,
    updateAvailable,
    updateDismissed,
    installPromptAvailable,
    isStandalone,
    isIosBrowser: detectIosBrowser(),
    triggerInstall,
    dismissUpdateNotice,
    applyUpdate,
    updatePending,
    requestPersistence,
    refreshStatus,
  };
}
