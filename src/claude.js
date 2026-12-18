// Austausch mit Claude per Zwischenablage: Text erzeugen und Plan (JSON) einlesen.
import { WOCHENTAGE, kurzDatum, plusTage, wochentagName, tageZwischen } from './datum.js';
import { normName, zahlText, zeileZuZutat } from './einkauf.js';
import { abneigungen, durchschnitt, istFisch } from './regeln.js';
import { KUECHEN } from './ordnung.js';
import { grundvorrat, istGrund, istLeer, restDringend, reste, restText } from './vorrat.js';
import { nichtKaufen } from './ordnung.js';
import { GERAETE, GEWOHNHEITEN, HAUSHALT_PERSONEN, KOCH_REGELN } from './kueche.js';

const LOG_TAGE = 30;

/** Markiert Rezepte, die eine KI geschrieben hat („von Claude“ ist der alte Name). */
export const KI_TAG = 'von KI';
export const KI_TAGS = [KI_TAG, 'von Claude'];

/** Die sieben Küchen, eine davon steht immer als erster Tag am Rezept. */
export const KUECHE_TAGS = KUECHEN.map((k) => k.tags[0]);

/** Wer an einem Abend isst: zusammen (kein Fisch) oder eine Person allein. */
function werIsst(eintrag) {
  if (!eintrag?.fuer) return 'zusammen, kein Fisch';
  return `nur ${eintrag.fuer}, ${eintrag.fisch_ok ? 'Fisch erlaubt' : 'kein Fisch'}`;
}

/** So soll Claude neue Rezepte schreiben, damit die App sie übernehmen kann. */
function rezeptRegeln() {
  return [
    'So schreibst du neue Rezepte (die App übernimmt sie direkt):',
    `- Mengen für ${HAUSHALT_PERSONEN} Personen. Jede Zutat mit Menge und Einheit (g, ml, EL, TL oder Stückzahl).`,
    '- Kommt eine Zutat mehrfach vor (z. B. Salz für die Soße und fürs Nudelwasser), schreib den Zweck in Klammern dazu: „Salz (für das Nudelwasser)“, „Wasser (für die Soße)“. So ordnet die App jede Menge dem richtigen Schritt zu.',
    '- Jeder Schritt beginnt mit einer kurzen Überschrift und Zeit, z. B. „Reis im Thermomix (ca. 20 Min.): …“. Zeiten als „12 Min.“ schreiben, daraus macht die App Timer. Mengen musst du im Schritt nicht wiederholen.',
    ...KOCH_REGELN.map((r) => `- ${r}`),
    '- Thermomix-Schritte mit Zeit, Temperatur und Stufe oder mit dem Cookidoo-Programm. Sag im Schritt, was nebenher läuft und was wir parallel in Pfanne oder Ofen machen.',
    '- Ist es ein Cookidoo-Rezept, schreib bei "quelle" „Cookidoo: “ und den Namen. Erfinde keine Links.',
    `- Bei "geraete" nur: ${GERAETE.join(', ')}.`,
    '- "bild" ist freiwillig: Nur wenn du per Websuche ein echtes Foto genau dieses Gerichts findest, den direkten Bildlink (endet auf .jpg, .png oder .webp). Nie einen Link erfinden oder raten, im Zweifel weglassen.',
    `- Bei "tags" immer zuerst genau eine Küche: ${KUECHE_TAGS.join(', ')}. Danach weitere sinnvolle Tags, z. B. schnell, vegetarisch, Ofen, Thermomix, Meal-Prep, Fisch.`,
    '',
  ];
}

/** Eine Zeile pro Rezept: Name | Dauer | Geräte | Tags | Bewertung */
function rezeptZeile(r, bewertungen) {
  const schnitt = durchschnitt(bewertungen, r.id);
  const einzel = bewertungen
    .filter((b) => b.rezept_id === r.id)
    .map((b) => `${b.person}: ${b.sterne}${b.notiz ? ` „${b.notiz.replace(/\s+/g, ' ').trim()}“` : ''}`);
  return [
    `- ${r.titel}`,
    r.dauer_min ? `${r.dauer_min} min` : '–',
    r.geraete?.length ? r.geraete.join(', ') : '–',
    [...(r.tags ?? []), ...(istFisch(r) && !(r.tags ?? []).some((t) => normName(t) === 'fisch') ? ['Fisch'] : [])].join(', ') || '–',
    schnitt == null ? 'unbewertet' : `${zahlText(schnitt)} Sterne (${einzel.join('; ')})`,
  ].join(' | ');
}

/** Zeile „Bitte nicht verwenden …“ aus den Abneigungen, oder null. */
export function magNichtZeile(personen = [], fuer = null) {
  const nachPerson = new Map();
  for (const { person, was } of abneigungen(personen, fuer)) nachPerson.set(person, [...(nachPerson.get(person) ?? []), was]);
  if (!nachPerson.size) return null;
  return `- Bitte nicht verwenden, das mag jemand nicht: ${[...nachPerson].map(([p, w]) => `${w.join(', ')} (${p})`).join('; ')}. Auch nicht versteckt, z. B. als Pulver oder in der Soße.`;
}

/**
 * Text, mit dem Claude neue Rezepte für unsere Sammlung erstellt (ohne Wochenplan).
 * @param fischName Name der Person auf diesem Handy, wenn sie Fisch isst
 */
