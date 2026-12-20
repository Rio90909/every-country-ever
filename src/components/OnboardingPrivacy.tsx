/** V7.50 Climate, guide, privacy and honest-data notes, shown in Learn.
 *  Plain facts only: progress lives on this device, no account is needed
 *  to learn/play, and a backup file is the user's to share or keep.
 *  Estimates and snapshots are labelled as what they are — never live. */
const SECTIONS: Array<{ title: string; body: string[] }> = [
  {
    title: 'What EarthQuest is',
    body: [
      'EarthQuest helps you learn every place on Earth: 209 countries, hidden and disputed places, territories and Antarctica. Spin the globe, tap land, search a country, city, landmark, river, mountain, desert or ocean, then learn its flag, capital, language, money, people, culture and story.',
      'A good daily path: do the Daily 10 in Learn, play a Quiz, then open Weak (Review Queue) to relearn the exact facts you missed before quizzing again. Passport stamps, badges and levels grow from the same progress — nothing extra to set up.',
    ],
  },
  {
    title: 'Your privacy',
    body: [
      'Your progress stays on this device. Learned and weak places, scores and streaks are saved in this browser on your phone. EarthQuest does not need an account to learn or play, and learning works offline after the app has loaded once.',
      'Use Export Progress below to save a backup file before changing phones. That file is yours — only share it with people you trust. Clearing this browser\u2019s site data can remove progress that has no backup. Reset App (in Offline & Storage) cleans the app cache and keeps your progress.',
    ],
  },
  {
    title: 'Honest data — please read',
    body: [
      'Borders: some places are disputed or not recognised by every country. EarthQuest shows them so you can learn about them; showing a place or an outline is not a political claim. A few hidden-place outlines are simplified learning outlines, not legal or survey borders.',
      'Leaders and governments are a dated snapshot (checked 19 December 2026), not live news — leaders can change. Population and price-level figures carry their year and source in each place card; where no verified figure exists, EarthQuest says so instead of inventing one.',
      'Temperature colours are real 1991–2020 country climate averages from the World Bank Climate Change Knowledge Portal (CRU data) for 202 of 209 places, averaged over each whole country — not live weather, and a capital can feel different. The 7 places without real data use a labelled latitude estimate. Phrasebook words use standard forms; local pronunciation can vary, and listen buttons depend on the voices on your device.',
      'Flags are drawn inside each place\u2019s own land in Flag Mode. Tiny places get a small enlarged view so you can still see and tap them — that enlarged view is not to the same scale as the globe, and its scale bar tells you the real size.',
    ],
  },
  {
    title: 'Using EarthQuest fairly',
    body: [
      'EarthQuest is for learning and family fun. Quiz and Family Challenge scores are for your own enjoyment on this device. If a fact looks wrong, trust a current official source over this app and treat EarthQuest as a starting point for learning, not an authority for travel, legal or safety decisions.',
    ],
  },
];

export function OnboardingPrivacy() {
  return (
    <details className="rounded-2xl border border-slate-800/90 bg-[#0A1125] px-3.5 py-1.5">
      <summary className="flex min-h-[44px] cursor-pointer items-center text-sm font-bold text-white">
        About EarthQuest, guide &amp; your privacy
      </summary>
      <div className="space-y-3 pb-2.5 text-xs leading-relaxed text-slate-300">
        {SECTIONS.map((section) => (
          <section key={section.title} aria-label={section.title}>
            <h3 className="mb-1 text-[13px] font-bold text-white">{section.title}</h3>
            {section.body.map((paragraph) => (
              <p key={paragraph.slice(0, 32)} className="mb-1.5 last:mb-0">
                {paragraph}
              </p>
            ))}
          </section>
        ))}
      </div>
    </details>
  );
}
