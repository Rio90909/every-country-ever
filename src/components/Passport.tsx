import { PlaceFlag } from './PlaceFlag';
import { useMemo, useState } from 'react';
import { Place, UserProgress } from '../types/earthquest';
import { dailyMission, explorerLevel, passportBadges, stampPages } from '../utils/passport';

interface PassportProps {
  allPlaces: Place[];
  progress: UserProgress;
  onFocusGlobe: (place: Place) => void;
}

// V7.32 Passport: stamp pages per continent, explorer level, badges and
// today's mission. Derived from saved progress only — nothing new is stored.
export function Passport({ allPlaces, progress, onFocusGlobe }: PassportProps) {
  const pages = useMemo(
    () => stampPages(allPlaces, progress.learnedIds),
    [allPlaces, progress.learnedIds],
  );
  const badges = useMemo(
    () => passportBadges(allPlaces, progress),
    [allPlaces, progress],
  );
  const mission = dailyMission(progress);
  const stamps = pages.reduce((sum, page) => sum + page.stamped, 0);
  const total = pages.reduce((sum, page) => sum + page.total, 0);
  const { current, next, stampsToNext } = explorerLevel(stamps);
  const [openContinent, setOpenContinent] = useState<string>(pages[0]?.continent ?? 'Asia');
  const openPage = pages.find((page) => page.continent === openContinent) ?? pages[0];
  const earnedBadges = badges.filter((badge) => badge.earned).length;

  return (
    <div className="rounded-2xl border border-amber-400/30 bg-amber-400/10 p-4">
      <h3 className="font-display text-lg font-bold text-white">🛂 Virtual Passport</h3>
      <p className="mt-1 text-xs text-slate-300">
        Stamps collected: {stamps}/{total}. Learn a country, get its stamp, fill every
        continent page — hidden countries included.
      </p>

      <div className="mt-3 rounded-xl border border-amber-300/30 bg-slate-950/50 p-3">
        <p className="text-sm font-bold text-amber-100">
          Level {current.level}: {current.title}
        </p>
        <p className="mt-0.5 text-xs text-slate-300">
          {next
            ? `${stampsToNext} more ${stampsToNext === 1 ? 'stamp' : 'stamps'} to Level ${next.level}: ${next.title}`
            : 'Highest level reached — every stamp collected!'}
        </p>
        <div
          className="mt-2 h-2 overflow-hidden rounded-full bg-slate-800"
          role="progressbar"
          aria-valuenow={stamps}
          aria-valuemin={0}
          aria-valuemax={total}
          aria-label="Passport stamps"
        >
          <div
            className="h-full rounded-full bg-amber-400"
            style={{ width: `${total > 0 ? Math.round((stamps / total) * 100) : 0}%` }}
          />
        </div>
      </div>

      <div className="mt-3 rounded-xl border border-sky-400/30 bg-sky-400/10 p-3">
        <p className="text-sm font-bold text-sky-100">☀️ {mission.headline}</p>
        <p className="mt-0.5 text-xs text-slate-300">{mission.detail}</p>
      </div>

      <p className="mt-4 text-xs font-bold text-amber-200">
        Badges: {earnedBadges}/{badges.length} earned
      </p>
      <div className="mt-2 grid grid-cols-2 gap-1.5 sm:grid-cols-3">
        {badges.map((badge) => (
          <div
            key={badge.id}
            className={`rounded-xl border p-2 ${
              badge.earned
                ? 'border-amber-300/50 bg-amber-400/15'
                : 'border-slate-700 bg-slate-950/40 opacity-60'
            }`}
          >
            <p className="text-xs font-bold text-white">
              {badge.icon} {badge.title}
            </p>
            <p className="mt-0.5 text-[11px] leading-snug text-slate-300">{badge.hint}</p>
          </div>
        ))}
      </div>

      <p className="mt-4 text-xs font-bold text-amber-200">Stamp Pages</p>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {pages.map((page) => (
          <button
            key={page.continent}
            type="button"
            onClick={() => setOpenContinent(page.continent)}
            aria-pressed={openPage?.continent === page.continent}
            className={`min-h-[38px] rounded-full border px-3 text-[11px] font-semibold ${
              openPage?.continent === page.continent
                ? 'border-amber-300 bg-amber-400 text-slate-950'
                : 'border-amber-300/30 bg-slate-950/50 text-amber-100'
            }`}
          >
            {page.continent}: {page.stamped}/{page.total}
          </button>
        ))}
      </div>

      {openPage && (
        <div className="mt-3">
          <p className="text-xs text-slate-300">
            {openPage.continent} page — {openPage.stamped} stamped,{' '}
            {openPage.total - openPage.stamped} empty spaces. Tap a stamp to fly there.
          </p>
          <div className="mt-2 grid grid-cols-3 gap-1.5 sm:grid-cols-4">
            {openPage.places.map(({ place, stamped }) => (
              <button
                key={place.id}
                type="button"
                onClick={() => onFocusGlobe(place)}
                aria-label={`${place.name}${stamped ? ', stamped' : ', not stamped yet'}`}
                className={`rounded-xl border p-2 text-center ${
                  stamped
                    ? '-rotate-2 border-amber-300/60 bg-amber-400/15'
                    : 'border-dashed border-slate-700 bg-slate-950/30 opacity-55'
                }`}
              >
                <span className="block text-xl leading-none"><PlaceFlag place={place} /></span>
                <span className="mt-1 block text-[11px] font-semibold leading-tight text-white">
                  {place.name}
                </span>
                <span
                  className={`mt-0.5 block text-[10px] font-bold uppercase tracking-wide ${
                    stamped ? 'text-amber-300' : 'text-slate-500'
                  }`}
                >
                  {stamped ? 'Stamped' : 'Empty'}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