export function sammelText({ rezepte, bewertungen, personen = [], anzahl = 8, wunsch = '', fischName = null }) {
  const z = [];
  z.push(`Hallo, wir bauen uns eine Rezeptsammlung für unser Abendessen auf. Bitte erstelle uns ${anzahl} neue Rezepte, die es bei uns noch nicht gibt. Wir sind ${HAUSHALT_PERSONEN} Personen.`);
  z.push('');
  z.push('Was wir wollen:');
  z.push('- Alltagstaugliche Abendessen, abwechslungsreich (verschiedene Küchen, mal vegetarisch, mal mit Fleisch), die meisten in 20 bis 40 Minuten.');
  z.push('- Lieber Gerichte, deren frische Zutaten sich auch in anderen Rezepten der Sammlung verwenden lassen, damit beim Einkaufen nichts schlecht wird.');
  z.push(fischName
    ? `- Einer von uns isst nichts aus dem Meer. Ich (${fischName}) esse Fisch: Höchstens 1–2 Fisch-Rezepte für Abende, an denen ich allein esse, mit Tag „Fisch“. Alle anderen ohne Fisch und Meeresfrüchte.`
    : '- Kein Fisch und keine Meeresfrüchte, nichts aus dem Meer.');
  if (magNichtZeile(personen)) z.push(magNichtZeile(personen));
  if (rezepte.length) z.push('- Orientier dich an dem, was wir gut bewertet haben und was in den Notizen steht. Keine Rezepte, die es unten schon gibt.');
  if (wunsch.trim()) z.push(`- Unsere Wünsche: ${wunsch.trim().replace(/\s+/g, ' ')}`);
  z.push('');
  z.push(`Unsere Küche: ${GERAETE.join(', ')}.`);
  for (const g of GEWOHNHEITEN) z.push(`- ${g}`);
  z.push('');
  z.push(...rezeptRegeln());
  z.push('Ablauf:');
  z.push('1. Stell die Rezepte zuerst kurz vor: pro Rezept Name, ein Satz dazu, Dauer, ob Thermomix.');
  z.push('2. Danach das JSON in einem Codeblock. Wenn ich etwas tauschen möchte, gib danach immer das komplette JSON neu aus.');
  z.push('');
  z.push('JSON:');
  z.push(JSON.stringify({ neue_rezepte: [BEISPIEL_NEU] }, null, 1));
  z.push('');
  z.push('Diese Rezepte haben wir schon (Name | Dauer | Geräte | Tags | Bewertung):');
  if (!rezepte.length) z.push('- noch keine, wir fangen gerade an');
  for (const r of [...rezepte].sort((a, b) => a.titel.localeCompare(b.titel, 'de'))) z.push(rezeptZeile(r, bewertungen));
  return z.join('\n');
}

/**
 * Prompt für genau ein Rezept nach Wunsch (Seite „Neues Rezept“).
 * Teil A: feste Vorlage und Schreibregeln. Teil B: der Wunsch.
 * Teil C (nur mit mitKontext): Vorrat und Namen der vorhandenen Rezepte, sonst nichts aus der App.
 */
export function einzelRezeptText({ wunsch, mitKontext = false, rezepte = [], vorrat = [], personen = [], heute }) {
  const z = [];
  z.push(`Du hilfst bei einem Rezept für eine Abendessen-App. Schreibe zuerst kurz einen Vorschlag mit Titel, Dauer, Geräten, Zutatenüberblick und dem Anteil des Thermomix. Stelle höchstens zwei kurze Rückfragen, zum Beispiel zu Belag oder Schärfe. Erst wenn ich den Vorschlag bestätigt habe, gib das Rezept als JSON in einem Codeblock aus. Mengen für ${HAUSHALT_PERSONEN} Personen, jede Zutat mit Menge und Einheit (g, ml, EL, TL oder Stück). Jeder Schritt beginnt mit einer Überschrift und Zeit, zum Beispiel „Teig kneten (ca. 5 Min.): …“. Geräte nur aus ${GERAETE.join(', ')}. Der erste Tag-Eintrag ist eine Küche (${KUECHE_TAGS.join(', ')}). Kein Fisch und keine Meeresfrüchte. Bild und Quelle weglassen, außer ich nenne sie.`);
  z.push('');
  z.push('Regeln für das JSON (die App prüft sie und lehnt das Rezept sonst ab):');
  z.push(`- "geraete" nur aus: ${GERAETE.join(', ')}.`);
  z.push(`- Der erste Eintrag in "tags" ist genau eine dieser Küchen: ${KUECHE_TAGS.join(', ')}. Danach gern weitere Tags wie schnell oder vegetarisch.`);
  z.push('- Zeiten in den Schritten als „12 Min.“ schreiben, daraus macht die App beim Kochen Timer.');
  z.push('- Mengen musst du im Schritt nicht wiederholen.');
  for (const r of KOCH_REGELN) z.push(`- ${r}`);
  z.push('- Kommt eine Zutat mehrfach vor (z. B. Salz für die Soße und fürs Nudelwasser), schreib den Zweck in Klammern dazu: „Salz (für das Nudelwasser)“, „Wasser (für die Soße)“. So ordnet die App jede Menge dem richtigen Schritt zu.');
  z.push('');
  z.push('Format:');
  z.push(JSON.stringify({ neue_rezepte: [{
    titel: '...', portionen: HAUSHALT_PERSONEN, dauer_min: 25, geraete: ['Pfanne'], tags: ['italienisch', 'schnell'],
    quelle: 'optional', bild: 'optional', zutaten: [{ menge: '200 g', name: 'Spaghetti' }], schritte: ['Überschrift (ca. 10 Min.): Text'],
  }] }));
  z.push('');
  if (magNichtZeile(personen)) z.push(magNichtZeile(personen).slice(2));
  z.push(`Mein Wunsch: ${wunsch.trim().replace(/\s+/g, ' ')}`);
  if (mitKontext) {
    const rest = reste(vorrat, heute).map(restText);
    const leer = grundvorrat(vorrat, rezepte).filter((g) => istLeer(g.status)).map((g) => g.zutat);
    z.push('');
    z.push('Damit nichts doppelt wird:');
    z.push(`- Reste im Vorrat, gern verwenden, wenn es passt: ${rest.length ? rest.join(', ') : '–'}`);
    z.push(`- Grundvorrat (Zwiebeln, Knoblauch, Gewürze, Öl, Reis …) haben wir da, gerade leer: ${leer.length ? leer.join(', ') : '–'}`);
    z.push(`- Diese Rezepte haben wir schon, bitte kein gleiches: ${rezepte.length ? [...rezepte].map((r) => r.titel).sort((a, b) => a.localeCompare(b, 'de')).join(', ') : '–'}`);
  }
  return z.join('\n');
}

