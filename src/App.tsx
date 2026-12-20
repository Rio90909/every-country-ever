import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, RefreshCw } from 'lucide-react';
import { STARTER_CITIES } from './data/cities';
import { COUNTRIES } from './data/countries';
import { HIDDEN_PLACES, SPECIAL_PLACES } from './data/hiddenPlaces';
import { PAKISTAN_JOURNEY } from './data/pakistanJourneyData';
import { GEO_INDEX_MAP } from './data/geoIndex';
import { useGlobeLayers } from './hooks/useGlobeLayers';
import { useOfflineStatus } from './hooks/useOfflineStatus';
import { CityRecord } from './types/content';
import { Difficulty, NavTab, Place, QuizMode, UserProgress } from './types/earthquest';
import { useProgress } from './hooks/useProgress';
import {
  CameraPose,
  CameraViewMode,
  GlobeCameraController,
  isValidCoordinates,
} from './utils/globeCameraController';
import {
  advanceJourneyTickState,
  createInitialJourneyState,
  exitJourneyState,
  JourneyState,
  nextChallengeQuestionState,
  nextStepState,
  pauseJourneyState,
  prevStepState,
  replayJourneyState,
  resumeJourneyState,
  startChallengeState,
  startJourneyState,
  submitChallengeAnswerState,
  toggleNarrationState,
} from './utils/journeyController';
import {
  CustomQuizOptions,
  QuizSessionState,
  advanceQuizQuestion,
  buildCustomQuizDeck,
  buildQuizDeck,
  createQuizSession,
  submitQuizAnswer,
  weakFactFromQuestion,
} from './utils/quizEngine';
import { GlobeCanvas, GlobeFocusTarget } from './components/GlobeCanvas';
import { loadVisitedIds, sanitizeVisitedIds, saveVisitedIds } from './utils/visitedPlaces';
import { applyAnswerToWeakState, clearWeakFactsForPlace } from './utils/weakFacts';
import { TopHud } from './components/TopHud';
import { BottomNav } from './components/BottomNav';
import { ExploreView } from './components/ExploreView';


// V7.34 smoothness: heavy tab views (Learn culture/phrasebook/detail data,
// Quiz, Hidden, History, Pakistan journey) load on first open, not at boot.
// Map quality unchanged: 10m geometry + high-res texture stay in main chunk.
const QuizView = lazy(() => import('./components/QuizView').then((m) => ({ default: m.QuizView })));
const HiddenWorldView = lazy(() => import('./components/HiddenWorldView').then((m) => ({ default: m.HiddenWorldView })));
const HistoryView = lazy(() => import('./components/HistoryView').then((m) => ({ default: m.HistoryView })));
const LearnView = lazy(() => import('./components/LearnView').then((m) => ({ default: m.LearnView })));
const PakistanJourneyUI = lazy(() => import('./components/PakistanJourneyUI').then((m) => ({ default: m.PakistanJourneyUI })));
const TabLoading = () => (
  <p className="p-4 text-sm font-semibold text-slate-300" role="status">Loading…</p>
);

const ALL_PLACES: Place[] = [...COUNTRIES, ...HIDDEN_PLACES, ...SPECIAL_PLACES];

