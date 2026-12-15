// Feste Regeln für Vorschläge. Keine KI, kein Netz.
import { normName } from './einkauf.js';
import { tageZwischen } from './datum.js';
import { abteilungVon } from './ordnung.js';

export const SPERRE_TAGE = 7;

const FISCH_WOERTER = [
  'fisch', 'lachs', 'thunfisch', 'forelle', 'kabeljau', 'seelachs', 'dorsch', 'hering', 'matjes',
  'makrele', 'sardine', 'sardelle', 'anchovi', 'dorade', 'zander', 'pangasius', 'scholle', 'barsch',
  'garnele', 'shrimp', 'scampi', 'gamba', 'krabbe', 'hummer', 'languste', 'muschel', 'tintenfisch',
  'calamari', 'oktopus', 'meeresfrücht', 'surimi', 'krebs', 'auster', 'kaviar', 'heilbutt', 'steinbutt',
  'seeteufel', 'karpfen', 'tilapia', 'sushi', 'pulpo', 'sepia', 'jakobsmuschel', 'prawn', 'lachsforelle',
  'rotbarsch', 'wolfsbarsch', 'thunfisch', 'stockfisch', 'meeresalge',
];
// Kein Fisch im Sinne der Regel (Würzmittel oder nur der Name klingt so)
const AUSNAHMEN = [
  'fischsauce', 'fischsoße', 'fischsosse', 'lachsschinken', 'muschelnudel',
  'sushi reis', 'sushi-reis', 'sushireis', 'sushi ingwer', 'sushi-ingwer', 'sushiingwer', 'sushi essig', 'sushi-essig', 'sushiessig',
];

/** Fisch laut Zutaten und Tags, ohne die eigene Einstellung am Rezept. */
export function fischErkannt(rezept) {
  if ((rezept.tags ?? []).some((t) => ['fisch', 'meeresfrüchte'].includes(normName(t)))) return true;
  return (rezept.zutaten ?? []).some((z) => {
    let n = normName(z.name);
    for (const a of AUSNAHMEN) n = n.replaceAll(a, '');
    return FISCH_WOERTER.some((w) => n.includes(w));
  });
}

/** Eigene Einstellung am Rezept (fisch = true/false) geht vor, sonst automatisch erkannt. */
export function istFisch(rezept) {
  return typeof rezept.fisch === 'boolean' ? rezept.fisch : fischErkannt(rezept);
}

export function durchschnitt(bewertungen, rezeptId) {
  const b = bewertungen.filter((x) => x.rezept_id === rezeptId);
  if (!b.length) return null;
  return b.reduce((s, x) => s + x.sterne, 0) / b.length;
}

/** Gesperrt, wenn innerhalb von 7 Tagen gegessen oder an einem anderen Abend schon geplant. */
export function gesperrt(rezeptId, datum, gegessen, plan) {
  const nah = (d) => Math.abs(tageZwischen(d, datum)) < SPERRE_TAGE;
  return gegessen.some((g) => g.rezept_id === rezeptId && nah(g.datum))
    || plan.some((p) => p.rezept_id === rezeptId && p.datum !== datum && nah(p.datum));
}

// ── „Mag ich nicht“ ─────────────────────────────────────────

/** Wortstamm eines Eintrags: „Champignons“ → champignon, „Zwiebeln“ → zwiebel, „Tomaten“ → tomat. */
export function magNichtStamm(was) {
  let w = normName(was).replace(/\(.*?\)/g, '').trim();
  for (const e of ['en', 'n', 's', 'e']) if (w.length > 4 && w.endsWith(e)) { w = w.slice(0, -e.length); break; }
  return w;
}

