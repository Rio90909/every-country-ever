import { PlaceFlag } from './PlaceFlag';
import { useMemo, useState } from 'react';
import { PHRASE_PACKS, phrasePackForLanguage, Phrase, PhrasePack } from '../data/phrasebook';
import { Place } from '../types/earthquest';

// Phrasebook (V7.12): pick a place and learn hello / thank you / goodbye
// and numbers 1-10 in its language, with a listen button for every word.
// If the place's language is not in the phrasebook yet, it says so plainly
// and lets Rio pick any language by hand instead of showing a wrong one.

function speak(phrase: Phrase, pack: PhrasePack, onStatus: (msg:string)=>void) {
  const text = phrase.text.split(' / ')[0];
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) { onStatus(`Sound is not available in this browser. Say: ${phrase.say}`); return; }
  const synth = window.speechSynthesis;
  const run = () => {
    try {
      synth.resume(); // V7.19 cancel can kill first utterance in cloud Chrome
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = pack.speechLang; utterance.rate = 0.8; utterance.volume = 1; utterance.pitch = 1;
      const voices = synth.getVoices();
      const match = voices.find(v=>v.lang.toLowerCase()===pack.speechLang.toLowerCase()) || voices.find(v=>v.lang.toLowerCase().startsWith(pack.speechLang.slice(0,2).toLowerCase()));
      if (match) utterance.voice = match;
      utterance.onstart = () => onStatus(`Playing ${pack.name}: ${text} — Say: ${phrase.say}`);
      utterance.onerror = (event:any) => { if(event?.error!=='canceled' && event?.error!=='interrupted'){ const retry=new SpeechSynthesisUtterance(phrase.say); retry.lang='en-US'; retry.rate=.85; retry.onerror=()=>onStatus(`Voice could not play here. Say: ${phrase.say}`); retry.onstart=()=>onStatus(`Playing Say guide: ${phrase.say}`); try{synth.speak(retry);}catch{onStatus(`Voice could not play here. Say: ${phrase.say}`);} } };
      synth.speak(utterance); window.setTimeout(()=>{if(!synth.speaking&&!synth.pending)onStatus(`Voice could not play here. Say: ${phrase.say}`);},1800); // V7.20 audio fallback if silent
      onStatus(match ? `Playing ${pack.name}: ${text}` : `No ${pack.name} voice installed here; trying default voice. Say: ${phrase.say}`);
    } catch { onStatus(`Voice could not play here. Say: ${phrase.say}`); }
  };
  if (synth.getVoices().length===0) {
    let done=false; const once=()=>{if(!done){done=true;run();}};
    synth.addEventListener?.('voiceschanged', once, {once:true});
    window.setTimeout(once, 350);
  } else run();
}

interface PhrasebookProps {
  allPlaces: Place[];
}

