// Feste Regeln für Vorschläge. Keine KI, kein Netz.
import { normName } from './einkauf.js';
import { tageZwischen } from './datum.js';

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

/** fischOk: nur an Abenden, an denen jemand allein isst, der Fisch mag. */
export function kandidaten({ rezepte, gegessen, plan, datum, ausser = [], fischOk = false }) {
  return rezepte.filter((r) => !ausser.includes(r.id) && (fischOk || !istFisch(r)) && !gesperrt(r.id, datum, gegessen, plan));
}

/**
 * Wählt ein Rezept zufällig, gewichtet nach Bewertung (Sterne²; unbewertet zählt wie 3 Sterne).
 * @returns Rezept oder null, wenn nichts passt
 */
export function vorschlag({ rezepte, bewertungen, gegessen, plan, datum, ausser = [], fischOk = false, zufall = Math.random }) {
  const k = kandidaten({ rezepte, gegessen, plan, datum, ausser, fischOk });
  if (!k.length) return null;
  const gewichte = k.map((r) => (durchschnitt(bewertungen, r.id) ?? 3) ** 2);
  let x = zufall() * gewichte.reduce((a, b) => a + b, 0);
  for (let i = 0; i < k.length; i++) {
    x -= gewichte[i];
    if (x < 0) return k[i];
  }
  return k[k.length - 1];
}
