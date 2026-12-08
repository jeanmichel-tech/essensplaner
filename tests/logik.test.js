import { describe, it, expect } from 'vitest';
import { parseMenge, zeileZuZutat, einkaufsliste } from '../src/einkauf.js';
import { istFisch, gesperrt, vorschlag, durchschnitt } from '../src/regeln.js';
import { planEinlesen, exportText } from '../src/claude.js';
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
      vorrat: [{ zutat: 'Nudeln', status: 'da' }],
      wochenplan: [],
      wochenTage,
      heute: '2026-12-08',
    });
    expect(text).toContain('Spaghetti Bolognese');
    expect(text).toContain('Anna: 4 „lecker“');
    expect(text).toContain('Sa 5.12.: Ofengemüse');
    expect(text).toContain('- da: Nudeln');
    expect(text).not.toContain('Lachs');
  });
});
