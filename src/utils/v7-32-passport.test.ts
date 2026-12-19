import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ALL_PLACES } from './placeRegistry';
import { dailyMission, explorerLevel, passportBadges, stampPages } from './passport';
import { UserProgress } from '../types/earthquest';

const progress = (over: Partial<UserProgress> = {}): UserProgress => ({
  learnedIds: [],
  weakIds: [],
  highScore: 0,
  totalCorrect: 0,
  totalAnswered: 0,
  currentStreak: 0,
  bestStreak: 0,
  dailyDate: '2026-12-19',
  dailyIds: ALL_PLACES.slice(0, 10).map((place) => place.id),
  dailyCompletedIds: [],
  ...over,
});

test('stamp pages cover every place exactly once, no duplicates', () => {
  const pages = stampPages(ALL_PLACES, ['pakistan', 'india']);
  const ids = pages.flatMap((page) => page.places.map((entry) => entry.place.id));
  assert.equal(ids.length, ALL_PLACES.length);
  assert.equal(new Set(ids).size, ALL_PLACES.length);
  assert.equal(pages.reduce((sum, page) => sum + page.stamped, 0), 2);
  const asia = pages.find((page) => page.continent === 'Asia');
  assert.ok(asia && asia.places.some((e) => e.place.id === 'pakistan' && e.stamped));
  // Transcontinental places appear once only (first listed continent).
  assert.equal(ids.filter((id) => id === 'turkey' || id === 'turkiye').length <= 1, true);
});

test('explorer levels rise with stamps and cap honestly', () => {
  assert.equal(explorerLevel(0).current.title, 'New Explorer');
  assert.equal(explorerLevel(0).stampsToNext, 1);
  assert.equal(explorerLevel(50).current.title, 'Globe Trotter');
  assert.equal(explorerLevel(208).next?.title, 'Every Country Ever Legend');
  assert.equal(explorerLevel(209).next, null);
  assert.equal(explorerLevel(209).stampsToNext, 0);
});

test('badges earn from real progress only', () => {
  const none = passportBadges(ALL_PLACES, progress());
  assert.equal(none.filter((badge) => badge.earned).length, 0);
  const hidden = ALL_PLACES.filter((place) => place.status !== 'Recognized').slice(0, 5);
  const earned = passportBadges(
    ALL_PLACES,
    progress({
      learnedIds: hidden.map((place) => place.id),
      totalAnswered: 20,
      totalCorrect: 17,
      bestStreak: 10,
      dailyCompletedIds: ALL_PLACES.slice(0, 10).map((place) => place.id),
    }),
  );
  const byId = new Map(earned.map((badge) => [badge.id, badge.earned]));
  assert.equal(byId.get('stamps-1'), true);
  assert.equal(byId.get('stamps-10'), false);
  assert.equal(byId.get('hidden-hunter'), true);
  assert.equal(byId.get('sharp-mind'), true);
  assert.equal(byId.get('hot-streak'), true);
  assert.equal(byId.get('daily-finisher'), true);
  // Antarctica page has one place: learning it completes that continent.
  const antarctica = ALL_PLACES.find((place) => place.continent === 'Antarctica');
  assert.ok(antarctica);
  const complete = passportBadges(ALL_PLACES, progress({ learnedIds: [antarctica.id] }));
  assert.equal(complete.find((badge) => badge.id === 'continent-complete')?.earned, true);
});

test('daily mission counts real daily progress', () => {
  const ids = ALL_PLACES.slice(0, 10).map((place) => place.id);
  const half = dailyMission(progress({ dailyCompletedIds: ids.slice(0, 4) }));
  assert.equal(half.done, 4);
  assert.equal(half.finished, false);
  const done = dailyMission(progress({ dailyCompletedIds: ids, weakIds: ['india'] }));
  assert.equal(done.finished, true);
  assert.match(done.detail, /1 weak country/);
});

test('passport UI wired once, old inline card removed, badge updated', () => {
  const learn = readFileSync('src/components/LearnView.tsx', 'utf8');
  assert.equal(learn.split('id="learn-passport"').length - 1, 1);
  assert.equal(learn.split('<Passport').length - 1, 1);
  assert.doesNotMatch(learn, /Continent Passport Progress/);
  const ui = readFileSync('src/components/Passport.tsx', 'utf8');
  assert.match(ui, /Virtual Passport/);
  assert.match(ui, /Stamp Pages/);
  assert.match(ui, /Badges:/);
  const hud = readFileSync('src/components/TopHud.tsx', 'utf8');
  assert.equal(hud.split('V7.35 Custom Flags Everywhere').length - 1, 1);
  assert.doesNotMatch(hud, /V7\.31/);
});
