import { PlaceFlag } from './PlaceFlag';
import { safeGetItem } from '../utils/safeStorage';
import type { Replacement } from '../hooks/useProgress';
import { ChangeEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Eye,
  MapPin,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Upload,
} from 'lucide-react';
import { OfflineStatusState } from '../hooks/useOfflineStatus';
import { Place, UserProgress } from '../types/earthquest';
import { OfflineStatus } from './OfflineStatus';
import { TrueSizeCompare } from './TrueSizeCompare';
import { GuidedJourneys } from './GuidedJourneys';
import { Phrasebook } from './Phrasebook';
import { CultureCards } from './CultureCards';
import { CompareCountries } from './CompareCountries';
import { Passport } from './Passport';
import { MostExpensive } from './MostExpensive';
import { OnboardingPrivacy } from './OnboardingPrivacy';
import { getNeighbourPlaces } from '../data/geoIndex';
import { weakFactsForPlace, weakFactTopicLabel } from '../utils/weakFacts';
import {
  DAMAGED_KEY,
  BackupValidationSuccess,
  buildExportFilename,
  hasRecoverySnapshot,
  MAX_BACKUP_BYTES,
  parseAndValidateBackup,
  serializeBackupJson,
  triggerJsonDownload,
} from '../utils/progressBackup';

interface LearnViewProps {
  allPlaces: Place[];
  progress: UserProgress;
  offline: OfflineStatusState;
  storageNotice?: { kind: 'corrupted' | 'unavailable' | 'quota'; message: string } | null;
  rawCorruptedProgress?: string | null;
  onReplaceCorruptedStorage?: () => void;
  onToggleLearned: (id: string) => void;
  onCompleteDailyPlace: (id: string) => void;
  onClearWeakPlace: (id: string) => void;
  onFocusGlobe: (place: Place) => void;
  onStartQuizTab: () => void;
  revision?: string | null;
  replace: Replacement;
  undo: () => Promise<Awaited<ReturnType<Replacement>> | undefined>;
  setImporting: (active: boolean) => void;
  visitedIds: string[];
  onReplaceVisitedIds: (ids: string[]) => void;
}

