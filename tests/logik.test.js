import { describe, it, expect } from 'vitest';
import { parseMenge, zeileZuZutat, einkaufsliste } from '../src/einkauf.js';
import { istFisch, gesperrt, vorschlag, durchschnitt, wocheWuerfeln, verderblich } from '../src/regeln.js';
import { planEinlesen, exportText, einzelRezeptText } from '../src/claude.js';
import { wocheTage, wochenStart, kw, tageZwischen } from '../src/datum.js';

const r = (id, titel, extra = {}) => ({ id, titel, zutaten: [], tags: [], geraete: [], schritte: [], ...extra });

describe('datum', () => {
  it('Woche beginnt am Montag', () => {
    expect(wochenStart('2026-12-13')).toBe('2026-12-07'); // Sonntag
    expect(wochenStart('2026-12-07')).toBe('2026-12-07');
    expect(wocheTage('2026-12-07')[6]).toBe('2026-12-13');
  });
  it('Kalenderwoche und Abstand über Sommerzeit', () => {
    expect(kw('2026-12-08')).toBe(50);
    expect(kw('2027-01-01')).toBe(53);
    expect(tageZwischen('2026-03-28', '2026-03-30')).toBe(2);
  });
});

describe('Mengen', () => {
  it('liest Zahlen, Brüche und Einheiten', () => {
    expect(parseMenge('200 g')).toMatchObject({ zahl: 200, einheit: 'g' });
    expect(parseMenge('1,5 kg')).toMatchObject({ zahl: 1.5, einheit: 'kg' });
    expect(parseMenge('½ TL')).toMatchObject({ zahl: 0.5, einheit: 'TL' });
    expect(parseMenge('1/2 Bund')).toMatchObject({ zahl: 0.5, einheit: 'Bund' });
    expect(parseMenge('2')).toMatchObject({ zahl: 2, einheit: '' });
    expect(parseMenge('etwas')).toMatchObject({ zahl: null, text: 'etwas' });
  });
  it('zerlegt Zeilen', () => {
    expect(zeileZuZutat('200 g Mehl')).toEqual({ menge: '200 g', name: 'Mehl' });
    expect(zeileZuZutat('2 Zwiebeln')).toEqual({ menge: '2', name: 'Zwiebeln' });
    expect(zeileZuZutat('- 1 Prise Salz')).toEqual({ menge: '1 Prise', name: 'Salz' });
    expect(zeileZuZutat('Pfeffer')).toEqual({ menge: '', name: 'Pfeffer' });
  });
});

describe('Einkaufsliste', () => {
  const a = r('a', 'Pasta', { zutaten: [{ menge: '500 g', name: 'Nudeln' }, { menge: '1', name: 'Zwiebel' }, { menge: 'etwas', name: 'Salz' }] });
  const b = r('b', 'Auflauf', { zutaten: [{ menge: '0,6 kg', name: 'nudeln' }, { menge: '2', name: 'Zwiebel' }, { menge: '200 ml', name: 'Sahne' }] });

  it('fasst gleiche Zutaten zusammen und rechnet kg/g', () => {
    const { liste } = einkaufsliste([a, b]);
    const nudeln = liste.find((e) => e.key === 'nudeln');
    expect(nudeln.menge).toBe('1,1 kg');
    expect(nudeln.rezepte).toEqual(['Pasta', 'Auflauf']);
    expect(liste.find((e) => e.key === 'zwiebel').menge).toBe('3');
  });
  it('lässt Vorrat "da" weg, behält "fast leer"', () => {
    const { liste, vorhanden } = einkaufsliste([a, b], [{ zutat: 'Salz', status: 'da' }, { zutat: 'Sahne', status: 'fast leer' }]);
    expect(liste.some((e) => e.key === 'salz')).toBe(false);
    expect(vorhanden.map((e) => e.key)).toEqual(['salz']);
    expect(liste.find((e) => e.key === 'sahne').status).toBe('fast leer');
  });
});

describe('Regeln', () => {
  it('erkennt Fisch, aber nicht Fischsauce oder Lachsschinken', () => {
    expect(istFisch(r('x', 'X', { tags: ['Fisch'] }))).toBe(true);
    expect(istFisch(r('x', 'X', { zutaten: [{ name: 'Lachsfilet' }] }))).toBe(true);
    expect(istFisch(r('x', 'X', { zutaten: [{ name: 'Fischsauce' }, { name: 'Lachsschinken' }, { name: 'Muschelnudeln' }] }))).toBe(false);
  });
  it('sperrt 7 Tage ab gegessen und doppelt geplante', () => {
    const gegessen = [{ rezept_id: 'a', datum: '2026-12-02' }];
    expect(gesperrt('a', '2026-12-08', gegessen, [])).toBe(true); // 6 Tage
    expect(gesperrt('a', '2026-12-09', gegessen, [])).toBe(false); // 7 Tage
    expect(gesperrt('b', '2026-12-08', [], [{ rezept_id: 'b', datum: '2026-12-10' }])).toBe(true);
    expect(gesperrt('b', '2026-12-10', [], [{ rezept_id: 'b', datum: '2026-12-10' }])).toBe(false);
  });
  it('schlägt kein Fisch- und kein gesperrtes Rezept vor', () => {
    const rezepte = [r('a', 'A'), r('f', 'F', { tags: ['fisch'] }), r('g', 'G')];
    const gegessen = [{ rezept_id: 'g', datum: '2026-12-07' }];
    for (let i = 0; i < 20; i++) {
      const v = vorschlag({ rezepte, bewertungen: [], gegessen, plan: [], datum: '2026-12-08', zufall: () => i / 20 });
      expect(v.id).toBe('a');
    }
    expect(vorschlag({ rezepte, bewertungen: [], gegessen, plan: [], datum: '2026-12-08', ausser: ['a'] })).toBeNull();
  });
  it('bevorzugt gut bewertete Rezepte', () => {
    const rezepte = [r('gut', 'Gut'), r('schlecht', 'Schlecht')];
    const bewertungen = [{ rezept_id: 'gut', sterne: 5 }, { rezept_id: 'schlecht', sterne: 1 }];
    expect(durchschnitt(bewertungen, 'gut')).toBe(5);
    let gut = 0;
    for (let i = 0; i < 100; i++) {
      if (vorschlag({ rezepte, bewertungen, gegessen: [], plan: [], datum: '2026-12-08', zufall: () => i / 100 }).id === 'gut') gut++;
    }
    expect(gut).toBeGreaterThan(90); // 25 : 1
  });
});

describe('Plan von Claude', () => {
  const rezepte = [r('a', 'Spaghetti Bolognese'), r('b', 'Ofengemüse')];
  const wochenTage = wocheTage('2026-12-07');

  it('übernimmt gültiges JSON, auch mit Codeblock und Text drumherum', () => {
    const text = 'Hier ist der Plan:\n```json\n{"woche": [{"tag": "Montag", "rezept": "spaghetti bolognese"}, {"tag": "Di", "rezept": "frei"}, {"tag": "2026-12-09", "rezept": "Ofengemüse"}]}\n```\nGuten Appetit!';
    const e = planEinlesen(text, { rezepte, wochenTage });
    expect(e.ok).toBe(true);
    expect(e.eintraege).toEqual([
      { datum: '2026-12-07', rezept_id: 'a' },
      { datum: '2026-12-08', rezept_id: null },
      { datum: '2026-12-09', rezept_id: 'b' },
    ]);
  });
  it('meldet ungültiges JSON klar', () => {
    const e = planEinlesen('{"woche": [ {"tag": "Montag" ', { rezepte, wochenTage });
    expect(e.ok).toBe(false);
    expect(e.fehler[0]).toMatch(/kein gültiges JSON/);
  });
  it('meldet fehlende Liste, unbekannte Tage und Rezepte', () => {
    expect(planEinlesen('{"plan": []}', { rezepte, wochenTage }).fehler[0]).toMatch(/"woche"/);
    const e = planEinlesen('{"woche": [{"tag": "Funtag", "rezept": "x"}, {"tag": "Mittwoch", "rezept": "Spaghetti"}, {"tag": "2027-01-01", "rezept": "frei"}]}', { rezepte, wochenTage });
    expect(e.ok).toBe(false);
    expect(e.fehler).toHaveLength(3);
    expect(e.fehler[1]).toMatch(/Meintest du „Spaghetti Bolognese“/);
    expect(e.fehler[2]).toMatch(/nicht in der angezeigten Woche/);
  });
  it('Export enthält Rezepte, Log und Vorrat, aber keine Fischrezepte', () => {
    const text = exportText({
      rezepte: [...rezepte, r('f', 'Lachs', { tags: ['Fisch'] })],
      bewertungen: [{ rezept_id: 'a', person: 'Anna', sterne: 4, notiz: 'lecker' }],
      gegessen: [{ rezept_id: 'b', datum: '2026-12-05' }],
      vorrat: [{ zutat: 'Sahne', status: 'da', seit: '2026-12-06' }],
      wochenplan: [],
      wochenTage,
      heute: '2026-12-08',
    });
    expect(text).toContain('Spaghetti Bolognese');
    expect(text).toContain('Anna: 4 „lecker“');
    expect(text).toContain('Sa 5.12.: Ofengemüse');
    expect(text).toContain('Noch da und hält eine Weile (Tiefkühl, Sahne, Kartoffeln, Käse …): Sahne');
    expect(text).not.toContain('Lachs');
  });
});

