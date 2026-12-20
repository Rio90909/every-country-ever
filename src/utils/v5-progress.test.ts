import test from 'node:test';
import assert from 'node:assert/strict';
import { COUNTRIES } from '../data/countries';
import { decodeProgress, validateProgress } from './progressValidation';
import {
  applyDailyRollover,
  createInitialProgress,
  loadProgressWithStatus,
  RECOVERY_KEY,
  STORAGE_KEY,
} from './storage';
import {
  applyProgressImportWithRecovery,
  buildExportBackupObject,
  parseAndValidateBackup,
  undoLastProgressImport,
  DAMAGED_KEY,
} from './progressBackup';

const day = '2026-04-11';
const sample = {
  ...createInitialProgress(COUNTRIES, day),
  learnedIds: ['japan'],
  weakIds: ['pakistan'], weakFacts: [],
  totalAnswered: 5,
  totalCorrect: 4,
  currentStreak: 2,
  bestStreak: 3,
  highScore: 50,
};
const raw = JSON.stringify(sample);
function mock(initial: string, failKey?: string) {
  const data = new Map([[STORAGE_KEY, initial]]);
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: {
      localStorage: {
        getItem: (key: string) => data.get(key) ?? null,
        setItem: (key: string, value: string) => {
          if (key === failKey) throw new DOMException('full', 'QuotaExceededError');
          data.set(key, value);
        },
        removeItem: (key: string) => data.delete(key),
      },
    },
  });
  return data;
}
test('recognize only the V1 currentStreak omission and preserve raw startup bytes', () => {
  const legacy = JSON.stringify({ ...sample, currentStreak: undefined });
  const data = mock(legacy);
  const state = loadProgressWithStatus(COUNTRIES, day);
  assert.equal(state.status, 'recognized-legacy');
  assert.equal(state.progress.currentStreak, 0);
  assert.equal(data.get(STORAGE_KEY), legacy);
  assert.equal(decodeProgress('', COUNTRIES).status, 'malformed-json');
  assert.equal(decodeProgress('{}', COUNTRIES).status, 'invalid-structure');
});
test('startup, import and undo consistently reject structurally invalid records without writing', () => {
  for (const patch of [
    { learnedIds: 'japan' },
    { weakIds: ['unknown'] },
    { learnedIds: undefined },
    { future: {} },
    { totalAnswered: 1 },
    { bestStreak: 1 },
    { totalCorrect: 1.1 },
    { highScore: 2 ** 53 },
    { highScore: -1 },
    { dailyDate: '2025-02-29' },
    { dailyIds: COUNTRIES.slice(0, 11).map((p) => p.id) },
    { dailyIds: ['japan'], dailyCompletedIds: ['pakistan'] },
  ]) {
    const invalid = { ...sample, ...patch };
    const text = JSON.stringify(invalid);
    const data = mock(text);
    assert.equal(loadProgressWithStatus(COUNTRIES).rawCorruptedValue, text);
    assert.equal(
      parseAndValidateBackup(
        JSON.stringify({ ...buildExportBackupObject(sample), progress: invalid }),
        COUNTRIES,
      ).ok,
      false,
    );
    data.set(RECOVERY_KEY, text);
    assert.equal(undoLastProgressImport(COUNTRIES).ok, false);
    assert.equal(data.get(STORAGE_KEY), text);
  }
  assert.equal(validateProgress({ ...sample, highScore: Infinity }, COUNTRIES).ok, false);
});
for (const version of ['3.0', '4.0', '5.1'])
  test('schema 1 import and undo all fields from ' + version, () => {
    const previous = createInitialProgress(COUNTRIES, day);
    const data = mock(JSON.stringify(previous));
    const file = buildExportBackupObject(sample);
    assert.equal(file.appVersion, '7.50');
    const parsed = parseAndValidateBackup(JSON.stringify({ ...file, appVersion: version }), COUNTRIES);
    assert.ok(parsed.ok);
    assert.ok(applyProgressImportWithRecovery(previous, parsed.payload.progress, COUNTRIES, day).ok);
    assert.deepEqual(JSON.parse(data.get(STORAGE_KEY)!), sample);
    assert.deepEqual(undoLastProgressImport(COUNTRIES, day).progress, previous);
  });
test('failed import keeps original bytes and earlier undo even on main write failure', () => {
  for (const key of [RECOVERY_KEY, STORAGE_KEY]) {
    const data = mock(' ' + raw, key);
    data.set(RECOVERY_KEY, raw);
    assert.equal(
      applyProgressImportWithRecovery(sample, createInitialProgress(COUNTRIES), COUNTRIES).ok,
      false,
    );
    assert.equal(data.get(STORAGE_KEY), ' ' + raw);
    assert.equal(data.get(RECOVERY_KEY), raw);
  }
});
test('fresh replacement requires verified raw archive, recovery and primary writes', () => {
  for (const key of [DAMAGED_KEY, RECOVERY_KEY, STORAGE_KEY]) {
    const data = mock('not json', key);
    assert.equal(
      applyProgressImportWithRecovery(sample, createInitialProgress(COUNTRIES), COUNTRIES).ok,
      false,
    );
    assert.equal(data.get(STORAGE_KEY), 'not json');
  }
});
test('rollover replaces only Daily fields and same-day check retains reference', () => {
  const done = { ...sample, dailyCompletedIds: [sample.dailyIds[0]] };
  assert.equal(applyDailyRollover(done, COUNTRIES, day), done);
  const next = applyDailyRollover(done, COUNTRIES, '2026-04-12');
  assert.deepEqual(next, { ...sample, dailyDate: '2026-04-12', dailyIds: next.dailyIds });
  assert.equal(next.dailyIds.length, 10);
});
