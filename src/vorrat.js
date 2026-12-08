// Vorrat-Logik: Grundvorrat (immer da, bis jemand „leer“ sagt) und Reste (verfallen nach ein paar Tagen).
import { normName } from './einkauf.js';
import { nichtKaufen } from './ordnung.js';
import { tageZwischen } from './datum.js';

/** So lange gelten Reste als da. Danach sind sie verbraucht oder weg. */
export const RESTE_TAGE = 7;

/** Was die meisten Küchen immer im Haus haben. Treffer als ganzes Wort (Plural-Endung erlaubt). */
const GRUND_WOERTER = [
  'salz', 'pfeffer', 'zucker', 'mehl', 'öl', 'olivenöl', 'sonnenblumenöl', 'pflanzenöl', 'rapsöl', 'essig', 'balsamico',
  'senf', 'ketchup', 'sojasauce', 'tomatenmark', 'gewürzpaste für gemüsebrühe', 'gemüsebrühe', 'gekörnte brühe',
  'paprika edelsüß', 'curry', 'muskat', 'zimt', 'oregano', 'kreuzkümmel', 'kümmel', 'chiliflocken', 'lorbeerblatt',
  'lorbeerblätter', 'kurkuma', 'cayenne-pfeffer', 'speisestärke', 'reis', 'basmati-reis', 'zwiebel', 'knoblauch',
  'knoblauchzehe', 'butter', 'eier', 'milch', 'honig', 'backpulver',
];
const GRUND_MUSTER = GRUND_WOERTER.map((w) => new RegExp(`(^|[^a-zäöüß])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(e|n|en|s)?([^a-zäöüß]|$)`));

/** Gehört die Zutat (nach Wort-Regel) zum Grundvorrat? */
export const grundVonSelbst = (name) => GRUND_MUSTER.some((m) => m.test(normName(name)));

/** Ein- und Mehrzahl gleich behandeln: Zwiebel/Zwiebeln, Knoblauchzehe/Knoblauchzehen. */
export const stamm = (name) => {
  const n = normName(name);
  return n.length > 4 ? n.replace(/n$/, '').replace(/e$/, '') : n;
};
const zeileZu = (name, vorrat) => vorrat.find((v) => normName(v.zutat) === normName(name))
  ?? vorrat.find((v) => stamm(v.zutat) === stamm(name));

/** Grundvorrat: eigene Einstellung (basis) geht vor, sonst die Wort-Regel. */
export function istGrund(name, vorrat) {
  const zeile = zeileZu(name, vorrat);
  return typeof zeile?.basis === 'boolean' ? zeile.basis : grundVonSelbst(name);
}

/** Ist ein Rest noch frisch? Ohne Datum gilt er als alt. */
const frisch = (zeile, heute) => !!zeile.seit && tageZwischen(zeile.seit, heute) <= RESTE_TAGE;

/**
 * Vorrat, wie er für Einkauf und Claude zählt:
 * Grundvorrat ist „da“, solange niemand „leer“ gesagt hat. Reste zählen nur, solange sie frisch sind.
 * @returns [{zutat, status}]
 */
export function wirksamerVorrat({ vorrat, rezepte, heute }) {
  const ergebnis = new Map();
  for (const r of rezepte) for (const z of r.zutaten ?? []) {
    const k = normName(z.name);
    if (k && !ergebnis.has(k) && istGrund(z.name, vorrat)) {
      ergebnis.set(k, { zutat: z.name.trim(), status: zeileZu(z.name, vorrat)?.status ?? 'da' });
    }
  }
  for (const v of vorrat) {
    const k = normName(v.zutat);
    if (istGrund(v.zutat, vorrat)) ergebnis.set(k, { zutat: v.zutat, status: v.status });
    else if (v.status === 'da' && frisch(v, heute)) ergebnis.set(k, { zutat: v.zutat, status: 'da' });
  }
  return [...ergebnis.values()];
}

/** Reste, die noch frisch sind: [{zutat, seit, tage}] */
export function reste(vorrat, heute) {
  return vorrat
    .filter((v) => v.status === 'da' && !istGrund(v.zutat, vorrat) && frisch(v, heute))
    .map((v) => ({ ...v, tage: tageZwischen(v.seit, heute) }))
    .sort((a, b) => a.zutat.localeCompare(b.zutat, 'de'));
}

/** Alle Zutaten des Grundvorrats mit Status: [{zutat, status}] */
export function grundvorrat(vorrat, rezepte) {
  // nach Stamm zusammenfassen, die Mehrzahl gewinnt als Anzeigename (länger)
  const namen = new Map();
  const merke = (name) => {
    const k = stamm(name);
    if (k && (!namen.has(k) || name.length > namen.get(k).length)) namen.set(k, name.trim());
  };
  for (const r of rezepte) for (const z of r.zutaten ?? []) merke(z.name);
  for (const v of vorrat) merke(v.zutat);
  return [...namen.values()]
    .filter((name) => istGrund(name, vorrat))
    .map((name) => ({ zutat: name, status: zeileZu(name, vorrat)?.status ?? 'da' }))
    .sort((a, b) => a.zutat.localeCompare(b.zutat, 'de'));
}

/**
 * Was nach dem Kochen übrig sein könnte: eingekauft (abgehakt), für einen schon gekochten Abend
 * der letzten Tage (vorbei oder als gegessen markiert), kein Grundvorrat, und seit dem Abend noch nicht beantwortet.
 * @returns [{key, name, rezept, datum}]
 */
export function vielleichtUebrig({ vorrat, rezepte, wochenplan, einkaufAbgehakt, gegessen = [], heute }) {
  const gekauft = new Set(einkaufAbgehakt.map((a) => a.zutat));
  const fragen = new Map();
  const abende = wochenplan
    .filter((p) => p.rezept_id && tageZwischen(p.datum, heute) <= RESTE_TAGE)
    // erst fragen, wenn gekocht: Abend vorbei oder als gegessen markiert
    .filter((p) => p.datum < heute || gegessen.some((g) => g.datum === p.datum))
    .sort((a, b) => b.datum.localeCompare(a.datum));
  for (const p of abende) {
    const r = rezepte.find((x) => x.id === p.rezept_id);
    for (const z of r?.zutaten ?? []) {
      const key = normName(z.name);
      if (!key || fragen.has(key) || !gekauft.has(key) || nichtKaufen(z.name) || istGrund(z.name, vorrat)) continue;
      const zeile = vorrat.find((v) => normName(v.zutat) === key);
      if (zeile?.seit && zeile.seit >= p.datum) continue; // schon beantwortet
      fragen.set(key, { key, name: z.name.trim(), rezept: r.titel, datum: p.datum });
    }
  }
  return [...fragen.values()];
}
