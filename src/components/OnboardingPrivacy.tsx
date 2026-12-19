/** V7.40 short onboarding + privacy note, shown in Learn.
 *  Plain facts only: progress lives on this device, no account is needed
 *  to learn/play, and a backup file is the user's to share or keep. */
export function OnboardingPrivacy() {
  return (
    <details className="rounded-2xl border border-slate-800/90 bg-[#0A1125] px-3.5 py-1.5">
      <summary className="flex min-h-[44px] cursor-pointer items-center text-sm font-bold text-white">
        How EarthQuest works &amp; your privacy
      </summary>
      <div className="space-y-2 pb-2.5 text-xs leading-relaxed text-slate-300">
        <p>
          <strong className="text-white">Start simple:</strong> do the Daily 10 in Learn, play a
          Quiz, then open Weak (Review Queue) to relearn the exact facts you missed before
          quizzing again.
        </p>
        <p>
          <strong className="text-white">Your progress stays on this device.</strong> Learned and
          weak places, scores and streaks are saved in this browser on your phone. EarthQuest
          does not need an account to learn or play.
        </p>
        <p>
          Use <strong className="text-white">Export Progress</strong> below to save a backup file
          before changing phones. That file is yours — only share it with people you trust.
          Clearing this browser&apos;s site data can remove progress that has no backup.
        </p>
      </div>
    </details>
  );
}