// ── Neu: Personen, Kochmodus, Fisch pro Abend ──────────────
import { skaliereMenge } from '../src/einkauf.js';
import { schrittTeile, timerAus, mengenImText } from '../src/kochen.js';

describe('Mengen umrechnen', () => {
  it('rechnet auf andere Personenzahl um und rundet küchentauglich', () => {
    expect(skaliereMenge('300 g', 1.5)).toBe('450 g');
    expect(skaliereMenge('150 g', 1.5)).toBe('230 g');
    expect(skaliereMenge('1', 0.5)).toBe('½');
    expect(skaliereMenge('1/2 TL', 1.5)).toBe('¾ TL');
    expect(skaliereMenge('etwas', 2)).toBe('etwas');
    expect(skaliereMenge('200 g', 1)).toBe('200 g');
    expect(mengenImText('150 g Reis mit 300 ml Wasser, 12 Min. köcheln', 2)).toBe('300 g Reis mit 600 ml Wasser, 12 Min. köcheln');
  });
  it('Einkaufsliste nutzt den Faktor pro Abend', () => {
    const { liste } = einkaufsliste([
      { ...r('a', 'A', { zutaten: [{ menge: '300 g', name: 'Hähnchen' }] }), faktor: 0.5 },
      r('b', 'B', { zutaten: [{ menge: '100 g', name: 'Hähnchen' }] }),
    ]);
    expect(liste[0].menge).toBe('250 g');
  });
});

describe('Kochschritte', () => {
  const zutaten = [
    { menge: '300 g', name: 'Hähnchenbrustfilet' },
    { menge: '150 g', name: 'Reis (Langkorn oder Basmati)' },
    { menge: '1', name: 'Zwiebel' },
    { menge: '150 ml', name: 'Gemüsebrühe' },
    { menge: '1 EL', name: 'Öl' },
    { menge: '', name: 'Salz' },
  ];
  const text = (schritt, faktor = 1) => schrittTeile(schritt, zutaten, faktor).teile
    .map((t) => (t.art === 'hinweis' ? `[${t.text}]` : t.text)).join('');

  it('setzt Mengen hinter die Zutaten', () => {
    expect(text('Zwiebel würfeln, Hähnchen anbraten.')).toBe('Zwiebel[1] würfeln, Hähnchen[300 g Hähnchenbrustfilet] anbraten.');
    expect(text('Mit der Brühe ablöschen.')).toBe('Mit der Brühe[150 ml Gemüsebrühe] ablöschen.');
    expect(text('Salz dazu.')).toBe('Salz dazu.');
  });
  it('wiederholt keine Menge, die schon im Text steht, und rechnet sie um', () => {
    expect(text('Reis kochen: 150 g Reis mit Wasser aufkochen.')).toBe('Reis kochen: 150 g Reis mit Wasser aufkochen.');
    expect(text('1 EL Öl erhitzen, Hähnchen braten.', 2)).toBe('2 EL Öl erhitzen, Hähnchen[600 g Hähnchenbrustfilet] braten.');
  });
  it('„Gemüse“ ist nicht die Gemüsebrühe', () => {
    expect(text('Gemüse waschen.')).toBe('Gemüse waschen.');
  });
  it('findet Timer', () => {
    expect(timerAus('12 Min. köcheln, dann 10 Min. quellen')).toEqual([{ minuten: 12, text: '12 Min.' }, { minuten: 10, text: '10 Min.' }]);
    expect(timerAus('5 bis 6 Minuten braten')).toEqual([{ minuten: 5, text: '5–6 Min.' }]);
    expect(timerAus('1 Stunde schmoren')[0].minuten).toBe(60);
    expect(timerAus('Zwiebel würfeln')).toEqual([]);
  });
});

describe('Fisch pro Abend', () => {
  const lachs = r('l', 'Lachs', { zutaten: [{ menge: '200 g', name: 'Lachsfilet' }] });
  const garnelen = r('g', 'Pasta', { zutaten: [{ menge: '200 g', name: 'Garnelen' }] });
  it('erkennt auch Meeresfrüchte', () => {
    expect(istFisch(garnelen)).toBe(true);
    expect(istFisch(r('x', 'X', { zutaten: [{ name: 'Tintenfischringe' }] }))).toBe(true);
  });
  it('Fisch nur, wenn der Abend es erlaubt', () => {
    const basis = { rezepte: [lachs], bewertungen: [], gegessen: [], plan: [], datum: '2026-12-08' };
    expect(vorschlag(basis)).toBeNull();
    expect(vorschlag({ ...basis, fischOk: true }).id).toBe('l');
  });
  it('Plan von Claude: Fisch an einem gemeinsamen Abend wird abgelehnt', () => {
    const wochenTage = wocheTage('2026-12-07');
    const text = '{"woche": [{"tag": "Montag", "rezept": "Lachs"}, {"tag": "Dienstag", "rezept": "Lachs"}]}';
    const e = planEinlesen(text, { rezepte: [lachs], wochenTage, wochenplan: [{ datum: '2026-12-08', fuer: 'Anna', fisch_ok: true }] });
    expect(e.ok).toBe(false);
    expect(e.fehler).toHaveLength(1);
    expect(e.fehler[0]).toMatch(/Montag.*esst ihr zusammen/);
  });
  it('Export nennt Küche und wer isst, mit Fisch nur bei Erlaubnis', () => {
    const wochenTage = wocheTage('2026-12-07');
    const text = exportText({
      rezepte: [lachs], bewertungen: [], gegessen: [], vorrat: [], heute: '2026-12-08', wochenTage,
      wochenplan: [{ datum: '2026-12-09', fuer: 'Anna', fisch_ok: true }],
    });
    expect(text).toContain('Airfryer');
    expect(text).toContain('Reis kochen wir immer im Thermomix');
    expect(text).toContain('Cookidoo');
    expect(text).toContain('Mittwoch 9.12.: nur Anna, Fisch erlaubt');
    expect(text).toContain('Montag 7.12.: zusammen, kein Fisch');
    expect(text).toContain('- Lachs |');
  });
});

import { schrittKopf } from '../src/kochen.js';
describe('Schritt-Überschrift', () => {
  it('trennt „Titel: Text“', () => {
    expect(schrittKopf('Reis kochen (ca. 25 Min.): 150 g Reis aufkochen.')).toEqual({ titel: 'Reis kochen (ca. 25 Min.)', text: '150 g Reis aufkochen.' });
    expect(schrittKopf('Zwiebel würfeln. Dann: anbraten').titel).toBeNull();
  });
});