function trifft(text, stamm) {
  if (!stamm) return false;
  // Olivenöl ist für Leute, die keine Oliven mögen, meist kein Problem
  if (!stamm.includes('öl')) text = text.replaceAll('olivenöl', '');
  if (stamm.length >= 4) return text.includes(stamm);
  // kurze Wörter (z. B. „Ei“) nur als eigenes Wort, sonst trifft „ei“ auch Reis
  return text.split(/[^a-zäöüß]+/).some((w) => w === stamm || (w.startsWith(stamm) && w.length <= stamm.length + 2));
}

/**
 * Was an einem Abend nicht auf den Tisch soll: [{person, was}].
 * @param personen Zeilen aus der Tabelle personen ({name, mag_nicht})
 * @param fuer Name, wenn nur diese Person isst; sonst gelten alle
 */
export function abneigungen(personen = [], fuer = null) {
  return personen
    .filter((p) => !fuer || p.name === fuer)
    .flatMap((p) => (p.mag_nicht ?? []).map((was) => ({ person: p.name, was })));
}

// Oberbegriffe: Wer keine Pilze mag, mag auch keine Champignons.
const OBERBEGRIFFE = {
  pilz: ['champignon', 'pfifferling', 'shiitake', 'kräuterseitling', 'austernpilz', 'steinpilz', 'enoki', 'morchel'],
  kohl: ['brokkoli', 'blumenkohl', 'rosenkohl', 'wirsing', 'kohlrabi', 'grünkohl', 'pak choi', 'chinakohl', 'rotkohl', 'weißkohl', 'sauerkraut'],
  nüss: ['walnuss', 'haselnuss', 'cashew', 'mandel', 'erdnuss', 'pistazie', 'pinienkern', 'pekannuss', 'macadamia'],
  nuss: ['walnuss', 'haselnuss', 'cashew', 'mandel', 'erdnuss', 'pistazie', 'pinienkern', 'pekannuss', 'macadamia'],
  scharf: ['chili', 'jalapeño', 'jalapeno', 'cayenne', 'sriracha', 'sambal', 'harissa', 'peperoncin'],
};

/** Welche Einträge ein Rezept trifft (Titel, Zutaten und Tags). */
export function magNichtIn(rezept, eintraege = []) {
  if (!eintraege.length) return [];
  const texte = [normName(rezept.titel), ...(rezept.zutaten ?? []).map((z) => normName(z.name)), ...(rezept.tags ?? []).map(normName)];
  return eintraege.filter((e) => {
    const stamm = magNichtStamm(e.was);
    const woerter = [stamm, ...(OBERBEGRIFFE[stamm] ?? [])];
    return texte.some((t) => woerter.some((w) => trifft(t, w)));
  });
}

/** Kurzer Hinweis für eine Marke: „Becky mag nicht: Knoblauch, Pilze“. */
export function magNichtText(treffer) {
  const nachPerson = new Map();
  for (const t of treffer) nachPerson.set(t.person, [...new Set([...(nachPerson.get(t.person) ?? []), t.was])]);
  return [...nachPerson].map(([wer, was]) => `${wer} mag nicht: ${was.join(', ')}`).join(' · ');
}

/** fischOk: nur an Abenden, an denen jemand allein isst, der Fisch mag. magNicht: abneigungen() für den Abend. */
export function kandidaten({ rezepte, gegessen, plan, datum, ausser = [], fischOk = false, magNicht = [] }) {
  return rezepte.filter((r) => !ausser.includes(r.id) && (fischOk || !istFisch(r))
    && !magNichtIn(r, magNicht).length && !gesperrt(r.id, datum, gegessen, plan));
}

/**
 * Wählt ein Rezept zufällig, gewichtet nach Bewertung (Sterne²; unbewertet zählt wie 3 Sterne).
 * @returns Rezept oder null, wenn nichts passt
 */
