// Vorrat-Logik: Grundvorrat (immer da, bis jemand „leer“ sagt) und Reste (verfallen nach ein paar Tagen).
import { normName } from './einkauf.js';
import { abteilungVon, nichtKaufen } from './ordnung.js';
import { tageZwischen } from './datum.js';

/** So lange gelten Reste als da. Danach sind sie verbraucht oder weg. */
export const RESTE_TAGE = 7;

// ── Grundvorrat ──────────────────────────────────────────
// Feste Sammelbegriffe: Alle Varianten aus den Rezepten zählen als eine Sache.
// „rote Zwiebeln“ sind Zwiebeln, „Knoblauchzehen“ sind Knoblauch, „Basmati-Reis“ ist Reis.

const woerter = (name) => normName(name).split(/[\s,()/;:%.+-]+/).filter(Boolean);
const wort = (...w) => (t) => t.some((x) => w.includes(x));
const anfang = (...w) => (t) => t.some((x) => w.some((v) => x.startsWith(v)));
const enthaelt = (re) => (t, n) => re.test(n);

/** Reihenfolge zählt: Cayenne vor Pfeffer, Olivenöl vor Öl. */
export const GRUNDVORRAT = [
  ['Zwiebeln', anfang('zwiebel')],                       // nicht Frühlingszwiebeln (kein Wortanfang)
  ['Knoblauch', anfang('knoblauch')],
  ['Reis', wort('reis', 'basmati', 'basmatireis', 'jasminreis', 'duftreis', 'sushireis', 'langkornreis', 'risottoreis', 'parboiled')],
  ['Olivenöl', wort('olivenöl')],
  ['Öl', (t) => !t.includes('in') && wort('öl', 'sonnenblumenöl', 'pflanzenöl', 'rapsöl', 'speiseöl')(t)], // nicht „Tomaten, in Öl“
  ['Brühe', enthaelt(/brühe|bouillon/)],                    // Gemüse-, Hühner-, Fleischbrühe, Paste oder Würfel
  ['Cayennepfeffer', anfang('cayenne')],
  ['Paprikapulver', enthaelt(/edelsüß|rosenscharf|paprikapulver|de la vera/)],
  ['Pfeffer', anfang('pfeffer')],
  ['Salz', wort('salz', 'meersalz', 'steinsalz')],
  ['Zucker', wort('zucker', 'rohrzucker')],
  ['Mehl', wort('mehl', 'weizenmehl', 'dinkelmehl')],
  ['Speisestärke', wort('speisestärke', 'stärke', 'maisstärke')],
  ['Milch', wort('milch')],
  ['Butter', wort('butter')],
  ['Eier', wort('ei', 'eier')],
  ['Senf', wort('senf', 'dijonsenf')],
  ['Ketchup', wort('ketchup')],
  ['Sojasauce', wort('sojasauce', 'sojasoße', 'sojasosse')],
  ['Essig', wort('essig', 'weißweinessig', 'weinessig', 'apfelessig', 'rotweinessig')],
  ['Balsamico', anfang('balsamico')],
  ['Honig', wort('honig')],
  ['Backpulver', wort('backpulver')],
  ['Curry', wort('curry', 'currypulver')],
  ['Kreuzkümmel', (t) => t.some((x) => x.startsWith('kreuzkümmel') || x === 'cumin')],
  ['Kümmel', wort('kümmel')],
  ['Muskat', anfang('muskat')],
  ['Zimt', anfang('zimt')],
  ['Kurkuma', anfang('kurkuma')],
  ['Oregano', anfang('oregano')],
  ['Chiliflocken', anfang('chiliflocken')],
  ['Lorbeer', anfang('lorbeer')],
];

// ── Gewürze und lange Haltbares ──────────────────────────
// Werden nie als Rest abgefragt. Ob ihr sie habt, weiß die App erst, wenn ihr sie einmal
// abgehakt habt: bis dahin stehen sie (wenn ein geplantes Rezept sie braucht) auf der Einkaufsliste.

/** Sammelbegriffe aus GRUNDVORRAT, die erst bestätigt werden müssen */
const GEWUERZ_BEGRIFFE = new Set(['Cayennepfeffer', 'Paprikapulver', 'Curry', 'Kreuzkümmel', 'Kümmel', 'Muskat', 'Zimt', 'Kurkuma', 'Oregano', 'Chiliflocken', 'Lorbeer']);
const IMMER_GEWUERZ = ['garam', 'masala', 'kardamom', 'nelke', 'gewürznelke', 'sternanis', 'piment', 'wacholder', 'safran', 'ras el hanout',
  'zaatar', "za'atar", 'sumach', 'sumak', 'bockshornklee', 'schwarzkümmel', 'fenchelsamen', 'senfsaat', 'senfkörner', 'koriandersamen',
  'chilipulver', 'knoblauchpulver', 'knoblauchgranulat', 'zwiebelpulver', 'ingwerpulver', 'vanille', 'kakaopulver', 'majoran',
  'kräuter der provence', 'italienische kräuter', 'fünf-gewürz', 'five spice', 'zitronenpfeffer', 'tandoori',
  // Würzsaucen und Co.: halten monatelang
  'worcester', 'tabasco', 'sriracha', 'fischsauce', 'fischsoße', 'austernsauce', 'austernsoße', 'sambal', 'sesamöl', 'hoisin', 'mirin',
  'reisessig', 'ahornsirup', 'natron'];
