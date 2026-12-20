import { useState } from 'react';
import { ArrowRight, Check, RotateCcw, Trophy, Volume2, X } from 'lucide-react';
import { PlaceFlag } from './PlaceFlag';
import { getPlaceShapePath } from '../data/geoIndex';
import { getFlagColors } from '../data/flagColors';
import { Difficulty, Place } from '../types/earthquest';
import { buildQuizDeck, reteachFactForQuestion } from '../utils/quizEngine';
import {
  FamilyGame, advanceFamilyGame, createFamilyGame, familyStandings,
  familyTurnPlayerIndex, familyWinners, submitFamilyAnswer,
} from '../utils/familyChallenge';

// V7.50 Climate Challenge: 2-4 players pass one phone, equal turns, mixed
// questions from the same engine as the normal quiz. It does not change
// Rio's own progress, streak or weak-country memory.
const PLAYER_COUNTS = [2, 3, 4];
const QUESTIONS_EACH = [3, 5];

export function FamilyChallenge({
  places,
  difficulty,
  onSpeak,
}: {
  places: Place[];
  difficulty: Difficulty;
  onSpeak: (text: string) => void;
}) {
  const [playerCount, setPlayerCount] = useState(2);
  const [names, setNames] = useState<string[]>(['', '', '', '']);
  const [questionsEach, setQuestionsEach] = useState(3);
  const [game, setGame] = useState<FamilyGame | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const start = () => {
    const deck = buildQuizDeck(places, difficulty, 'mixed', [], playerCount * questionsEach);
    setSelectedId(null);
    setGame(createFamilyGame(names.slice(0, playerCount), deck));
  };

  if (!game) {
    return (
      <div className="rounded-2xl border border-emerald-400/40 bg-emerald-500/10 p-3.5" data-testid="family-challenge">
        <h3 className="font-display text-base font-bold text-white">Family Challenge</h3>
        <p className="text-xs text-slate-300 mt-1">
          2 to 4 players on this one phone. Take turns, pass the phone, everyone gets the same
          number of mixed questions. This game does not change your own progress.
        </p>
        <p className="text-xs font-semibold text-slate-200 mt-3 mb-1.5">Players</p>
        <div className="grid grid-cols-3 gap-1.5">
          {PLAYER_COUNTS.map((n) => (
            <button key={n} type="button" aria-pressed={playerCount === n} onClick={() => setPlayerCount(n)}
              className={`min-h-[44px] rounded-xl border px-2 py-2 text-sm font-bold ${playerCount === n ? 'border-emerald-300 bg-emerald-500 text-slate-950' : 'border-slate-700 bg-[#0B1228] text-slate-300'}`}>{n} players</button>
          ))}
        </div>
        <div className="mt-2.5 flex flex-col gap-1.5">
          {names.slice(0, playerCount).map((name, i) => (
            <input key={i} value={name} maxLength={16} placeholder={`Player ${i + 1} name`}
              aria-label={`Player ${i + 1} name`}
              onChange={(e) => setNames((prev) => prev.map((n, j) => (j === i ? e.target.value : n)))}
              className="min-h-[44px] w-full rounded-xl border border-slate-700 bg-[#0B1228] px-3.5 py-2 text-sm font-semibold text-white placeholder:text-slate-500" />
          ))}
        </div>
        <p className="text-xs font-semibold text-slate-200 mt-3 mb-1.5">Questions each</p>
        <div className="grid grid-cols-2 gap-1.5">
          {QUESTIONS_EACH.map((n) => (
            <button key={n} type="button" aria-pressed={questionsEach === n} onClick={() => setQuestionsEach(n)}
              className={`min-h-[44px] rounded-xl border px-2 py-2 text-sm font-bold ${questionsEach === n ? 'border-emerald-300 bg-emerald-500 text-slate-950' : 'border-slate-700 bg-[#0B1228] text-slate-300'}`}>{n} each ({n * playerCount} total)</button>
          ))}
        </div>
        <button type="button" onClick={start}
          className="mt-3 min-h-[48px] w-full rounded-xl bg-emerald-500 px-5 py-2.5 font-display text-base font-bold text-slate-950 hover:bg-emerald-400">
          Start Family Challenge
        </button>
      </div>
    );
  }

  if (game.finished) {
    const winners = familyWinners(game);
    return (
      <div className="flex flex-col gap-4 rounded-2xl border border-emerald-400/40 bg-[#0C142B] p-5 text-center min-w-0" data-testid="family-results">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-500/20 text-amber-300">
          <Trophy className="h-6 w-6" />
        </div>
        <div>
          <h3 className="font-display text-2xl font-bold text-white">
            {winners.length > 1 ? `Shared win: ${winners.join(' and ')}` : `${winners[0]} wins!`}
          </h3>
          <p className="text-xs text-slate-400 mt-1">Family Challenge finished. Well played, everyone.</p>
        </div>
        <div className="flex flex-col gap-1.5 text-left">
          {familyStandings(game).map((player, i) => (
            <div key={`${player.name}-${i}`} className="flex min-h-[44px] items-center justify-between rounded-xl border border-slate-800 bg-[#080E20] px-3.5 py-2">
              <span className="text-sm font-bold text-white">{i + 1}. {player.name}</span>
              <span className="text-xs text-slate-300 tabular-nums">{player.correct}/{player.answered} correct · {player.score} pts</span>
            </div>
          ))}
        </div>
        <div className="flex gap-2.5">
          <button type="button" onClick={start}
            className="flex-1 min-h-[48px] flex items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-bold text-slate-950 hover:bg-emerald-400">
            <RotateCcw className="h-4 w-4" /><span>Play Again</span>
          </button>
          <button type="button" onClick={() => setGame(null)}
            className="min-h-[48px] rounded-xl border border-slate-700 bg-slate-800/80 px-4 py-2.5 text-sm font-semibold text-slate-200 hover:bg-slate-700">
            Settings
          </button>
        </div>
      </div>
    );
  }

  const current = game.deck[game.currentIndex];
  const turnPlayer = game.players[familyTurnPlayerIndex(game)];
  const answered = selectedId !== null;
  const wasCorrect = selectedId === current.correctId;

  return (
    <div className="flex flex-col gap-2.5 min-w-0" data-testid="family-active">
      <div className="rounded-xl border border-emerald-400/50 bg-emerald-500/15 px-3.5 py-2.5 text-center">
        <p className="text-sm font-bold text-white">Pass the phone to {turnPlayer.name}</p>
        <p className="text-xs text-slate-300 tabular-nums">
          Question {game.currentIndex + 1} / {game.deck.length} · {game.players.map((p) => `${p.name} ${p.score}`).join(' · ')}
        </p>
      </div>
      <div className="rounded-2xl border border-slate-700/60 bg-[#0C142B] px-3.5 py-2.5 text-center">
        {current.mode === 'shape' ? (
          <div className="py-1">
            <svg viewBox="0 0 200 140" className="mx-auto h-32 w-full max-w-[260px]" role="img" aria-label="Mystery country shape">
              <path d={getPlaceShapePath(current.place.id) ?? ''} fill="#34d399" fillOpacity="0.85" fillRule="evenodd" stroke="#d1fae5" strokeWidth="1.2" />
            </svg>
            <p className="mt-1 text-xs sm:text-sm font-medium text-slate-200">{current.prompt}</p>
          </div>
        ) : current.mode === 'flag' ? (
          <div className="py-1">
            <div className="text-5xl leading-none select-none" role="img" aria-label="Mystery flag">
              <PlaceFlag place={current.place} />
            </div>
            <p className="mt-2 text-xs sm:text-sm font-medium text-slate-200">{current.prompt}</p>
          </div>
        ) : current.mode === 'spelling' ? (
          <div className="py-1">
            <p className="text-xs sm:text-sm font-medium text-slate-200">{current.prompt}</p>
            <button type="button" onClick={() => onSpeak(current.place.name)}
              className="mt-2.5 inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-sm font-bold text-slate-950 hover:bg-emerald-400">
              <Volume2 className="h-4 w-4" aria-hidden="true" /> Hear the name
            </button>
          </div>
        ) : (
          <h3 className="py-1 font-display text-lg sm:text-xl font-bold text-white leading-snug">{current.prompt}</h3>
        )}
      </div>
      <div className="grid grid-cols-1 gap-1.5">
        {current.options.map((opt) => {
          const isThisCorrect = opt.id === current.correctId;
          const isThisSelected = opt.id === selectedId;
          let btnStyle = 'border-slate-800 bg-[#0A1126] text-slate-100 hover:border-emerald-500/50 hover:bg-slate-800/70';
          if (answered) {
            if (isThisCorrect) btnStyle = 'border-emerald-400 bg-emerald-500/20 text-emerald-200';
            else if (isThisSelected) btnStyle = 'border-rose-400 bg-rose-500/20 text-rose-200';
            else btnStyle = 'border-slate-800/60 bg-[#090F20] text-slate-500';
          }
          const optionText = current.mode === 'capital' ? opt.capital : current.mode === 'flagcolors' ? (getFlagColors(opt.id)?.join(' + ') ?? opt.name) : opt.name;
          return (
            <button key={opt.id} type="button" disabled={answered}
              data-testid={`family-option-${opt.id}`}
              onClick={() => { setSelectedId(opt.id); setGame(submitFamilyAnswer(game, opt.id).nextGame); }}
              className={`flex min-h-[44px] w-full items-center justify-between gap-2.5 rounded-xl border px-3.5 py-2 text-left text-sm font-semibold transition-colors ${btnStyle}`}>
              <span className="truncate">{optionText}</span>
              {answered && isThisCorrect && <Check className="h-4 w-4 text-emerald-300 shrink-0" />}
              {answered && isThisSelected && !isThisCorrect && <X className="h-4 w-4 text-rose-300 shrink-0" />}
            </button>
          );
        })}
      </div>
      {answered && (
        <div className="flex items-center justify-between gap-2.5 rounded-xl border border-slate-800 bg-[#0A1126] px-3 py-2">
          <div className="text-xs min-w-0">
            <span className={`font-semibold ${wasCorrect ? 'text-emerald-300' : 'text-rose-300'}`}>
              {wasCorrect ? `Correct, ${turnPlayer.name}! +10 pts` : `Answer: ${current.place.name} (${current.place.capital})`}
            </span>
            <span className="mt-0.5 block font-medium text-slate-300">Remember: {reteachFactForQuestion(current)}</span>
          </div>
          <button type="button"
            onClick={() => { setSelectedId(null); setGame(advanceFamilyGame(game)); }}
            className="min-h-[44px] flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400 shrink-0">
            <span>{game.currentIndex + 1 >= game.deck.length ? 'Finish' : 'Next player'}</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
      <button type="button" onClick={() => setGame(null)}
        className="min-h-[44px] rounded-xl border border-slate-800 bg-[#0B1228] px-3 py-2 text-xs font-medium text-slate-300 hover:border-slate-700 hover:text-white">
        Quit Family Challenge
      </button>
    </div>
  );
}
