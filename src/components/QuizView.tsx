import { PlaceFlag } from './PlaceFlag';
import { useEffect, useState } from 'react';
import { ArrowRight, Check, Flame, RotateCcw, Trophy, Volume2, X } from 'lucide-react';
import { getPlaceAreaKm2, getPlaceShapePath } from '../data/geoIndex';
import { ContinentFilter, Difficulty, Place, QuizMode } from '../types/earthquest';
import { getFlagColors } from '../data/flagColors';
import { CustomQuizOptions, QuizSessionState, customQuizPool, reteachFactForQuestion } from '../utils/quizEngine';
import { FamilyChallenge } from './FamilyChallenge'; // V7.49

interface QuizViewProps {
  places: Place[];
  weakIds: string[];
  mode: QuizMode;
  difficulty: Difficulty;
  session: QuizSessionState | null;
  selectedOptionId: string | null;
  feedbackState: 'idle' | 'correct' | 'wrong';
  currentStreak: number;
  onChangeMode: (mode: QuizMode) => void;
  onChangeDifficulty: (difficulty: Difficulty) => void;
  onStartQuiz: () => void;
  onPlayAgainQuiz: () => void;
  onStartCustomQuiz: (options: CustomQuizOptions) => void;
  onSelectOption: (option: Place) => void;
  onNextQuestion: () => void;
  onQuitQuiz: () => void;
}

const MODES: { id: QuizMode; label: string; desc: string }[] = [
  { id: 'flag', label: 'Guess the Flag', desc: 'Match flags to countries' },
  { id: 'capital', label: 'Guess the Capital', desc: 'Name the capital city' },
  { id: 'country', label: 'Guess the Country', desc: 'Match capital back to country' },
  { id: 'shape', label: 'Guess the Shape', desc: 'Name the country from its real outline' },
  { id: 'spelling', label: 'Hear and Spell', desc: 'Listen to the name, choose correct spelling' },
  { id: 'bigger', label: 'True Size: Bigger?', desc: 'Which country is really bigger?' },
  { id: 'neighbours', label: 'Neighbours', desc: 'Which country shares a land border?' },
  { id: 'border', label: 'Border Trails', desc: 'Travel country to country by land borders' },
  { id: 'flagcolors', label: 'Paint the Flag', desc: 'Choose the real flag colours' },
  { id: 'mixed', label: 'Mixed Games', desc: 'Flag, capital, shape, spelling, size, neighbours, border trails and more' },
];

const DIFFICULTIES: { id: Difficulty; label: string }[] = [
  { id: 'easy', label: 'Easy' },
  { id: 'medium', label: 'Medium' },
  { id: 'hard', label: 'Hard' },
];


export function speakText(text: string, rate = 0.8, onFallback?: (msg: string) => void): boolean {
  // V7.41 Hear and Spell: called directly from Hear click (user gesture);
  // resume() unblocks Chrome autoplay-paused synth; honest fallback text.
  if (typeof window === 'undefined' || !('speechSynthesis' in window) || typeof SpeechSynthesisUtterance === 'undefined') {
    onFallback?.(`Sound is not available here. Say it slowly: ${text}`);
    return false;
  }
  try {
    const synth = window.speechSynthesis;
    synth.cancel();
    synth.resume?.();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'en-US';
    utterance.rate = rate;
    const voices = synth.getVoices?.() ?? [];
    const voice = voices.find((v) => v.lang?.toLowerCase().startsWith('en')) ?? voices[0];
    if (voice) utterance.voice = voice;
    utterance.onerror = () => onFallback?.(`Voice could not play here. Say it slowly: ${text}`);
    synth.speak(utterance);
    return true;
  } catch {
    onFallback?.(`Voice could not play here. Say it slowly: ${text}`);
    return false;
  }
}

function formatAreaKm2(placeId: string): string {
  const area = getPlaceAreaKm2(placeId);
  if (!area) return 'area unknown';
  return `about ${Math.round(area).toLocaleString('en-US')} km\u00B2`;
}

const CUSTOM_CONTINENTS: ContinentFilter[] = ['All', 'Africa', 'Asia', 'Europe', 'North America', 'South America', 'Oceania', 'Antarctica'];
const CUSTOM_COUNTS = [5, 10, 15, 20];

