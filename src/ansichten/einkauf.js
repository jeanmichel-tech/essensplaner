import { h, knopf, toast } from '../ui.js';
import { heute, kurzDatum, wochentagName } from '../datum.js';
import { normName } from '../einkauf.js';
import { nachAbteilung } from '../ordnung.js';
import { gesamtListe } from '../liste.js';

export default function einkauf(el, ctx) {
  const { daten, zustand } = ctx;
  const tag = heute();
  const l = gesamtListe({ wochenplan: daten.wochenplan, rezepte: daten.rezepte, vorrat: daten.vorrat, abgehakt: daten.einkauf_abgehakt, heute: tag });
  const ansicht = (zustand.ui.einkaufAnsicht ??= 'bereich');

  if (!l.abende.length && !l.nachkaufen.length) {
    el.append(h('div', { class: 'leer-zustand' },
      h('p', {}, 'Nichts zu kaufen. Die Liste entsteht aus allen geplanten Abenden ab heute und aus dem, was im Vorrat leer ist.'),
      knopf('Zum Wochenplan', () => ctx.navigiere('woche'), 'primaer'),
    ));
    return;
  }

  // Häkchen gelten pro Abend: Eine Zeile abhaken hakt sie für alle Abende ab, die sie brauchen.
  const abhaken = (key, tage) => ctx.aendern('einkauf_abgehakt', tage.map((d) => ({ woche: d, zutat: key })));
  const zuruecknehmen = (key, tage) => tage.forEach((d) => ctx.entfernen('einkauf_abgehakt', { woche: d, zutat: key }));
  const zeileVon = (begriff) => daten.vorrat.find((v) => normName(v.zutat) === normName(begriff));
  const wiederDa = (g) => {
    ctx.aendern('vorrat', { zutat: zeileVon(g.zutat)?.zutat ?? g.zutat, status: 'da', seit: tag });
    toast(`${g.zutat} ist wieder im Vorrat.`, 'ok');
  };

  const zeile = ({ name, detail, an, umschalten, marke }) => h('li', {},
    h('label', { class: `einkauf-zeile${an ? ' abgehakt' : ''}` },
      h('input', { type: 'checkbox', checked: an, onchange: umschalten }),
      h('span', { class: 'einkauf-text' },
        h('span', { class: 'einkauf-name' }, name, marke ? h('span', { class: 'marke marke-fast' }, marke) : null),
        detail ? h('span', { class: 'einkauf-detail' }, detail) : null,
      ),
    ));
  const zutatZeile = (e, an) => zeile({
    name: e.name,
    detail: [e.menge, e.rezepte.join(', ')].filter(Boolean).join(' für '),
    an,
    umschalten: () => (an ? zuruecknehmen(e.key, e.daten) : abhaken(e.key, e.daten)),
  });
  const nachkaufZeile = (g) => zeile({
    name: g.zutat,
    detail: g.rezepte.length ? `für ${g.rezepte.join(', ')}` : 'aus dem Vorrat',
    marke: 'leer',
    an: false,
    umschalten: () => wiederDa(g),
  });

  const ordner = (name, zahl, kinder, { offen = true, schluessel = name, klasse = '' } = {}) => {
    const zu = (zustand.ui.zuEinkauf ??= []);
    return h('details', {
      class: `ordner ${klasse}`.trim(),
      open: offen && !zu.includes(schluessel),
      ontoggle: (e) => {
        const rest = zustand.ui.zuEinkauf.filter((n) => n !== schluessel);
        zustand.ui.zuEinkauf = e.currentTarget.open ? rest : [...rest, schluessel];
      },
    },
      h('summary', { class: 'ordner-kopf' }, h('span', { class: 'ordner-name' }, name), h('span', { class: 'ordner-zahl' }, String(zahl))),
      h('ul', { class: 'einkauf-liste' }, kinder),
    );
  };

  const offenZahl = l.offen.length + l.nachkaufen.length;
  const bis = l.abende.at(-1)?.datum;
  el.append(
    h('p', { class: 'hinweis' }, l.abende.length
      ? `Für alle ${l.abende.length === 1 ? 'geplanten Abend' : `${l.abende.length} geplanten Abende`} ab heute${bis ? ` bis ${wochentagName(bis).slice(0, 2)} ${kurzDatum(bis)}` : ''}, dazu was im Vorrat leer ist.`
      : 'Kein Abend geplant, nur was im Vorrat leer ist.'),
    h('div', { class: 'segment zwei einkauf-ansicht', role: 'group', 'aria-label': 'Sortierung' },
      [['bereich', 'Nach Bereich im Laden'], ['rezept', 'Nach Rezept']].map(([wert, text]) => h('button', {
        type: 'button', class: 'segment-knopf', 'aria-pressed': String(ansicht === wert),
        onclick: () => { zustand.ui.einkaufAnsicht = wert; ctx.render(); },
      }, text))),
    h('p', { class: 'zaehler' }, offenZahl ? `Noch ${offenZahl} ${offenZahl === 1 ? 'Sache' : 'Sachen'} zu kaufen` : 'Alles eingekauft.'),
  );

  if (ansicht === 'bereich') {
    // Nachkaufen aus dem Vorrat gehört in den Bereich, in dem es im Laden liegt
    const alle = [
      ...l.offen.map((e) => ({ ...e, art: 'zutat' })),
      ...l.nachkaufen.map((g) => ({ ...g, name: g.zutat, menge: '', art: 'vorrat' })),
    ];
    if (alle.length) {
      el.append(h('div', { class: 'ordner-liste' }, nachAbteilung(alle).map((g) => ordner(g.name, g.eintraege.length,
        g.eintraege.map((e) => (e.art === 'vorrat' ? nachkaufZeile(e) : zutatZeile(e, false)))))));
    }
    if (l.imWagen.length) {
      el.append(
        h('div', { class: 'ordner-liste im-wagen-liste' },
          ordner('Im Wagen', l.imWagen.length, l.imWagen.map((e) => zutatZeile(e, true)), { offen: false, klasse: 'im-wagen' })),
        h('div', { class: 'knopf-stapel' },
          knopf('Häkchen zurücksetzen', () => l.imWagen.forEach((e) => zuruecknehmen(e.key, e.daten)), 'leise'),
        ),
      );
    }
  } else {
    // Pro Abend die Zutaten dieses Rezepts, abgehakt bleibt sichtbar
    const gruppen = l.abende.map((a) => ordner(
      `${wochentagName(a.datum).slice(0, 2)} ${kurzDatum(a.datum)} · ${a.rezept.titel}`,
      a.eintraege.filter((e) => !e.abgehakt).length,
      a.eintraege.length
        ? a.eintraege.map((e) => zeile({
          name: e.name, detail: e.menge, an: e.abgehakt,
          umschalten: () => (e.abgehakt ? zuruecknehmen(e.key, [a.datum]) : abhaken(e.key, [a.datum])),
        }))
        : [h('li', { class: 'einkauf-leer' }, 'Alles da.')],
      { schluessel: `abend-${a.datum}` },
    ));
    if (l.nachkaufen.length) gruppen.unshift(ordner('Vorrat nachkaufen', l.nachkaufen.length, l.nachkaufen.map(nachkaufZeile)));
    el.append(h('div', { class: 'ordner-liste' }, gruppen));
  }

  if (l.vorhanden.length) {
    el.append(h('details', { class: 'filter-klappe fussnote' },
      h('summary', {}, `${l.vorhanden.length} Zutaten habt ihr als Reste da`),
      h('p', {}, `${l.vorhanden.join(', ')}. Grundvorrat wie Zwiebeln, Gewürze und Öl steht nur drauf, wenn er im Vorrat leer ist.`),
    ));
  }
}