export function Phrasebook({ allPlaces }: PhrasebookProps) {
  const sorted = useMemo(
    () => [...allPlaces].sort((a, b) => a.name.localeCompare(b.name)),
    [allPlaces],
  );
  const [placeId, setPlaceId] = useState('pakistan');
  const [packId, setPackId] = useState<string | null>(null);
  const [speechStatus, setSpeechStatus] = useState('');

  const place = sorted.find((item) => item.id === placeId) ?? sorted[0];
  const placePack = place ? phrasePackForLanguage(place.language) : null;
  const pack = PHRASE_PACKS.find((item) => item.id === packId) ?? placePack;
  const covered = allPlaces.filter((item) => phrasePackForLanguage(item.language)).length;

  const choosePlace = (id: string) => {
    setPlaceId(id);
    setPackId(null);
  };

  const phraseRows: { label: string; phrase: Phrase }[] = pack
    ? [
        { label: 'Hello', phrase: pack.hello },
        { label: 'Thank you', phrase: pack.thanks },
        { label: 'Goodbye', phrase: pack.goodbye },
      ]
    : [];

  return (
    <div className="rounded-2xl border border-emerald-400/30 bg-emerald-400/10 p-4">
      <h3 className="font-display text-lg font-bold text-white">🗣️ Phrasebook</h3>
      <p className="mt-1 text-xs text-slate-300">
        Say hello, thank you and goodbye, and count 1 to 10, in the language of a place.
        Tap 🔊 to hear each word. {PHRASE_PACKS.length} language packs, covering at least one
        listed language for {covered} of {allPlaces.length} places. A pack teaches one language
        only — places where people speak more languages are labelled with the pack language shown,
        and a language with no pack yet is said plainly, never replaced by a wrong one.
      </p>

      <label className="mt-3 block text-[11px] font-bold uppercase tracking-wide text-emerald-300">
        Choose a place
      </label>
      <select
        value={place?.id ?? ''}
        onChange={(event) => choosePlace(event.target.value)}
        className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3 text-sm font-semibold text-white"
      >
        {sorted.map((item) => (
          <option key={item.id} value={item.id}>
            <PlaceFlag place={item} /> {item.name} — {item.language}
          </option>
        ))}
      </select>

      {place && !placePack && !packId && (
        <p className="mt-2 rounded-xl border border-amber-400/40 bg-amber-400/10 p-2.5 text-xs text-amber-100">
          {place.name} speaks {place.language}. That language is not in the phrasebook yet, so
          nothing wrong is shown here. Pick any language below to practise, and this place will
          get its own pack in a later update.
        </p>
      )}
      {place && placePack && !packId && (
        <p className="mt-2 text-xs text-slate-300">
          <PlaceFlag place={place} /> <b className="text-white">{place.name}</b> — language in EarthQuest:{' '}
          {place.language}. Showing the <b className="text-white">{placePack.name}</b> pack
          {place.language.includes(',') ? ' (one of its listed languages — the other listed languages may not have a pack yet)' : ''}.
        </p>
      )}
      {place && packId && pack && pack.id !== placePack?.id && (
        <p className="mt-2 rounded-xl border border-amber-400/40 bg-amber-400/10 p-2.5 text-xs text-amber-100">
          You picked the <b>{pack.name}</b> pack by hand. That is not the listed language of{' '}
          {place.name} ({place.language}){placePack ? <> — its own pack is <b>{placePack.name}</b></> : ' — that language has no pack yet'}.
        </p>
      )}

      <div className="mt-3 flex flex-wrap gap-1.5">
        {PHRASE_PACKS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setPackId(item.id)}
            className={`min-h-[36px] rounded-full border px-2.5 py-1 text-[11px] font-bold ${
              pack?.id === item.id
                ? 'border-emerald-300 bg-emerald-400 text-slate-950'
                : 'border-slate-600 bg-slate-950/60 text-slate-200'
            }`}
          >
            {item.name}
          </button>
        ))}
      </div>

      {pack && (
        <div className="mt-3 rounded-xl border border-slate-700 bg-slate-950/60 p-3">
          <p className="text-sm font-bold text-white">{pack.name} — first words</p>
          <div className="mt-2 grid gap-2">
            {phraseRows.map((row) => (
              <div
                key={row.label}
                className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-900/70 p-2.5"
              >
                <div className="min-w-0">
                  <p className="text-[11px] font-bold uppercase tracking-wide text-emerald-300">
                    {row.label}
                  </p>
                  <p className="text-base font-bold text-white">{row.phrase.text}</p>
                  <p className="text-xs text-slate-300">Say: {row.phrase.say}</p>
                </div>
                <button
                  type="button"
                  onClick={() => speak(row.phrase, pack, setSpeechStatus)}
                  aria-label={`Hear ${row.label} in ${pack.name}`}
                  className="min-h-[44px] shrink-0 rounded-xl bg-emerald-400 px-3 text-sm font-bold text-slate-950"
                >
                  🔊 Hear
                </button>
              </div>
            ))}
          </div>

          <p className="mt-3 text-sm font-bold text-white">Count 1 to 10</p>
          <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-5">
            {pack.numbers.map((number, index) => (
              <button
                key={index}
                type="button"
                onClick={() => speak(number, pack, setSpeechStatus)}
                aria-label={`Hear number ${index + 1} in ${pack.name}`}
                className="min-h-[56px] rounded-xl border border-slate-700 bg-slate-900/70 p-2 text-left"
              >
                <span className="block text-[11px] font-bold text-emerald-300">{index + 1} 🔊</span>
                <span className="block text-sm font-bold text-white">{number.text}</span>
                <span className="block text-[11px] text-slate-300">{number.say}</span>
              </button>
            ))}
          </div>
          {speechStatus && <p role="status" className="mt-2 rounded-lg bg-slate-900 px-2 py-1.5 text-[11px] font-semibold text-emerald-200">{speechStatus}</p>}
          <p className="mt-2 text-[11px] text-slate-400">
            The “Say” guide uses English letters to help you start; tap 🔊 and copy the voice for
            the real sound. Some phones may not have every language voice installed.
          </p>
        </div>
      )}
    </div>
  );
}