const KRAUT = ['thymian', 'rosmarin', 'basilikum', 'petersilie', 'dill', 'schnittlauch', 'salbei', 'estragon', 'liebstöckel', 'koriander', 'ingwer', 'chili', 'minze', 'bohnenkraut'];

/** Gewürz oder Würzsauce, die lange hält (frische Kräuter, Ingwer und Chili nicht) */
export function istGewuerz(name) {
  const n = normName(name);
  if (!n) return false;
  const t = woerter(name);
  if (IMMER_GEWUERZ.some((w) => n.includes(w))) return true;
  if (t.some((x) => x.includes('gewürz'))) return true;                     // Gyrosgewürz, Gewürzmischung
  if (t.some((x) => x.endsWith('pulver') || x === 'gemahlen' || x === 'gemahlener' || x === 'gemahlene')) return true;
  if (t.some((x) => x === 'getrocknet' || x === 'getrocknete' || x === 'getrockneter' || x === 'gerebelt')) return KRAUT.some((k) => n.includes(k));
  return false;
}

/** Gewürz ohne Eintrag im Vorrat: einmal kaufen oder bestätigen */
const mussBestaetigtWerden = (begriff) => GEWUERZ_BEGRIFFE.has(begriff) || !GRUNDVORRAT.some(([b]) => b === begriff);

/** Ein- und Mehrzahl gleich behandeln (für selbst hinzugefügte Zutaten). */
export const stamm = (name) => {
  const n = normName(name);
  return n.length > 4 ? n.replace(/n$/, '').replace(/e$/, '') : n;
};

/** Sammelbegriff nach der festen Liste, ohne eigene Einstellungen. */
export function standardBegriff(name) {
  const n = normName(name);
  const t = woerter(name);
  const fest = GRUNDVORRAT.find(([, passt]) => passt(t, n))?.[0];
  if (fest) return fest;
  return istGewuerz(name) ? name.replace(/\s*\([^)]*\)/g, '').trim() : null;
}

const zeileGenau = (name, vorrat) => vorrat.find((v) => normName(v.zutat) === normName(name));

/**
 * Sammelbegriff im Grundvorrat oder null.
 * Selbst hinzugefügte Zutaten (basis = true) gelten über Ein-/Mehrzahl; basis = false nimmt einen Begriff heraus.
 */
export function grundBegriff(name, vorrat) {
  const eigene = vorrat.find((v) => v.basis === true && !standardBegriff(v.zutat) && stamm(v.zutat) === stamm(name));
  if (eigene) return eigene.zutat;
  const b = standardBegriff(name);
  if (!b || zeileGenau(b, vorrat)?.basis === false) return null;
  return b;
}

export const istGrund = (name, vorrat) => grundBegriff(name, vorrat) != null;

/** Status eines Sammelbegriffs: eigene Zeile, sonst eine alte Zeile einer Variante, sonst „da“ (Gewürze: „unbekannt“). */
export const istLeer = (status) => status === 'leer' || status === 'fast leer';
function statusVon(begriff, vorrat) {
  return zeileGenau(begriff, vorrat)?.status
    ?? vorrat.find((v) => normName(standardBegriff(v.zutat) ?? '') === normName(begriff))?.status
    ?? (mussBestaetigtWerden(begriff) ? 'unbekannt' : 'da');
}

/** Ist ein Rest noch frisch? Ohne Datum gilt er als alt. */
const frisch = (zeile, heute) => !!zeile.seit && tageZwischen(zeile.seit, heute) <= RESTE_TAGE;

/**
 * Vorrat, wie er für Einkauf und Claude zählt:
 * Grundvorrat ist „da“, solange niemand „leer“ gesagt hat. Reste zählen nur, solange sie frisch sind.
 * @returns [{zutat, status}] mit den Namen aus den Rezepten
 */
export function wirksamerVorrat({ vorrat, rezepte, heute }) {
  const ergebnis = new Map();
  for (const r of rezepte) for (const z of r.zutaten ?? []) {
    const k = normName(z.name);
    const b = k && !ergebnis.has(k) ? grundBegriff(z.name, vorrat) : null;
    if (b) ergebnis.set(k, { zutat: z.name.trim(), status: statusVon(b, vorrat) });
  }
  for (const v of vorrat) {
    const k = normName(v.zutat);
    if (!ergebnis.has(k) && !istGrund(v.zutat, vorrat) && v.status === 'da' && frisch(v, heute)) ergebnis.set(k, { zutat: v.zutat, status: 'da', menge: v.menge ?? null });
  }
  return [...ergebnis.values()];
}