describe('Neue Rezepte von Claude', () => {
  const wochenTage = wocheTage('2026-12-07');
  const bestehend = [r('a', 'Spaghetti Bolognese')];
  let n = 0;
  const neueId = () => `neu-${++n}`;
  const antwort = `Hier eure Woche …
\`\`\`json
{"woche": [
  {"tag": "Montag", "rezept": "Gnocchi-Pfanne mit Spinat"},
  {"tag": "Dienstag", "rezept": "Spaghetti Bolognese"},
  {"tag": "Mittwoch", "rezept": "frei"}
],
"neue_rezepte": [{
  "titel": "Gnocchi-Pfanne mit Spinat", "portionen": 2, "dauer_min": "25",
  "geraete": ["pfanne", "Thermomix"], "tags": ["Italienisch", "schnell"], "quelle": "Cookidoo: Gnocchi",
  "zutaten": [{"menge": "500 g", "name": "Gnocchi"}, "200 g Blattspinat"],
  "schritte": ["1. Gnocchi braten (ca. 8 Min.): …", "Spinat dazu (ca. 2 Min.): …"]
}, {
  "titel": "spaghetti bolognese", "zutaten": [{"menge": "1", "name": "x"}], "schritte": ["x"]
}]}
\`\`\``;

  it('legt neue Rezepte an und plant sie ein', () => {
    const e = planEinlesen(antwort, { rezepte: bestehend, wochenTage, neueId });
    expect(e.ok).toBe(true);
    expect(e.neueRezepte).toHaveLength(1); // Bolognese gibt es schon
    const g = e.neueRezepte[0];
    expect(g).toMatchObject({ id: 'neu-1', titel: 'Gnocchi-Pfanne mit Spinat', dauer_min: 25, geraete: ['Pfanne', 'Thermomix'], quelle: 'Cookidoo: Gnocchi' });
    expect(g.tags).toEqual(['italienisch', 'schnell', 'von KI']);
    expect(g.zutaten[1]).toEqual({ menge: '200 g', name: 'Blattspinat' });
    expect(g.schritte[0]).toBe('Gnocchi braten (ca. 8 Min.): …');
    expect(e.eintraege).toEqual([
      { datum: '2026-12-07', rezept_id: 'neu-1' },
      { datum: '2026-12-08', rezept_id: 'a' },
      { datum: '2026-12-09', rezept_id: null },
    ]);
  });
  it('meldet kaputte neue Rezepte und unbekannte Namen', () => {
    const e = planEinlesen('{"woche": [{"tag": "Mo", "rezept": "Curry"}], "neue_rezepte": [{"titel": "Curry", "zutaten": "viel", "schritte": []}]}', { rezepte: [], wochenTage, neueId });
    expect(e.ok).toBe(false);
    expect(e.fehler[0]).toMatch(/"zutaten" muss eine Liste sein/);
    expect(e.fehler[1]).toMatch(/Curry.*gibt es nicht/);
  });
  it('Text verlangt Abstimmung der Zutaten, Modus und Wünsche', () => {
    const t = exportText({ rezepte: [], bewertungen: [], gegessen: [], vorrat: [], wochenplan: [], wochenTage, heute: '2026-12-08', modus: 'mix', wunsch: 'Mittwoch schnell' });
    expect(t).toContain('aufbrauchen');
    expect(t).toContain('etwa die Hälfte neue');
    expect(t).toContain('Unsere Wünsche für diese Woche: Mittwoch schnell');
    expect(t).toContain('"neue_rezepte"');
    expect(exportText({ rezepte: [], bewertungen: [], gegessen: [], vorrat: [], wochenplan: [], wochenTage, heute: '2026-12-08', modus: 'bekannt' })).not.toContain('neue_rezepte');
  });
});

import { sammelText } from '../src/claude.js';
describe('Rezeptsammlung mit Claude', () => {
  const wochenTage = wocheTage('2026-12-07');
  it('Text bittet um neue Rezepte, ohne Wochenplan', () => {
    const t = sammelText({ rezepte: [r('a', 'Spaghetti Bolognese')], bewertungen: [], anzahl: 5, wunsch: 'Ofengerichte' });
    expect(t).toContain('erstelle uns 5 neue Rezepte');
    expect(t).toContain('Unsere Wünsche: Ofengerichte');
    expect(t).toContain('- Spaghetti Bolognese |');
    expect(t).toContain('Kein Fisch');
    expect(t).not.toContain('"woche"');
    expect(sammelText({ rezepte: [], bewertungen: [], fischName: 'Anna' })).toContain('Ich (Anna) esse Fisch');
  });
  it('nimmt eine Antwort nur mit neuen Rezepten an', () => {
    const json = '{"neue_rezepte": [{"titel": "Curry", "tags": ["indisch"], "zutaten": ["400 ml Kokosmilch"], "schritte": ["Kochen (ca. 20 Min.): …"]}, {"titel": "Spaghetti Bolognese", "zutaten": ["x"], "schritte": ["x"]}]}';
    const e = planEinlesen(json, { rezepte: [r('a', 'Spaghetti Bolognese')], wochenTage, neueId: () => 'n1' });
    expect(e.ok).toBe(true);
    expect(e.eintraege).toEqual([]);
    expect(e.neueRezepte.map((x) => x.titel)).toEqual(['Curry']);
    expect(e.schonDa).toEqual(['Spaghetti Bolognese']);
  });
  it('meldet, wenn alle schon da sind', () => {
    const e = planEinlesen('{"neue_rezepte": [{"titel": "Spaghetti Bolognese", "zutaten": ["x"], "schritte": ["x"]}]}', { rezepte: [r('a', 'Spaghetti Bolognese')], wochenTage });
    expect(e.ok).toBe(false);
    expect(e.fehler[0]).toMatch(/gibt es schon/);
  });
});

describe('Fisch-Einstellung', () => {
  it('Sushi-Reis ist kein Fisch, eigene Einstellung geht vor', () => {
    expect(istFisch({ zutaten: [{ menge: '250 g', name: 'Sushi Reis' }] })).toBe(false);
    expect(istFisch({ zutaten: [{ name: 'Garnelen, roh' }] })).toBe(true);
    expect(istFisch({ zutaten: [{ name: 'Garnelen' }], fisch: false })).toBe(false);
    expect(istFisch({ zutaten: [{ name: 'Reis' }], fisch: true })).toBe(true);
    expect(istFisch({ zutaten: [{ name: 'Fischsauce' }] })).toBe(false);
  });
});

describe('Ordnung', async () => {
  const { kuecheVon, setzeKuecheTags, abteilungVon, nichtKaufen } = await import('../src/ordnung.js');
  it('ordnet Rezepte einer Küche zu', () => {
    expect(kuecheVon({ titel: 'Asia-Nudeln mit Gemüse', tags: ['Cookidoo'] })).toBe('Asiatisch');
    expect(kuecheVon({ titel: 'Orientalische Möhren-Kokos-Suppe', tags: ['asiatisch', 'Suppe'] })).toBe('Suppen & Eintöpfe');
    expect(kuecheVon({ titel: 'Paprika-Puten-Gulasch', tags: [] })).toBe('Deutsch & Hausmannskost');
    expect(kuecheVon({ titel: 'Baguette Hawaii', tags: [] })).toBe('Sonstiges');
    expect(kuecheVon({ titel: 'Gulasch', tags: ['indisch'] })).toBe('Indisch');
    expect(setzeKuecheTags(['asiatisch', 'schnell'], 'Italienisch')).toEqual(['italienisch', 'schnell']);
    expect(setzeKuecheTags(['asiatisch', 'schnell'], null)).toEqual(['schnell']);
  });
  it('sortiert Zutaten in Abteilungen', () => {
    expect(abteilungVon('Erbsen, TK')).toBe('Tiefkühl');
    expect(abteilungVon('Paprika edelsüß')).toBe('Gewürze, Öl & Soßen');
    expect(abteilungVon('rote Paprika')).toBe('Obst & Gemüse');
    expect(abteilungVon('Gewürzgurken')).toBe('Dosen & Gläser');
    expect(abteilungVon('Sesamöl')).toBe('Gewürze, Öl & Soßen');
    expect(abteilungVon('Eisbergsalat')).toBe('Obst & Gemüse');
    expect(abteilungVon('Eier')).toBe('Kühlregal');
    expect(nichtKaufen('Wasser')).toBe(true);
  });
});