export function LearnView({
  allPlaces,
  progress,
  offline,
  storageNotice,
  rawCorruptedProgress,
  onReplaceCorruptedStorage,
  onToggleLearned,
  onCompleteDailyPlace,
  onClearWeakPlace,
  onFocusGlobe,
  onStartQuizTab,
  revision,
  replace,
  undo,
  setImporting,
  visitedIds,
  onReplaceVisitedIds,
}: LearnViewProps) {
  const { learnedIds, weakIds, dailyIds, dailyCompletedIds } = progress;
  const [revealedCardId, setRevealedCardId] = useState<string | null>(null);
  const [learnTab, setLearnTab] = useState<'daily' | 'names' | 'weak' | 'memorized'>('daily');
  const [showAllDaily, setShowAllDaily] = useState(false);

  // Feature A: Progress Export & Import states
  const [backupNotice, setBackupNotice] = useState<{ kind: 'success' | 'error'; text: string } | null>(
    null,
  );
  const [fallbackJson, setFallbackJson] = useState<string | null>(null);
  const [copiedFallback, setCopiedFallback] = useState(false);
  const [pendingImport, setPendingImport] = useState<BackupValidationSuccess | null>(null);
  const [recoveryAvailable, setRecoveryAvailable] = useState<boolean>(() => hasRecoverySnapshot());

  const previewRevision = useRef(revision);
  useEffect(() => {
    setImporting(Boolean(pendingImport));
    return () => setImporting(false);
  }, [pendingImport, setImporting]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const importTriggerRef = useRef<HTMLButtonElement>(null);
  const cancelDialogBtnRef = useRef<HTMLButtonElement>(null);
  const confirmDialogBtnRef = useRef<HTMLButtonElement>(null);

  const placeMap = useMemo(() => new Map(allPlaces.map((p) => [p.id, p])), [allPlaces]);
  const learnedSet = useMemo(() => new Set(learnedIds), [learnedIds]);
  const dailyCompletedSet = useMemo(() => new Set(dailyCompletedIds), [dailyCompletedIds]);

  const dailyPlaces = useMemo(
    () => dailyIds.map((id) => placeMap.get(id)).filter((p): p is Place => Boolean(p)),
    [dailyIds, placeMap],
  );

  const weakPlaces = useMemo(
    () => weakIds.map((id) => placeMap.get(id)).filter((p): p is Place => Boolean(p)),
    [weakIds, placeMap],
  );

  const learnedPlaces = useMemo(
    () => learnedIds.map((id) => placeMap.get(id)).filter((p): p is Place => Boolean(p)),
    [learnedIds, placeMap],
  );

  const dailyDoneCount = dailyCompletedIds.length;
  const overallPct = allPlaces.length > 0 ? Math.round((learnedIds.length / allPlaces.length) * 100) : 0;

  // Sync recovery availability indicator whenever progress updates
  useEffect(() => {
    setRecoveryAvailable(hasRecoverySnapshot());
  }, [progress]);

  // Accessible keyboard handling for import confirmation dialog (Escape + focus trap + focus restore)
  useEffect(() => {
    if (!pendingImport) return;
    cancelDialogBtnRef.current?.focus();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setPendingImport(null);
        window.setTimeout(() => importTriggerRef.current?.focus(), 0);
        return;
      }
      if (e.key === 'Tab') {
        const cancelEl = cancelDialogBtnRef.current;
        const confirmEl = confirmDialogBtnRef.current;
        if (!cancelEl || !confirmEl) return;
        if (e.shiftKey) {
          if (document.activeElement === cancelEl) {
            e.preventDefault();
            confirmEl.focus();
          }
        } else if (document.activeElement === confirmEl) {
          e.preventDefault();
          cancelEl.focus();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [pendingImport]);

  const handleExportProgress = () => {
    const now = new Date();
    const jsonText = serializeBackupJson(progress, now, visitedIds);
    const filename = buildExportFilename(now);
    const { downloaded } = triggerJsonDownload(jsonText, filename);

    setCopiedFallback(false);
    if (downloaded) {
      setFallbackJson(null);
      setBackupNotice({
        kind: 'success',
        text: 'Your progress backup is ready.',
      });
    } else {
      setFallbackJson(jsonText);
      setBackupNotice({
        kind: 'success',
        text: 'Automatic download is unavailable here. Copy the backup text below to save it.',
      });
    }
  };

  const handleCopyFallback = async () => {
    if (!fallbackJson) return;
    try {
      await navigator.clipboard.writeText(fallbackJson);
      setCopiedFallback(true);
    } catch {
      setBackupNotice({
        kind: 'error',
        text: 'Could not copy automatically. Select the text box below and copy it manually.',
      });
    }
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // Reset input value immediately so user can re-select the exact same file after error/cancel
    e.target.value = '';
    if (!file) return;

    setFallbackJson(null);

    if (file.size > MAX_BACKUP_BYTES) {
      setBackupNotice({
        kind: 'error',
        text: 'This backup file is too large. Maximum supported size is 1 MB.',
      });
      return;
    }

    try {
      const rawText = await file.text();
      const validation = parseAndValidateBackup(rawText, allPlaces, file.size);
      if (!validation.ok) {
        setBackupNotice({ kind: 'error', text: validation.error });
        return;
      }
      setBackupNotice(null);
      previewRevision.current = revision;
      setPendingImport(validation);
    } catch {
      setBackupNotice({
        kind: 'error',
        text: 'Could not read the selected file on this device.',
      });
    }
  };

  const handleCancelImport = () => {
    setPendingImport(null);
    window.setTimeout(() => importTriggerRef.current?.focus(), 0);
  };

  const handleConfirmImport = async () => {
    if (!pendingImport) return;
    const result = await replace(previewRevision.current, pendingImport.payload.progress);
    setPendingImport(null);

    if (!result.ok || !result.progress) {
      setRecoveryAvailable(result.hasRecoverySnapshot);
      setBackupNotice({
        kind: 'error',
        text: result.error ?? 'Could not save the imported backup.',
      });
      window.setTimeout(() => importTriggerRef.current?.focus(), 0);
      return;
    }

    onReplaceVisitedIds(pendingImport.payload.visitedIds ?? []);
    setRecoveryAvailable(result.hasRecoverySnapshot);
    setBackupNotice({
      kind: 'success',
      text: result.warning
        ? `Progress imported successfully. (${result.warning})`
        : 'Progress imported successfully.',
    });
    window.setTimeout(() => importTriggerRef.current?.focus(), 0);
  };

  const handleUndoImport = async () => {
    const result = await undo();
    if (!result) return;
    if (!result.ok || !result.progress) {
      setRecoveryAvailable(result.hasRecoverySnapshot);
      setBackupNotice({
        kind: 'error',
        text: result.error ?? 'Could not undo the last import.',
      });
      return;
    }

    setRecoveryAvailable(result.hasRecoverySnapshot);
    setBackupNotice({
      kind: 'success',
      text: result.warning ?? 'Previous progress restored.',
    });
  };

  return (
    <div className="flex flex-col gap-3.5">
      {/* Storage Safety / Corrupted Data Recovery Card */}
      {storageNotice && (
        <div
          role="alert"
          data-testid="learn-storage-recovery-card"
          className="rounded-2xl border border-amber-500/45 bg-amber-500/12 p-3.5 text-xs text-amber-100 space-y-2"
        >
          <p className="font-semibold text-amber-200">{storageNotice.message}</p>
          {storageNotice.kind === 'corrupted' && (
            <div className="flex flex-wrap gap-2">
              {rawCorruptedProgress != null && (
                <button
                  type="button"
                  onClick={() => {
                    const filename = `earthquest-corrupted-${Date.now()}.txt`;
                    const res = triggerJsonDownload(rawCorruptedProgress, filename);
                    if (!res.downloaded) {
                      setFallbackJson(rawCorruptedProgress);
                    }
                  }}
                  data-testid="download-corrupted-copy-btn"
                  className="min-h-[40px] rounded-xl border border-amber-400/50 bg-[#0B1228] px-3 text-xs font-semibold text-amber-200 hover:bg-slate-800"
                >
                  Download Corrupted Copy
                </button>
              )}
              {onReplaceCorruptedStorage && (
                <button
                  type="button"
                  onClick={onReplaceCorruptedStorage}
                  data-testid="replace-corrupted-storage-btn"
                  className="min-h-[40px] rounded-xl bg-amber-400 px-3 text-xs font-bold text-slate-950 hover:bg-amber-300"
                >
                  Start Fresh Save Here
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {safeGetItem(DAMAGED_KEY).value !== null && (
        <button
          className="text-xs text-amber-200"
          onClick={() =>
            triggerJsonDownload(safeGetItem(DAMAGED_KEY).value ?? '', 'earthquest-damaged.txt')
          }
        >
          Download last damaged save
        </button>
      )}
      {/* Progress Overview Card */}
      <div className="rounded-2xl border border-slate-700/60 bg-[#0C142B] p-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-xl font-bold text-white">Memorize All Countries</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Memorize every country in one line list, not only 10. Daily goal is first 10, then keep going all 209.
            </p>
          </div>
          <div className="text-right tabular-nums">
            <div className="font-mono text-xl font-bold text-emerald-300">
              {learnedIds.length}/{allPlaces.length}
            </div>
            <div className="text-[11px] text-slate-400">{overallPct}% learned</div>
          </div>
        </div>

        <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-800">
          <div
            className="h-full rounded-full bg-emerald-400 transition-all duration-300"
            style={{ width: `${overallPct}%` }}
          />
        </div>
      </div>

      <div id="learn-about" className="scroll-mt-28"><OnboardingPrivacy /></div>
      <div id="learn-passport" className="scroll-mt-28"><Passport allPlaces={allPlaces} progress={progress} onFocusGlobe={onFocusGlobe} /></div>{/* Offline PWA Readiness & Storage Usage Card */}
      <nav aria-label="Learn tools" className="flex flex-wrap gap-1.5">
        {[['learn-daily','Daily 10'], ['learn-true-size', 'True Size Drag'], ['learn-journeys', 'Journeys'], ['learn-phrasebook', 'Phrasebook'], ['learn-culture', 'Culture Cards'], ['learn-compare', 'Compare'], ['learn-passport', 'Passport'], ['learn-expensive', 'Price Levels'], ['learn-about', 'About']].map(([id, label]) => (
          <button key={id} type="button" onClick={() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })} className="scroll-mt-28 min-h-[44px] rounded-xl border border-sky-500/40 bg-sky-500/10 px-3 text-xs font-bold text-sky-200">{label}</button>
        ))}
      </nav>
      <div id="learn-true-size" className="scroll-mt-28"><TrueSizeCompare allPlaces={allPlaces} /></div>
      <div id="learn-journeys" className="scroll-mt-28"><GuidedJourneys allPlaces={allPlaces} onFocusGlobe={onFocusGlobe} /></div>
      <div id="learn-phrasebook" className="scroll-mt-28"><Phrasebook allPlaces={allPlaces} /></div>
      <div id="learn-culture" className="scroll-mt-28"><CultureCards allPlaces={allPlaces} /></div>
      <div id="learn-compare" className="scroll-mt-28"><CompareCountries allPlaces={allPlaces} /></div>
      <div id="learn-expensive" className="scroll-mt-28"><MostExpensive allPlaces={allPlaces} /></div>
      <OfflineStatus offline={offline} />

      {/* Compact Progress Backup Card (Feature A) */}
      <section
        aria-label="Progress Backup"
        data-testid="progress-backup-section"
        className="rounded-2xl border border-slate-800/90 bg-[#0A1125] p-3.5"
      >
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-sm font-bold text-white">Progress Backup</h3>
            <p className="text-[11px] text-slate-400">
              Save or restore your learned countries, streaks, and Daily 10.
            </p>
          </div>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          onChange={handleFileChange}
          aria-label="Choose EarthQuest progress backup JSON file"
          data-testid="import-file-input"
          className="sr-only"
        />

        <div className="mt-2.5 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleExportProgress}
            data-testid="export-progress-btn"
            className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-[#0D1631] px-3 py-2 text-xs font-semibold text-sky-300 hover:border-sky-400/60 hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Export Progress</span>
          </button>

          <button
            ref={importTriggerRef}
            type="button"
            onClick={() => fileInputRef.current?.click()}
            data-testid="import-progress-btn"
            className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-[#0D1631] px-3 py-2 text-xs font-semibold text-slate-100 hover:border-sky-400/60 hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            <Upload className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Import Progress</span>
          </button>
        </div>

        {recoveryAvailable && (
          <button
            type="button"
            onClick={handleUndoImport}
            data-testid="undo-import-btn"
            className="mt-2 flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-xs font-semibold text-amber-200 hover:bg-amber-500/20 transition-colors"
          >
            <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Undo last import</span>
          </button>
        )}

        {backupNotice && (
          <div
            role={backupNotice.kind === 'error' ? 'alert' : 'status'}
            data-testid="backup-status-message"
            className={`mt-2.5 rounded-xl border px-3 py-2 text-xs font-medium ${
              backupNotice.kind === 'error'
                ? 'border-rose-500/40 bg-rose-500/15 text-rose-200'
                : 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200'
            }`}
          >
            {backupNotice.text}
          </div>
        )}

        {fallbackJson && (
          <div className="mt-2.5 rounded-xl border border-slate-700 bg-[#070C1D] p-2.5">
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <span className="text-[11px] font-semibold text-slate-300">Backup JSON</span>
              <button
                type="button"
                onClick={handleCopyFallback}
                className="flex min-h-[34px] items-center gap-1 rounded-lg bg-sky-500 px-2.5 text-[11px] font-bold text-slate-950 hover:bg-sky-400"
              >
                <Copy className="h-3 w-3" aria-hidden="true" />
                <span>{copiedFallback ? 'Copied' : 'Copy JSON'}</span>
              </button>
            </div>
            <textarea
              readOnly
              value={fallbackJson}
              rows={4}
              aria-label="Backup JSON text"
              className="w-full rounded-lg border border-slate-800 bg-[#050814] p-2 font-mono text-[11px] text-slate-300"
            />
          </div>
        )}
      </section>

      {/* Sub-navigation */}
      <div className="grid grid-cols-4 gap-1 rounded-xl border border-slate-800 bg-[#080E20] p-1">
        <button
          type="button"
          onClick={() => setLearnTab('daily')}
          aria-pressed={learnTab === 'daily'}
          className={`min-h-[44px] min-w-0 rounded-lg px-1 text-[11px] font-semibold transition-colors whitespace-nowrap tabular-nums ${
            learnTab === 'daily' ? 'bg-sky-500 text-slate-950' : 'text-slate-300 hover:text-white'
          }`}
        >
          All {allPlaces.length}
        </button>
        <button
          type="button"
          onClick={() => setLearnTab('names')}
          aria-pressed={learnTab === 'names'}
          className={`min-h-[44px] min-w-0 rounded-lg px-1 text-[11px] font-semibold transition-colors whitespace-nowrap tabular-nums ${
            learnTab === 'names' ? 'bg-sky-500 text-slate-950' : 'text-slate-300 hover:text-white'
          }`}
        >
          Names
        </button>
        <button
          type="button"
          onClick={() => setLearnTab('weak')}
          aria-pressed={learnTab === 'weak'}
          className={`min-h-[44px] min-w-0 rounded-lg px-1 text-[11px] font-semibold transition-colors whitespace-nowrap tabular-nums ${
            learnTab === 'weak' ? 'bg-sky-500 text-slate-950' : 'text-slate-300 hover:text-white'
          }`}
        >
          Weak ({weakPlaces.length})
        </button>
        <button
          type="button"
          onClick={() => setLearnTab('memorized')}
          aria-pressed={learnTab === 'memorized'}
          className={`min-h-[44px] min-w-0 rounded-lg px-1 text-[11px] font-semibold transition-colors whitespace-nowrap tabular-nums ${
            learnTab === 'memorized' ? 'bg-sky-500 text-slate-950' : 'text-slate-300 hover:text-white'
          }`}
        >
          Learned {learnedPlaces.length}
        </button>
      </div>

      {/* DAILY 10 CHALLENGE */}
      {learnTab === 'daily' && (
        <div id="learn-daily" className="flex scroll-mt-24 flex-col gap-2.5 pt-2">
          <div className="flex items-center justify-between gap-2 rounded-xl border border-sky-500/30 bg-sky-500/10 px-3.5 py-2.5">
            <span className="text-xs font-semibold text-sky-100">Today's Daily 10: {dailyDoneCount}/{dailyPlaces.length} done. Finish these first, then keep going with all {allPlaces.length}.</span>
            <button type="button" onClick={() => setShowAllDaily((v) => !v)} aria-expanded={showAllDaily} className="min-h-[44px] shrink-0 rounded-xl border border-sky-400/50 bg-slate-950/40 px-3 text-xs font-bold text-sky-200">{showAllDaily ? 'Show Daily 10 only' : `Show all ${allPlaces.length}`}</button>
          </div>
          {dailyDoneCount === 10 && (
            <div className="flex items-center gap-2.5 rounded-xl border border-emerald-500/35 bg-emerald-500/15 px-3.5 py-2.5 text-xs font-semibold text-emerald-200">
              <Sparkles className="h-4 w-4 text-emerald-300 shrink-0" />
              <span>Daily 10 Challenge complete! Great memory work today.</span>
            </div>
          )}

          {(showAllDaily ? [...dailyPlaces, ...allPlaces.filter((place) => !dailyIds.includes(place.id))] : dailyPlaces).map((place, index) => {
            const isDailyPlace = dailyIds.includes(place.id);
            const done = isDailyPlace ? dailyCompletedSet.has(place.id) : learnedSet.has(place.id);
            const revealed = revealedCardId === place.id;
            return (
              <div
                key={place.id}
                className={`rounded-2xl border p-3.5 transition-colors ${
                  done ? 'border-emerald-500/35 bg-emerald-500/8' : 'border-slate-800/90 bg-[#0A1024]'
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      onFocusGlobe(place);
                      setRevealedCardId(revealed ? null : place.id);
                    }}
                    className="flex flex-1 items-center gap-3 text-left min-w-0"
                  >
                    <span className="font-mono text-xs text-slate-500 tabular-nums w-5 shrink-0">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    <span className="text-3xl leading-none shrink-0" aria-hidden="true">
                      <PlaceFlag place={place} />
                    </span>
                    <div className="min-w-0">
                      <div className="font-display font-bold text-sm text-white leading-tight">
                        {place.name}
                      </div>
                      <div className="text-xs text-slate-400 truncate">
                        {revealed
                          ? `${place.capital} · ${place.language}`
                          : `${place.continent} · Tap to reveal`}
                      </div>
                    </div>
                  </button>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setRevealedCardId(revealed ? null : place.id)}
                      aria-label={
                        revealed ? `Hide ${place.name} capital` : `Reveal ${place.name} capital`
                      }
                      className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-slate-800 bg-[#0D152E] text-slate-300 hover:text-white"
                    >
                      <Eye className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => (isDailyPlace ? onCompleteDailyPlace(place.id) : onToggleLearned(place.id))}
                      aria-label={done ? `${place.name} completed` : isDailyPlace ? `Mark ${place.name} memorized` : `Mark ${place.name} learned`}
                      className={`flex min-h-[44px] items-center gap-1 rounded-xl px-2 py-2 text-xs font-semibold transition-colors ${
                        done
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                          : 'bg-sky-500 text-slate-950 hover:bg-sky-400'
                      }`}
                    >
                      <Check className="h-4 w-4" />
                      <span>{done ? 'Done' : isDailyPlace ? 'Got it' : 'Learn'}</span>
                    </button>
                  </div>
                </div>

                {revealed && (
                  <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 pt-2.5 text-xs text-slate-300">
                    <span>
                      Capital: <strong className="text-white">{place.capital}</strong> · Currency:{' '}
                      <strong className="text-white">{place.currency}</strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => onFocusGlobe(place)}
                      className="flex items-center gap-1 text-sky-300 hover:text-sky-200 font-medium"
                    >
                      <MapPin className="h-3.5 w-3.5" />
                      <span>Show on Globe</span>
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {learnTab === 'names' && (
        <div className="flex flex-col gap-2">
          <div className="rounded-xl border border-sky-500/30 bg-sky-500/10 p-3 text-xs leading-relaxed text-sky-100">
            <strong className="text-white">Every Country Name A-Z:</strong> all {allPlaces.length} places, including hidden and unknown countries. Tap a name to fly to it on the globe. Tap Say to hear pronunciation.
          </div>
          <div className="divide-y divide-slate-800/80 rounded-2xl border border-slate-800/90 bg-[#0A1024] overflow-hidden">
            {[...allPlaces].sort((a, b) => a.name.localeCompare(b.name)).map((place, index) => (
              <div key={place.id} className="flex min-h-[54px] items-center justify-between gap-3 px-3.5 py-2">
                <button type="button" onClick={() => onFocusGlobe(place)} className="flex flex-1 items-center gap-3 text-left min-w-0">
                  <span className="font-mono text-[11px] text-slate-500 tabular-nums w-7 shrink-0">{index + 1}</span>
                  <span className="text-2xl leading-none shrink-0"><PlaceFlag place={place} /></span>
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold text-white truncate">{place.name}</span>
                    <span className="block text-xs text-slate-400 truncate">{place.capital} · {place.continent} · {place.status}</span>
                  </span>
                </button>
                <button type="button" onClick={() => { const u = new SpeechSynthesisUtterance(place.name); u.lang = 'en-US'; speechSynthesis.speak(u); }} className="min-h-[44px] shrink-0 rounded-xl border border-slate-700 bg-slate-800/80 px-3 text-xs font-semibold text-sky-200">Say</button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* WEAK COUNTRIES REVIEW */}
      {learnTab === 'weak' && (
        <div className="flex flex-col gap-2.5">
          {weakPlaces.length === 0 ? (
            <div className="rounded-2xl border border-slate-800 bg-[#0A1024] p-5 text-center">
              <p className="text-sm font-medium text-slate-200">No weak countries right now</p>
              <p className="text-xs text-slate-400 mt-1">
                Play Quiz mode—any missed answers automatically appear here so you can drill them.
              </p>
              <button
                type="button"
                onClick={onStartQuizTab}
                className="mt-3 min-h-[44px] rounded-xl bg-sky-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-sky-400"
              >
                Go to Quiz
              </button>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between">
                <p className="text-xs text-slate-400">
                  Review Queue: each card shows the exact fact you missed. Learn it, say the name, then quiz again — the same fact comes back until you get it right.
                </p>
                <button
                  type="button"
                  onClick={onStartQuizTab}
                  className="flex min-h-[44px] items-center gap-1.5 rounded-xl bg-amber-400 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-300"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>Drill in Quiz</span>
                </button>
              </div>
              {weakPlaces.map((place, index) => (
                <div
                  key={place.id}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-amber-500/30 bg-[#0A1024] p-3.5"
                >
                  <button
                    type="button"
                    onClick={() => onFocusGlobe(place)}
                    className="flex items-center gap-3 text-left min-w-0"
                  >
                    <span className="text-3xl leading-none shrink-0"><PlaceFlag place={place} /></span>
                    <div className="min-w-0">
                      <div className="font-display font-bold text-sm text-white leading-tight">
                        {place.name}
                      </div>
                      <div className="text-xs text-slate-300">
                        Step {index + 1} · Capital: {place.capital} · {place.continent} · {place.language}
                      </div>
                      <div className="text-[11px] text-amber-200/90">
                        Neighbours: {getNeighbourPlaces(place.id).map((n) => n.name).join(', ') || 'No land neighbours (island or ocean place)'}
                      </div>
                      {/* V7.44: reteach the exact fact missed, kept across sessions */}
                      {weakFactsForPlace(progress.weakFacts, place.id).map((fact) => (
                        <div key={fact.key} className="text-[11px] font-semibold text-amber-100">
                          You missed · {weakFactTopicLabel(fact.mode)}: {fact.reteachFact}
                        </div>
                      ))}
                      <div className="text-[11px] text-slate-400">
                        Remember: {place.funFact}
                      </div>
                    </div>
                  </button>
                  <button type="button" onClick={() => { const u = new SpeechSynthesisUtterance(place.name); u.lang = 'en-US'; speechSynthesis.speak(u); }} className="min-h-[44px] shrink-0 rounded-xl border border-sky-700 bg-sky-900/40 px-3 py-1.5 text-xs font-semibold text-sky-200">Say</button>
                  <button
                    type="button"
                    onClick={() => onClearWeakPlace(place.id)}
                    className="min-h-[44px] shrink-0 rounded-xl border border-slate-700 bg-slate-800/80 px-3 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-slate-700"
                  >
                    Mastered
                  </button>
                </div>
              ))}
            </>
          )}
        </div>
      )}

      {/* MEMORIZED COUNTRIES */}
      {learnTab === 'memorized' && (
        <div className="flex flex-col gap-2">
          {learnedPlaces.length === 0 ? (
            <div className="rounded-2xl border border-slate-800 bg-[#0A1024] p-5 text-center">
              <p className="text-sm font-medium text-slate-200">No memorized countries yet</p>
              <p className="text-xs text-slate-400 mt-1">
                Tap "Got it" on Daily 10 cards or "Mark Learned" when exploring any country.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-800/80 rounded-2xl border border-slate-800/90 bg-[#0A1024] overflow-hidden">
              {learnedPlaces.map((place) => (
                <div
                  key={place.id}
                  className="flex min-h-[54px] items-center justify-between gap-3 px-3.5 py-2"
                >
                  <button
                    type="button"
                    onClick={() => onFocusGlobe(place)}
                    className="flex flex-1 items-center gap-3 text-left min-w-0"
                  >
                    <span className="text-2xl leading-none shrink-0"><PlaceFlag place={place} /></span>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-white truncate">{place.name}</div>
                      <div className="text-xs text-slate-400 truncate">
                        {place.capital} · {place.continent}
                      </div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleLearned(place.id)}
                    aria-label={`Remove ${place.name} from memorized`}
                    className="flex min-h-[44px] items-center gap-1 rounded-lg px-2.5 text-xs font-medium text-emerald-300 hover:bg-slate-800"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    <span>{learnedSet.has(place.id) ? 'Learned' : ''}</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Accessible Import Preview & Confirmation Modal */}
      {pendingImport && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 px-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="import-confirm-title"
          data-testid="import-confirm-dialog"
        >
          <div className="w-full max-w-sm rounded-2xl border border-slate-700 bg-[#0C142B] p-5 shadow-2xl">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-300">
                <AlertTriangle className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h3 id="import-confirm-title" className="font-display text-lg font-bold text-white">
                  Replace Current Progress?
                </h3>
                <p className="mt-1 text-xs text-amber-200">
                  Replace all learned and weak places, scores, streaks and Daily 10, including temporary
                  changes. Older days reset. Undo restores the prior save. Incoming weak places{' '}
                  {pendingImport.summary.weakCount}, high score{' '}
                  {pendingImport.payload.progress.highScore}, streak{' '}
                  {pendingImport.payload.progress.currentStreak}.
                </p>
              </div>
            </div>

            <dl className="mt-4 space-y-2 rounded-xl border border-slate-800 bg-[#080E20] p-3 text-xs tabular-nums">
              <div className="flex items-center justify-between">
                <dt className="text-slate-400">Current progress</dt>
                <dd className="font-mono font-bold text-white">
                  {learnedIds.length}/{allPlaces.length}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-slate-400">Backup progress</dt>
                <dd className="font-mono font-bold text-emerald-300">
                  {pendingImport.summary.learnedCount}/{pendingImport.summary.totalPlaces}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-slate-400">Backup date</dt>
                <dd className="font-medium text-slate-200">{pendingImport.summary.formattedDate}</dd>
              </div>
            </dl>

            <div className="mt-4 flex gap-2.5">
              <button
                ref={cancelDialogBtnRef}
                type="button"
                onClick={handleCancelImport}
                data-testid="import-cancel-btn"
                className="flex-1 min-h-[44px] rounded-xl border border-slate-700 bg-slate-800/85 px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700"
              >
                Cancel
              </button>
              <button
                ref={confirmDialogBtnRef}
                type="button"
                onClick={handleConfirmImport}
                data-testid="import-confirm-btn"
                className="flex-1 min-h-[44px] rounded-xl bg-sky-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-sky-400"
              >
                Import Backup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
