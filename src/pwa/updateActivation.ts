// V7.42 safe update activation: a waiting worker must actually switch the
// version when Rio taps Update, but never mid-quiz/journey.
export type UpdateAction = 'activate' | 'defer' | 'reload';

export function decideUpdateAction(busy: boolean, hasWaitingWorker: boolean): UpdateAction {
  if (busy) return 'defer';
  return hasWaitingWorker ? 'activate' : 'reload';
}

export interface WaitingWorkerLike {
  postMessage: (message: unknown) => void;
}

/**
 * Ask the waiting worker to activate, then reload exactly once when it
 * takes control. Fallback timer reloads if controllerchange never fires
 * (some browsers claim without an event on the old page), so the version
 * still switches instead of staying stuck on the old build forever.
 */
export function activateWaitingWorker(
  waiting: WaitingWorkerLike,
  deps: {
    onControllerChange: (handler: () => void) => void;
    reload: () => void;
    setTimer?: (fn: () => void, ms: number) => unknown;
    fallbackMs?: number;
  },
): void {
  let reloaded = false;
  const reloadOnce = () => {
    if (reloaded) return;
    reloaded = true;
    deps.reload();
  };
  deps.onControllerChange(reloadOnce);
  waiting.postMessage({ type: 'SKIP_WAITING' });
  (deps.setTimer ?? ((fn, ms) => setTimeout(fn, ms)))(reloadOnce, deps.fallbackMs ?? 2500);
}