describe('Vorrat', async () => {
  const { standardBegriff, wirksamerVorrat, reste, vielleichtUebrig } = await import('../src/vorrat.js');
  const grundVonSelbst = (n) => standardBegriff(n) != null;
  const rezepte = [{ id: 'r1', titel: 'Test', zutaten: [{ name: 'Zwiebeln' }, { name: 'Sahne' }, { name: 'Baguette' }, { name: 'Salz' }] }];
  it('erkennt Grundvorrat', () => {
    expect(grundVonSelbst('Zwiebeln')).toBe(true);
    expect(grundVonSelbst('Knoblauchzehe')).toBe(true);
    expect(grundVonSelbst('Sesamöl')).toBe(true); // hält monatelang, wie Gewürze
    expect(grundVonSelbst('rote Currypaste')).toBe(false);
    expect(grundVonSelbst('Kokosmilch')).toBe(false);
    expect(grundVonSelbst('Baguette')).toBe(false);
  });
  it('Grundvorrat gilt als da, Reste verfallen', () => {
    const vorrat = [
      { zutat: 'Salz', status: 'leer' },
      { zutat: 'Sahne', status: 'da', seit: '2026-12-05' },
      { zutat: 'Baguette', status: 'da', seit: null },
    ];
    const w = wirksamerVorrat({ vorrat, rezepte, heute: '2026-12-08' });
    expect(w.find((x) => x.zutat === 'Zwiebeln').status).toBe('da');
    expect(w.find((x) => x.zutat === 'Salz').status).toBe('leer');
    expect(w.some((x) => x.zutat === 'Sahne')).toBe(true);
    expect(w.some((x) => x.zutat === 'Baguette')).toBe(false);
    expect(reste(vorrat, '2026-12-20')).toEqual([]);
  });
  it('fragt nach Gekauftem von gekochten Abenden', () => {
    const f = vielleichtUebrig({
      vorrat: [], rezepte, heute: '2026-12-08',
      wochenplan: [{ datum: '2026-12-07', rezept_id: 'r1' }],
      einkaufAbgehakt: [{ woche: '2026-12-07', zutat: 'sahne' }, { woche: '2026-12-07', zutat: 'zwiebeln' }],
    });
    expect(f.map((x) => x.name)).toEqual(['Sahne']);
  });
});

describe('Vorrat Ein- und Mehrzahl', async () => {
  const { grundvorrat, wirksamerVorrat } = await import('../src/vorrat.js');
  it('fasst Zwiebel und Zwiebeln zusammen', () => {
    const rezepte = [{ zutaten: [{ name: 'Zwiebel' }, { name: 'Zwiebeln' }] }];
    const vorrat = [{ zutat: 'Zwiebeln', status: 'leer' }];
    expect(grundvorrat(vorrat, rezepte)).toEqual([{ zutat: 'Zwiebeln', status: 'leer' }]);
    expect(wirksamerVorrat({ vorrat, rezepte, heute: '2026-12-08' }).find((x) => x.zutat === 'Zwiebel').status).toBe('leer');
  });
  it('fasst Varianten unter einem Begriff zusammen', async () => {
    const { standardBegriff } = await import('../src/vorrat.js');
    const rezepte = [{ zutaten: ['Knoblauch', 'Knoblauchzehen', 'rote Zwiebeln', 'Zwiebel', 'Basmati-Reis', 'Sushi Reis', 'Reis, parboiled', 'Frühlingszwiebeln', 'Reisessig', 'Kokosmilch', 'weißer Pfeffer, gemahlen', 'Cayenne-Pfeffer, gemahlen', 'Gewürzpaste für Gemüsebrühe, selbst gemacht', 'Eigelb'].map((name) => ({ name })) }];
    expect(grundvorrat([], rezepte).map((g) => g.zutat)).toEqual(['Brühe', 'Cayennepfeffer', 'Knoblauch', 'Pfeffer', 'Reis', 'Reisessig', 'Zwiebeln']);
    expect(standardBegriff('Frühlingszwiebeln')).toBe(null);
    expect(standardBegriff('getrocknete Tomaten, in Öl')).toBe(null);
    expect(standardBegriff('neutrales Speiseöl')).toBe('Öl');
    expect(grundvorrat([{ zutat: 'Reis', status: 'da', basis: false }], rezepte).some((g) => g.zutat === 'Reis')).toBe(false);
  });
});

describe('Bildlink von Claude', () => {
  it('nimmt nur direkte https-Bildlinks an', () => {
    const basis = { titel: 'Test', tags: ['deutsch'], zutaten: [{ menge: '1', name: 'Ei' }], schritte: ['Kochen'] };
    const lies = (bild) => planEinlesen(JSON.stringify({ neue_rezepte: [{ ...basis, bild }] }), { rezepte: [], wochenTage: [], wochenplan: [], neueId: () => 'x' }).neueRezepte[0].bild;
    expect(lies('https://example.org/foto/gericht.jpg')).toBe('https://example.org/foto/gericht.jpg');
    expect(lies('http://example.org/gericht.jpg')).toBe(null);
    expect(lies('https://example.org/seite.html')).toBe(null);
    expect(lies('javascript:alert(1)')).toBe(null);
    expect(lies(undefined)).toBe(null);
  });
});

describe('Bilder für vorhandene Rezepte', () => {
  const rezepte = [
    { id: 'a', titel: 'Gnocchi-Pfanne mit Spinat' },
    { id: 'b', titel: 'Linsen-Dal', bild: 'data:image/jpeg;base64,xx' },
  ];
  const opt = { rezepte, wochenTage: [], wochenplan: [] };
  it('ordnet Bilder per Titel zu und lässt eigene Fotos in Ruhe', () => {
    const e = planEinlesen(JSON.stringify({ bilder: [
      { titel: 'Gnocchi-Pfanne mit Spinat', bild: 'https://example.org/g.jpg' },
      { titel: 'Linsen-Dal', bild: 'https://example.org/d.jpg' },
      { titel: 'Gibt es nicht', bild: 'https://example.org/x.jpg' },
      { titel: 'Gnocchi-Pfanne mit Spinat', bild: 'https://example.org/seite.html' },
    ] }), opt);
    expect(e.ok).toBe(true);
    expect(e.bilder.map((b) => [b.id, b.bild])).toEqual([['a', 'https://example.org/g.jpg']]);
    expect(e.eigenesFoto).toEqual(['Linsen-Dal']);
    expect(e.unbekannt).toEqual(['Gibt es nicht']);
  });
  it('nimmt das Bild aus neue_rezepte, wenn das Rezept schon da ist', () => {
    const e = planEinlesen(JSON.stringify({ neue_rezepte: [{ titel: 'Gnocchi-Pfanne mit Spinat', zutaten: ['1 Ei'], schritte: ['x'], bild: 'https://example.org/g.webp' }] }), opt);
    expect(e.ok).toBe(true);
    expect(e.bilder[0].id).toBe('a');
  });
});

describe('Strenger Rezept-Import', () => {
  const wochenTage = ['2026-12-14'];
  const lies = (rezept) => planEinlesen(JSON.stringify({ neue_rezepte: [rezept] }), { rezepte: [], wochenTage, neueId: () => 'n' });
  const gut = { titel: 'Pizzabrötchen', portionen: 2, dauer_min: 25, geraete: ['Ofen'], tags: ['italienisch', 'schnell'], zutaten: [{ menge: '4 Stück', name: 'Brötchen' }], schritte: ['Belegen (ca. 5 Min.): …', 'Backen (ca. 12 Min.): …'] };
  it('nimmt ein einzelnes gültiges Rezept an', () => {
    const e = lies(gut);
    expect(e.ok).toBe(true);
    expect(e.neueRezepte[0]).toMatchObject({ titel: 'Pizzabrötchen', geraete: ['Ofen'], tags: ['italienisch', 'schnell', 'von KI'] });
  });
  it('lehnt fremde Geräte ab und speichert nichts', () => {
    const e = lies({ ...gut, geraete: ['Ofen', 'Wok'] });
    expect(e.ok).toBe(false);
    expect(e.fehler[0]).toMatch(/„Wok“ gibt es nicht/);
  });
  it('verlangt die Küche als ersten Tag', () => {
    expect(lies({ ...gut, tags: ['schnell', 'italienisch'] }).fehler[0]).toMatch(/erste Tag muss die Küche sein.*nicht „schnell“/);
    expect(lies({ ...gut, tags: [] }).fehler[0]).toMatch(/keine Tags/);
    expect(lies({ ...gut, tags: ['Suppe'] }).ok).toBe(true);
  });
  it('erkennt Zeiten als Timer', () => {
    expect(timerAus('Backen (ca. 12 Min.): …')[0].minuten).toBe(12);
  });
});

