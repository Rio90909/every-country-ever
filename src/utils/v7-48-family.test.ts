import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ALL_PLACES } from './placeRegistry';
import { buildQuizDeck } from './quizEngine';
import {
  advanceFamilyGame, cleanFamilyNames, createFamilyGame, familyStandings,
  familyTurnPlayerIndex, familyWinners, submitFamilyAnswer,
} from './familyChallenge';

const seeded = (seed: number) => () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };

// V7.52 Settings Reset Challenge: equal turns, fair scoring, winner/tie, wiring.
test('V7.49 names cleaned, 2-4 players enforced', () => {
  assert.deepEqual(cleanFamilyNames(['  Rio ']), ['Rio', 'Player 2']);
  assert.deepEqual(cleanFamilyNames(['', 'Maa', 'Dad', 'Ali', 'Extra']), ['Player 1', 'Maa', 'Dad', 'Ali']);
  assert.equal(cleanFamilyNames(['A very very long player name here'])[0].length, 16);
});

test('V7.49 turns rotate equally and only the turn player scores', () => {
  const deck = buildQuizDeck(ALL_PLACES, 'easy', 'mixed', [], 6, seeded(7));
  assert.equal(deck.length, 6);
  let game = createFamilyGame(['Rio', 'Maa', 'Dad'], deck);
  const turns: number[] = [];
  for (let i = 0; i < 6; i++) {
    turns.push(familyTurnPlayerIndex(game));
    const correct = game.deck[game.currentIndex].correctId;
    // Player 0 always right, others always wrong: scores must stay fair.
    const answer = familyTurnPlayerIndex(game) === 0 ? correct : 'not-the-answer';
    game = submitFamilyAnswer(game, answer).nextGame;
    game = advanceFamilyGame(game);
  }
  assert.deepEqual(turns, [0, 1, 2, 0, 1, 2]);
  assert.equal(game.finished, true);
  assert.deepEqual(game.players.map((p) => p.answered), [2, 2, 2]);
  assert.deepEqual(game.players.map((p) => p.score), [20, 0, 0]);
  assert.deepEqual(familyWinners(game), ['Rio']);
  assert.equal(familyStandings(game)[0].name, 'Rio');
});

test('V7.49 tied scores give a shared win, finished game ignores answers', () => {
  const deck = buildQuizDeck(ALL_PLACES, 'easy', 'capital', [], 4, seeded(7));
  let game = createFamilyGame(['Rio', 'Maa'], deck);
  while (!game.finished) {
    game = submitFamilyAnswer(game, game.deck[game.currentIndex].correctId).nextGame;
    game = advanceFamilyGame(game);
  }
  assert.deepEqual(game.players.map((p) => p.score), [20, 20]);
  assert.deepEqual(familyWinners(game), ['Rio', 'Maa']);
  const after = submitFamilyAnswer(game, 'anything');
  assert.equal(after.isCorrect, false);
  assert.deepEqual(after.nextGame.players.map((p) => p.score), [20, 20]);
});

test('V7.49 badge once and family wiring present, progress untouched', () => {
  const hud = readFileSync(new URL('../components/TopHud.tsx', import.meta.url), 'utf8');
  assert.equal(hud.split('V7.52 Settings Reset').length - 1, 1);
  const quiz = readFileSync(new URL('../components/QuizView.tsx', import.meta.url), 'utf8');
  assert.equal(quiz.split('<FamilyChallenge').length - 1, 1);
  const family = readFileSync(new URL('../components/FamilyChallenge.tsx', import.meta.url), 'utf8');
  assert.ok(family.includes('Pass the phone to'));
  assert.ok(family.includes('does not change your own progress'));
  assert.ok(!family.includes('localStorage'));
});
