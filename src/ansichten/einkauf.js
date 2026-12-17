import { h, knopf, toast, ich, zeichnung } from '../ui.js';
import { heute, kurzDatum, wochentagName } from '../datum.js';
import { normName, zeileZuZutat } from '../einkauf.js';
import { symbolVon, eintragVon, vorschlaege, OFT } from '../symbole.js';
import { nachAbteilung } from '../ordnung.js';
import { gesamtListe } from '../liste.js';

export default function einkauf(el, ctx) {
  const { daten, zustand } = ctx;
  const tag = heute();
  const l = gesamtListe({ wochenplan: daten.wochenplan, rezepte: daten.rezepte, vorrat: daten.vorrat, abgehakt: daten.einkauf_abgehakt, heute: tag });
  const ansicht = (zustand.ui.einkaufAnsicht ??= 'bereich');

  // Eigene Einträge („Ich brauche noch …“)
  const extras = daten.einkauf_extra ?? [];
  const extraOffen = extras.filter((x) => !x.gekauft_am).sort((a, b) => a.erstellt_am.localeCompare(b.erstellt_am));
  const extraWagen = extras.filter((x) => x.gekauft_am && x.gekauft_am.slice(0, 10) >= tag);

  el.append(braucheNoch(ctx, extraOffen, extras));

  if (!l.abende.length && !l.nachkaufen.length && !extraOffen.length && !extraWagen.length) {
    el.append(h('div', { class: 'leer-zustand' },
      zeichnung('korb'),
      h('p', {}, 'Nichts zu kaufen. Die Liste entsteht aus allen geplanten Abenden ab heute, aus dem, was im Vorrat leer ist, und aus dem, was ihr oben eintragt.'),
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
    toast(g.neu ? `${g.zutat} steht jetzt im Vorrat. Ist es leer, dort antippen.` : `${g.zutat} ist wieder im Vorrat.`, 'ok');
  };

  const zeile = ({ name, detail, an, umschalten, marke, weg }) => h('li', { class: weg ? 'mit-weg' : null },
    h('label', { class: `einkauf-zeile${an ? ' abgehakt' : ''}` },
      h('input', { type: 'checkbox', checked: an, onchange: umschalten }),
      h('span', { class: 'einkauf-symbol', 'aria-hidden': 'true' }, symbolVon(name) ?? ''),
      h('span', { class: 'einkauf-text' },
        h('span', { class: 'einkauf-name' }, name, marke ? h('span', { class: 'marke marke-fast' }, marke) : null),
        detail ? h('span', { class: 'einkauf-detail' }, detail) : null,
      ),
    ),
    weg ? h('button', { type: 'button', class: 'einkauf-weg', 'aria-label': `${name} von der Liste nehmen`, onclick: weg }, '×') : null,
  );
  const extraZeile = (x) => zeile({
    name: x.name,
    detail: [x.menge, x.von && x.von !== ich() ? `notiert von ${x.von}` : null].filter(Boolean).join(', '),
    an: !!x.gekauft_am,
    // Nur die Spalten der Tabelle schicken (in der Bereich-Ansicht hängt intern noch „art“ dran)
    umschalten: () => ctx.aendern('einkauf_extra', {
      id: x.id, name: x.name, menge: x.menge ?? '', von: x.von ?? null, erstellt_am: x.erstellt_am,
      gekauft_am: x.gekauft_am ? null : new Date().toISOString(),
    }),
    weg: x.gekauft_am ? null : () => ctx.entfernen('einkauf_extra', { id: x.id }),
  });
  const zutatZeile = (e, an) => zeile({
    name: e.name,
    detail: [[e.menge, e.rezepte.join(', ')].filter(Boolean).join(' für '), e.rest ? `Rest da: ${e.rest}` : null].filter(Boolean).join(' · '),
    an,
    umschalten: () => (an ? zuruecknehmen(e.key, e.daten) : abhaken(e.key, e.daten)),
  });
  const nachkaufZeile = (g) => zeile({
    name: g.zutat,
    detail: g.neu
      ? `für ${g.rezepte.join(', ')} · einmal abhaken, dann steht es im Vorrat`
      : g.rezepte.length ? `für ${g.rezepte.join(', ')}` : 'aus dem Vorrat',
    marke: g.neu ? 'neu' : 'leer',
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

  const offenZahl = l.offen.length + l.nachkaufen.length + extraOffen.length;
  const bis = l.abende.at(-1)?.datum;
  el.append(
    h('p', { class: 'hinweis' }, l.abende.length
      ? `Für alle ${l.abende.length === 1 ? 'geplanten Abend' : `${l.abende.length} geplanten Abende`} ab heute${bis ? ` bis ${wochentagName(bis).slice(0, 2)} ${kurzDatum(bis)}` : ''}, dazu was im Vorrat leer ist und was ihr notiert habt.`
      : 'Kein Abend geplant: was im Vorrat leer ist und was ihr notiert habt.'),
    h('div', { class: 'segment zwei einkauf-ansicht', role: 'group', 'aria-label': 'Sortierung' },
      [['bereich', 'Nach Bereich im Laden'], ['rezept', 'Nach Rezept']].map(([wert, text]) => h('button', {
        type: 'button', class: 'segment-knopf', 'aria-pressed': String(ansicht === wert),
        onclick: () => { zustand.ui.einkaufAnsicht = wert; ctx.render(); },
      }, text))),
    offenZahl || !(l.imWagen.length || extraWagen.length)
      ? h('p', { class: 'zaehler' }, offenZahl ? `Noch ${offenZahl} ${offenZahl === 1 ? 'Sache' : 'Sachen'} zu kaufen` : 'Alles eingekauft.')
      : h('div', { class: 'alles-im-wagen', role: 'status' }, zeichnung('surfer'), h('strong', {}, 'Alles im Wagen!'), h('span', {}, 'Ab nach Hause, der Abend kann kommen.')),
  );

  if (ansicht === 'bereich') {
    // Nachkaufen aus dem Vorrat gehört in den Bereich, in dem es im Laden liegt
    const alle = [
      ...l.offen.map((e) => ({ ...e, art: 'zutat' })),
      ...l.nachkaufen.map((g) => ({ ...g, name: g.zutat, menge: '', art: 'vorrat' })),
      ...extraOffen.map((x) => ({ ...x, art: 'extra' })),
    ];
    if (alle.length) {
      el.append(h('div', { class: 'ordner-liste' }, nachAbteilung(alle).map((g) => ordner(g.name, g.eintraege.length,
        g.eintraege.map((e) => (e.art === 'vorrat' ? nachkaufZeile(e) : e.art === 'extra' ? extraZeile(e) : zutatZeile(e, false)))))));
    }
    if (l.imWagen.length || extraWagen.length) {
      const zahl = l.imWagen.length + extraWagen.length;
      el.append(
        h('div', { class: 'ordner-liste im-wagen-liste' },
          ordner('Im Wagen', zahl, [...l.imWagen.map((e) => zutatZeile(e, true)), ...extraWagen.map(extraZeile)], { offen: false, klasse: 'im-wagen' })),
        h('div', { class: 'knopf-stapel' },
          knopf('Häkchen zurücksetzen', () => {
            l.imWagen.forEach((e) => zuruecknehmen(e.key, e.daten));
            if (extraWagen.length) ctx.aendern('einkauf_extra', extraWagen.map((x) => ({ ...x, gekauft_am: null })));
          }, 'leise'),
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
          name: e.name, detail: [e.menge, e.rest ? `Rest da: ${e.rest}` : null].filter(Boolean).join(' · '), an: e.abgehakt,
          umschalten: () => (e.abgehakt ? zuruecknehmen(e.key, [a.datum]) : abhaken(e.key, [a.datum])),
        }))
        : [h('li', { class: 'einkauf-leer' }, 'Alles da.')],
      { schluessel: `abend-${a.datum}` },
    ));
    if (l.nachkaufen.length) gruppen.unshift(ordner(l.nachkaufen.some((g) => !g.neu) ? 'Vorrat nachkaufen' : 'Gewürze & Vorrat', l.nachkaufen.length, l.nachkaufen.map(nachkaufZeile)));
    if (extraOffen.length || extraWagen.length) gruppen.unshift(ordner('Notiert', extraOffen.length, [...extraOffen, ...extraWagen].map(extraZeile)));
    el.append(h('div', { class: 'ordner-liste' }, gruppen));
  }

  if (l.vorhanden.length) {
    el.append(h('details', { class: 'filter-klappe fussnote' },
      h('summary', {}, `${l.vorhanden.length} Zutaten habt ihr als Reste da`),
      h('p', {}, `${l.vorhanden.join(', ')}. Grundvorrat wie Zwiebeln, Gewürze und Öl steht nur drauf, wenn er im Vorrat leer ist.`),
    ));
  }
}


/**
 * „Ich brauche noch …“: Feld mit Kacheln. Beim Tippen passende Vorschläge mit Symbol,
 * ohne Text das zuletzt Gekaufte und was man oft braucht. Antippen setzt es auf die Liste.
 */
function braucheNoch(ctx, offen, alle) {
  const ui = ctx.zustand.ui;
  const aufListe = (name) => offen.some((x) => normName(x.name) === normName(name));
  const zuletzt = [];
  for (const x of [...alle].filter((x) => x.gekauft_am).sort((a, b) => b.gekauft_am.localeCompare(a.gekauft_am))) {
    if (!zuletzt.some((n) => normName(n) === normName(x.name))) zuletzt.push(x.name);
  }

  function hinzu(text) {
    const z = zeileZuZutat(text);
    if (!z?.name) return;
    const name = z.name.charAt(0).toUpperCase() + z.name.slice(1);
    // Wie ein Schalter: was schon drauf steht, nimmt ein Tipp wieder runter
    const da = offen.find((x) => normName(x.name) === normName(name));
    if (da) { ctx.entfernen('einkauf_extra', { id: da.id }); toast(`${da.name} ist wieder runter von der Liste.`); return; }
    ui.brauche = '';
    ctx.aendern('einkauf_extra', { id: crypto.randomUUID(), name, menge: z.menge ?? '', von: ich() || null, erstellt_am: new Date().toISOString(), gekauft_am: null });
    toast(`${symbolVon(name) ?? '✓'} ${name} steht auf der Liste.`, 'ok');
  }

  const kachel = (name, emoji, extra = '') => h('button', {
    type: 'button', class: `kachel${aufListe(name) ? ' drauf' : ''}${extra}`,
    'aria-label': aufListe(name) ? `${name} steht drauf, antippen nimmt es runter` : `${name} auf die Liste`,
    onclick: () => hinzu(name),
  },
    h('span', { class: 'kachel-symbol', 'aria-hidden': 'true' }, emoji ?? name.charAt(0).toUpperCase()),
    h('span', { class: 'kachel-name' }, name),
  );

  const kacheln = h('div', { class: 'kacheln' });
  const titel = h('p', { class: 'kacheln-titel' });
  function zeigen() {
    const t = (ui.brauche ?? '').trim();
    if (t) {
      const z = zeileZuZutat(t);
      const treffer = vorschlaege(z?.name ?? t, 11);
      const genau = treffer.some((k) => normName(k.name) === normName(z?.name ?? t));
      titel.textContent = 'Antippen zum Hinzufügen';
      kacheln.replaceChildren(
        ...(genau ? [] : [kachel(t, symbolVon(t), ' eigene')]),
        ...treffer.map((k) => kachel(k.name, k.emoji)),
      );
    } else {
      const namen = [...zuletzt.slice(0, 8), ...OFT.map((k) => k.name).filter((n) => !zuletzt.some((z) => normName(z) === normName(n)))].slice(0, 12);
      titel.textContent = zuletzt.length ? 'Zuletzt gekauft und oft gebraucht' : 'Oft gebraucht';
      kacheln.replaceChildren(...namen.map((n) => kachel(n, symbolVon(n) ?? eintragVon(n)?.emoji)));
    }
  }
  zeigen();

  const feld = h('input', {
    class: 'eingabe brauche-feld', type: 'text', value: ui.brauche ?? '', placeholder: 'Ich brauche noch …',
    autocomplete: 'off', autocapitalize: 'sentences', enterkeyhint: 'done', 'aria-label': 'Ich brauche noch',
    oninput: (e) => { ui.brauche = e.target.value; zeigen(); },
    onkeydown: (e) => { if (e.key === 'Enter') { e.preventDefault(); hinzu(e.target.value); } },
  });

  const oeffne = (an) => { ui.braucheOffen = an; bereich.classList.toggle('offen', an); };
  feld.addEventListener('focus', () => oeffne(true));
  const bereich = h('section', { class: `brauche${ui.braucheOffen ? ' offen' : ''}` },
    h('div', { class: 'brauche-zeile' },
      feld,
      h('button', {
        type: 'button', class: 'brauche-knopf', 'aria-label': 'Hinzufügen',
        onclick: () => { if ((ui.brauche ?? '').trim()) hinzu(ui.brauche); else { oeffne(true); feld.focus(); } },
      }, '+'),
    ),
    h('div', { class: 'brauche-vorschlaege' },
      h('div', { class: 'kacheln-kopf' }, titel, h('button', { type: 'button', class: 'kacheln-zu', onclick: () => { ui.brauche = ''; feld.value = ''; zeigen(); oeffne(false); } }, 'Fertig')),
      kacheln,
    ),
  );
  return bereich;
}