describe('Prompt für ein Rezept', () => {
  const rezepte = [r('a', 'Spaghetti Bolognese', { zutaten: [{ menge: '1', name: 'Zwiebel' }] })];
  const vorrat = [{ zutat: 'Sahne', status: 'da', seit: '2026-12-14' }];
  it('hat Vorlage und Wunsch, aber ohne Häkchen keine App-Daten', () => {
    const t = einzelRezeptText({ wunsch: '  Pizzabrötchen,  überbacken ', rezepte, vorrat, heute: '2026-12-15' });
    expect(t).toContain('Du hilfst bei einem Rezept für eine Abendessen-App.');
    expect(t).toContain('Mein Wunsch: Pizzabrötchen, überbacken');
    expect(t).toContain('Herd, Pfanne, Topf, Ofen, Airfryer, Thermomix, Grill');
    expect(t).toContain('Suppe, asiatisch, indisch, italienisch, mexikanisch, mediterran, deutsch');
    expect(t).not.toContain('Spaghetti Bolognese');
    expect(t).not.toContain('Sahne');
    expect(t).not.toContain('woche');
  });
  it('schickt mit Häkchen Vorrat und Rezeptnamen mit', () => {
    const t = einzelRezeptText({ wunsch: 'Curry', mitKontext: true, rezepte, vorrat, heute: '2026-12-15' });
    expect(t).toContain('Spaghetti Bolognese');
    expect(t).toContain('Reste im Vorrat, gern verwenden, wenn es passt: Sahne');
  });
});

describe('Woche würfeln', () => {
  const tage = ['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17'];
  const rezepte = [
    r('nudeln', 'Nudeln', { zutaten: [{ menge: '500 g', name: 'Nudeln' }] }),
    r('salat', 'Salat-Bowl', { zutaten: [{ menge: '1', name: 'Salat' }, { menge: '1 Bund', name: 'Petersilie' }, { menge: '200 g', name: 'Feta' }] }),
    r('hack', 'Hackpfanne', { zutaten: [{ menge: '400 g', name: 'Hackfleisch' }] }),
    r('fisch', 'Lachs', { tags: ['Fisch'] }),
    r('alt', 'Gestern gegessen'),
  ];
  const gegessen = [{ datum: '2026-12-12', rezept_id: 'alt' }];
  it('wählt jedes Gericht nur einmal, ohne Fisch und ohne kürzlich Gegessenes', () => {
    for (let i = 0; i < 20; i++) {
      const neu = wocheWuerfeln({ rezepte, bewertungen: [], gegessen, plan: [], tage, zufall: Math.random });
      const ids = neu.map((x) => x.rezept_id);
      expect(new Set(ids).size).toBe(ids.length);
      expect(ids).not.toContain('fisch');
      expect(ids).not.toContain('alt');
      expect(neu).toHaveLength(3); // nur drei Rezepte erlaubt
    }
  });
  it('legt Verderbliches an den Anfang', () => {
    const neu = wocheWuerfeln({ rezepte, bewertungen: [], gegessen, plan: [], tage, zufall: () => 0 });
    expect(neu.map((x) => x.rezept_id)).toEqual(['salat', 'hack', 'nudeln']);
    expect(verderblich(rezepte[1])).toBeGreaterThan(verderblich(rezepte[0]));
  });
  it('lässt Fisch an Abenden zu, an denen er erlaubt ist', () => {
    const neu = wocheWuerfeln({ rezepte: [rezepte[3]], bewertungen: [], gegessen: [], plan: [], tage: ['2026-12-16'], fischOkVon: () => true });
    expect(neu).toEqual([{ datum: '2026-12-16', rezept_id: 'fisch' }]);
  });
});

import { gesamtListe } from '../src/liste.js';

describe('Einkaufsliste über alle Wochen', () => {
  const spinat = (id, titel) => r(id, titel, { portionen: 2, zutaten: [{ menge: '200 g', name: 'Spinat' }, { menge: '2', name: 'Knoblauchzehen' }] });
  const rezepte = [spinat('a', 'Pasta'), spinat('b', 'Curry'), r('c', 'Alt', { zutaten: [{ menge: '1', name: 'Gurke' }] })];
  const plan = [
    { datum: '2026-12-10', rezept_id: 'c' },            // vorbei
    { datum: '2026-12-16', rezept_id: 'a' },            // diese Woche
    { datum: '2026-12-22', rezept_id: 'b' },            // nächste Woche
  ];
  const basis = { wochenplan: plan, rezepte, vorrat: [], abgehakt: [], heute: '2026-12-15' };
  it('nimmt alle geplanten Abende ab heute, egal welche Woche', () => {
    const l = gesamtListe(basis);
    expect(l.abende.map((a) => a.datum)).toEqual(['2026-12-16', '2026-12-22']);
    expect(l.offen.map((e) => [e.name, e.menge])).toEqual([['Spinat', '400 g']]);
    expect(l.offen[0].daten).toEqual(['2026-12-16', '2026-12-22']);
  });
  it('Häkchen gelten pro Abend: ein neuer Abend bringt nur seine Menge zurück', () => {
    const l = gesamtListe({ ...basis, abgehakt: [{ woche: '2026-12-16', zutat: 'spinat' }] });
    expect(l.offen.map((e) => [e.name, e.menge, e.daten])).toEqual([['Spinat', '200 g', ['2026-12-22']]]);
    expect(l.imWagen.map((e) => [e.name, e.menge])).toEqual([['Spinat', '200 g']]);
  });
  it('leerer Grundvorrat steht drauf, auch ohne geplantes Rezept', () => {
    const l = gesamtListe({ ...basis, wochenplan: [], vorrat: [{ zutat: 'Knoblauch', status: 'leer' }] });
    expect(l.nachkaufen).toEqual([{ zutat: 'Knoblauch', neu: false, rezepte: [] }]);
    const mit = gesamtListe({ ...basis, vorrat: [{ zutat: 'Knoblauch', status: 'leer' }] });
    expect(mit.nachkaufen[0].rezepte).toEqual(['Pasta', 'Curry']);
    expect(mit.offen.some((e) => e.name === 'Knoblauch')).toBe(false); // nicht doppelt
  });
});

import { heuteText } from '../src/claude.js';