export function vorschlag({ rezepte, bewertungen, gegessen, plan, datum, ausser = [], fischOk = false, magNicht = [], zufall = Math.random }) {
  const k = kandidaten({ rezepte, gegessen, plan, datum, ausser, fischOk, magNicht });
  if (!k.length) return null;
  const gewichte = k.map((r) => (durchschnitt(bewertungen, r.id) ?? 3) ** 2);
  let x = zufall() * gewichte.reduce((a, b) => a + b, 0);
  for (let i = 0; i < k.length; i++) {
    x -= gewichte[i];
    if (x < 0) return k[i];
  }
  return k[k.length - 1];
}

// Was schnell schlecht wird: Gerichte damit kommen beim Wochen-Würfeln an den Anfang.
const VERDERBLICH = [
  'hack', 'hähnchen', 'huhn', 'hühner', 'pute', 'geschnetzelt', 'sahne', 'schmand', 'crème fraîche', 'creme fraiche', 'crème fraiche',
  'joghurt', 'quark', 'feta', 'mozzarella', 'burrata', 'ricotta', 'mascarpone', 'frischkäse', 'salat', 'rucola', 'spinat',
  'basilikum', 'petersilie', 'koriander', 'schnittlauch', 'minze', 'dill', 'pilz', 'champignon', 'avocado', 'beeren',
  'lauchzwiebel', 'frühlingszwiebel', 'zucchini', 'brokkoli', 'pak choi', 'sprossen', 'kräuter',
];

/** Wie viele schnell verderbliche Zutaten ein Rezept hat (Dose und Tiefkühl zählen nicht). */
export function verderblich(rezept) {
  return (rezept.zutaten ?? []).filter((z) => {
    const ab = abteilungVon(z.name, z.menge);
    if (ab === 'Tiefkühl' || ab === 'Dosen & Gläser') return false;
    const n = normName(z.name);
    return VERDERBLICH.some((w) => n.includes(w));
  }).length + (istFisch(rezept) ? 2 : 0);
}

/**
 * Würfelt mehrere Abende auf einmal (Regeln wie beim einzelnen Vorschlag:
 * kein Gericht doppelt, nichts aus den letzten 7 Tagen, Fisch nur wo erlaubt).
 * Danach wandern Gerichte mit Verderblichem an den Anfang, solange die Regeln halten.
 * @param tage Daten der Abende, aufsteigend
 * @param fischOkVon (datum) => boolean
 * @param magNichtVon (datum) => abneigungen() für den Abend
 * @returns [{datum, rezept_id}] für die Abende, für die etwas gefunden wurde
 */
export function wocheWuerfeln({ rezepte, bewertungen, gegessen, plan, tage, fischOkVon = () => false, magNichtVon = () => [], zufall = Math.random }) {
  const sortiert = [...tage].sort();
  const andere = plan.filter((p) => p.rezept_id && !sortiert.includes(p.datum));
  const gewaehlt = [];
  for (const datum of sortiert) {
    const r = vorschlag({ rezepte, bewertungen, gegessen, plan: [...andere, ...gewaehlt], datum, fischOk: fischOkVon(datum), magNicht: magNichtVon(datum), zufall });
    if (r) gewaehlt.push({ datum, rezept_id: r.id });
  }
  // Umsortieren: frühester Abend bekommt das verderblichste Gericht, das dort erlaubt ist.
  const nachId = new Map(rezepte.map((r) => [r.id, r]));
  const offen = gewaehlt.map((g) => nachId.get(g.rezept_id)).sort((a, b) => verderblich(b) - verderblich(a));
  const tageMit = gewaehlt.map((g) => g.datum);
  const neu = [];
  for (const datum of tageMit) {
    const i = offen.findIndex((r) => (fischOkVon(datum) || !istFisch(r)) && !magNichtIn(r, magNichtVon(datum)).length && !gesperrt(r.id, datum, gegessen, andere));
    if (i < 0) return gewaehlt; // geht nicht sauber auf: Reihenfolge so lassen
    neu.push({ datum, rezept_id: offen[i].id });
    offen.splice(i, 1);
  }
  return neu;
}
