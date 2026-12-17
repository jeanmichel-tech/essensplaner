// Die Einkaufsliste: eine durchgehende Liste für alle geplanten Abende ab heute, egal welche Woche.
// Häkchen gelten pro Abend und Zutat (einkauf_abgehakt.woche = Datum des Abends).
// Kommt ein Abend mit derselben Zutat dazu, steht sie wieder offen, nur mit der neuen Menge.
import { einkaufsliste, normName } from './einkauf.js';
import { HAUSHALT_PERSONEN, personenFuer } from './kueche.js';
import { nichtKaufen } from './ordnung.js';
import { grundBegriff, grundvorrat, istLeer, standardBegriff, wirksamerVorrat } from './vorrat.js';

/** Schlüssel einer Zeile: Varianten wie „Basmati-Reis“ und „Sushi Reis“ werden eins. */
export const zeilenKey = (name) => standardBegriff(name)?.toLowerCase() ?? normName(name);
const zeilenName = (name) => standardBegriff(name) ?? name.trim();

/** Zeilen aus mehreren Rezepten zusammenzählen und Varianten zusammenlegen. */
function sammeln(rezepte, vorrat) {
  const { liste, vorhanden } = einkaufsliste(rezepte, vorrat);
  const gruppen = new Map();
  for (const e of liste) {
    const key = zeilenKey(e.name);
    const g = gruppen.get(key);
    if (!g) { gruppen.set(key, { ...e, key, name: zeilenName(e.name), rezepte: [...e.rezepte] }); continue; }
    g.menge = [...new Set([g.menge, e.menge].filter(Boolean))].join(' + ');
    g.rezepte = [...new Set([...g.rezepte, ...e.rezepte])];
    g.rest ??= e.rest;
  }
  return { liste: [...gruppen.values()], vorhanden };
}

/**
 * @returns {{
 *   abende: [{datum, rezept, eintraege: [{key, name, menge, abgehakt}]}],
 *   offen: [{key, name, menge, rezepte, daten}],
 *   imWagen: [{key, name, menge, rezepte, daten}],
 *   nachkaufen: [{zutat, rezepte}],
 *   vorhanden: string[],
 * }}
 */
export function gesamtListe({ wochenplan, rezepte, vorrat, abgehakt, heute }) {
  const vw = wirksamerVorrat({ vorrat, rezepte, heute });
  const haken = new Set(abgehakt.map((a) => `${a.woche}|${a.zutat}`));
  const kaufen = (z) => !nichtKaufen(z.name) && !grundBegriff(z.name, vorrat); // Grundvorrat läuft über „Nachkaufen“

  const abende = wochenplan
    .filter((p) => p.rezept_id && p.datum >= heute)
    .sort((a, b) => a.datum.localeCompare(b.datum))
    .map((p) => {
      const r = rezepte.find((x) => x.id === p.rezept_id);
      return r && { datum: p.datum, rezept: { ...r, faktor: personenFuer(p) / (r.portionen || HAUSHALT_PERSONEN) } };
    })
    .filter(Boolean);

  const offeneRezepte = [];
  const gekaufteRezepte = [];
  const datenVon = { offen: new Map(), imWagen: new Map() };
  const vorhanden = new Set();
  for (const a of abende) {
    const zutaten = (a.rezept.zutaten ?? []).filter(kaufen);
    const { liste, vorhanden: da } = sammeln([{ ...a.rezept, zutaten }], vw);
    da.forEach((e) => vorhanden.add(e.name));
    a.eintraege = liste.map((e) => ({ ...e, abgehakt: haken.has(`${a.datum}|${e.key}`) }));
    const istGekauft = (z) => haken.has(`${a.datum}|${zeilenKey(z.name)}`);
    offeneRezepte.push({ ...a.rezept, zutaten: zutaten.filter((z) => !istGekauft(z)) });
    gekaufteRezepte.push({ ...a.rezept, zutaten: zutaten.filter(istGekauft) });
    for (const e of a.eintraege) {
      const m = datenVon[e.abgehakt ? 'imWagen' : 'offen'];
      m.set(e.key, [...(m.get(e.key) ?? []), a.datum]);
    }
  }
  const mitDaten = (liste, m) => liste.map((e) => ({ ...e, daten: m.get(e.key) ?? [] }));

  // Leerer Grundvorrat steht immer drauf, auch ohne geplantes Rezept
  // Gewürze, von denen die App noch nicht weiß, ob ihr sie habt: nur wenn ein geplanter Abend sie braucht.
  const nachkaufen = grundvorrat(vorrat, rezepte)
    .map((g) => ({
      zutat: g.zutat,
      neu: g.status === 'unbekannt',
      leer: istLeer(g.status),
      rezepte: [...new Set(abende.filter((a) => (a.rezept.zutaten ?? []).some((z) => normName(grundBegriff(z.name, vorrat) ?? '') === normName(g.zutat))).map((a) => a.rezept.titel))],
    }))
    .filter((g) => g.leer || (g.neu && g.rezepte.length))
    .map(({ leer, ...g }) => g);

  return {
    abende,
    offen: mitDaten(sammeln(offeneRezepte, vw).liste, datenVon.offen),
    imWagen: mitDaten(sammeln(gekaufteRezepte, vw).liste, datenVon.imWagen),
    nachkaufen,
    vorhanden: [...vorhanden].sort((a, b) => a.localeCompare(b, 'de')),
  };
}
