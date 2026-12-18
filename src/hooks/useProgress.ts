import { useState, useRef, useEffect, useCallback } from 'react';
import type { Place, UserProgress } from '../types/earthquest';
import {
  applyDailyRollover,
  createInitialProgress,
  loadProgressWithStatus,
  saveProgressResult,
  STORAGE_KEY,
  RECOVERY_KEY,
} from '../utils/storage';
import {
  applyProgressImportWithRecovery,
  undoLastProgressImport,
  hasRecoverySnapshot,
  type ImportApplyResult,
} from '../utils/progressBackup';
import { decodeProgress } from '../utils/progressValidation';
import { safeGetItem } from '../utils/safeStorage';

type Notice = { kind: 'corrupted' | 'unavailable' | 'quota'; message: string };
type Change = (previous: UserProgress) => UserProgress;
export type Replacement = (
  revision: string | null | undefined,
  incoming: UserProgress | null,
  undoRaw?: string,
) => Promise<ImportApplyResult>;

// Exact serialized bytes are the optimistic revision. Only replace operations
// require an unchanged revision. Ordinary actions rebase under the Web Lock.
export function useProgress(places: Place[]) {
  const [view, show] = useState(() => loadProgressWithStatus(places));
  const current = useRef(view);
  const [error, setError] = useState<Notice | null>(null);
  const [pending, count] = useState(0);
  const temporary = useRef(false);
  const publish = useCallback((next: typeof view) => {
    current.current = next;
    show(next);
  }, []);
  const change = useCallback(
    (action?: Change) => {
      const memory = (notice?: Notice) => {
        temporary.current = true;
        if (notice) setError(notice);
        const old = current.current;
        const base = applyDailyRollover(old.progress, places);
        publish({ ...old, progress: action ? action(base) : base });
      };
      if (temporary.current) {
        memory();
        return;
      }
      if (!navigator.locks?.request) {
        memory({
          kind: 'unavailable',
          message:
            'Read-only storage. Safe tab coordination unavailable. Export temporary progress in Learn.',
        });
        return;
      }
      count((n) => n + 1);
      void navigator.locks
        .request(STORAGE_KEY, () => {
          if (temporary.current) {
            memory();
            return;
          }
          const latest = loadProgressWithStatus(places);
          if (latest.status === 'unavailable') {
            memory({
              kind: 'unavailable',
              message: 'Storage blocked. Changes are unsaved. Export in Learn.',
            });
            return;
          }
          if (latest.status === 'corrupted') {
            if (current.current.revision !== latest.revision)
              publish({ ...latest, progress: current.current.progress });
            if (action) memory();
            return;
          }
          if (!action && !latest.rolledOver) {
            if (
              latest.revision !== current.current.revision ||
              latest.progress.dailyDate !== current.current.progress.dailyDate
            )
              publish(latest);
            return;
          }
          const next = action ? action(latest.progress) : latest.progress;
          const result = saveProgressResult(next, places);
          if (!result.ok) {
            temporary.current = true;
            publish({ ...latest, progress: next });
            setError(
              result.errorKind === 'quota'
                ? {
                    kind: 'quota',
                    message: 'Storage full. Changes unsaved. Export in Learn before closing.',
                  }
                : {
                    kind: 'unavailable',
                    message: 'Save unverified. Export unsaved progress in Learn before closing.',
                  },
            );
            return;
          }
          publish({ status: 'valid', progress: next, revision: JSON.stringify(next) });
        })
        .catch(() => {
          memory({
            kind: 'unavailable',
            message: 'Cannot coordinate saves. Temporary progress only. Export in Learn.',
          });
        })
        .finally(() => count((n) => n - 1));
    },
    [places, publish],
  );
  useEffect(() => {
    const sync = () => change();
    const storage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY || e.key === null) sync();
    };
    window.addEventListener('storage', storage);
    window.addEventListener('focus', sync);
    window.addEventListener('pageshow', sync);
    document.addEventListener('visibilitychange', sync);
    sync();
    return () => {
      window.removeEventListener('storage', storage);
      window.removeEventListener('focus', sync);
      window.removeEventListener('pageshow', sync);
      document.removeEventListener('visibilitychange', sync);
    };
  }, [change]);
  const replace: Replacement = async (revision, incoming, undoRaw) => {
    const fail = (error: string) => ({ ok: false, error, hasRecoverySnapshot: hasRecoverySnapshot() });
    if (!navigator.locks?.request) return fail('Read-only storage. Cannot safely replace progress.');
    count((n) => n + 1);
    try {
      return await navigator.locks.request(STORAGE_KEY, () => {
        const latest = loadProgressWithStatus(places);
        if (
          revision === undefined ||
          latest.revision !== revision ||
          (!incoming && safeGetItem(RECOVERY_KEY).value !== undoRaw)
        )
          return fail('Progress changed. Review the latest save and try again.');
        const result = incoming
          ? applyProgressImportWithRecovery(current.current.progress, incoming, places)
          : undoLastProgressImport(places);
        if (result.ok && result.progress) {
          temporary.current = false;
          setError(null);
          publish({
            progress: result.progress,
            status: 'valid',
            revision: JSON.stringify(result.progress),
          });
        }
        return result;
      });
    } catch {
      return fail('Storage unavailable. Replacement could not be verified.');
    } finally {
      count((n) => n - 1);
    }
  };
  const fresh = async () => {
    if (
      view.status !== 'corrupted' ||
      !window.confirm(
        'Start fresh with zero learned places, scores and streaks? This replaces temporary work and the damaged save. Download a copy first.',
      )
    )
      return;
    const result = await replace(view.revision, createInitialProgress(places));
    if (!result.ok) setError({ kind: 'corrupted', message: result.error ?? 'Fresh save failed.' });
  };
  const undo = async () => {
    const raw = safeGetItem(RECOVERY_KEY).value;
    const previous = raw && decodeProgress(raw, places).progress;
    if (!previous)
      return { ok: false, error: 'Invalid undo snapshot.', hasRecoverySnapshot: hasRecoverySnapshot() };
    if (
      !window.confirm(
        `Replace current progress including newer work with ${previous.learnedIds.length} learned, ${previous.weakIds.length} weak, high score ${previous.highScore} and streak ${previous.currentStreak}?`,
      )
    )
      return;
    return replace(view.revision, null, raw!);
  };
  const storageNotice: Notice | null =
    error ??
    (view.status === 'corrupted'
      ? {
          kind: 'corrupted',
          message: 'Damaged save preserved. Changes are temporary. Open Learn for recovery.',
        }
      : view.status === 'unavailable'
        ? { kind: 'unavailable', message: 'Storage unavailable. Temporary progress only.' }
        : null);
  return {
    progress: view.progress,
    revision: view.revision,
    rawCorruptedProgress: view.rawCorruptedValue,
    storageNotice,
    change,
    replace,
    undo,
    fresh,
    pending: pending > 0,
  };
}