describe('Prompt: Was koche ich heute?', () => {
  const rezepte = [r('a', 'Pasta', { zutaten: [{ menge: '1', name: 'Zwiebel' }] }), r('b', 'Curry')];
  const basis = {
    rezepte,
    bewertungen: [{ rezept_id: 'a', person: 'Sam', sterne: 5 }],
    gegessen: [{ datum: '2026-12-13', rezept_id: 'b' }],
    vorrat: [{ zutat: 'Sahne', status: 'da', seit: '2026-12-14' }, { zutat: 'Zwiebeln', status: 'leer', seit: '2026-12-14' }],
    wochenplan: [],
    heute: '2026-12-15',
  };
  it('verbraucht Reste, meidet Kürzliches, iteriert bis zur Auswahl', () => {
    const t = heuteText(basis);
    expect(t).toContain('Dienstag, 15.12.');
    expect(t).toContain('Noch da und hält eine Weile (Tiefkühl, Sahne, Kartoffeln, Käse …): Sahne');
    expect(t).toContain('Höchstens ein Vorschlag darf sich um die Reste drehen');
    expect(t).toContain('Abwechslung ist uns sehr wichtig');
    expect(t).toContain('gerade leer: Zwiebeln');
    expect(t).toContain('gerade erst hatten oder diese Woche geplant ist: Curry');
    expect(t).toContain('besonders, als Hinweis auf unseren Geschmack: Pasta');
    expect(t).toContain('so lange, bis ich eins auswähle');
    expect(t).toContain('Kein Fisch');
    expect(t).toContain('"neue_rezepte"');
  });
  it('rechnet für eine Person und erlaubt Fisch, wenn der Abend es sagt', () => {
    const t = heuteText({ ...basis, wunsch: 'was  Warmes', planHeute: { datum: '2026-12-15', fuer: 'Sam', fisch_ok: true } });
    expect(t).toContain('nur ich (Sam)');
    expect(t).toContain('Mengen für 1 Person');
    expect(t).toContain('Fisch und Meeresfrüchte sind heute erlaubt');
    expect(t).toContain('Worauf ich heute Lust habe: was Warmes');
  });
});

import { umschreibText, umschreibenEinlesen } from '../src/claude.js';

describe('Rezept mit KI ändern', () => {
  const alt = r('x', 'Mozzarella-Gnocchi', {
    portionen: 2, dauer_min: 30, geraete: ['Ofen', 'Thermomix'], tags: ['italienisch', 'von Claude'], bild: 'data:image/jpeg;base64,abc', fisch: false,
    zutaten: [{ menge: '500 g', name: 'Gnocchi' }, { menge: '1 Kugel', name: 'Mozzarella' }],
    schritte: ['Gnocchi im Thermomix (ca. 3 Min.): …', 'Überbacken (ca. 15 Min.): …'],
  });
  it('Prompt enthält Rezept und Wunsch, ohne internen Tag', () => {
    const t = umschreibText(alt, 'Nudeln im  Topf statt Thermomix');
    expect(t).toContain('Meine Änderung: Nudeln im Topf statt Thermomix');
    expect(t).toContain('"titel": "Mozzarella-Gnocchi"');
    expect(t).not.toContain('von Claude');
    expect(t).not.toContain('base64');
  });
  it('aktualisiert dasselbe Rezept und beschreibt die Unterschiede', () => {
    const neu = { rezept: { titel: 'Mozzarella-Gnocchi', portionen: 2, dauer_min: 35, geraete: ['Ofen', 'Topf'], tags: ['italienisch'],
      zutaten: [{ menge: '500 g', name: 'Gnocchi' }, { menge: '2 Kugeln', name: 'Mozzarella' }, { menge: '1 TL', name: 'Salz' }],
      schritte: ['Gnocchi im Topf (ca. 3 Min.): …', 'Überbacken (ca. 15 Min.): …'] } };
    const e = umschreibenEinlesen('Ich ändere …\n```json\n' + JSON.stringify(neu) + '\n```', alt);
    expect(e.ok).toBe(true);
    expect(e.aenderung).toMatchObject({ id: 'x', dauer_min: 35, geraete: ['Topf', 'Ofen'], tags: ['italienisch', 'von Claude'] });
    expect(e.aenderung.bild).toBeUndefined(); // Bild bleibt unangetastet
    expect(e.unterschiede).toEqual(expect.arrayContaining([
      'Dauer: 30 → 35 min', 'Geräte: Ofen, Thermomix → Topf, Ofen', 'Neue Zutaten: 1 TL Salz',
      'Andere Menge: Mozzarella 1 Kugel → 2 Kugeln', 'Schritte: 1 von 2 geändert',
    ]));
  });
  it('lehnt Fehler ab und ändert nichts', () => {
    const e = umschreibenEinlesen('{"rezept": {"titel": "X", "geraete": ["Wok"], "tags": ["italienisch"], "zutaten": ["1 Ei"], "schritte": ["x"]}}', alt);
    expect(e.ok).toBe(false);
    expect(e.fehler[0]).toMatch(/„Wok“ gibt es nicht/);
  });
});

import { kiZiel, kiVon, LINK_MAX } from '../src/ki.js';

describe('An meine KI schicken', () => {
  it('baut den Link mit dem Prompt, wenn die KI das kann', () => {
    expect(kiZiel(kiVon('claude'), 'Hallo & tschüss').url).toBe('https://claude.ai/new?q=Hallo%20%26%20tsch%C3%BCss');
    expect(kiZiel(kiVon('chatgpt'), 'x')).toEqual({ url: 'https://chatgpt.com/?q=x', mitText: true });
  });
  it('öffnet bei zu langem Text nur einen neuen Chat', () => {
    expect(kiZiel(kiVon('claude'), 'a'.repeat(LINK_MAX + 1))).toEqual({ url: 'https://claude.ai/new', mitText: false });
  });
  it('ohne Link-Unterstützung oder ohne KI: nur kopieren', () => {
    expect(kiZiel(kiVon('gemini'), 'x')).toEqual({ url: 'https://gemini.google.com/app', mitText: false });
    expect(kiZiel(kiVon('andere'), 'x')).toEqual({ url: null, mitText: false });
    expect(kiZiel(null, 'x')).toEqual({ url: null, mitText: false });
  });
});

import { nichtKaufen as nichtKaufenTest } from '../src/ordnung.js';

describe('Doppelte Zutaten im Schritt', () => {
  const zutaten = [
    { menge: '200 ml', name: 'Sahne' }, { menge: '100 ml', name: 'Wasser' }, { menge: '1 TL', name: 'Salz' },
    { menge: '250 g', name: 'Bandnudeln' }, { menge: '2000 ml', name: 'Wasser (für die Nudeln)' }, { menge: '1 EL', name: 'Salz (für das Nudelwasser)' },
  ];
  const hinweise = (schritt) => schrittTeile(schritt, zutaten).teile.filter((t) => t.art === 'hinweis').map((t) => t.text);
  it('Nudelwasser bekommt nur die Mengen fürs Nudelwasser', () => {
    expect(hinweise('Nudelwasser aufsetzen (ca. 2 Min.): Wasser im Topf zum Kochen bringen und salzen.')).toEqual(['2000 ml', '1 EL']);
  });
  it('Soße bekommt das andere Wasser, Fleisch das normale Salz', () => {
    expect(hinweise('Soße ansetzen (ca. 5 Min.): mit Wasser und Sahne ablöschen.')).toEqual(['100 ml', '200 ml']);
    expect(hinweise('Fleisch anbraten (ca. 4 Min.): salzen und pfeffern.')).toEqual(['1 TL']);
  });
  it('nie zwei Mengen mit Plus für dieselbe Zutat', () => {
    const doppelt = [{ menge: '600 g', name: 'Wasser' }, { menge: '20 g', name: 'Wasser' }];
    expect(schrittTeile('Wasser einfüllen.', doppelt).teile.some((t) => t.text.includes('+'))).toBe(false);
  });
  it('Wasser mit Zweck kommt nicht auf die Einkaufsliste', () => {
    expect(nichtKaufenTest('Wasser (für die Nudeln)')).toBe(true);
    expect(nichtKaufenTest('Wassermelone')).toBe(false);
  });
});

