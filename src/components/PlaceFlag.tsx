// V7.34 custom flags: five hidden places have no Unicode flag emoji, so they
// previously showed a parent country's flag. These simple SVG designs follow
// the verified flag descriptions (Wikipedia sovereign-state flag gallery):
// Somaliland green/white/red + Shahada + black star; Northern Cyprus white
// with two red bands + red crescent/star; Abkhazia seven green/white stripes
// + red canton with white hand and seven stars; South Ossetia white/red/
// yellow; Transnistria red/green/red + gold hammer and sickle.
import { CUSTOM_FLAG_IDS, FlagPlace } from '../utils/customFlags';

export { CUSTOM_FLAG_IDS, flagText } from '../utils/customFlags';

function star(cx: number, cy: number, r: number): string {
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? r : r * 0.42;
    const a = (Math.PI / 5) * i - Math.PI / 2;
    pts.push(`${(cx + rad * Math.cos(a)).toFixed(1)},${(cy + rad * Math.sin(a)).toFixed(1)}`);
  }
  return pts.join(' ');
}

function CustomFlagArt({ id }: { id: string }) {
  switch (id) {
    case 'somaliland':
      return (
        <>
          <rect width="60" height="13.4" fill="#007a3d" />
          <rect y="13.4" width="60" height="13.3" fill="#ffffff" />
          <rect y="26.7" width="60" height="13.3" fill="#ce1126" />
          <text x="30" y="10" textAnchor="middle" fontSize="6.5" fill="#ffffff">
            لا إله إلا الله
          </text>
          <polygon points={star(30, 20, 5.5)} fill="#000000" />
        </>
      );
    case 'northern_cyprus':
      return (
        <>
          <rect width="60" height="40" fill="#ffffff" />
          <rect y="4" width="60" height="5" fill="#e30a17" />
          <rect y="31" width="60" height="5" fill="#e30a17" />
          <circle cx="26" cy="20" r="7.5" fill="#e30a17" />
          <circle cx="28.6" cy="20" r="6.2" fill="#ffffff" />
          <polygon points={star(38.5, 20, 4.2)} fill="#e30a17" />
        </>
      );
    case 'abkhazia':
      return (
        <>
          {[0, 1, 2, 3, 4, 5, 6].map((i) => (
            <rect key={i} y={i * (40 / 7)} width="60" height={40 / 7 + 0.2}
              fill={i % 2 === 0 ? '#009b4d' : '#ffffff'} />
          ))}
          <rect width="24" height={40 * (3 / 7)} fill="#d21034" />
          {[0, 1, 2, 3, 4, 5, 6].map((i) => {
            const a = Math.PI * (0.15 + 0.7 * (i / 6));
            return (
              <polygon key={i} fill="#ffffff"
                points={star(12 - 8.5 * Math.cos(a), 8.5 - 4.6 * Math.sin(a), 1.7)} />
            );
          })}
          {/* Open white hand, simplified palm + fingers */}
          <path fill="#ffffff" d="M9.2 15.8v-3.1a.9.9 0 0 1 1.8 0v-2.4a.9.9 0 0 1 1.8 0v2.2a.9.9 0 0 1 1.8 0v2.6a.9.9 0 0 1 1.7.4l.7 2.2c.4 1.4-.6 2.8-2.1 2.8h-3.4c-1.3 0-2.3-1-2.3-2.3v-2.4z" transform="translate(-1.5,-1.2) scale(1.05)" />
        </>
      );
    case 'south_ossetia':
      return (
        <>
          <rect width="60" height="13.4" fill="#ffffff" />
          <rect y="13.4" width="60" height="13.3" fill="#ce1126" />
          <rect y="26.7" width="60" height="13.3" fill="#f9d616" />
        </>
      );
    case 'transnistria':
      return (
        <>
          <rect width="60" height="15" fill="#de2010" />
          <rect y="15" width="60" height="10" fill="#007a3d" />
          <rect y="25" width="60" height="15" fill="#de2010" />
          <text x="8" y="13" textAnchor="middle" fontSize="11" fill="#ffd700">
            ☭
          </text>
        </>
      );
    default:
      return null;
  }
}

export function PlaceFlag({ place }: { place: FlagPlace }) {
  if (!CUSTOM_FLAG_IDS.has(place.id)) return <>{place.flag}</>;
  return (
    <svg
      viewBox="0 0 60 40"
      role="img"
      aria-label={`Flag of ${place.name ?? place.id}`}
      className="inline-block h-[1em] w-[1.5em] shrink-0 rounded-[2px] align-[-0.12em] ring-1 ring-black/25"
    >
      <CustomFlagArt id={place.id} />
    </svg>
  );
}
