import { h, knopf, toast, zeichnung } from '../ui.js';
import { heute, kurzDatum, wochentagName } from '../datum.js';

export default function log(el, ctx) {
  const { daten } = ctx;
  const sortiert = [...daten.rezepte].sort((a, b) => a.titel.localeCompare(b.titel, 'de'));
  const datum = h('input', { class: 'eingabe kurz', type: 'date', value: heute(), max: heute(), 'aria-label': 'Datum' });
  const rezept = h('select', { class: 'eingabe', 'aria-label': 'Rezept' },
    h('option', { value: '' }, 'Rezept wählen …'),
    sortiert.map((r) => h('option', { value: r.id }, r.titel)));

  el.append(
    h('section', { class: 'abschnitt eintragen' },
      h('h2', {}, 'Gegessen eintragen'),
      h('div', { class: 'zeile' }, datum, rezept),
      knopf('Eintragen', () => {
        if (!datum.value) return toast('Bitte ein Datum wählen.');
        if (!rezept.value) return toast('Bitte ein Rezept wählen.');
        if (daten.gegessen.some((g) => g.datum === datum.value && g.rezept_id === rezept.value)) return toast('Steht für diesen Tag schon im Log.');
        ctx.aendern('gegessen', { id: crypto.randomUUID(), datum: datum.value, rezept_id: rezept.value });
        toast('Eingetragen.', 'ok');
      }, 'primaer'),
    ),
  );

  const eintraege = [...daten.gegessen].sort((a, b) => b.datum.localeCompare(a.datum));
  if (!eintraege.length) {
    el.append(h('div', { class: 'leer-zustand' }, zeichnung('topf'), h('p', {}, 'Noch nichts eingetragen. Tipp: In der Woche kannst du bei heute und vergangenen Abenden „Gegessen?“ antippen.')));
    return;
  }

  const titel = new Map(daten.rezepte.map((r) => [r.id, r.titel]));
  el.append(h('ul', { class: 'log-liste' }, eintraege.map((g) => h('li', { class: 'log-zeile' },
    h('span', { class: 'log-datum' }, h('span', {}, wochentagName(g.datum).slice(0, 2)), h('strong', {}, kurzDatum(g.datum))),
    titel.has(g.rezept_id)
      ? h('button', { type: 'button', class: 'log-titel', onclick: () => ctx.navigiere('rezept', g.rezept_id) }, titel.get(g.rezept_id))
      : h('span', { class: 'log-titel' }, 'Gelöschtes Rezept'),
    h('button', {
      type: 'button',
      class: 'entfernen',
      'aria-label': `Eintrag vom ${kurzDatum(g.datum)} löschen`,
      onclick: () => { if (confirm('Diesen Log-Eintrag löschen?')) ctx.entfernen('gegessen', { id: g.id }); },
    }, '×'),
  ))));
}