export function QuizView({
  places,
  weakIds,
  mode,
  difficulty,
  session,
  selectedOptionId,
  feedbackState,
  currentStreak,
  onChangeMode,
  onChangeDifficulty,
  onStartQuiz,
  onPlayAgainQuiz,
  onStartCustomQuiz,
  onSelectOption,
  onNextQuestion,
  onQuitQuiz,
}: QuizViewProps) {
  const activeQuestion =
    session && !session.finished ? session.deck[session.currentIndex] : null;
  // V7.36 Custom Quiz builder state (kept while session runs / results show)
  const [customContinent, setCustomContinent] = useState<ContinentFilter>('All');
  const [customTopics, setCustomTopics] = useState<QuizMode[]>(['flag', 'capital']);
  const [customCount, setCustomCount] = useState(10);
  const [customWeakOnly, setCustomWeakOnly] = useState(false);
  const [speechFallback, setSpeechFallback] = useState<string | null>(null);
  const customOptions: CustomQuizOptions = { continent: customContinent, topics: customTopics, difficulty, count: customCount, weakOnly: customWeakOnly };
  const customPoolSize = customQuizPool(places, customOptions, weakIds).length;
  const toggleTopic = (topic: QuizMode) =>
    setCustomTopics((prev) => (prev.includes(topic) ? prev.filter((t) => t !== topic) : [...prev, topic]));
  useEffect(() => { setSpeechFallback(null); }, [activeQuestion?.id]); // V7.41 no auto-speak without gesture; Hear click speaks

  // Setup screen
  if (!session) {
    return (
      <div className="flex flex-col gap-3.5 min-w-0">
        <div>
          <h2 className="font-display text-xl font-bold text-white">Geography Quiz</h2>
          <p className="text-xs text-slate-400 mt-1">
            8 questions per round. Missed countries automatically repeat later so you memorize them fast.
          </p>
        </div>

        <div>
          <p className="text-xs font-semibold text-slate-300 mb-2">Quiz Mode</p>
          <div className="grid grid-cols-1 gap-2">
            {MODES.map((m) => {
              const active = mode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onChangeMode(m.id)}
                  aria-pressed={active}
                  className={`flex min-h-[50px] items-center justify-between rounded-xl border px-3.5 py-2 text-left transition-colors ${
                    active
                      ? 'border-sky-400 bg-sky-500/15 text-white'
                      : 'border-slate-800 bg-[#0B1228] text-slate-300 hover:border-slate-700'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold">{m.label}</div>
                    <div className="text-xs text-slate-400">{m.desc}</div>
                  </div>
                  {active && <Check className="h-4 w-4 text-sky-300 shrink-0" />}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <p className="text-xs font-semibold text-slate-300 mb-2">Difficulty</p>
          <div className="grid grid-cols-3 gap-2">
            {DIFFICULTIES.map((d) => {
              const active = difficulty === d.id;
              return (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => onChangeDifficulty(d.id)}
                  aria-pressed={active}
                  className={`min-h-[44px] rounded-xl border px-3 py-2 text-sm font-semibold transition-colors ${
                    active
                      ? 'border-sky-400 bg-sky-500 text-slate-950'
                      : 'border-slate-800 bg-[#0B1228] text-slate-300 hover:border-slate-700'
                  }`}
                >
                  {d.label}
                </button>
              );
            })}
          </div>
        </div>

        {weakIds.length > 0 && (
          <p className="text-xs text-amber-300">
            {weakIds.length} weak {weakIds.length === 1 ? 'country' : 'countries'} prioritized in your deck.
          </p>
        )}

        <button
          type="button"
          onClick={onStartQuiz}
          className="min-h-[48px] w-full rounded-xl bg-sky-500 px-5 py-2.5 font-display text-base font-bold text-slate-950 hover:bg-sky-400 active:scale-[0.99] transition-all"
        >
          Start Quiz
        </button>

        {/* V7.36 custom builder */}
        <div className="rounded-2xl border border-violet-400/40 bg-violet-500/10 p-3.5">
          <h3 className="font-display text-base font-bold text-white">Build My Own Quiz</h3>
          <p className="text-xs text-slate-300 mt-1">Choose a continent, topics and how many questions. Difficulty above also applies.</p>
          <p className="text-xs font-semibold text-slate-200 mt-3 mb-1.5">Continent</p>
          <div className="flex flex-wrap gap-1.5">
            {CUSTOM_CONTINENTS.map((c) => (
              <button key={c} type="button" aria-pressed={customContinent === c} onClick={() => setCustomContinent(c)}
                className={`min-h-[44px] rounded-full border px-3 py-1.5 text-xs font-semibold ${customContinent === c ? 'border-violet-300 bg-violet-500 text-white' : 'border-slate-700 bg-[#0B1228] text-slate-300'}`}>{c}</button>
            ))}
          </div>
          <p className="text-xs font-semibold text-slate-200 mt-3 mb-1.5">Topics (tap to choose more than one)</p>
          <div className="flex flex-wrap gap-1.5">
            {MODES.filter((m) => m.id !== 'mixed').map((m) => (
              <button key={m.id} type="button" aria-pressed={customTopics.includes(m.id)} onClick={() => toggleTopic(m.id)}
                className={`min-h-[44px] rounded-full border px-3 py-1.5 text-xs font-semibold ${customTopics.includes(m.id) ? 'border-violet-300 bg-violet-500 text-white' : 'border-slate-700 bg-[#0B1228] text-slate-300'}`}>{m.label}</button>
            ))}
          </div>
          <p className="text-xs font-semibold text-slate-200 mt-3 mb-1.5">Questions</p>
          <div className="grid grid-cols-4 gap-1.5">
            {CUSTOM_COUNTS.map((n) => (
              <button key={n} type="button" aria-pressed={customCount === n} onClick={() => setCustomCount(n)}
                className={`min-h-[44px] rounded-xl border px-2 py-2 text-sm font-bold ${customCount === n ? 'border-violet-300 bg-violet-500 text-white' : 'border-slate-700 bg-[#0B1228] text-slate-300'}`}>{n}</button>
            ))}
          </div>
          <button type="button" aria-pressed={customWeakOnly} onClick={() => setCustomWeakOnly((v) => !v)}
            className={`mt-3 flex min-h-[44px] w-full items-center justify-between rounded-xl border px-3.5 py-2 text-left text-sm font-semibold ${customWeakOnly ? 'border-amber-300 bg-amber-500/20 text-amber-100' : 'border-slate-700 bg-[#0B1228] text-slate-300'}`}>
            <span>Only my weak countries ({weakIds.length})</span>
            {customWeakOnly && <Check className="h-4 w-4 shrink-0" />}
          </button>
          <p className="text-xs text-slate-300 mt-2.5" role="status">
            {customTopics.length === 0
              ? 'Choose at least one topic first.'
              : customPoolSize === 0
                ? 'No places match these choices yet. Try another continent, topic or difficulty.'
                : `${Math.min(customCount, customPoolSize)} questions about ${customPoolSize} matching ${customPoolSize === 1 ? 'place' : 'places'}${customContinent === 'All' ? ' in the whole world' : ` in ${customContinent}`}.`}
          </p>
          <button type="button" disabled={customTopics.length === 0 || customPoolSize === 0}
            onClick={() => onStartCustomQuiz(customOptions)}
            className="mt-2.5 min-h-[48px] w-full rounded-xl bg-violet-500 px-5 py-2.5 font-display text-base font-bold text-white hover:bg-violet-400 disabled:cursor-not-allowed disabled:opacity-40">
            Start My Custom Quiz
          </button>
        </div>

        <FamilyChallenge places={places} difficulty={difficulty} onSpeak={(text) => speakText(text, 0.75, setSpeechFallback)} />
      </div>
    );
  }

  // Results screen
  if (session.finished) {
    const accuracy = session.answeredCount > 0
      ? Math.round((session.correctCount / session.answeredCount) * 100)
      : 0;

    return (
      <div data-testid="quiz-results" className="flex flex-col gap-4 rounded-2xl border border-slate-700/60 bg-[#0C142B] p-5 text-center min-w-0">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-500/20 text-amber-300">
          <Trophy className="h-6 w-6" />
        </div>
        <div>
          <h2 className="font-display text-2xl font-bold text-white">Round Complete</h2>
          <p className="text-xs text-slate-400 mt-1">
            {session.wrongPlaceIds.length > 0
              ? `${session.wrongPlaceIds.length} missed places saved for extra practice.`
              : 'Clean sweep! Zero mistakes.'}
          </p>
        </div>

        <div className="grid grid-cols-3 gap-2 tabular-nums">
          <div className="rounded-xl border border-slate-800 bg-[#080E20] p-3">
            <div className="text-xs text-slate-400">Score</div>
            <div className="font-mono text-xl font-bold text-sky-300 mt-0.5">{session.score}</div>
          </div>
          <div className="rounded-xl border border-slate-800 bg-[#080E20] p-3">
            <div className="text-xs text-slate-400">Accuracy</div>
            <div className="font-mono text-xl font-bold text-emerald-300 mt-0.5">{accuracy}%</div>
          </div>
          <div className="rounded-xl border border-slate-800 bg-[#080E20] p-3">
            <div className="text-xs text-slate-400">Best Streak</div>
            <div className="font-mono text-xl font-bold text-amber-300 mt-0.5">{session.bestSessionStreak}</div>
          </div>
        </div>

        <div className="flex gap-2.5 mt-1">
          <button
            type="button"
            onClick={onPlayAgainQuiz}
            className="flex-1 min-h-[48px] flex items-center justify-center gap-2 rounded-xl bg-sky-500 px-4 py-2.5 text-sm font-bold text-slate-950 hover:bg-sky-400"
          >
            <RotateCcw className="h-4 w-4" />
            <span>Play Again</span>
          </button>
          <button
            type="button"
            onClick={onQuitQuiz}
            className="min-h-[48px] rounded-xl border border-slate-700 bg-slate-800/80 px-4 py-2.5 text-sm font-semibold text-slate-200 hover:bg-slate-700"
          >
            Settings
          </button>
        </div>
      </div>
    );
  }

  // Active question — compact layout so all 4 options + Quit + Feedback fit on phone without scrolling
  const current = session.deck[session.currentIndex];
  const answered = selectedOptionId !== null;

  return (
    <div
      data-testid="quiz-active"
      className={`flex flex-col gap-2.5 min-w-0 ${
        feedbackState === 'correct'
          ? 'animate-eq-pop'
          : feedbackState === 'wrong'
            ? 'animate-eq-shake'
            : ''
      }`}
    >
      {/* Progress & Score Strip */}
      <div className="flex items-center justify-between gap-2 text-xs tabular-nums min-w-0">
        <span className="font-medium text-slate-300 truncate">
          Question {session.currentIndex + 1} / {session.deck.length}
          {current.isReview && <span className="ml-1.5 text-amber-300">· Repeat Review</span>}
        </span>
        <div className="flex items-center gap-2.5 shrink-0">
          <span className="flex items-center gap-1 font-mono font-semibold text-amber-300">
            <Flame className="h-3.5 w-3.5" aria-hidden="true" />
            <span data-testid="quiz-streak">{currentStreak}</span>
          </span>
          <span data-testid="quiz-score" className="font-mono font-semibold text-sky-300">
            {session.score} pts
          </span>
          <button
            type="button"
            onClick={onQuitQuiz}
            aria-label="Quit quiz"
            className="min-h-[44px] min-w-[44px] rounded-lg border border-slate-800 bg-[#0B1228] px-2.5 py-1 text-xs font-medium text-slate-300 hover:border-slate-700 hover:text-white"
          >
            Quit
          </button>
        </div>
      </div>

      {/* Question Card */}
      <div className="rounded-2xl border border-slate-700/60 bg-[#0C142B] px-3.5 py-2.5 text-center">
        {current.mode === 'shape' ? (
          <div className="py-1">
            <svg viewBox="0 0 200 140" className="mx-auto h-32 w-full max-w-[260px]" role="img" aria-label="Mystery country shape">
              <path d={getPlaceShapePath(current.place.id) ?? ''} fill="#38bdf8" fillOpacity="0.85" fillRule="evenodd" stroke="#e0f2fe" strokeWidth="1.2" />
            </svg>
            <p className="mt-1 text-xs sm:text-sm font-medium text-slate-200">{current.prompt}</p>
          </div>
        ) : current.mode === 'spelling' ? (
          <div className="py-1">
            <p className="text-xs sm:text-sm font-medium text-slate-200">{current.prompt}</p>
            <div className="mt-2.5 flex justify-center gap-2">
              <button type="button" onClick={() => speakText(current.place.name, 0.75, setSpeechFallback)} className="flex min-h-[44px] items-center gap-1.5 rounded-xl bg-sky-500 px-4 py-2 text-sm font-bold text-slate-950 hover:bg-sky-400">
                <Volume2 className="h-4 w-4" aria-hidden="true" /> Hear the name
              </button>
              <button type="button" onClick={() => speakText(current.place.name.split('').join(', '), 0.65, setSpeechFallback)} className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-sky-400/50 bg-sky-500/10 px-4 py-2 text-sm font-bold text-sky-200 hover:bg-sky-500/20">
                Hear the letters
              </button>
            </div>
            {speechFallback && <p role="status" className="mt-2 text-xs text-amber-200">{speechFallback}</p>}
          </div>
        ) : current.mode === 'bigger' ? (
          <div className="py-1">
            <p className="text-xs text-slate-400 mb-0.5">True Size · maps can lie, real area does not</p>
            <h3 className="font-display text-lg sm:text-xl font-bold text-white leading-snug">{current.prompt}</h3>
          </div>
        ) : current.mode === 'flag' ? (
          <div className="py-1">
            <div className="text-5xl leading-none select-none" role="img" aria-label="Mystery flag">
              <PlaceFlag place={current.place} />
            </div>
            <p className="mt-2 text-xs sm:text-sm font-medium text-slate-200">{current.prompt}</p>
          </div>
        ) : (
          <div className="py-1">
            <p className="text-xs text-slate-400 mb-0.5">
              {current.mode === 'capital'
                ? <><PlaceFlag place={current.place} /> {current.place.continent}</>
                : current.mode === 'flagcolors'
                  ? 'Paint the Flag · Real flag colours'
                  : current.mode === 'neighbours'
                    ? 'Neighbours · Land borders'
                    : current.mode === 'border'
                      ? 'Border Trails · Land route'
                      : 'World Capitals'}
            </p>
            <h3 className="font-display text-lg sm:text-xl font-bold text-white leading-snug">
              {current.prompt}
            </h3>
          </div>
        )}
      </div>

      {/* 4 Tap Options */}
      <div className="grid grid-cols-1 gap-1.5">
        {current.options.map((opt) => {
          const isThisCorrect = opt.id === current.correctId;
          const isThisSelected = opt.id === selectedOptionId;

          let btnStyle =
            'border-slate-800 bg-[#0A1126] text-slate-100 hover:border-sky-500/50 hover:bg-slate-800/70';

          if (answered) {
            if (isThisCorrect) {
              btnStyle = 'border-emerald-400 bg-emerald-500/20 text-emerald-200';
            } else if (isThisSelected) {
              btnStyle = 'border-rose-400 bg-rose-500/20 text-rose-200';
            } else {
              btnStyle = 'border-slate-800/60 bg-[#090F20] text-slate-500';
            }
          }

          const optionText = current.mode === 'capital' ? opt.capital : current.mode === 'flagcolors' ? (getFlagColors(opt.id)?.join(' + ') ?? opt.name) : opt.name;

          return (
            <button
              key={opt.id}
              type="button"
              disabled={answered}
              onClick={() => onSelectOption(opt)}
              data-testid={`quiz-option-${opt.id}`}
              className={`flex min-h-[44px] w-full items-center justify-between gap-2.5 rounded-xl border px-3.5 py-2 text-left text-sm font-semibold transition-colors ${btnStyle}`}
            >
              <span className="truncate">{current.mode === 'bigger' ? <><PlaceFlag place={opt} /> {optionText}</> : optionText}</span>
              {answered && isThisCorrect && <Check className="h-4 w-4 text-emerald-300 shrink-0" />}
              {answered && isThisSelected && !isThisCorrect && (
                <X className="h-4 w-4 text-rose-300 shrink-0" />
              )}
            </button>
          );
        })}
      </div>

      {/* Immediate Feedback + Next Button */}
      {answered && (
        <div className="flex items-center justify-between gap-2.5 rounded-xl border border-slate-800 bg-[#0A1126] px-3 py-2">
          <div className="text-xs min-w-0">
            {feedbackState === 'correct' ? (
              <span className="font-semibold text-emerald-300">
                Correct! <PlaceFlag place={current.place} /> {current.place.name} ({current.place.capital})
                {current.mode === 'bigger' && current.comparePlace
                  ? ` · ${formatAreaKm2(current.place.id)} vs ${current.comparePlace.name} ${formatAreaKm2(current.comparePlace.id)}`
                  : ''}
                {current.mode === 'spelling' ? ` · ${current.place.name.split('').join('-')}` : ''}
              </span>
            ) : (
              <span className="font-semibold text-rose-300">
                Answer: <PlaceFlag place={current.place} /> {current.place.name} · Repeating soon
                {current.mode === 'bigger' && current.comparePlace
                  ? ` · ${formatAreaKm2(current.place.id)} vs ${current.comparePlace.name} ${formatAreaKm2(current.comparePlace.id)}`
                  : ''}
                {current.mode === 'spelling' ? ` · ${current.place.name.split('').join('-')}` : ''}
              </span>
            )}
            <span className="mt-0.5 block font-medium text-slate-300">
              Remember: {reteachFactForQuestion(current)}
            </span>
          </div>
          <button
            type="button"
            onClick={onNextQuestion}
            className="min-h-[44px] flex items-center gap-1.5 rounded-xl bg-sky-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-sky-400 shrink-0"
          >
            <span>{session.currentIndex + 1 >= session.deck.length ? 'Finish' : 'Next'}</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