interface PreJourneySnapshot {
  activeTab: NavTab;
  selectedPlace: Place | null;
  selectedCity: CityRecord | null;
  focusTarget: GlobeFocusTarget | null;
  cameraPose: CameraPose | null;
  mobileSheetExpanded: boolean;
}

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('explore');
  const [selectedPlace, setSelectedPlace] = useState<Place | null>(null);
  const [selectedCity, setSelectedCity] = useState<CityRecord | null>(null);
  const [focusTarget, setFocusTarget] = useState<GlobeFocusTarget | null>(null);
  const [mobileSheetExpanded, setMobileSheetExpanded] = useState<boolean>(true);
  const {
    progress,
    change: commitProgress,
    revision,
    storageNotice,
    rawCorruptedProgress,
    replace,
    undo,
    fresh,
    pending,
  } = useProgress(ALL_PLACES);
  const [importing, setImporting] = useState(false);
  const [webglAvailable, setWebglAvailable] = useState<boolean>(true);
  const [globeNotice, setGlobeNotice] = useState<string | null>(null);
  const validPlaceIds = useMemo(() => new Set(ALL_PLACES.map((place) => place.id)), []);
  const [visitedIds, setVisitedIds] = useState<string[]>(() => loadVisitedIds(validPlaceIds)); // V7.38 damaged visited record falls back safely
  const markVisited = useCallback((id?: string | null) => {
    if (!id || !validPlaceIds.has(id)) return;
    setVisitedIds((prev) => {
      if (prev.includes(id)) return prev;
      const next = sanitizeVisitedIds([...prev, id], validPlaceIds);
      saveVisitedIds(next, validPlaceIds);
      return next;
    });
  }, [validPlaceIds]);
  const replaceVisitedIds = useCallback((ids: string[]) => {
    const next = sanitizeVisitedIds(ids, validPlaceIds);
    setVisitedIds(next);
    saveVisitedIds(next, validPlaceIds);
  }, [validPlaceIds]);

  // Persistent Quiz state lifted to App so settings/session survive tab switching
  const [quizMode, setQuizMode] = useState<QuizMode>('flag');
  const [quizDifficulty, setQuizDifficulty] = useState<Difficulty>('easy');
  const [quizSession, setQuizSession] = useState<QuizSessionState | null>(null);
  const [customQuiz, setCustomQuiz] = useState<CustomQuizOptions | null>(null); // V7.36 Play Again keeps custom settings
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const [feedbackState, setFeedbackState] = useState<'idle' | 'correct' | 'wrong'>('idle');

  // Authoritative Pakistan Earth Cinema journey state
  const [journeyState, setJourneyState] = useState<JourneyState>(() => createInitialJourneyState());
  const journeyStateRef = useRef(journeyState);
  journeyStateRef.current = journeyState;

  // V4 Offline PWA & Globe Layers hooks
  const offline = useOfflineStatus(
    Boolean(quizSession && !quizSession.finished) ||
      journeyState.status !== 'idle' ||
      pending ||
      importing,
  );
  const { layers, updateLayers, resetLayers } = useGlobeLayers();
  const rotateOn=!!layers.movingEarth; const setRotateOn=(fn:any)=>updateLayers(prev=>({...prev,movingEarth:typeof fn==='function'?fn(!!prev.movingEarth):fn})); // V7.25 Moving Earth persisted default still
  const enterGlobeOnly = useCallback(() => {
    // V7.38 fullscreen respects Rio's own layer toggles; never force names/flags/borders on.
    setMobileSheetExpanded(false);
    try { void document.documentElement.requestFullscreen?.(); } catch { /* Globe-only layout still applies without browser fullscreen. */ }
  }, []);

  const panelScrollRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setMobileSheetExpanded(true); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  const cameraControllerRef = useRef<GlobeCameraController | null>(null);
  const preJourneyRef = useRef<PreJourneySnapshot | null>(null);
  const quizAnswerLockRef = useRef(false);
  const challengeAnswerLockRef = useRef(false);
  const focusOnCoords = useCallback(
    (
      lat: number,
      lng: number,
      label?: string,
      options?: { view?: CameraViewMode; durationMs?: number; markerMode?: 'beacon' | 'mountain' },
    ) => {
      if (!isValidCoordinates(lat, lng)) {
        setGlobeNotice('Location coordinates are missing or invalid for this entry.');
        return;
      }
      setGlobeNotice(null);
      setFocusTarget({
        lat,
        lng,
        label,
        view: options?.view ?? 'country',
        durationMs: options?.durationMs,
        markerMode: options?.markerMode,
        nonce: Date.now() + Math.random(),
      });
    },
    [],
  );

  const focusOnPlace = useCallback(
    (place: Place) => {
      const anchor = GEO_INDEX_MAP.get(place.id)?.labelAnchor ?? place;
      focusOnCoords(anchor.lat, anchor.lng, place.name, { view: 'country' });
    },
    [focusOnCoords],
  );

  // Sync camera smoothly to current step whenever active step changes in Pakistan Earth Cinema
  const flyToJourneyStep = useCallback(
    (stepIdx: number) => {
      const step = PAKISTAN_JOURNEY.steps[stepIdx];
      if (!step) return;
      focusOnCoords(step.lat, step.lng, step.title, {
        view: step.view,
        durationMs: step.flyDurationMs,
        markerMode: step.id === 'k2' ? 'mountain' : 'beacon',
      });
    },
    [focusOnCoords],
  );

  const handleStartPakistanJourney = useCallback(() => {
    const pose = cameraControllerRef.current?.getCameraPose?.() ?? null;
    preJourneyRef.current = {
      activeTab,
      selectedPlace,
      selectedCity,
      focusTarget,
      cameraPose: pose,
      mobileSheetExpanded,
    };
    setMobileSheetExpanded(true);
    challengeAnswerLockRef.current = false;
    setJourneyState((prev) => startJourneyState(prev));
    flyToJourneyStep(0);
    panelScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  }, [activeTab, selectedPlace, selectedCity, focusTarget, mobileSheetExpanded, flyToJourneyStep]);

  const handlePauseJourney = useCallback(() => {
    cameraControllerRef.current?.cancelFlight();
    setJourneyState((prev) => pauseJourneyState(prev));
  }, []);

  const handleResumeJourney = useCallback(() => {
    const prev = journeyStateRef.current;
    const next = resumeJourneyState(prev);
    setJourneyState(next);
    if (next.status === 'playing') {
      flyToJourneyStep(next.stepIndex);
    }
  }, [flyToJourneyStep]);

  const handleNextJourneyStep = useCallback(() => {
    cameraControllerRef.current?.cancelFlight();
    const prev = journeyStateRef.current;
    const next = nextStepState(prev, PAKISTAN_JOURNEY.steps.length);
    setJourneyState(next);
    if (next.status === 'playing' || next.status === 'paused') {
      flyToJourneyStep(next.stepIndex);
    }
  }, [flyToJourneyStep]);

  const handlePrevJourneyStep = useCallback(() => {
    cameraControllerRef.current?.cancelFlight();
    const prev = journeyStateRef.current;
    const next = prevStepState(prev);
    setJourneyState(next);
    if (next.stepIndex !== prev.stepIndex) {
      flyToJourneyStep(next.stepIndex);
    }
  }, [flyToJourneyStep]);

  const handleAutoAdvanceStep = useCallback(() => {
    const prev = journeyStateRef.current;
    if (prev.status !== 'playing') return;
    const currentStep = PAKISTAN_JOURNEY.steps[prev.stepIndex];
    const { nextState, stepChanged } = advanceJourneyTickState(
      prev,
      currentStep?.durationMs ?? 8000,
      currentStep?.durationMs ?? 8000,
      PAKISTAN_JOURNEY.steps.length,
    );
    setJourneyState(nextState);
    if (stepChanged && nextState.status === 'playing') {
      flyToJourneyStep(nextState.stepIndex);
    }
  }, [flyToJourneyStep]);

  const handleReplayJourney = useCallback(() => {
    cameraControllerRef.current?.cancelFlight();
    challengeAnswerLockRef.current = false;
    setJourneyState((prev) => replayJourneyState(prev));
    flyToJourneyStep(0);
    panelScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  }, [flyToJourneyStep]);

  const handleStartChallenge = useCallback(() => {
    cameraControllerRef.current?.cancelFlight();
    challengeAnswerLockRef.current = false;
    setJourneyState((prev) => startChallengeState(prev));
    setMobileSheetExpanded(true);
    focusOnCoords(30.3753, 69.3451, '🇵🇰 Pakistan', {
      view: 'full',
      durationMs: 650,
    });
    panelScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  }, [focusOnCoords]);

  const handleSelectChallengeAnswer = useCallback((selectedOption: string) => {
    if (challengeAnswerLockRef.current) return;
    const prevJourney = journeyStateRef.current;
    const { nextState, recorded, isCorrect } = submitChallengeAnswerState(prevJourney, selectedOption);
    if (!recorded) return;

    challengeAnswerLockRef.current = true;
    setJourneyState(nextState);

    // Update persistent stats & weak tracking without altering learnedIds or Quiz/Daily 10
    commitProgress((prev) => {
      const nextStreak = isCorrect ? prev.currentStreak + 1 : 0;
      const weakIds = isCorrect
        ? prev.weakIds
        : prev.weakIds.includes(PAKISTAN_JOURNEY.countryId)
          ? prev.weakIds
          : [...prev.weakIds, PAKISTAN_JOURNEY.countryId];

      return {
        ...prev,
        weakIds,
        currentStreak: nextStreak,
        bestStreak: Math.max(prev.bestStreak, nextStreak),
        totalCorrect: prev.totalCorrect + (isCorrect ? 1 : 0),
        totalAnswered: prev.totalAnswered + 1,
      };
    });
  }, []);

  const handleNextChallengeQuestion = useCallback(() => {
    challengeAnswerLockRef.current = false;
    setJourneyState((prev) => nextChallengeQuestionState(prev));
  }, []);

  const handleToggleNarration = useCallback(() => {
    setJourneyState((prev) => toggleNarrationState(prev));
  }, []);

  const handleExitJourney = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore speech cancel errors
      }
    }
    challengeAnswerLockRef.current = false;
    cameraControllerRef.current?.cancelFlight();
    setJourneyState((prev) => exitJourneyState(prev));

    const pre = preJourneyRef.current;
    preJourneyRef.current = null;
    if (pre) {
      setActiveTab(pre.activeTab);
      setSelectedPlace(pre.selectedPlace);
      setSelectedCity(pre.selectedCity);
      setMobileSheetExpanded(pre.mobileSheetExpanded);
      if (pre.cameraPose && cameraControllerRef.current?.restoreCameraPose) {
        cameraControllerRef.current.restoreCameraPose(pre.cameraPose);
      } else if (pre.selectedPlace) {
        focusOnPlace(pre.selectedPlace);
      } else if (pre.focusTarget) {
        setFocusTarget({ ...pre.focusTarget, nonce: Date.now() + Math.random() });
      } else {
        setFocusTarget(null);
        cameraControllerRef.current?.resetGlobeView();
      }
    } else {
      setFocusTarget(null);
      cameraControllerRef.current?.resetGlobeView();
    }
  }, [focusOnPlace]);

  const handleCameraInterrupt = useCallback(() => {
    // During Pakistan Earth Cinema playback, deliberate user drag/zoom pauses cleanly without snap-back
    setJourneyState((prev) => (prev.status === 'playing' ? pauseJourneyState(prev) : prev));
  }, []);

  const handleSelectPlaceFromGlobe = (place: Place) => {
    if (journeyState.status !== 'idle') return;
    setSelectedCity(null);
    setSelectedPlace(place); markVisited(place.id);
    focusOnPlace(place);
    if (
      (place.status === 'Partly Recognized' ||
        place.status === 'Territory' ||
        place.status === 'Special Administrative Region' ||
        place.status === 'Disputed') &&
      activeTab !== 'explore' &&
      activeTab !== 'hidden'
    ) {
      setActiveTab('hidden');
    } else if (activeTab !== 'explore' && activeTab !== 'hidden') {
      setActiveTab('explore');
    }
    setMobileSheetExpanded(true);
    panelScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectCityFromGlobe = (city: CityRecord) => {
    if (journeyState.status !== 'idle') return;
    setSelectedPlace(null);
    setSelectedCity(city); markVisited(city.placeId);
    focusOnCoords(city.lat, city.lng, city.name, { view: 'city' });
    if (activeTab !== 'explore') {
      setActiveTab('explore');
    }
    setMobileSheetExpanded(true);
    panelScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleToggleLearned = (placeId: string) => {
    commitProgress((prev) => {
      const exists = progress.learnedIds.includes(placeId);
      const learnedIds = exists
        ? prev.learnedIds.filter((id) => id !== placeId)
        : Array.from(new Set([...prev.learnedIds, placeId]));
      const weakIds = exists ? prev.weakIds : prev.weakIds.filter((id) => id !== placeId);
      const weakFacts = exists ? prev.weakFacts : clearWeakFactsForPlace(prev.weakFacts, placeId);
      return { ...prev, learnedIds, weakIds, weakFacts };
    });
  };

  const handleStartQuiz = () => { setCustomQuiz(null); startQuizDeck(buildQuizDeck(ALL_PLACES, quizDifficulty, quizMode, progress.weakIds, 8, Math.random, progress.weakFacts ?? [])); };
  const handleStartCustomQuiz = (options: CustomQuizOptions) => { setCustomQuiz(options); startQuizDeck(buildCustomQuizDeck(ALL_PLACES, options, progress.weakIds, Math.random, progress.weakFacts ?? [])); };
  const handlePlayAgainQuiz = () => { if (customQuiz) startQuizDeck(buildCustomQuizDeck(ALL_PLACES, customQuiz, progress.weakIds, Math.random, progress.weakFacts ?? [])); else handleStartQuiz(); };
  const startQuizDeck = (deck: ReturnType<typeof buildQuizDeck>) => {
    quizAnswerLockRef.current = false;
    const next = {
      ...createQuizSession(deck),
      streak: progress.currentStreak,
    };
    setSelectedCity(null);
    setQuizSession(next);
    setSelectedOptionId(null);
    setFeedbackState('idle');
    setMobileSheetExpanded(true);
    if (deck[0] && deck[0].mode === 'capital') {
      focusOnPlace(deck[0].place);
    }
  };

  const handleSelectQuizOption = (option: Place) => {
    if (!quizSession || selectedOptionId !== null || quizSession.finished || quizAnswerLockRef.current) {
      return;
    }
    quizAnswerLockRef.current = true;
    const current = quizSession.deck[quizSession.currentIndex];
    commitProgress((prev) => {
      const { nextSession, isCorrect } = submitQuizAnswer(
        quizSession,
        option.id,
        ALL_PLACES,
        Math.random,
        prev.currentStreak,
      );
      setSelectedOptionId(option.id);
      setFeedbackState(isCorrect ? 'correct' : 'wrong');
      setQuizSession(nextSession);
      focusOnPlace(current.place);
      // V7.44: remember/clear the exact missed fact, not just the place.
      const { weakIds, weakFacts } = applyAnswerToWeakState(prev.weakIds, prev.weakFacts, {
        isCorrect,
        placeId: current.place.id,
        fact: weakFactFromQuestion(current),
      });

      return {
        ...prev,
        weakIds,
        weakFacts,
        currentStreak: nextSession.streak,
        highScore: Math.max(prev.highScore, nextSession.score),
        bestStreak: Math.max(prev.bestStreak, nextSession.streak),
        totalCorrect: prev.totalCorrect + (isCorrect ? 1 : 0),
        totalAnswered: prev.totalAnswered + 1,
      };
    });
  };

  const handleNextQuizQuestion = () => {
    if (!quizSession) return;
    quizAnswerLockRef.current = false;
    const next = advanceQuizQuestion(quizSession);
    setQuizSession(next);
    setSelectedOptionId(null);
    setFeedbackState('idle');
    const upcoming = next.deck[next.currentIndex];
    if (upcoming && !next.finished && upcoming.mode === 'capital') {
      focusOnPlace(upcoming.place);
    }
  };

  const handleQuitQuiz = () => {
    quizAnswerLockRef.current = false;
    setQuizSession(null);
    setSelectedOptionId(null);
    setFeedbackState('idle');
  };

  const handleCompleteDailyPlace = (placeId: string) => {
    commitProgress((prev) => {
      if (prev.dailyDate !== progress.dailyDate || !prev.dailyIds.includes(placeId)) return prev;
      const dailyDone = progress.dailyCompletedIds.includes(placeId);
      const dailyCompletedIds = dailyDone
        ? prev.dailyCompletedIds.filter((id) => id !== placeId)
        : Array.from(new Set([...prev.dailyCompletedIds, placeId]));
      const learnedIds =
        !dailyDone && !prev.learnedIds.includes(placeId)
          ? [...prev.learnedIds, placeId]
          : prev.learnedIds;
      const weakIds = !dailyDone ? prev.weakIds.filter((id) => id !== placeId) : prev.weakIds;
      const weakFacts = !dailyDone ? clearWeakFactsForPlace(prev.weakFacts, placeId) : prev.weakFacts;
      return { ...prev, dailyCompletedIds, learnedIds, weakIds, weakFacts };
    });
  };

  const handleClearWeakPlace = (placeId: string) => {
    commitProgress((prev) => ({
      ...prev,
      weakIds: prev.weakIds.filter((id) => id !== placeId),
      weakFacts: clearWeakFactsForPlace(prev.weakFacts, placeId),
      learnedIds: prev.learnedIds.includes(placeId) ? prev.learnedIds : [...prev.learnedIds, placeId],
    }));
  };

  const isJourneyActive = journeyState.status !== 'idle';
  const isJourneyChallenge = journeyState.status === 'challenge';
  const isJourneyPlayback = journeyState.status === 'playing' || journeyState.status === 'paused';
  const isQuizActivelyPlaying = !isJourneyActive && Boolean(quizSession && !quizSession.finished);

  // Never reveal country names, flags, or cities during active Quiz or Pakistan Challenge
  const suppressQuizLabels = (activeTab === 'quiz' && isQuizActivelyPlaying) || isJourneyChallenge;

  const activeFocusLabel = useMemo(() => {
    if (isJourneyActive) {
      if (journeyState.status === 'challenge' || journeyState.status === 'results') {
        return '🇵🇰 Pakistan Challenge';
      }
      if (journeyState.status === 'completed') {
        return '🇵🇰 Journey Complete';
      }
      const step = PAKISTAN_JOURNEY.steps[journeyState.stepIndex];
      return step ? `🇵🇰 ${step.title}` : '🇵🇰 Pakistan';
    }
    if (activeTab === 'quiz' && isQuizActivelyPlaying) return 'Quiz active · Tap an answer';
    // Selected place/city already shows on the globe label + detail card;
    // repeating it as plain bottom text was a duplicate (V7.15).
    if (selectedPlace || selectedCity) return '';
    // V7.16: never repeat focus/region name as bottom plain text.
    return 'Drag to spin · Tap a pin';
  }, [
    isJourneyActive,
    journeyState.status,
    journeyState.stepIndex,
    activeTab,
    isQuizActivelyPlaying,
    selectedCity,
    selectedPlace,
    focusTarget,
  ]);

  // §4.5: Compact mobile globe activates only when Quiz tab is playing or Pakistan Challenge is active
  const compactGlobeOnMobile = (activeTab === 'quiz' && isQuizActivelyPlaying) || isJourneyChallenge;

  const mobileGlobeHeightClass = !mobileSheetExpanded
    ? 'h-[100dvh]'
    : compactGlobeOnMobile
      ? 'h-[22dvh]'
      : 'h-[34dvh]';

  const mobileAsideHeightClass = !mobileSheetExpanded
    ? 'h-0 hidden'
    : compactGlobeOnMobile
      ? 'h-[78dvh]'
      : 'h-[66dvh]';

  return (
    <div className="relative h-[100dvh] w-full overflow-hidden bg-[#050814] text-slate-100">
      {mobileSheetExpanded && <TopHud
        learnedCount={progress.learnedIds.length}
        visitedCount={visitedIds.length} // V7.38 learned and visited are separate counts
        totalCount={ALL_PLACES.length}
        currentStreak={progress.currentStreak}
        highScore={progress.highScore}
      />}

      {/* Responsive Stage: 3D Globe on Left/Center (desktop) or Upper Region (mobile) */}
      <main className="relative flex h-full w-full flex-col overflow-hidden lg:flex-row">
        {/* 3D Globe Viewport */}
        <section
          aria-label="3D Interactive Earth"
          className={`relative w-full min-w-0 lg:h-full lg:flex-1 lg:pt-14 lg:pb-16 ${mobileSheetExpanded ? 'pt-12' : 'pt-0'} ${mobileGlobeHeightClass}`}
        >
          <GlobeCanvas
            places={ALL_PLACES}
            cities={STARTER_CITIES}
            selectedPlaceId={
              isJourneyActive || activeTab === 'quiz' ? null : (selectedPlace?.id ?? null)
            }
            selectedCityId={isJourneyActive || activeTab === 'quiz' ? null : (selectedCity?.id ?? null)}
            highlightedCountryId={isJourneyActive ? 'pakistan' : null}
            learnedIds={progress.learnedIds}
            weakIds={progress.weakIds}
            layers={layers}
            suppressQuizLabels={suppressQuizLabels}
            focusTarget={focusTarget}
            onSelectPlace={handleSelectPlaceFromGlobe}
            onSelectCity={handleSelectCityFromGlobe}
            onCameraInterrupt={handleCameraInterrupt}
            onResetView={() => {
              setSelectedPlace(null);
              setSelectedCity(null);
              setFocusTarget(null);
              setGlobeNotice(null);
            }}
            onFlightError={(msg) => setGlobeNotice(msg)}
            onWebglStatusChange={(ok) => setWebglAvailable(ok)}
            autoRotateEnabled={rotateOn && activeTab === 'explore' && !isJourneyActive} // V7.42 selection must not cancel Rotate Earth
            pauseCameraFlight={journeyState.status === 'paused'}
            controllerRef={cameraControllerRef}
          />

          {/* Non-blocking Floating SW Update Notice (never pushes Quiz options down) */}
          {offline.updateAvailable && !offline.updateDismissed && (
            <div
              role="status"
              data-testid="floating-update-banner"
              className="absolute top-13 left-2.5 right-2.5 lg:left-4 lg:right-auto lg:max-w-sm z-30 flex items-center justify-between gap-2 rounded-xl border border-sky-500/45 bg-[#091229]/95 px-3 py-2 text-xs shadow-lg"
            >
              <span className="flex items-center gap-1.5 font-semibold text-sky-200">
                <RefreshCw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>
                  {offline.busy
                    ? 'Update ready · It will switch after your activity'
                    : 'Update ready · Tap Update now to switch'}
                </span>
              </span>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => void offline.applyUpdate()}
                  data-testid="floating-update-apply"
                  className="min-h-[32px] rounded-lg bg-sky-400 px-2.5 text-[11px] font-bold text-slate-950 hover:bg-sky-300"
                >
                  {offline.busy ? 'Got it' : 'Update now'}
                </button>
                <button
                  type="button"
                  onClick={offline.dismissUpdateNotice}
                  className="min-h-[32px] rounded-lg border border-slate-600 px-2 text-[11px] font-semibold text-slate-200"
                >
                  Later
                </button>
              </div>
            </div>
          )}

          {/* Non-blocking Storage Notice (never pushes Quiz options off-screen) */}
          {storageNotice && activeTab !== 'learn' && (
            <div
              role="alert"
              data-testid="floating-storage-notice"
              className="absolute top-13 left-2.5 right-2.5 lg:left-4 lg:right-auto lg:max-w-md z-25 flex items-center justify-between gap-2 rounded-xl border border-amber-500/45 bg-[#0B1228]/95 px-3 py-2 text-[11px] text-amber-100 shadow-lg"
            >
              <span className="truncate">{storageNotice.message}</span>
              <button
                type="button"
                onClick={() => setActiveTab('learn')}
                className="min-h-[30px] shrink-0 rounded-lg bg-amber-400 px-2.5 text-[11px] font-bold text-slate-950 hover:bg-amber-300"
              >
                Recover
              </button>
            </div>
          )}

          {/* Invalid Coordinate / Flight Error Banner */}
          {globeNotice && (
            <div
              role="status"
              className="absolute top-14 left-1/2 -translate-x-1/2 z-20 rounded-xl border border-amber-500/40 bg-[#0A1125] px-3 py-1.5 text-xs text-amber-200 shadow-lg"
            >
              {globeNotice}
            </div>
          )}

          {!mobileSheetExpanded && <button onClick={()=>setMobileSheetExpanded(true)} className="absolute bottom-4 left-1/2 -translate-x-1/2 z-30 rounded-full bg-sky-400 px-4 py-2 text-xs font-bold text-slate-950 shadow-lg">Open Panel</button>}{!mobileSheetExpanded && <button onClick={()=>setRotateOn((v:boolean)=>!v)} className="absolute bottom-16 left-1/2 -translate-x-1/2 z-30 rounded-full bg-slate-900/90 px-4 py-2 text-xs font-bold text-white shadow-lg">{rotateOn?'Stop Rotate':'Rotate Earth'}</button>}
          {/* Subtle Globe Context Caption */}
          <div
            className={`pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 max-w-[220px] sm:max-w-[320px] lg:bottom-24 bottom-24 ${
              compactGlobeOnMobile || !mobileSheetExpanded || !activeFocusLabel ? 'hidden' : ''
            }`}
          >
            <span className="text-[11px] font-medium tracking-wide text-slate-300/85 leading-snug drop-shadow">
              {activeFocusLabel}
            </span>
          </div>
        </section>

        {/* Interactive Mode Panel: Bottom Sheet on Mobile, Docked Right Panel on Desktop */}
        <aside
          aria-label="Game Controls and Details"
          className={`relative z-20 flex w-full shrink-0 min-w-0 min-h-0 flex-col overflow-x-hidden border-t border-slate-800/90 bg-[#070C1D]/96 pb-24 lg:h-full lg:w-[440px] xl:w-[460px] lg:border-t-0 lg:border-l lg:pt-16 lg:pb-20 ${mobileAsideHeightClass}`}
        >
          {/* Mobile Sheet Expand / Collapse Handle */}
          <div className="flex items-center justify-between border-b border-slate-800/80 px-4 py-1.5 lg:hidden shrink-0">
            <span className="text-xs font-semibold text-slate-300 capitalize">
              {isJourneyActive
                ? 'Pakistan Earth Cinema'
                : `${activeTab === 'hidden' ? 'Hidden World' : activeTab} Mode`}
            </span>
            <button
              type="button"
              onClick={() => mobileSheetExpanded ? enterGlobeOnly() : setMobileSheetExpanded(true)}
              aria-expanded={mobileSheetExpanded}
              className="flex min-h-[34px] items-center gap-1 rounded-lg border border-slate-700/70 bg-slate-800/80 px-2.5 py-1 text-xs font-medium text-sky-300"
            >
              <span>{mobileSheetExpanded ? 'Globe Only' : 'Open Panel'}</span>
              {mobileSheetExpanded ? (
                <ChevronDown className="h-3.5 w-3.5" />
              ) : (
                <ChevronUp className="h-3.5 w-3.5" />
              )}
            </button>
          </div>

          {/* Panel Content Area */}
          <div
            ref={panelScrollRef}
            className={`min-h-0 flex-1 ${
              isJourneyPlayback
                ? 'overflow-hidden px-4 py-2.5'
                : 'overflow-y-auto overflow-x-hidden overscroll-contain px-4 pt-20 pb-10 eq-scroll scroll-pt-28 lg:scroll-pt-24 lg:pt-4 /* V7.22 sticky header padding */' // V7.21 no blank overscroll
            } ${mobileSheetExpanded ? 'flex flex-col' : 'hidden lg:flex lg:flex-col'}`}
          >
            <Suspense fallback={<TabLoading />}>
            {isJourneyActive ? (
              <PakistanJourneyUI
                journeyState={journeyState}
                webglAvailable={webglAvailable}
                onPause={handlePauseJourney}
                onResume={handleResumeJourney}
                onNextStep={handleNextJourneyStep}
                onPrevStep={handlePrevJourneyStep}
                onAutoAdvanceStep={handleAutoAdvanceStep}
                onReplay={handleReplayJourney}
                onStartChallenge={handleStartChallenge}
                onSelectAnswer={handleSelectChallengeAnswer}
                onNextQuestion={handleNextChallengeQuestion}
                onToggleNarration={handleToggleNarration}
                onExit={handleExitJourney}
              />
            ) : (
              <>
                {activeTab === 'explore' && (
                  <ExploreView
                    places={ALL_PLACES}
                    selectedPlace={selectedPlace}
                    selectedCity={selectedCity}
                    learnedIds={progress.learnedIds}
                    weakIds={progress.weakIds}
                    layers={layers}
                    onUpdateLayers={updateLayers}
                    onResetLayers={resetLayers}
                    onSelectPlace={(p) => {
                      setSelectedPlace(p); markVisited(p?.id);
                      if (p) panelScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    onSelectCity={(c) => {
                      setSelectedCity(c); markVisited(c?.placeId);
                      if (c) panelScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    onToggleLearned={handleToggleLearned}
                    onFocusGlobe={focusOnPlace}
                    onFocusCoords={(lat,lng,label,options)=>{setSelectedCity(null);focusOnCoords(lat,lng,label,options);}} // V7.29 inset persistence: zoom/focus keeps selected country inset
                    onStartPakistanJourney={handleStartPakistanJourney}
                    onFullScreenGlobe={enterGlobeOnly}
                  />
                )}

                {activeTab === 'quiz' && (
                  <QuizView
                    places={ALL_PLACES}
                    weakIds={progress.weakIds}
                    mode={quizMode}
                    difficulty={quizDifficulty}
                    session={quizSession}
                    selectedOptionId={selectedOptionId}
                    feedbackState={feedbackState}
                    currentStreak={progress.currentStreak}
                    onChangeMode={(m) => { setCustomQuiz(null); setQuizMode(m); }}
                    onChangeDifficulty={(d) => { setCustomQuiz(null); setQuizDifficulty(d); }}
                    onStartQuiz={handleStartQuiz}
                    onPlayAgainQuiz={handlePlayAgainQuiz}
                    onStartCustomQuiz={handleStartCustomQuiz}
                    onSelectOption={handleSelectQuizOption}
                    onNextQuestion={handleNextQuizQuestion}
                    onQuitQuiz={handleQuitQuiz}
                  />
                )}

                {activeTab === 'hidden' && (
                  <HiddenWorldView
                    hiddenPlaces={HIDDEN_PLACES}
                    selectedPlace={selectedPlace}
                    learnedIds={progress.learnedIds}
                    onSelectPlace={(p) => {
                      setSelectedPlace(p); markVisited(p?.id);
                      if (p) panelScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    onToggleLearned={handleToggleLearned}
                    onFocusGlobe={focusOnPlace}
                  />
                )}

                {activeTab === 'history' && <HistoryView onFocusCoords={focusOnCoords} />}

                {activeTab === 'learn' && (
                  <LearnView
                    allPlaces={ALL_PLACES}
                    progress={progress}
                    offline={offline}
                    storageNotice={storageNotice}
                    rawCorruptedProgress={rawCorruptedProgress}
                    onReplaceCorruptedStorage={fresh}
                    onToggleLearned={handleToggleLearned}
                    onCompleteDailyPlace={handleCompleteDailyPlace}
                    onClearWeakPlace={handleClearWeakPlace}
                    onFocusGlobe={focusOnPlace}
                    onStartQuizTab={() => setActiveTab('quiz')}
                    revision={revision}
                    replace={replace}
                    undo={undo}
                    setImporting={setImporting}
                    visitedIds={visitedIds}
                    onReplaceVisitedIds={replaceVisitedIds}
                  />
                )}
              </>
            )}
            </Suspense>
          </div>
        </aside>
      </main>

      {mobileSheetExpanded && <BottomNav
        activeTab={activeTab}
        onChangeTab={(tab) => {
          if (isJourneyActive) {
            if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
              try {
                window.speechSynthesis.cancel();
              } catch {
                // Ignore speech errors
              }
            }
            challengeAnswerLockRef.current = false;
            cameraControllerRef.current?.cancelFlight();
            setJourneyState((prev) => exitJourneyState(prev));
            preJourneyRef.current = null;
          }
          setActiveTab(tab);
          if (tab === 'quiz') {
            setSelectedPlace(null);
            setSelectedCity(null);
          }
          setMobileSheetExpanded(true);
        }}
      />}
    </div>
  );
}