/** Reste getrennt: was bald weg muss und was noch hält */
function resteZeilen(vorrat, heute) {
  const alle = reste(vorrat, heute);
  const bald = alle.filter(restDringend).map(restText);
  const haelt = alle.filter((r) => !restDringend(r)).map(restText);
  const z = [];
  if (bald.length) z.push(`- Reste, die bald weg müssen (in den nächsten 1 bis 2 Tagen): ${bald.join(', ')}.`);
  if (haelt.length) z.push(`- Noch da und hält eine Weile (Tiefkühl, Sahne, Kartoffeln, Käse …): ${haelt.join(', ')}. Gern mal einbauen, aber kein Muss. Bitte nicht jedes Gericht darum herum bauen.`);
  return z;
}

/** Hauptzutaten eines Rezepts (ohne Grundvorrat und Wasser), für die Abwechslung */
function hauptzutaten(rezept, vorrat) {
  return (rezept.zutaten ?? [])
    .filter((z) => !nichtKaufen(z.name) && !istGrund(z.name, vorrat))
    .slice(0, 5)
    .map((z) => z.name.replace(/\s*\([^)]*\)/g, '').trim());
}

/** Die letzten Abende vor einem Tag, mit Hauptzutaten: „Do: Spinat-Gratin (Spinat, Kartoffeln, Sahne)“ */
function letzteAbende({ rezepte, gegessen, wochenplan, vorrat, abend, anzahl = 3 }) {
  const nachId = new Map(rezepte.map((r) => [r.id, r]));
  const tage = new Map();
  for (const p of wochenplan) if (p.rezept_id && p.datum < abend) tage.set(p.datum, p.rezept_id);
  for (const g of gegessen) if (g.datum < abend) tage.set(g.datum, g.rezept_id);
  return [...tage.entries()]
    .filter(([d]) => tageZwischen(d, abend) <= 4)
    .sort((a, b) => b[0].localeCompare(a[0]))
    .slice(0, anzahl)
    .map(([d, id]) => nachId.get(id) && `${wochentagName(d).slice(0, 2)}: ${nachId.get(id).titel} (${hauptzutaten(nachId.get(id), vorrat).join(', ')})`)
    .filter(Boolean);
}

/**
 * Prompt „Was koche ich heute?“: für jede KI (Claude, ChatGPT …).
 * Schlägt neue Gerichte vor, verbraucht zuerst die Reste, und wird so lange verfeinert,
 * bis eins passt. Erst dann kommt das JSON für die App.
 * @param planHeute Eintrag im Wochenplan für heute (wer isst, Fisch erlaubt?)
 */
