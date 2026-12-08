// Austausch mit Claude per Zwischenablage: Text erzeugen und Plan (JSON) einlesen.
import { WOCHENTAGE, kurzDatum, plusTage, wochentagName, tageZwischen } from './datum.js';
import { normName, zahlText } from './einkauf.js';
import { durchschnitt, istFisch } from './regeln.js';
import { GERAETE, GEWOHNHEITEN, HAUSHALT_PERSONEN } from './kueche.js';

const LOG_TAGE = 30;

/** Wer an einem Abend isst: zusammen (kein Fisch) oder eine Person allein. */
function werIsst(eintrag) {
  if (!eintrag?.fuer) return 'zusammen, kein Fisch';
  return `nur ${eintrag.fuer}, ${eintrag.fisch_ok ? 'Fisch erlaubt' : 'kein Fisch'}`;
}

export function exportText({ rezepte, bewertungen, gegessen, vorrat, wochenplan, wochenTage, heute }) {
  const titel = new Map(rezepte.map((r) => [r.id, r.titel]));
  const planVon = (d) => wochenplan.find((p) => p.datum === d);
  const fischTage = wochenTage.filter((d) => planVon(d)?.fisch_ok);
  const z = [];
  z.push(`Hallo Claude, bitte plane unsere Abendessen für die Woche vom ${kurzDatum(wochenTage[0])} bis ${kurzDatum(wochenTage[6])}${wochenTage[6].slice(0, 4)}. Wir sind ${HAUSHALT_PERSONEN} Personen.`);
  z.push('');
  z.push('Regeln:');
  z.push(fischTage.length
    ? '- Fisch und Meeresfrüchte nur an Abenden, bei denen unten „Fisch erlaubt“ steht. Sonst nichts aus dem Meer.'
    : '- Kein Fisch und keine Meeresfrüchte, nichts aus dem Meer.');
  z.push('- Kein Gericht, das wir in den letzten 7 Tagen gegessen haben.');
  z.push('- Gut bewertete Gerichte bevorzugen, Abwechslung bei den Tags.');
  z.push('- Möglichst nutzen, was im Vorrat „da“ oder „fast leer“ ist.');
  z.push('- Ein Abend darf "frei" sein.');
  z.push('- Nur Rezepte aus der Liste unten verwenden, Namen exakt so schreiben.');
  z.push('');
  z.push(`Unsere Küche: ${GERAETE.join(', ')}.`);
  for (const g of GEWOHNHEITEN) z.push(`- ${g}`);
  z.push('');
  z.push('Zusätzlich zum Plan: Schreib pro Abend kurz, was im Thermomix nebenher laufen kann und was parallel passiert. Wenn dir 1–2 neue Gerichte einfallen (gern aus Cookidoo), nenne sie getrennt unter „Ideen“, aber nicht im JSON.');
  z.push('');
  z.push('Wer isst an welchem Abend:');
  for (const d of wochenTage) z.push(`- ${wochentagName(d)} ${kurzDatum(d)}: ${werIsst(planVon(d))}`);
  z.push('');
  z.push('Antworte zum Schluss mit genau diesem JSON (alle 7 Tage):');
  z.push(JSON.stringify({ woche: WOCHENTAGE.map((tag, i) => ({ tag, rezept: i === 6 ? 'frei' : 'Rezeptname' })) }));
  z.push('');

  z.push('Rezepte (Name | Dauer | Geräte | Tags | Bewertung):');
  const erlaubt = rezepte.filter((r) => fischTage.length || !istFisch(r)).sort((a, b) => a.titel.localeCompare(b.titel, 'de'));
  if (!erlaubt.length) z.push('- (noch keine Rezepte)');
  for (const r of erlaubt) {
    const schnitt = durchschnitt(bewertungen, r.id);
    const einzel = bewertungen
      .filter((b) => b.rezept_id === r.id)
      .map((b) => `${b.person}: ${b.sterne}${b.notiz ? ` „${b.notiz.replace(/\s+/g, ' ').trim()}“` : ''}`);
    z.push([
      `- ${r.titel}`,
      r.dauer_min ? `${r.dauer_min} min` : '–',
      r.geraete?.length ? r.geraete.join(', ') : '–',
      [...(r.tags ?? []), ...(istFisch(r) && !(r.tags ?? []).some((t) => normName(t) === 'fisch') ? ['Fisch'] : [])].join(', ') || '–',
      schnitt == null ? 'unbewertet' : `${zahlText(schnitt)} Sterne (${einzel.join('; ')})`,
    ].join(' | '));
  }
  z.push('');

  z.push(`Gegessen (letzte ${LOG_TAGE} Tage):`);
  const log = gegessen
    .filter((g) => { const d = tageZwischen(g.datum, heute); return d >= 0 && d <= LOG_TAGE; })
    .sort((a, b) => b.datum.localeCompare(a.datum));
  if (!log.length) z.push('- nichts eingetragen');
  for (const g of log) z.push(`- ${wochentagName(g.datum).slice(0, 2)} ${kurzDatum(g.datum)}: ${titel.get(g.rezept_id) ?? '(gelöschtes Rezept)'}`);
  z.push('');

  z.push('Vorrat:');
  for (const s of ['da', 'fast leer', 'leer']) {
    const namen = vorrat.filter((v) => v.status === s).map((v) => v.zutat).sort((a, b) => a.localeCompare(b, 'de'));
    z.push(`- ${s}: ${namen.length ? namen.join(', ') : '–'}`);
  }

  const geplant = wochenTage
    .map((d) => [d, wochenplan.find((p) => p.datum === d && p.rezept_id)])
    .filter(([, p]) => p);
  if (geplant.length) {
    z.push('');
    z.push('Schon eingeplant in dieser Woche (darfst du ändern):');
    for (const [d, p] of geplant) z.push(`- ${wochentagName(d)}: ${titel.get(p.rezept_id) ?? '?'}`);
  }
  return z.join('\n');
}

