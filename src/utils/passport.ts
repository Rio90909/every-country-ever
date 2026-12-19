import { Place, UserProgress } from '../types/earthquest';

// V7.32 Passport: stamp pages, explorer levels, badges and a daily mission.
// Everything is derived from the existing saved progress — no new storage
// keys, so old backups and progress stay exactly as they were.

export const PASSPORT_CONTINENTS = [
  'Asia',
  'Europe',
  'Africa',
  'North America',
  'South America',
  'Oceania',
  'Antarctica',
] as const;

/** Each place belongs to exactly one stamp page: its first listed continent. */
export function primaryContinent(place: Place): string {
  return place.continent.split('/')[0].trim();
}

export interface StampPage {
  continent: string;
  total: number;
  stamped: number;
  places: { place: Place; stamped: boolean }[];
}

export function stampPages(allPlaces: Place[], learnedIds: string[]): StampPage[] {
  const learned = new Set(learnedIds);
  return PASSPORT_CONTINENTS.map((continent) => {
    const places = allPlaces
      .filter((place) => primaryContinent(place) === continent)
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((place) => ({ place, stamped: learned.has(place.id) }));
    return {
      continent,
      total: places.length,
      stamped: places.filter((entry) => entry.stamped).length,
      places,
    };
  }).filter((page) => page.total > 0);
}

export interface ExplorerLevel {
  level: number;
  title: string;
  stampsNeeded: number;
}

export const EXPLORER_LEVELS: ExplorerLevel[] = [
  { level: 1, title: 'New Explorer', stampsNeeded: 0 },
  { level: 2, title: 'First Steps Traveller', stampsNeeded: 1 },
  { level: 3, title: 'Curious Wanderer', stampsNeeded: 10 },
  { level: 4, title: 'Map Reader', stampsNeeded: 25 },
  { level: 5, title: 'Globe Trotter', stampsNeeded: 50 },
  { level: 6, title: 'World Explorer', stampsNeeded: 100 },
  { level: 7, title: 'Master of Continents', stampsNeeded: 150 },
  { level: 8, title: 'Every Country Ever Legend', stampsNeeded: 209 },
];

export function explorerLevel(stamps: number): {
  current: ExplorerLevel;
  next: ExplorerLevel | null;
  stampsToNext: number;
} {
  let current = EXPLORER_LEVELS[0];
  for (const entry of EXPLORER_LEVELS) {
    if (stamps >= entry.stampsNeeded) current = entry;
  }
  const next = EXPLORER_LEVELS.find((entry) => entry.stampsNeeded > stamps) ?? null;
  return { current, next, stampsToNext: next ? next.stampsNeeded - stamps : 0 };
}

export interface PassportBadge {
  id: string;
  icon: string;
  title: string;
  hint: string;
  earned: boolean;
}

export function passportBadges(allPlaces: Place[], progress: UserProgress): PassportBadge[] {
  const learned = new Set(progress.learnedIds);
  const stamps = allPlaces.filter((place) => learned.has(place.id)).length;
  const hiddenLearned = allPlaces.filter(
    (place) => learned.has(place.id) && place.status !== 'Recognized',
  ).length;
  const pages = stampPages(allPlaces, progress.learnedIds);
  const completePages = pages.filter((page) => page.stamped === page.total && page.total > 0);
  const accuracy =
    progress.totalAnswered > 0 ? progress.totalCorrect / progress.totalAnswered : 0;
  const dailyDone =
    progress.dailyIds.length > 0 &&
    progress.dailyIds.every((id) => progress.dailyCompletedIds.includes(id));

  const stampBadge = (needed: number, icon: string, title: string): PassportBadge => ({
    id: `stamps-${needed}`,
    icon,
    title,
    hint: `Collect ${needed} passport stamps (${Math.min(stamps, needed)}/${needed})`,
    earned: stamps >= needed,
  });

  return [
    stampBadge(1, '🛂', 'First Stamp'),
    stampBadge(10, '🧭', 'Ten Stamps'),
    stampBadge(25, '🗺️', 'Quarter World'),
    stampBadge(50, '🌍', 'Half-Century Explorer'),
    stampBadge(100, '🏆', 'Hundred Stamps'),
    stampBadge(209, '👑', 'Every Country Ever'),
    {
      id: 'continent-complete',
      icon: '🏅',
      title: 'Continent Complete',
      hint:
        completePages.length > 0
          ? `Finished: ${completePages.map((page) => page.continent).join(', ')}`
          : 'Stamp every place on one continent page',
      earned: completePages.length > 0,
    },
    {
      id: 'hidden-hunter',
      icon: '🔎',
      title: 'Hidden Hunter',
      hint: `Learn 5 hidden or partly recognised places (${Math.min(hiddenLearned, 5)}/5)`,
      earned: hiddenLearned >= 5,
    },
    {
      id: 'sharp-mind',
      icon: '🎯',
      title: 'Sharp Mind',
      hint: 'Answer at least 20 quiz questions with 80% correct',
      earned: progress.totalAnswered >= 20 && accuracy >= 0.8,
    },
    {
      id: 'hot-streak',
      icon: '🔥',
      title: 'Hot Streak',
      hint: `Reach a best streak of 10 correct answers (${Math.min(progress.bestStreak, 10)}/10)`,
      earned: progress.bestStreak >= 10,
    },
    {
      id: 'daily-finisher',
      icon: '☀️',
      title: 'Daily Finisher',
      hint: dailyDone
        ? "Today's Daily 10 mission is finished"
        : `Finish today's Daily 10 (${progress.dailyCompletedIds.length}/${progress.dailyIds.length || 10})`,
      earned: dailyDone,
    },
  ];
}

export function dailyMission(progress: UserProgress): {
  headline: string;
  detail: string;
  done: number;
  total: number;
  finished: boolean;
} {
  const total = progress.dailyIds.length || 10;
  const done = progress.dailyIds.filter((id) =>
    progress.dailyCompletedIds.includes(id),
  ).length;
  const finished = total > 0 && done >= total;
  if (finished) {
    return {
      headline: "Today's mission complete!",
      detail:
        progress.weakIds.length > 0
          ? `Bonus: clear ${progress.weakIds.length} weak ${progress.weakIds.length === 1 ? 'country' : 'countries'} in Review Queue.`
          : 'Come back tomorrow for a fresh Daily 10, or keep collecting stamps.',
      done,
      total,
      finished,
    };
  }
  return {
    headline: `Today's mission: finish Daily ${total}`,
    detail: `${done} of ${total} done. Each finished country earns its passport stamp.`,
    done,
    total,
    finished,
  };
}