export function heuteText({ rezepte, bewertungen, gegessen, vorrat, wochenplan = [], personen: wer = [], heute, tag = null, wunsch = '', planHeute = null }) {
  const z = [];
  // Für welchen Abend (Standard: heute). Reste zählen ab heute, „kürzlich“ rund um den Abend.
  const abend = tag ?? heute;
  const istHeute = abend === heute;
  const wann = istHeute ? 'heute' : `am ${wochentagName(abend)}`;
  const allein = planHeute?.fuer;
  const personen = allein ? 1 : HAUSHALT_PERSONEN;
  const fischOk = !!planHeute?.fisch_ok;
  const leer = grundvorrat(vorrat, rezepte).filter((g) => istLeer(g.status)).map((g) => g.zutat);
  const titel = new Map(rezepte.map((r) => [r.id, r.titel]));
  const kuerzlich = [...new Set([
    ...gegessen.filter((g) => { const d = tageZwischen(g.datum, abend); return d >= 0 && d < 7; }).map((g) => titel.get(g.rezept_id)),
    ...wochenplan.filter((p) => p.rezept_id && Math.abs(tageZwischen(p.datum, abend)) < 7).map((p) => titel.get(p.rezept_id)),
  ].filter(Boolean))];
  const lieblinge = rezepte
    .map((r) => ({ r, s: durchschnitt(bewertungen, r.id) }))
    .filter((x) => x.s != null && x.s >= 4)
    .sort((a, b) => b.s - a.s)
    .slice(0, 8)
    .map((x) => x.r.titel);

  z.push(`Hallo, hilf mir bitte, ein Abendessen für ${istHeute ? `heute (${wochentagName(abend)}, ${kurzDatum(abend)})` : `${wochentagName(abend)}, ${kurzDatum(abend)}`} zu finden. Es essen ${allein ? `nur ich (${allein})` : `${HAUSHALT_PERSONEN} Personen`}.`);
  z.push('');
  z.push('So gehen wir vor:');
  z.push('1. Schlag mir 3 verschiedene Gerichte vor, die es in unserer Sammlung noch nicht gibt (Liste unten). Pro Gericht: Name, ein Satz dazu, Dauer, Geräte, welche Reste es verbraucht (falls welche), was ich noch kaufen müsste und was der Thermomix übernehmen kann.');
  z.push('2. Ich sage dir, was mir gefällt und was nicht. Dann schlägst du neue vor oder passt eins an, so lange, bis ich eins auswähle.');
  z.push(`3. Erst wenn ich sage „das nehmen wir“, gibst du genau dieses eine Rezept als JSON in einem Codeblock aus (Format unten). Mengen für ${personen} ${personen === 1 ? 'Person' : 'Personen'}.`);
  z.push('');
  z.push('Was mir wichtig ist:');
  const vorher = letzteAbende({ rezepte, gegessen, wochenplan, vorrat, abend });
  z.push('- Abwechslung ist uns sehr wichtig. Die 3 Vorschläge sollen sich untereinander deutlich unterscheiden: andere Küche, andere Hauptzutat, andere Beilage, nicht dreimal Soße mit Sahne.');
  if (vorher.length) z.push(`- Die letzten Abende gab es: ${vorher.join('; ')}. Bitte ${wann} etwas ganz anderes, nicht wieder dieselbe Hauptzutat, Beilage oder Soßenart. Reste sind kein Grund, ähnlich weiterzukochen.`);
  const restZ = resteZeilen(vorrat, heute);
  if (restZ.length) z.push(...restZ, '- Höchstens ein Vorschlag darf sich um die Reste drehen, die anderen sind frei.');
  else z.push('- Gerade sind keine Reste da. Lieber Gerichte mit wenigen frischen Zutaten, damit nichts übrig bleibt.');
  z.push(`- Grundvorrat haben wir da (Zwiebeln, Knoblauch, Gewürze, Öl, Reis, Nudeln, Mehl, Butter, Eier …)${leer.length ? `, gerade leer: ${leer.join(', ')}` : ''}.`);
  z.push('- Möglichst wenig zusätzlich einkaufen. Alltagstauglich, eher 20 bis 45 Minuten.');
  z.push(fischOk ? `- Fisch und Meeresfrüchte sind ${wann} erlaubt.` : '- Kein Fisch und keine Meeresfrüchte, nichts aus dem Meer.');
  if (magNichtZeile(wer, allein)) z.push(magNichtZeile(wer, allein));
  if (kuerzlich.length) z.push(`- Nichts, was wir gerade erst hatten oder diese Woche geplant ist: ${kuerzlich.join(', ')}.`);
  if (lieblinge.length) z.push(`- Das mögen wir besonders, als Hinweis auf unseren Geschmack: ${lieblinge.join(', ')}.`);
  if (wunsch.trim()) z.push(`- Worauf ich ${wann} Lust habe: ${wunsch.trim().replace(/\s+/g, ' ')}`);
  z.push('');
  z.push(`Unsere Küche: ${GERAETE.join(', ')}.`);
  for (const g of GEWOHNHEITEN) z.push(`- ${g}`);
  z.push('');
  z.push('Regeln für das JSON (die App prüft sie und lehnt das Rezept sonst ab):');
  z.push(`- "geraete" nur aus: ${GERAETE.join(', ')}.`);
  z.push(`- Der erste Eintrag in "tags" ist genau eine dieser Küchen: ${KUECHE_TAGS.join(', ')}. Danach gern weitere Tags wie schnell oder vegetarisch.`);
  z.push('- Jede Zutat mit Menge und Einheit (g, ml, EL, TL oder Stück).');
  z.push('- Kommt eine Zutat mehrfach vor (z. B. Salz für die Soße und fürs Nudelwasser), schreib den Zweck in Klammern dazu: „Salz (für das Nudelwasser)“, „Wasser (für die Soße)“. So ordnet die App jede Menge dem richtigen Schritt zu.');
  z.push('- Jeder Schritt beginnt mit einer Überschrift und Zeit, z. B. „Gemüse anbraten (ca. 8 Min.): …“. Zeiten als „12 Min.“, daraus macht die App Timer. Mengen musst du im Schritt nicht wiederholen.');
  for (const r of KOCH_REGELN) z.push(`- ${r}`);
  z.push('- "bild" und "quelle" weglassen.');
  z.push('');
  z.push('Format:');
  z.push(JSON.stringify({ neue_rezepte: [{
    titel: '...', portionen: personen, dauer_min: 25, geraete: ['Pfanne'], tags: ['italienisch', 'schnell'],
    zutaten: [{ menge: '200 g', name: 'Spaghetti' }], schritte: ['Überschrift (ca. 10 Min.): Text'],
  }] }));
  z.push('');
  z.push(`Diese Rezepte haben wir schon (bitte nichts davon vorschlagen): ${rezepte.length ? [...rezepte].map((r) => r.titel).sort((a, b) => a.localeCompare(b, 'de')).join(', ') : '–'}`);
  return z.join('\n');
}

/** Wie viel Neues Claude vorschlagen soll */
export const MODI = {
  neu: 'Vor allem neue Gerichte: mindestens 4 Abende mit neuen Rezepten, die übrigen gern mit gut bewerteten aus unserer Liste.',
  mix: 'Eine Mischung: etwa die Hälfte neue Gerichte, die andere Hälfte aus unserer Liste.',
  bekannt: 'Nur Rezepte aus unserer Liste, keine neuen.',
};

const BEISPIEL_NEU = {
  titel: 'Gnocchi-Pfanne mit Spinat',
  portionen: 2,
  dauer_min: 25,
  geraete: ['Pfanne', 'Thermomix'],
  tags: ['italienisch', 'schnell', 'vegetarisch'],
  quelle: 'Cookidoo: Name des Rezepts (nur wenn es eins ist)',
  bild: 'https://… direkter Link auf ein Foto (.jpg/.png/.webp), nur wenn per Websuche gefunden, sonst weglassen',
  zutaten: [{ menge: '500 g', name: 'Gnocchi' }, { menge: '1', name: 'Zwiebel' }],
  schritte: ['Soße im Thermomix (ca. 10 Min.): Zwiebel 3 Sek./Stufe 5 zerkleinern, …', 'Gnocchi braten (ca. 8 Min.): …'],
};