describe('Zweck steht nur in der Überschrift', () => {
  // Genau so wie im echten Rezept „Champignon-Rahmgeschnetzeltes“
  const zutaten = [
    { menge: '200 ml', name: 'Sahne' }, { menge: '100 ml', name: 'Wasser (für die Soße)' }, { menge: '1 TL', name: 'Salz' },
    { menge: '250 g', name: 'Bandnudeln' }, { menge: '2000 ml', name: 'Wasser (für die Nudeln)' }, { menge: '1 EL', name: 'Salz (für das Nudelwasser)' },
  ];
  const hinweise = (schritt) => {
    const kopf = schrittKopf(schritt);
    return schrittTeile(kopf.text, zutaten, 1, { titel: kopf.titel }).teile.filter((t) => t.art === 'hinweis').map((t) => t.text);
  };
  it('Nudelwasser aufsetzen: 2000 ml Wasser und 1 EL Salz', () => {
    expect(hinweise('Nudelwasser aufsetzen (ca. 2 Min.): Wasser im Topf zum Kochen bringen und salzen, das heizt nebenher auf.')).toEqual(['2000 ml', '1 EL']);
  });
  it('Soße ansetzen: 100 ml Wasser', () => {
    expect(hinweise('Soße ansetzen (ca. 5 Min.): Mehl darüberstäuben und kurz mitbraten, mit Wasser und Sahne ablöschen.')).toEqual(['100 ml', '200 ml']);
  });
  it('Fleisch anbraten: normales Salz', () => {
    expect(hinweise('Fleisch anbraten (ca. 4 Min.): Öl erhitzen, Fleisch anbraten, salzen und pfeffern.')).toEqual(['1 TL']);
  });
});

import { ungelesen, fuerMich } from '../src/nachrichten.js';

describe('Kleine Nachrichten', () => {
  const n = [
    { id: 1, von: 'Jean-Michel', an: null, text: 'Ich koche heute', erstellt_am: '2026-12-15T15:00:00Z', gelesen_von: [] },
    { id: 2, von: 'Jean-Michel', an: 'Becky', text: 'Freu dich', erstellt_am: '2026-12-15T14:00:00Z', gelesen_von: [] },
    { id: 3, von: 'Jean-Michel', an: 'Sam', text: 'Nur für Sam', erstellt_am: '2026-12-15T13:00:00Z', gelesen_von: [] },
    { id: 4, von: 'Jean-Michel', an: null, text: 'Schon gelesen', erstellt_am: '2026-12-14T13:00:00Z', gelesen_von: ['Becky'] },
  ];
  it('zeigt Becky ihre und die an alle, älteste zuerst, ohne gelesene', () => {
    expect(ungelesen(n, 'Becky').map((x) => x.id)).toEqual([2, 1]);
  });
  it('der Absender bekommt seine eigenen Nachrichten nicht', () => {
    expect(ungelesen(n, 'Jean-Michel')).toEqual([]);
    expect(fuerMich(n[0], '')).toBe(false);
  });
});

describe('Mag ich nicht', async () => {
  const { abneigungen, magNichtIn, magNichtText, magNichtStamm, vorschlag, wocheWuerfeln } = await import('../src/regeln.js');
  const { magNichtZeile, heuteText } = await import('../src/claude.js');
  const personen = [
    { name: 'Becky', mag_nicht: ['Knoblauch', 'Champignons'] },
    { name: 'Schommi', mag_nicht: ['Oliven'] },
  ];
  const champ = { id: 'c', titel: 'Champignon-Rahm', zutaten: [{ name: 'Champignons, braun', menge: '250 g' }, { name: 'Sahne', menge: '200 ml' }], tags: ['deutsch'] };
  const knobi = { id: 'k', titel: 'Aglio e Olio', zutaten: [{ name: 'Knoblauchzehen', menge: '3 Stück' }, { name: 'Olivenöl', menge: '4 EL' }], tags: ['italienisch'] };
  const pasta = { id: 'p', titel: 'Tomatenpasta', zutaten: [{ name: 'Spaghetti', menge: '250 g' }, { name: 'Olivenöl', menge: '2 EL' }, { name: 'Reis', menge: '1 EL' }], tags: ['italienisch'] };

  it('Stamm erkennt Mehrzahl', () => {
    expect(magNichtStamm('Champignons')).toBe('champignon');
    expect(magNichtStamm('Zwiebeln')).toBe('zwiebel');
    expect(magNichtStamm('Pilze')).toBe('pilz');
  });

  it('Treffer in Zutaten, Olivenöl zählt nicht als Oliven, „Ei“ trifft nicht Reis', () => {
    const alle = abneigungen(personen);
    expect(magNichtIn(champ, alle).map((t) => t.was)).toEqual(['Champignons']);
    expect(magNichtIn(knobi, alle).map((t) => t.was)).toEqual(['Knoblauch']);
    expect(magNichtIn(pasta, alle)).toEqual([]);
    expect(magNichtIn(pasta, [{ person: 'X', was: 'Ei' }])).toEqual([]);
    expect(magNichtText(magNichtIn(knobi, alle))).toBe('Becky mag nicht: Knoblauch');
  });

  it('Oberbegriff: Pilze trifft Champignons, auch im Titel', () => {
    expect(magNichtIn(champ, [{ person: 'Becky', was: 'Pilze' }]).length).toBe(1);
    expect(magNichtIn({ titel: 'Risotto mit Pilzen', zutaten: [{ name: 'Risottoreis' }] }, [{ person: 'Becky', was: 'Pilze' }]).length).toBe(1);
  });

  it('Isst nur eine Person, gilt nur ihre Liste', () => {
    expect(abneigungen(personen, 'Schommi').map((t) => t.was)).toEqual(['Oliven']);
    expect(magNichtIn(knobi, abneigungen(personen, 'Schommi'))).toEqual([]);
  });

  it('Würfeln lässt Rezepte weg, die jemand nicht mag', () => {
    const basis = { rezepte: [champ, knobi, pasta], bewertungen: [], gegessen: [], plan: [] };
    for (let i = 0; i < 10; i++) {
      expect(vorschlag({ ...basis, datum: '2026-12-16', magNicht: abneigungen(personen), zufall: () => i / 10 }).id).toBe('p');
    }
    const woche = wocheWuerfeln({ ...basis, tage: ['2026-12-16', '2026-12-17'], magNichtVon: (d) => abneigungen(personen, d === '2026-12-17' ? 'Schommi' : null) });
    expect(woche.find((w) => w.datum === '2026-12-16')?.rezept_id).toBe('p');
    expect(['c', 'k']).toContain(woche.find((w) => w.datum === '2026-12-17')?.rezept_id);
  });

  it('Prompts nennen, was wer nicht mag', () => {
    expect(magNichtZeile(personen)).toContain('Knoblauch, Champignons (Becky); Oliven (Schommi)');
    expect(magNichtZeile([])).toBeNull();
    const t = heuteText({ rezepte: [], bewertungen: [], gegessen: [], vorrat: [], personen, heute: '2026-12-16', planHeute: { fuer: 'Becky' } });
    expect(t).toContain('Knoblauch, Champignons (Becky)');
    expect(t).not.toContain('Oliven (Schommi)');
  });
});

describe('Was koche ich an einem anderen Tag?', async () => {
  const { heuteText } = await import('../src/claude.js');
  const basis = { rezepte: [], bewertungen: [], gegessen: [], vorrat: [], heute: '2026-12-15' };
  it('nennt den Tag und dessen Regeln', () => {
    const t = heuteText({ ...basis, tag: '2026-12-17', planHeute: { datum: '2026-12-17', fuer: 'Schommi', fisch_ok: true }, wunsch: 'was Schnelles' });
    expect(t).toContain('Abendessen für Donnerstag, 17.12.');
    expect(t).toContain('nur ich (Schommi)');
    expect(t).toContain('Fisch und Meeresfrüchte sind am Donnerstag erlaubt');
    expect(t).toContain('Worauf ich am Donnerstag Lust habe: was Schnelles');
  });
  it('ohne Tag bleibt es heute', () => {
    expect(heuteText(basis)).toContain('für heute (Dienstag, 15.12.)');
  });
});

