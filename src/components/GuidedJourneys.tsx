import { PlaceFlag } from './PlaceFlag';
import { useMemo, useState } from 'react';
import { JOURNEYS } from '../data/journeys';
import { Place } from '../types/earthquest';
import { safeGetItem, safeSetItem } from '../utils/safeStorage';

// Guided Travel Journeys (V7.11): pick a route, walk it stop by stop,
// fly the globe to each stop, then answer a short capital quiz to finish.
// Finished journeys are remembered on this device only.

const DONE_KEY = 'earthquest-journeys-done';

function loadDone(): string[] {
  const result = safeGetItem(DONE_KEY);
  if (!result.ok || !result.value) return [];
  try {
    const parsed = JSON.parse(result.value);
    return Array.isArray(parsed) ? parsed.filter((id) => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

interface GuidedJourneysProps {
  allPlaces: Place[];
  onFocusGlobe: (place: Place) => void;
}

export function GuidedJourneys({ allPlaces, onFocusGlobe }: GuidedJourneysProps) {
  const placeMap = useMemo(() => new Map(allPlaces.map((place) => [place.id, place])), [allPlaces]);
  const [journeyId, setJourneyId] = useState<string | null>(null);
  const [stopIndex, setStopIndex] = useState(0);
  const [quizAnswers, setQuizAnswers] = useState<Record<number, string>>({});
  const [doneIds, setDoneIds] = useState<string[]>(loadDone);

  const journey = JOURNEYS.find((item) => item.id === journeyId) ?? null;
  const stops = journey
    ? journey.stops
        .map((stop) => ({ story: stop.story, place: placeMap.get(stop.placeId) }))
        .filter((stop): stop is { story: string; place: Place } => Boolean(stop.place))
    : [];
  const inQuiz = journey !== null && stopIndex >= stops.length;
  // Three capital questions from stops 1, 3 and 5; options are the other
  // stops' capitals, rotated so the answer is never always first.
  const quiz = stops
    .filter((_, index) => index % 2 === 0)
    .map((stop, questionIndex) => {
      const others = stops.filter((other) => other.place.id !== stop.place.id).slice(0, 3);
      const options = [stop.place.capital, ...others.map((other) => other.place.capital)];
      const rotated = options.map((_, index) => options[(index + questionIndex) % options.length]);
      return { place: stop.place, options: rotated };
    });
  const quizScore = quiz.filter((question, index) => quizAnswers[index] === question.place.capital).length;
  const quizFinished = inQuiz && Object.keys(quizAnswers).length === quiz.length;

  const startJourney = (id: string) => {
    setJourneyId(id);
    setStopIndex(0);
    setQuizAnswers({});
  };

  const finishQuiz = () => {
    if (!journey || doneIds.includes(journey.id)) return;
    const next = [...doneIds, journey.id];
    setDoneIds(next);
    safeSetItem(DONE_KEY, JSON.stringify(next));
  };

  return (
    <div className="rounded-2xl border border-sky-400/30 bg-sky-400/10 p-4">
      <h3 className="font-display text-lg font-bold text-white">🧭 Guided Travel Journeys</h3>
      <p className="mt-1 text-xs text-slate-300">
        Pick a route and travel it stop by stop. See each place on the globe, learn its capital,
        then pass the little quiz at the end. Finished: {doneIds.length}/{JOURNEYS.length} journeys.
      </p>

      {!journey && (
        <div className="mt-3 grid gap-2">
          {JOURNEYS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => startJourney(item.id)}
              className="rounded-xl border border-slate-700 bg-slate-950/60 p-3 text-left"
            >
              <span className="text-sm font-bold text-white">
                {item.emoji} {item.title}
                {doneIds.includes(item.id) ? ' ✅' : ''}
              </span>
              <span className="mt-0.5 block text-xs text-slate-300">{item.intro}</span>
              <span className="mt-1 block text-[11px] font-semibold text-sky-300">
                {item.stops.length} stops
              </span>
            </button>
          ))}
        </div>
      )}

      {journey && !inQuiz && stops[stopIndex] && (
        <div className="mt-3 rounded-xl border border-slate-700 bg-slate-950/60 p-3">
          <p className="text-[11px] font-bold uppercase tracking-wide text-sky-300">
            {journey.emoji} {journey.title} · Stop {stopIndex + 1} of {stops.length}
          </p>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full rounded-full bg-sky-400"
              style={{ width: `${((stopIndex + 1) / stops.length) * 100}%` }}
            />
          </div>
          <p className="mt-3 text-2xl">
            <PlaceFlag place={stops[stopIndex].place} />{' '}
            <span className="align-middle text-lg font-bold text-white">{stops[stopIndex].place.name}</span>
          </p>
          <p className="mt-1 text-sm text-slate-200">{stops[stopIndex].story}</p>
          <p className="mt-2 text-xs text-slate-300">
            Capital: <b className="text-white">{stops[stopIndex].place.capital}</b> · Language:{' '}
            {stops[stopIndex].place.language} · Money: {stops[stopIndex].place.currency}
          </p>
          <p className="mt-1 text-xs text-slate-300">⭐ {stops[stopIndex].place.funFact}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onFocusGlobe(stops[stopIndex].place)}
              className="rounded-full bg-sky-400 px-3 py-1.5 text-xs font-bold text-slate-950"
            >
              🌍 Show on globe
            </button>
            {stopIndex > 0 && (
              <button
                type="button"
                onClick={() => setStopIndex(stopIndex - 1)}
                className="rounded-full border border-slate-600 px-3 py-1.5 text-xs font-bold text-white"
              >
                ← Back
              </button>
            )}
            <button
              type="button"
              onClick={() => setStopIndex(stopIndex + 1)}
              className="rounded-full bg-emerald-400 px-3 py-1.5 text-xs font-bold text-slate-950"
            >
              {stopIndex === stops.length - 1 ? 'Finish: take the quiz →' : 'Next stop →'}
            </button>
            <button
              type="button"
              onClick={() => setJourneyId(null)}
              className="rounded-full border border-slate-600 px-3 py-1.5 text-xs font-bold text-slate-300"
            >
              Leave journey
            </button>
          </div>
        </div>
      )}

      {journey && inQuiz && (
        <div className="mt-3 rounded-xl border border-slate-700 bg-slate-950/60 p-3">
          <p className="text-sm font-bold text-white">
            {journey.emoji} {journey.title} — final quiz
          </p>
          {quiz.map((question, questionIndex) => (
            <div key={question.place.id} className="mt-3">
              <p className="text-xs font-semibold text-slate-200">
                {questionIndex + 1}. What is the capital of <PlaceFlag place={question.place} /> {question.place.name}?
              </p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {question.options.map((option) => {
                  const picked = quizAnswers[questionIndex] === option;
                  const correct = option === question.place.capital;
                  return (
                    <button
                      key={option}
                      type="button"
                      disabled={questionIndex in quizAnswers}
                      onClick={() => setQuizAnswers({ ...quizAnswers, [questionIndex]: option })}
                      className={`rounded-full px-3 py-1.5 text-xs font-bold ${
                        picked
                          ? correct
                            ? 'bg-emerald-400 text-slate-950'
                            : 'bg-rose-500 text-white'
                          : 'border border-slate-600 text-white'
                      }`}
                    >
                      {option}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
          {quizFinished && (
            <div className="mt-4">
              <p className="text-sm font-bold text-white">
                You scored {quizScore}/{quiz.length}
                {quizScore === quiz.length ? ' — perfect journey! 🏆' : ' — good travelling!'}
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    finishQuiz();
                    setJourneyId(null);
                  }}
                  className="rounded-full bg-emerald-400 px-3 py-1.5 text-xs font-bold text-slate-950"
                >
                  ✅ Save journey as finished
                </button>
                <button
                  type="button"
                  onClick={() => startJourney(journey.id)}
                  className="rounded-full border border-slate-600 px-3 py-1.5 text-xs font-bold text-white"
                >
                  Travel it again
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
