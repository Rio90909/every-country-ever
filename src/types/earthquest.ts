export type NavTab = 'explore' | 'quiz' | 'hidden' | 'history' | 'learn';

export type Continent =
  | 'Africa'
  | 'Asia'
  | 'Europe'
  | 'North America'
  | 'South America'
  | 'Oceania'
  | 'Antarctica'
  | 'Asia / Europe'
  | 'Europe / Asia';

export type ContinentFilter =
  | 'All'
  | 'Africa'
  | 'Asia'
  | 'Europe'
  | 'North America'
  | 'South America'
  | 'Oceania'
  | 'Antarctica';

export type RecognitionStatus =
  | 'Recognized'
  | 'Partly Recognized'
  | 'Territory'
  | 'Disputed'
  | 'Special Administrative Region'
  | 'Special Continent';

export type Difficulty = 'easy' | 'medium' | 'hard';

export type QuizMode = 'flag' | 'capital' | 'country' | 'shape' | 'spelling' | 'bigger' | 'neighbours' | 'border' | 'flagcolors' | 'mixed';

export interface Place {
  id: string;
  name: string;
  flag: string;
  capital: string;
  continent: Continent;
  language: string;
  currency: string;
  population: string;
  lat: number;
  lng: number;
  status: RecognitionStatus;
  difficulty: Difficulty;
  funFact: string;
  isUnRecognized195?: boolean;
  whyHidden?: string;
  sovereigntyNote?: string;
}

export interface TimelineMilestone {
  year: number;
  label: string;
  title: string;
  fact: string;
  lat: number;
  lng: number;
  focusPlace: string;
}

export interface OldCountry {
  id: string;
  name: string;
  era: string;
  startYear: number;
  endYear: number;
  region: string;
  capital: string;
  fact: string;
  lat: number;
  lng: number;
  symbol: string;
}

export interface ContinentOrigin {
  id: string;
  name: string;
  originLanguage: string;
  rootWord: string;
  meaning: string;
  fact: string;
  lat: number;
  lng: number;
}

export interface QuizQuestion {
  id: string;
  place: Place;
  mode: QuizMode;
  prompt: string;
  options: Place[];
  correctId: string;
  isReview?: boolean;
  /** For 'bigger' questions: the smaller place shown beside the correct larger one.
   *  For 'neighbours': the anchor place. For 'border': the destination. */
  comparePlace?: Place;
  /** Other side of the tested relationship when `place` (the correct answer)
   *  is not the whole fact: neighbours anchor / border start / bigger smaller. */
  relationPlace?: Place;
  /** Stable identity of the exact fact/relation tested, for Review Queue. */
  reviewKey?: string;
  /** One plain sentence reteaching the original missed fact/relation. */
  reteachFact?: string;
}

/** V7.44: the exact fact missed about a weak place, kept across sessions. */
export interface WeakFact {
  key: string;
  placeId: string;
  mode: QuizMode;
  relationId?: string;
  compareId?: string;
  reteachFact: string;
}

export interface UserProgress {
  learnedIds: string[];
  weakIds: string[];
  /** Optional since V7.44; absent in older saves/backups. */
  weakFacts?: WeakFact[];
  highScore: number;
  totalCorrect: number;
  totalAnswered: number;
  currentStreak: number;
  bestStreak: number;
  dailyDate: string;
  dailyIds: string[];
  dailyCompletedIds: string[];
}