describe('Ich brauche noch … (Symbole)', async () => {
  const { symbolVon, vorschlaege } = await import('../src/symbole.js');
  const { abteilungVon } = await import('../src/ordnung.js');
  it('erkennt Symbole, Spezielles vor Allgemeinem, kurze Wörter nur ganz', () => {
    expect(symbolVon('Karotte')).toBe('🥕');
    expect(symbolVon('Möhren')).toBe('🥕');
    expect(symbolVon('Süßkartoffeln')).toBe('🍠');
    expect(symbolVon('Kartoffeln, festkochend')).toBe('🥔');
    expect(symbolVon('Reis')).toBe('🍚');
    expect(symbolVon('Eier')).toBe('🥚');
    expect(symbolVon('Steak')).toBe('🥩');
    expect(symbolVon('Teelichter')).toBe('🕯️');
    expect(symbolVon('Quatsch')).toBeNull();
  });
  it('Vorschläge beim Tippen', () => {
    expect(vorschlaege('kar').map((k) => k.name)).toEqual(expect.arrayContaining(['Karotten', 'Kartoffeln']));
    expect(vorschlaege('klo')[0].name).toBe('Klopapier');
    expect(vorschlaege('')).toEqual([]);
  });
  it('Haushalt und Snacks bekommen eigene Bereiche', () => {
    expect(abteilungVon('Klopapier')).toBe('Drogerie & Haushalt');
    expect(abteilungVon('Schokolade')).toBe('Süßes & Snacks');
    expect(abteilungVon('Zitronensaft')).toBe('Obst & Gemüse');
    expect(abteilungVon('Teelichter')).toBe('Drogerie & Haushalt');
  });
});

describe('Reste mit Menge', () => {
  const rezept = { titel: 'Rahmnudeln', zutaten: [{ menge: '200 ml', name: 'Sahne' }, { menge: '250 g', name: 'Bandnudeln' }] };
  it('zieht eine genaue Menge ab', () => {
    const { liste } = einkaufsliste([rezept], [{ zutat: 'Sahne', status: 'da', menge: '100 ml' }]);
    const sahne = liste.find((e) => e.key === 'sahne');
    expect(sahne.menge).toBe('100 ml');
    expect(sahne.rest).toBe('100 ml');
  });
  it('blendet aus, wenn der Rest reicht', () => {
    const { liste, vorhanden } = einkaufsliste([rezept], [{ zutat: 'Sahne', status: 'da', menge: '0,25 l' }]);
    expect(liste.some((e) => e.key === 'sahne')).toBe(false);
    expect(vorhanden.some((e) => e.key === 'sahne')).toBe(true);
  });
  it('lässt eine grobe Menge mit Hinweis auf der Liste', () => {
    const { liste } = einkaufsliste([rezept], [{ zutat: 'Sahne', status: 'da', menge: 'etwa die Hälfte' }]);
    const sahne = liste.find((e) => e.key === 'sahne');
    expect(sahne.menge).toBe('200 ml');
    expect(sahne.rest).toBe('etwa die Hälfte');
  });
  it('ohne Menge wie bisher: gilt als da', () => {
    const { liste } = einkaufsliste([rezept], [{ zutat: 'Sahne', status: 'da' }]);
    expect(liste.some((e) => e.key === 'sahne')).toBe(false);
  });
});

describe('Gewürze', () => {
  it('erkennt Gewürze, aber keine frischen Kräuter', async () => {
    const { istGewuerz } = await import('../src/vorrat.js');
    for (const n of ['Garam Masala', 'Koriander, gemahlen', 'Ingwerpulver', 'Thymian, getrocknet', 'Gyrosgewürz', 'Kardamomkapseln', 'Fischsauce']) expect(istGewuerz(n), n).toBe(true);
    for (const n of ['Koriander', 'Ingwer', 'Thymian', 'Paprika', 'Chili', 'Sahne', 'Tomatenmark', 'Äpfel']) expect(istGewuerz(n), n).toBe(false);
  });
  it('fragt Gewürze nie als Rest ab, Sahne und Tomatenmark schon', async () => {
    const { vielleichtUebrig } = await import('../src/vorrat.js');
    const rezepte = [{ id: 'a', titel: 'Curry', zutaten: ['Sahne', 'Tomatenmark', 'Kurkuma', 'Garam Masala', 'Salz'].map((name) => ({ name, menge: '1' })) }];
    const einkaufAbgehakt = ['sahne', 'tomatenmark', 'kurkuma', 'garam masala', 'salz'].map((zutat) => ({ woche: '2026-12-16', zutat }));
    const f = vielleichtUebrig({ vorrat: [], rezepte, wochenplan: [{ datum: '2026-12-16', rezept_id: 'a' }], einkaufAbgehakt, heute: '2026-12-17' });
    expect(f.map((x) => x.name)).toEqual(['Sahne', 'Tomatenmark']);
  });
  it('unbekanntes Gewürz steht einmal auf der Liste, nach dem Abhaken nicht mehr', () => {
    const rezepte = [{ id: 'a', titel: 'Curry', portionen: 2, zutaten: [{ name: 'Garam Masala', menge: '1 TL' }, { name: 'Kurkuma', menge: '1 TL' }, { name: 'Salz', menge: '1 TL' }] }];
    const args = { wochenplan: [{ datum: '2026-12-18', rezept_id: 'a' }], rezepte, abgehakt: [], heute: '2026-12-17' };
    const vorher = gesamtListe({ ...args, vorrat: [] });
    expect(vorher.nachkaufen.map((g) => g.zutat).sort()).toEqual(['Garam Masala', 'Kurkuma']);
    expect(vorher.nachkaufen.every((g) => g.neu)).toBe(true);
    expect(vorher.offen.some((e) => /garam|kurkuma/i.test(e.name))).toBe(false);
    const nachher = gesamtListe({ ...args, vorrat: [{ zutat: 'Garam Masala', status: 'da' }, { zutat: 'Kurkuma', status: 'da' }] });
    expect(nachher.nachkaufen).toEqual([]);
    expect(gesamtListe({ ...args, wochenplan: [], vorrat: [] }).nachkaufen).toEqual([]); // ohne geplanten Abend nichts
  });
});

describe('Abwechslung und Reste', () => {
  it('trennt dringende Reste von haltbaren', async () => {
    const { restDringend } = await import('../src/vorrat.js');
    expect(restDringend({ zutat: 'Hähnchenbrust' })).toBe(true);
    expect(restDringend({ zutat: 'Basilikum' })).toBe(true);
    expect(restDringend({ zutat: 'Sahne' })).toBe(false);
    expect(restDringend({ zutat: 'Kartoffeln' })).toBe(false);
    expect(restDringend({ zutat: 'Blattspinat' })).toBe(false);
    expect(restDringend({ zutat: 'TK-Hähnchen' })).toBe(false);
  });
  it('nennt die letzten Abende mit Hauptzutaten', () => {
    const rezepte = [{ id: 's', titel: 'Spinat-Kartoffel-Gratin', zutaten: [{ name: 'Blattspinat', menge: '300 g' }, { name: 'Kartoffeln', menge: '500 g' }, { name: 'Sahne', menge: '200 ml' }, { name: 'Salz', menge: '1 TL' }] }];
    const t = heuteText({ rezepte, bewertungen: [], gegessen: [{ datum: '2026-12-17', rezept_id: 's' }], vorrat: [{ zutat: 'Blattspinat', status: 'da', seit: '2026-12-17' }], wochenplan: [], heute: '2026-12-18' });
    expect(t).toContain('Die letzten Abende gab es: Do: Spinat-Kartoffel-Gratin (Blattspinat, Kartoffeln, Sahne)');
    expect(t).not.toContain('Reste, die bald weg müssen');
    expect(t).toContain('Noch da und hält eine Weile');
  });
});

describe('Koch-Regeln aus Erfahrung', () => {
  it('stehen in jedem Prompt, der Rezepte schreibt', async () => {
    const c = await import('../src/claude.js');
    const r = { id: 'a', titel: 'Pasta', portionen: 2, dauer_min: 20, geraete: ['Topf'], tags: ['italienisch'], zutaten: [{ name: 'Nudeln', menge: '200 g' }], schritte: ['Kochen (ca. 10 Min.): los'] };
    const texte = [
      c.einzelRezeptText({ wunsch: 'Pizza', heute: '2026-12-18' }),
      c.heuteText({ rezepte: [r], bewertungen: [], gegessen: [], vorrat: [], heute: '2026-12-18' }),
      c.umschreibText(r, 'mehr Soße'),
    ];
    for (const t of texte) {
      expect(t).toContain('Soße großzügig bemessen');
      expect(t).toContain('was genau hinein kommt');
    }
  });
});
