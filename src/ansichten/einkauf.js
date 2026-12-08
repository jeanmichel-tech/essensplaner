import { h, knopf } from '../ui.js';
import { heute, kurzDatum, wocheTage } from '../datum.js';
import { einkaufsliste } from '../einkauf.js';
import { wochenNav } from './woche.js';
import { HAUSHALT_PERSONEN, personenFuer } from '../kueche.js';
import { nachAbteilung, nichtKaufen } from '../ordnung.js';
import { standardBegriff, wirksamerVorrat } from '../vorrat.js';

export default function einkauf(el, ctx) {
  const { daten } = ctx;
  const woche = ctx.zustand.woche;
  const alleTage = wocheTage(woche);
  // Bereits vergangene Abende brauchen nichts mehr (außer die ganze Woche ist vorbei).
  const kommende = alleTage.filter((d) => d >= heute());
  const tage = kommende.length ? kommende : alleTage;

  // Jedes Rezept auf die Personen des Abends umrechnen (zusammen 2, allein 1).
  const rezepte = tage
    .map((d) => daten.wochenplan.find((p) => p.datum === d))
    .filter((p) => p?.rezept_id)
    .map((p) => {
      const r = daten.rezepte.find((x) => x.id === p.rezept_id);
      return r && { ...r, faktor: personenFuer(p) / (r.portionen || HAUSHALT_PERSONEN) };
    })
    .filter(Boolean);

  const ergebnis = einkaufsliste(rezepte, wirksamerVorrat({ vorrat: daten.vorrat, rezepte: daten.rezepte, heute: heute() }));
  const liste = zusammenfassen(ergebnis.liste.filter((e) => !nichtKaufen(e.name))); // Wasser kommt aus der Leitung
  const vorhanden = zusammenfassen(ergebnis.vorhanden);
  const abgehakt = new Set(daten.einkauf_abgehakt.filter((a) => a.woche === woche).map((a) => a.zutat));
  const offen = liste.filter((e) => !abgehakt.has(e.key));
  const erledigt = liste.filter((e) => abgehakt.has(e.key));

  el.append(wochenNav(ctx));

  if (!rezepte.length) {
    el.append(h('div', { class: 'leer-zustand' },
      h('p', {}, 'Für diese Woche ist noch nichts geplant. Die Liste entsteht aus dem Wochenplan.'),
      knopf('Zum Wochenplan', () => ctx.navigiere('woche'), 'primaer'),
    ));
    return;
  }

  const umschalten = (e) => {
    if (abgehakt.has(e.key)) ctx.entfernen('einkauf_abgehakt', { woche, zutat: e.key });
    else ctx.aendern('einkauf_abgehakt', { woche, zutat: e.key });
  };

  const zeile = (e) => h('li', {},
    h('label', { class: `einkauf-zeile${abgehakt.has(e.key) ? ' abgehakt' : ''}` },
      h('input', { type: 'checkbox', checked: abgehakt.has(e.key), onchange: () => umschalten(e) }),
      h('span', { class: 'einkauf-text' },
        h('span', { class: 'einkauf-name' }, e.name, e.status === 'fast leer' ? h('span', { class: 'marke marke-fast' }, 'fast leer') : null),
        h('span', { class: 'einkauf-detail' }, [e.menge, e.rezepte.join(', ')].filter(Boolean).join(' für ')),
      ),
    ));

  el.append(h('p', { class: 'hinweis' }, `${tage.length < 7 ? `Für die Abende ab ${kurzDatum(tage[0]).replace(/\.$/, '')}. ` : ''}Mengen für ${HAUSHALT_PERSONEN} Personen, an „Nur …“-Abenden für eine.`));
  el.append(h('p', { class: 'zaehler' }, offen.length
    ? `Noch ${offen.length} von ${liste.length} Zutaten`
    : 'Alles eingekauft.'));

  // Nach Abteilung im Laden, jede Gruppe lässt sich einklappen
  const zu = (ctx.zustand.ui.zuAbteilungen ??= []);
  if (offen.length) {
    el.append(h('div', { class: 'ordner-liste' }, nachAbteilung(offen).map((g) => h('details', {
      class: 'ordner',
      open: !zu.includes(g.name),
      ontoggle: (e) => {
        const rest = ctx.zustand.ui.zuAbteilungen.filter((n) => n !== g.name);
        ctx.zustand.ui.zuAbteilungen = e.currentTarget.open ? rest : [...rest, g.name];
      },
    },
      h('summary', { class: 'ordner-kopf' },
        h('span', { class: 'ordner-name' }, g.name),
        h('span', { class: 'ordner-zahl' }, String(g.eintraege.length)),
      ),
      h('ul', { class: 'einkauf-liste' }, g.eintraege.map(zeile)),
    ))));
  }

  if (erledigt.length) {
    el.append(
      h('details', { class: 'ordner im-wagen' },
        h('summary', { class: 'ordner-kopf' },
          h('span', { class: 'ordner-name' }, 'Im Wagen'),
          h('span', { class: 'ordner-zahl fertig' }, String(erledigt.length)),
        ),
        h('ul', { class: 'einkauf-liste' }, erledigt.map(zeile)),
      ),
      h('div', { class: 'knopf-stapel' },
        knopf('Häkchen zurücksetzen', () => erledigt.forEach((e) => ctx.entfernen('einkauf_abgehakt', { woche, zutat: e.key })), 'leise'),
      ),
    );
  }

  if (vorhanden.length) {
    el.append(h('details', { class: 'filter-klappe fussnote' },
      h('summary', {}, `${vorhanden.length} Zutaten habt ihr schon da`),
      h('p', {}, `Grundvorrat und Reste: ${vorhanden.map((e) => e.name).join(', ')}. Ist etwas davon leer, tippe es im Vorrat an.`),
    ));
  }
}

/** Varianten wie „Basmati-Reis“ und „Sushi Reis“ als eine Zeile „Reis“. */
function zusammenfassen(eintraege) {
  const gruppen = new Map();
  for (const e of eintraege) {
    const begriff = standardBegriff(e.name);
    const key = begriff ? begriff.toLowerCase() : e.key;
    const g = gruppen.get(key);
    if (!g) { gruppen.set(key, { ...e, key, name: begriff ?? e.name, rezepte: [...e.rezepte] }); continue; }
    g.menge = [...new Set([g.menge, e.menge].filter(Boolean))].join(' + ');
    g.rezepte = [...new Set([...g.rezepte, ...e.rezepte])];
    g.status ??= e.status;
  }
  return [...gruppen.values()];
}