const TAG_KUERZEL = { mo: 0, di: 1, mi: 2, do: 3, fr: 4, sa: 5, so: 6 };
const FREI = ['frei', '', '-', '–', 'nichts', 'auswärts'];

function tagZuIndex(tag) {
  const t = normName(tag);
  const wort = t.match(/^[a-zäöü]+/)?.[0];
  if (!wort) return null;
  const voll = WOCHENTAGE.findIndex((w) => w.toLowerCase() === wort);
  if (voll >= 0) return voll;
  return TAG_KUERZEL[wort] ?? null;
}

/** Holt das JSON auch aus ```json … ``` oder aus Text davor/danach. */
function jsonTeil(text) {
  let t = text.trim();
  const zaun = t.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (zaun) t = zaun[1].trim();
  const a = t.indexOf('{');
  const b = t.lastIndexOf('}');
  if (a >= 0 && b > a) t = t.slice(a, b + 1);
  // typografische Anführungszeichen, die beim Kopieren entstehen können
  return t.replace(/[„“”]/g, '"');
}

const BEISPIEL = '{"woche": [{"tag": "Montag", "rezept": "Spaghetti Bolognese"}, {"tag": "Dienstag", "rezept": "frei"}]}';

/**
 * Liest den Plan von Claude.
 * @returns {{ok: true, eintraege: [{datum, rezept_id}]} | {ok: false, fehler: string[]}}
 */
export function planEinlesen(text, { rezepte, wochenTage, wochenplan = [] }) {
  if (!text || !text.trim()) return { ok: false, fehler: ['Das Feld ist leer. Bitte die Antwort von Claude einfügen.'] };
  let daten;
  try {
    daten = JSON.parse(jsonTeil(text));
  } catch (e) {
    return { ok: false, fehler: [`Das ist kein gültiges JSON (${e.message}).`, `Erwartet wird zum Beispiel: ${BEISPIEL}`] };
  }
  if (!daten || typeof daten !== 'object' || !Array.isArray(daten.woche)) {
    return { ok: false, fehler: ['Im JSON fehlt die Liste "woche".', `Erwartet wird zum Beispiel: ${BEISPIEL}`] };
  }
  if (!daten.woche.length) return { ok: false, fehler: ['Die Liste "woche" ist leer.'] };

  const nachName = new Map(rezepte.map((r) => [normName(r.titel), r]));
  const fehler = [];
  const eintraege = [];
  const gesehen = new Set();

  daten.woche.forEach((e, i) => {
    const nr = `Eintrag ${i + 1}`;
    if (!e || typeof e !== 'object') { fehler.push(`${nr}: ist kein Objekt mit "tag" und "rezept".`); return; }
    const tag = typeof e.tag === 'string' ? e.tag.trim() : '';
    let datum = null;
    if (/^\d{4}-\d{2}-\d{2}$/.test(tag)) {
      if (wochenTage.includes(tag)) datum = tag;
      else { fehler.push(`${nr}: Das Datum ${tag} liegt nicht in der angezeigten Woche.`); return; }
    } else {
      const idx = tagZuIndex(tag);
      if (idx == null) { fehler.push(`${nr}: Unbekannter Tag „${e.tag ?? ''}“. Erlaubt: Montag bis Sonntag oder ein Datum wie ${wochenTage[0]}.`); return; }
      datum = wochenTage[idx];
    }
    if (gesehen.has(datum)) { fehler.push(`${nr}: ${wochentagName(datum)} kommt doppelt vor.`); return; }
    gesehen.add(datum);

    const name = e.rezept == null ? '' : String(e.rezept);
    if (FREI.includes(normName(name))) { eintraege.push({ datum, rezept_id: null }); return; }
    const rezept = nachName.get(normName(name));
    if (!rezept) {
      const aehnlich = rezepte.find((r) => normName(r.titel).includes(normName(name)) || normName(name).includes(normName(r.titel)));
      fehler.push(`${nr} (${wochentagName(datum)}): Rezept „${name}“ gibt es nicht.${aehnlich ? ` Meintest du „${aehnlich.titel}“?` : ''}`);
      return;
    }
    const plan = wochenplan.find((p) => p.datum === datum);
    if (istFisch(rezept) && !plan?.fisch_ok) {
      fehler.push(`${nr} (${wochentagName(datum)}): „${rezept.titel}“ ist Fisch oder Meeresfrüchte. An diesem Abend ${plan?.fuer ? `isst ${plan.fuer} allein ohne Fisch` : 'esst ihr zusammen'}.`);
      return;
    }
    eintraege.push({ datum, rezept_id: rezept.id });
  });

  if (fehler.length) return { ok: false, fehler };
  return { ok: true, eintraege: eintraege.sort((a, b) => a.datum.localeCompare(b.datum)) };
}

export const _intern = { jsonTeil, tagZuIndex, plusTage };