/** Grobe Mengen für Reste zum Antippen */
export const REST_MENGEN = ['ein bisschen', 'etwa die Hälfte', 'noch fast alles'];

/** Rest als Text, z. B. „Sahne (etwa die Hälfte)“ */
export const restText = (r) => (r.menge ? `${r.zutat} (${r.menge})` : r.zutat);

/** Reste, die noch frisch sind: [{zutat, seit, tage, menge}] */
export function reste(vorrat, heute) {
  return vorrat
    .filter((v) => v.status === 'da' && v.basis == null && !standardBegriff(v.zutat) && frisch(v, heute))
    .map((v) => ({ ...v, tage: tageZwischen(v.seit, heute) }))
    .sort((a, b) => a.zutat.localeCompare(b.zutat, 'de'));
}

// ── Wie dringend muss ein Rest weg? ──────────────────────
// Nur wirklich Verderbliches drängt (frisches Fleisch, Kräuter, Salat, Pilze …).
// Sahne, Kartoffeln, Käse, Gemüse und alles aus der Tiefkühlung halten noch eine Weile.
const DRINGEND = ['hack', 'hähnchen', 'huhn', 'hühner', 'pute', 'rind', 'schwein', 'kalb', 'lamm', 'fleisch', 'geschnetzelt', 'steak', 'schnitzel',
  'filet', 'lachs', 'fisch', 'garnele', 'salat', 'rucola', 'feldsalat', 'basilikum', 'petersilie', 'koriander', 'schnittlauch', 'minze', 'dill',
  'kräuter', 'pilz', 'champignon', 'pfifferling', 'avocado', 'beere', 'himbeer', 'erdbeer', 'sprossen', 'mozzarella', 'burrata', 'frühlingszwiebel', 'lauchzwiebel'];
const TIEFKUEHL = /\b(tk|tiefkühl\w*|tiefgekühlt\w*|tiefgefroren\w*|gefroren\w*)\b/;

export function restDringend(rest) {
  const n = normName(rest.zutat);
  if (TIEFKUEHL.test(n) || abteilungVon(rest.zutat) === 'Tiefkühl') return false;
  return DRINGEND.some((w) => n.includes(w));
}

/** Grundvorrat, jeder Sammelbegriff einmal: [{zutat, status}] */
export function grundvorrat(vorrat, rezepte) {
  const begriffe = new Map(); // gleiche Begriffe in anderer Schreibweise nur einmal
  const dazu = (b) => { if (b && !begriffe.has(normName(b))) begriffe.set(normName(b), b); };
  for (const v of vorrat) {
    const b = grundBegriff(v.zutat, vorrat);
    if (b && (v.basis === true || normName(v.zutat) === normName(b))) dazu(v.basis === true ? b : v.zutat);
  }
  for (const r of rezepte) for (const z of r.zutaten ?? []) dazu(grundBegriff(z.name, vorrat));
  return [...begriffe.values()]
    .map((b) => ({ zutat: b, status: statusVon(b, vorrat) }))
    .sort((a, b) => a.zutat.localeCompare(b.zutat, 'de'));
}

/**
 * Was nach dem Kochen übrig sein könnte: eingekauft (abgehakt), für einen schon gekochten Abend
 * der letzten Tage (vorbei oder als gegessen markiert), kein Grundvorrat, und seit dem Abend noch nicht beantwortet.
 * @returns [{key, name, rezept, datum}]
 */
export function vielleichtUebrig({ vorrat, rezepte, wochenplan, einkaufAbgehakt, gegessen = [], heute }) {
  // Häkchen gelten pro Abend (früher pro Woche, dann steht der Montag der Woche drin)
  const gekauft = new Set(einkaufAbgehakt.map((a) => `${a.woche}|${a.zutat}`));
  const montag = (d) => { const t = new Date(`${d}T12:00:00`); t.setDate(t.getDate() - ((t.getDay() + 6) % 7)); return t.toISOString().slice(0, 10); };
  const istGekauft = (datum, key) => gekauft.has(`${datum}|${key}`) || gekauft.has(`${montag(datum)}|${key}`);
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
      if (!key || fragen.has(key) || !istGekauft(p.datum, key) || nichtKaufen(z.name) || istGrund(z.name, vorrat)) continue;
      const zeile = vorrat.find((v) => normName(v.zutat) === key);
      if (zeile?.seit && zeile.seit >= p.datum) continue; // schon beantwortet
      fragen.set(key, { key, name: z.name.trim(), menge: z.menge ?? '', rezept: r.titel, datum: p.datum });
    }
  }
  return [...fragen.values()];
}