export function exportText({ rezepte, bewertungen, gegessen, vorrat, wochenplan, personen = [], wochenTage, heute, modus = 'neu', wunsch = '' }) {
  const titel = new Map(rezepte.map((r) => [r.id, r.titel]));
  const planVon = (d) => wochenplan.find((p) => p.datum === d);
  const fischTage = wochenTage.filter((d) => planVon(d)?.fisch_ok);
  const nurBekannt = modus === 'bekannt';
  const z = [];
  z.push(`Hallo, du planst unser Abendessen. Bitte schlag uns Gerichte für die Woche vom ${kurzDatum(wochenTage[0])} bis ${kurzDatum(wochenTage[6])}${wochenTage[6].slice(0, 4)} vor. Wir sind ${HAUSHALT_PERSONEN} Personen.`);
  z.push('');
  z.push('Was wir wollen:');
  z.push(`- ${MODI[modus] ?? MODI.neu}`);
  if (!nurBekannt) z.push('- Neue Gerichte sollen zu uns passen: Schau dir an, was wir gut bewertet haben und was in den Notizen steht. Abwechslung bei Küche und Zutaten.');
  z.push(fischTage.length
    ? '- Fisch und Meeresfrüchte nur an Abenden, bei denen unten „Fisch erlaubt“ steht. Sonst nichts aus dem Meer, auch keine Fischsoße als Hauptzutat.'
    : '- Kein Fisch und keine Meeresfrüchte, nichts aus dem Meer.');
  if (magNichtZeile(personen)) z.push(`${magNichtZeile(personen)} Isst an einem Abend nur eine Person, gilt nur ihre Liste.`);
  z.push('- Die Woche soll aufeinander abgestimmt sein: abwechslungsreich, aber so, dass wir beim Einkaufen alles verbrauchen. Verderbliches (frische Kräuter, Sahne, Joghurt, Feta, Salat, offenes Gemüse, Hackfleisch) in mehreren Gerichten derselben Woche aufbrauchen und auf übliche Packungsgrößen achten.');
  z.push('- Gerichte mit schnell verderblichen Zutaten an den Anfang der Woche, Haltbares (Nudeln, Reis, Dosen, Tiefkühl) eher ans Ende.');
  z.push('- Kein Gericht, das wir in den letzten 7 Tagen gegessen haben.');
  z.push('- Viel Abwechslung von Abend zu Abend: zwei Abende hintereinander nicht dieselbe Hauptzutat, Beilage (z. B. zweimal Kartoffeln) oder Soßenart (z. B. zweimal Sahne).');
  z.push('- Reste, die bald weg müssen, früh in der Woche verbrauchen. Was noch hält (Tiefkühl, Sahne, Kartoffeln), darf warten. Den Grundvorrat (Zwiebeln, Knoblauch, Gewürze, Öl, Reis …) haben wir immer da.');
  z.push('- Ein Abend darf "frei" sein.');
  if (wunsch.trim()) z.push(`- Unsere Wünsche für diese Woche: ${wunsch.trim().replace(/\s+/g, ' ')}`);
  z.push('');
  z.push(`Unsere Küche: ${GERAETE.join(', ')}.`);
  for (const g of GEWOHNHEITEN) z.push(`- ${g}`);
  z.push('');
  z.push('Wer isst an welchem Abend:');
  for (const d of wochenTage) z.push(`- ${wochentagName(d)} ${kurzDatum(d)}: ${werIsst(planVon(d))}`);
  z.push('');
  if (!nurBekannt) {
    z.push(...rezeptRegeln());
  }
  z.push('Ablauf:');
  z.push('1. Stell die Woche zuerst kurz vor: pro Abend das Gericht, ein Satz warum es passt, Dauer und was der Thermomix übernimmt. Sag danach in zwei, drei Sätzen, welche Zutaten sich die Gerichte teilen, damit nichts übrig bleibt.');
  z.push('2. Danach das JSON in einem Codeblock. Wenn ich etwas ändern möchte, gib danach immer das komplette JSON neu aus.');
  z.push('');
  z.push(nurBekannt
    ? 'JSON (alle 7 Tage, "rezept" ist ein Name aus unserer Liste oder "frei"):'
    : 'JSON (alle 7 Tage; "rezept" ist ein Name aus unserer Liste, ein Titel aus "neue_rezepte" oder "frei"):');
  z.push(JSON.stringify(nurBekannt
    ? { woche: WOCHENTAGE.map((tag, i) => ({ tag, rezept: i === 6 ? 'frei' : 'Rezeptname' })) }
    : { woche: WOCHENTAGE.map((tag, i) => ({ tag, rezept: i === 0 ? BEISPIEL_NEU.titel : i === 6 ? 'frei' : 'Rezeptname' })), neue_rezepte: [BEISPIEL_NEU] }, null, 1));
  z.push('');

  z.push('Unsere Rezepte (Name | Dauer | Geräte | Tags | Bewertung):');
  const erlaubt = rezepte.filter((r) => fischTage.length || !istFisch(r)).sort((a, b) => a.titel.localeCompare(b.titel, 'de'));
  if (!erlaubt.length) z.push('- (noch keine Rezepte)');
  for (const r of erlaubt) z.push(rezeptZeile(r, bewertungen));
  z.push('');

  z.push(`Gegessen (letzte ${LOG_TAGE} Tage):`);
  const log = gegessen
    .filter((g) => { const d = tageZwischen(g.datum, heute); return d >= 0 && d <= LOG_TAGE; })
    .sort((a, b) => b.datum.localeCompare(a.datum));
  if (!log.length) z.push('- nichts eingetragen');
  for (const g of log) z.push(`- ${wochentagName(g.datum).slice(0, 2)} ${kurzDatum(g.datum)}: ${titel.get(g.rezept_id) ?? '(gelöschtes Rezept)'}`);
  z.push('');

  z.push('Vorrat:');
  const leer = grundvorrat(vorrat, rezepte).filter((g) => istLeer(g.status)).map((g) => g.zutat);
  const restZ = resteZeilen(vorrat, heute);
  z.push(...(restZ.length ? restZ : ['- Reste: –']));
  z.push(`- Grundvorrat gerade leer: ${leer.length ? leer.join(', ') : '–'}`);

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
const text120 = (x, max = 120) => (typeof x === 'string' || typeof x === 'number' ? String(x).trim().slice(0, max) : '');

/** Ein neues Rezept aus Claudes JSON prüfen und in unser Format bringen. */
/** Nur direkte https-Bildlinks; alles andere wird ignoriert. Lädt das Bild nicht, blendet die App es aus. */
function bildLink(wert) {
  const t = typeof wert === 'string' ? wert.trim() : '';
  if (!/^https:\/\/[^\s"'<>]+$/i.test(t) || t.length > 1000) return null;
  return /\.(jpe?g|png|webp|avif)(\?|$)/i.test(t) || /\/image\//i.test(t) ? t : null;
}

function neuesRezept(e, nr) {
  if (!e || typeof e !== 'object') return { fehler: `${nr}: ist kein Objekt.` };
  const titel = text120(e.titel ?? e.name);
  if (!titel) return { fehler: `${nr}: "titel" fehlt.` };
  let zutaten = e.zutaten;
  if (!Array.isArray(zutaten)) return { fehler: `${nr} („${titel}“): "zutaten" muss eine Liste sein.` };
  zutaten = zutaten.slice(0, 80).map((z) => {
    if (typeof z === 'string') return zeileZuZutat(z);
    if (!z || typeof z !== 'object') return null;
    const name = text120(z.name);
    return name ? { menge: text120(z.menge, 40), name } : null;
  }).filter(Boolean);
  if (!zutaten.length) return { fehler: `${nr} („${titel}“): keine Zutaten.` };
  let schritte = e.schritte;
  if (typeof schritte === 'string') schritte = schritte.split('\n');
  if (!Array.isArray(schritte)) return { fehler: `${nr} („${titel}“): "schritte" muss eine Liste sein.` };
  schritte = schritte.slice(0, 40).map((x) => text120(x, 1500).replace(/^\d+[.)]\s*/, '')).filter(Boolean);
  if (!schritte.length) return { fehler: `${nr} („${titel}“): keine Schritte.` };
  const name = `${nr} („${titel}“)`;
  if (e.geraete != null && !Array.isArray(e.geraete)) return { fehler: `${name}: "geraete" muss eine Liste sein.` };
  const fremd = (e.geraete ?? []).filter((x) => !GERAETE.some((g) => normName(g) === normName(x)));
  if (fremd.length) return { fehler: `${name}: Gerät ${fremd.map((x) => `„${x}“`).join(', ')} gibt es nicht. Erlaubt: ${GERAETE.join(', ')}.` };
  const geraete = GERAETE.filter((g) => (e.geraete ?? []).some((x) => normName(x) === normName(g)));
  const ersterTag = Array.isArray(e.tags) ? text120(e.tags[0], 40) : '';
  const kueche = KUECHE_TAGS.find((k) => normName(k) === normName(ersterTag));
  if (!kueche) return { fehler: `${name}: Der erste Tag muss die Küche sein (${KUECHE_TAGS.join(', ')}), ${ersterTag ? `nicht „${ersterTag}“` : 'es gibt aber keine Tags'}.` };
  const tags = [...new Map([kueche, ...e.tags.slice(1).filter((t) => !KI_TAGS.includes(t)), KI_TAG]
    .map((t) => text120(t, 40)).filter(Boolean).map((t) => [normName(t), t])).values()].slice(0, 12);
  const dauer = parseInt(e.dauer_min, 10);
  const portionen = parseInt(e.portionen, 10);
  return {
    rezept: {
      titel,
      portionen: portionen >= 1 && portionen <= 24 ? portionen : HAUSHALT_PERSONEN,
      dauer_min: dauer >= 0 && dauer <= 1440 ? dauer : null,
      geraete,
      tags,
      quelle: text120(e.quelle, 500) || null,
      bild: bildLink(e.bild),
      zutaten,
      schritte,
    },
  };
}

/**
 * Liest den Plan von Claude, samt neuer Rezepte.
 * @returns {{ok: true, eintraege: [{datum, rezept_id}], neueRezepte: Array} | {ok: false, fehler: string[]}}
 */
export function planEinlesen(text, { rezepte, wochenTage, wochenplan = [], neueId = () => crypto.randomUUID() }) {
  if (!text || !text.trim()) return { ok: false, fehler: ['Das Feld ist leer. Bitte die Antwort von Claude einfügen.'] };
  let daten;
  try {
    daten = JSON.parse(jsonTeil(text));
  } catch (e) {
    return { ok: false, fehler: [`Das ist kein gültiges JSON (${e.message}).`, `Erwartet wird zum Beispiel: ${BEISPIEL}`] };
  }
  if (daten && typeof daten === 'object' && daten.woche == null && daten.neue_rezepte == null && Array.isArray(daten.bilder)) {
    return bilderEinlesen(daten.bilder, rezepte);
  }
  const nurRezepte = daten && typeof daten === 'object' && daten.woche == null && Array.isArray(daten.neue_rezepte);
  if (nurRezepte) daten.woche = [];
  if (!daten || typeof daten !== 'object' || !Array.isArray(daten.woche)) {
    return { ok: false, fehler: ['Im JSON fehlt die Liste "woche" (oder "neue_rezepte").', `Erwartet wird zum Beispiel: ${BEISPIEL}`] };
  }
  if (!daten.woche.length && !nurRezepte) return { ok: false, fehler: ['Die Liste "woche" ist leer.'] };

  const fehler = [];
  const nachName = new Map(rezepte.map((r) => [normName(r.titel), r]));
  const neueRezepte = [];
  const schonDa = [];
  const bilder = [];
  if (daten.neue_rezepte != null && !Array.isArray(daten.neue_rezepte)) fehler.push('"neue_rezepte" muss eine Liste sein.');
  (Array.isArray(daten.neue_rezepte) ? daten.neue_rezepte : []).slice(0, 14).forEach((e, i) => {
    const vorhanden = nachName.get(normName(text120(e?.titel ?? e?.name)));
    if (vorhanden && !neueRezepte.includes(vorhanden)) { // gibt es schon: das bestehende nehmen, höchstens das Bild übernehmen
      schonDa.push(vorhanden.titel);
      const bild = bildLink(e.bild);
      if (bild && !vorhanden.bild) bilder.push({ id: vorhanden.id, titel: vorhanden.titel, bild });
      return;
    }
    const { rezept, fehler: f } = neuesRezept(e, `Neues Rezept ${i + 1}`);
    if (f) { fehler.push(f); return; }
    const key = normName(rezept.titel);
    if (nachName.has(key)) { fehler.push(`Neues Rezept ${i + 1}: „${rezept.titel}“ kommt doppelt vor.`); return; }
    const neu = { id: neueId(), ...rezept };
    nachName.set(key, neu);
    neueRezepte.push(neu);
  });

  const alle = [...rezepte, ...neueRezepte];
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
      const aehnlich = alle.find((r) => normName(r.titel).includes(normName(name)) || normName(name).includes(normName(r.titel)));
      fehler.push(`${nr} (${wochentagName(datum)}): Rezept „${name}“ gibt es nicht und steht auch nicht unter "neue_rezepte".${aehnlich ? ` Meintest du „${aehnlich.titel}“?` : ''}`);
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
  if (nurRezepte && !neueRezepte.length && bilder.length) return { ok: true, eintraege: [], neueRezepte: [], bilder, unbekannt: [], eigenesFoto: [] };
  if (nurRezepte && !neueRezepte.length) {
    return { ok: false, fehler: [schonDa.length ? `Diese Rezepte gibt es schon: ${schonDa.join(', ')}.` : 'In "neue_rezepte" steht kein Rezept.'] };
  }
  return { ok: true, eintraege: eintraege.sort((a, b) => a.datum.localeCompare(b.datum)), neueRezepte, schonDa, bilder };
}

/**
 * Bilder für vorhandene Rezepte: {"bilder": [{"titel": "…", "bild": "https://….jpg"}]}
 * Eigene Fotos werden nie überschrieben.
 */
function bilderEinlesen(liste, rezepte) {
  const nachName = new Map(rezepte.map((r) => [normName(r.titel), r]));
  const bilder = [];
  const unbekannt = [];
  const eigenesFoto = [];
  const fehler = [];
  liste.slice(0, 100).forEach((e, i) => {
    const titel = text120(e?.titel ?? e?.rezept ?? e?.name);
    if (!titel) { fehler.push(`Bild ${i + 1}: "titel" fehlt.`); return; }
    const bild = bildLink(e.bild);
    if (!bild) return; // kein brauchbarer Link: einfach weglassen
    let r = nachName.get(normName(titel));
    if (!r) {
      const aehnlich = rezepte.filter((x) => normName(x.titel).includes(normName(titel)) || normName(titel).includes(normName(x.titel)));
      if (aehnlich.length === 1) [r] = aehnlich;
    }
    if (!r) { unbekannt.push(titel); return; }
    if ((r.bild ?? '').startsWith('data:')) { eigenesFoto.push(r.titel); return; }
    if (!bilder.some((b) => b.id === r.id)) bilder.push({ id: r.id, titel: r.titel, bild, vorher: r.bild ?? null });
  });
  if (fehler.length) return { ok: false, fehler };
  if (!bilder.length) {
    return { ok: false, fehler: [
      'Kein brauchbarer Bildlink gefunden. Es zählen nur direkte Links auf Bilder (https, endet auf .jpg, .png oder .webp).',
      unbekannt.length ? `Diese Rezepte gibt es nicht: ${unbekannt.join(', ')}.` : null,
    ].filter(Boolean) };
  }
  return { ok: true, eintraege: [], neueRezepte: [], bilder, unbekannt, eigenesFoto };
}

export const _intern = { jsonTeil, tagZuIndex, plusTage };

// ── Ein vorhandenes Rezept von der KI ändern lassen ─────────

/** Rezept so, wie es die KI sehen soll (ohne interne Felder). */
function rezeptFuerKi(r) {
  return {
    titel: r.titel,
    portionen: r.portionen ?? HAUSHALT_PERSONEN,
    dauer_min: r.dauer_min ?? null,
    geraete: r.geraete ?? [],
    tags: (r.tags ?? []).filter((t) => !KI_TAGS.includes(t)),
    zutaten: (r.zutaten ?? []).map((z) => ({ menge: z.menge ?? '', name: z.name })),
    schritte: r.schritte ?? [],
  };
}

/** Prompt: dieses eine Rezept nach Wunsch ändern, Antwort als komplettes JSON. */
export function umschreibText(rezept, wunsch) {
  const z = [];
  z.push('Du hilfst, ein Rezept in unserer Abendessen-App zu ändern. Unten steht das Rezept als JSON.');
  z.push('');
  z.push(`Meine Änderung: ${wunsch.trim().replace(/\s+/g, ' ')}`);
  z.push('');
  z.push('So gehst du vor:');
  z.push('- Ändere nur, was dafür nötig ist: Zutaten, Mengen, Schritte, Dauer, Geräte. Alles andere bleibt gleich, auch der Titel, außer er passt nicht mehr.');
  z.push('- Sag mir zuerst in zwei, drei Sätzen, was du änderst. Gib danach das komplette geänderte Rezept als JSON in einem Codeblock aus.');
  z.push('- Wenn ich noch etwas ändern möchte, gib danach wieder das komplette JSON aus.');
  z.push('');
  z.push('Regeln für das JSON (die App prüft sie und lehnt das Rezept sonst ab):');
  z.push(`- "geraete" nur aus: ${GERAETE.join(', ')}.`);
  z.push(`- Der erste Eintrag in "tags" ist genau eine dieser Küchen: ${KUECHE_TAGS.join(', ')}.`);
  z.push('- Jede Zutat mit Menge und Einheit (g, ml, EL, TL oder Stück).');
  z.push('- Kommt eine Zutat mehrfach vor (z. B. Salz für die Soße und fürs Nudelwasser), schreib den Zweck in Klammern dazu: „Salz (für das Nudelwasser)“, „Wasser (für die Soße)“. So ordnet die App jede Menge dem richtigen Schritt zu.');
  z.push('- Jeder Schritt beginnt mit einer Überschrift und Zeit, z. B. „Nudeln kochen (ca. 10 Min.): …“. Zeiten als „12 Min.“, daraus macht die App Timer. Mengen musst du im Schritt nicht wiederholen.');
  z.push('- Für alles, was du änderst oder neu schreibst, gilt außerdem (den Rest nur anfassen, wenn ich es sage):');
  for (const r of KOCH_REGELN) z.push(`  - ${r}`);
  z.push('');
  z.push('Unser Rezept:');
  z.push(JSON.stringify({ rezept: rezeptFuerKi(rezept) }, null, 1));
  return z.join('\n');
}

/**
 * Liest die geänderte Fassung. Nimmt {"rezept": {…}}, {"neue_rezepte": [{…}]} oder das Rezept direkt.
 * Bild, Fisch-Einstellung und eigene Felder bleiben, nur der Inhalt wird ersetzt.
 * @returns {{ok: true, aenderung: object, unterschiede: string[]} | {ok: false, fehler: string[]}}
 */
export function umschreibenEinlesen(text, alt) {
  if (!text || !text.trim()) return { ok: false, fehler: ['Das Feld ist leer. Bitte die Antwort der KI einfügen.'] };
  let daten;
  try {
    daten = JSON.parse(jsonTeil(text));
  } catch (e) {
    return { ok: false, fehler: [`Das ist kein gültiges JSON (${e.message}).`] };
  }
  const roh = daten?.rezept ?? (Array.isArray(daten?.neue_rezepte) ? daten.neue_rezepte[0] : null) ?? (daten?.titel ? daten : null);
  if (!roh) return { ok: false, fehler: ['Im JSON steht kein Rezept. Erwartet wird {"rezept": {…}}.'] };
  const { rezept, fehler } = neuesRezept(roh, 'Rezept');
  if (fehler) return { ok: false, fehler: [fehler] };
  const vonKi = (alt.tags ?? []).find((t) => KI_TAGS.includes(t));
  const aenderung = {
    id: alt.id,
    titel: rezept.titel,
    portionen: rezept.portionen,
    dauer_min: rezept.dauer_min,
    geraete: rezept.geraete,
    tags: rezept.tags.filter((t) => !KI_TAGS.includes(t)).concat(vonKi ? [vonKi] : []),
    zutaten: rezept.zutaten,
    schritte: rezept.schritte,
    quelle: rezept.quelle ?? alt.quelle ?? null,
  };
  return { ok: true, aenderung, unterschiede: unterschiede(alt, aenderung) };
}

/** Kurz in Worten, was sich ändert. */
function unterschiede(alt, neu) {
  const u = [];
  if (alt.titel !== neu.titel) u.push(`Titel: „${alt.titel}“ → „${neu.titel}“`);
  if ((alt.dauer_min ?? null) !== neu.dauer_min) u.push(`Dauer: ${alt.dauer_min ?? '–'} → ${neu.dauer_min ?? '–'} min`);
  if ((alt.portionen ?? HAUSHALT_PERSONEN) !== neu.portionen) u.push(`Personen: ${alt.portionen ?? HAUSHALT_PERSONEN} → ${neu.portionen}`);
  const g = (x) => (x ?? []).join(', ') || '–';
  if (g(alt.geraete) !== g(neu.geraete)) u.push(`Geräte: ${g(alt.geraete)} → ${g(neu.geraete)}`);
  const zText = (z) => `${z.menge ? `${z.menge} ` : ''}${z.name}`;
  const altZ = new Map((alt.zutaten ?? []).map((z) => [normName(z.name), z]));
  const neuZ = new Map(neu.zutaten.map((z) => [normName(z.name), z]));
  const weg = [...altZ.keys()].filter((k) => !neuZ.has(k)).map((k) => altZ.get(k).name);
  const dazu = [...neuZ.keys()].filter((k) => !altZ.has(k)).map((k) => zText(neuZ.get(k)));
  const menge = [...neuZ.keys()].filter((k) => altZ.has(k) && (altZ.get(k).menge ?? '') !== (neuZ.get(k).menge ?? '')).map((k) => `${neuZ.get(k).name} ${altZ.get(k).menge || '–'} → ${neuZ.get(k).menge || '–'}`);
  if (dazu.length) u.push(`Neue Zutaten: ${dazu.join(', ')}`);
  if (weg.length) u.push(`Fällt weg: ${weg.join(', ')}`);
  if (menge.length) u.push(`Andere Menge: ${menge.join(', ')}`);
  const altS = alt.schritte ?? [];
  const geaendert = neu.schritte.filter((x, i) => x !== altS[i]).length + Math.max(0, altS.length - neu.schritte.length);
  if (geaendert) u.push(`Schritte: ${geaendert} von ${neu.schritte.length} geändert${altS.length !== neu.schritte.length ? ` (vorher ${altS.length})` : ''}`);
  const t = (x) => (x ?? []).filter((y) => !KI_TAGS.includes(y)).join(', ');
  if (t(alt.tags) !== t(neu.tags)) u.push(`Tags: ${t(alt.tags) || '–'} → ${t(neu.tags) || '–'}`);
  return u;
}
