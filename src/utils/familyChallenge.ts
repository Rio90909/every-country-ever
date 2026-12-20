// V7.50 Climate Challenge (big-list #15): 2-4 players, one phone, equal
// turns. Pure logic only — questions come from the existing quiz engine,
// and a family game never touches Rio's own progress/weak memory.
import { QuizQuestion } from '../types/earthquest';

export interface FamilyPlayer { name: string; score: number; correct: number; answered: number; }
export interface FamilyGame {
  players: FamilyPlayer[];
  deck: QuizQuestion[];
  currentIndex: number;
  finished: boolean;
}

export const FAMILY_MIN_PLAYERS = 2;
export const FAMILY_MAX_PLAYERS = 4;
export const FAMILY_POINTS_PER_CORRECT = 10;

/** Clean names: trim, cap length, empty becomes "Player N". */
export function cleanFamilyNames(names: string[]): string[] {
  const cleaned = names.slice(0, FAMILY_MAX_PLAYERS).map((raw, i) => {
    const name = (raw ?? '').trim().slice(0, 16);
    return name || `Player ${i + 1}`;
  });
  while (cleaned.length < FAMILY_MIN_PLAYERS) cleaned.push(`Player ${cleaned.length + 1}`);
  return cleaned;
}

export function createFamilyGame(names: string[], deck: QuizQuestion[]): FamilyGame {
  return {
    players: cleanFamilyNames(names).map((name) => ({ name, score: 0, correct: 0, answered: 0 })),
    deck,
    currentIndex: 0,
    finished: deck.length === 0,
  };
}

/** Turns rotate fairly: question 0 -> player 0, question 1 -> player 1... */
export function familyTurnPlayerIndex(game: FamilyGame): number {
  return game.players.length ? game.currentIndex % game.players.length : 0;
}

export function submitFamilyAnswer(
  game: FamilyGame,
  selectedId: string,
): { nextGame: FamilyGame; isCorrect: boolean } {
  const current = game.deck[game.currentIndex];
  if (!current || game.finished) return { nextGame: game, isCorrect: false };
  const isCorrect = selectedId === current.correctId;
  const turn = familyTurnPlayerIndex(game);
  const players = game.players.map((player, i) =>
    i === turn
      ? {
          ...player,
          answered: player.answered + 1,
          correct: player.correct + (isCorrect ? 1 : 0),
          score: player.score + (isCorrect ? FAMILY_POINTS_PER_CORRECT : 0),
        }
      : player,
  );
  return { isCorrect, nextGame: { ...game, players } };
}

export function advanceFamilyGame(game: FamilyGame): FamilyGame {
  const nextIndex = game.currentIndex + 1;
  if (nextIndex >= game.deck.length) return { ...game, finished: true };
  return { ...game, currentIndex: nextIndex };
}

/** Standings best-first; ties keep the original player order. */
export function familyStandings(game: FamilyGame): FamilyPlayer[] {
  return game.players
    .map((player, order) => ({ player, order }))
    .sort((a, b) => b.player.score - a.player.score || b.player.correct - a.player.correct || a.order - b.order)
    .map(({ player }) => player);
}

/** Winner names: one name, or every tied name for a shared win. */
export function familyWinners(game: FamilyGame): string[] {
  const standings = familyStandings(game);
  if (!standings.length) return [];
  const top = standings[0].score;
  return standings.filter((p) => p.score === top).map((p) => p.name);
}
