import { h, knopf, toast } from '../ui.js';
import { normName } from '../einkauf.js';
import { heute } from '../datum.js';
import { nachAbteilung } from '../ordnung.js';
import { RESTE_TAGE, grundBegriff, grundvorrat, istLeer, reste, standardBegriff, vielleichtUebrig } from '../vorrat.js';
import { mengeWahl } from '../uebrig.js';

/**
 * Vorrat in drei Teilen:
 * 1. Frage nach dem Kochen: Ist von den eingekauften Sachen noch was übrig?
 * 2. Reste: frisch übrig, verfallen nach RESTE_TAGE Tagen von selbst.
 * 3. Grundvorrat: immer da. Nur antippen, wenn etwas leer ist, dann steht es auf der Einkaufsliste.
 */
export default function vorrat(el, ctx) {
  const { daten, zustand } = ctx;
  const tag = heute();
  const zeileVon = (name) => daten.vorrat.find((v) => normName(v.zutat) === normName(name));
  const setze = (name, felder) => ctx.aendern('vorrat', { zutat: zeileVon(name)?.zutat ?? name, status: 'da', ...felder });

  const fragen = vielleichtUebrig({ ...daten, einkaufAbgehakt: daten.einkauf_abgehakt, heute: tag });
  const frisch = reste(daten.vorrat, tag);
  const grund = grundvorrat(daten.vorrat, daten.rezepte);
  const leer = grund.filter((g) => istLeer(g.status));

  // 1. Frage nach dem Kochen
  if (fragen.length) {
    el.append(h('section', { class: 'frage-karte' },
      h('h2', {}, 'Noch was übrig vom Kochen?'),
      h('p', {}, 'Das habt ihr für die letzten Abende gekauft. Was noch da ist, merkt sich die App eine Woche lang und plant es ein.'),
      h('ul', { class: 'frage-liste' }, fragen.map((f) => {
        const waehlt = zustand.ui.mengeFrage === f.key;
        return h('li', { class: `frage-zeile${waehlt ? ' mit-menge' : ''}` },
          h('span', { class: 'frage-text' }, h('strong', {}, f.name), h('span', {}, f.rezept)),
          h('div', { class: 'frage-knoepfe' },
            h('button', { type: 'button', class: 'segment-knopf ja', 'aria-pressed': String(waehlt), onclick: () => { zustand.ui.mengeFrage = f.key; ctx.render(); } }, 'Ja'),
            h('button', { type: 'button', class: 'segment-knopf', onclick: () => setze(f.name, { status: 'leer', seit: tag, menge: null }) }, 'Nein'),
          ),
          waehlt ? mengeWahl(f.menge, (m) => { zustand.ui.mengeFrage = null; setze(f.name, { status: 'da', seit: tag, menge: m }); }) : null,
        );
      })),
    ));
  }

  // Leerer Grundvorrat steht oben, damit er nicht in den Ordnern verschwindet
  if (leer.length) {
    el.append(
      h('h2', { class: 'zwischentitel' }, 'Nachkaufen'),
      h('p', { class: 'hinweis' }, 'Steht auf der Einkaufsliste. Antippen, wenn es wieder da ist.'),
      h('div', { class: 'chips' }, leer.map((g) => h('button', {
        type: 'button', class: 'chip chip-leer', 'aria-pressed': 'true',
        onclick: () => setze(g.zutat, { status: 'da', seit: tag }),
      }, g.zutat))),
    );
  }

  // 2. Reste
  el.append(h('h2', { class: 'zwischentitel' }, 'Reste'));
  el.append(frisch.length
    ? h('ul', { class: 'reste-liste' }, frisch.map((r) => h('li', { class: 'rest-zeile' },
      h('span', { class: 'frage-text' },
        h('strong', {}, r.zutat),
        h('span', {}, [r.menge, r.tage === 0 ? 'seit heute' : r.tage === 1 ? 'seit gestern' : `seit ${r.tage} Tagen`].filter(Boolean).join(' · ')),
      ),
      h('div', { class: 'rest-knoepfe' },
        knopf(r.menge ? 'Menge' : 'Wie viel?', () => { zustand.ui.restMenge = zustand.ui.restMenge === r.zutat ? null : r.zutat; ctx.render(); }, 'leise'),
        knopf('Aufgebraucht', () => setze(r.zutat, { status: 'leer', seit: tag, menge: null }), 'leise'),
      ),
      zustand.ui.restMenge === r.zutat
        ? mengeWahl(r.menge ?? '', (m) => { zustand.ui.restMenge = null; setze(r.zutat, { status: 'da', seit: r.seit, menge: m }); })
        : null,
    )))
    : h('p', { class: 'hinweis' }, `Gerade keine Reste. Nach dem Kochen fragt die App hier nach, was übrig ist. Reste zählen ${RESTE_TAGE} Tage lang.`));

  // 3. Grundvorrat in Ordnern nach Abteilung, alle zu
  zustand.ui.offenerVorrat ??= [];
  el.append(
    h('h2', { class: 'zwischentitel' }, 'Grundvorrat'),
    h('p', { class: 'hinweis' }, 'Ist immer da und kommt nie auf die Einkaufsliste. Tippe an, was leer ist. Gestrichelte Gewürze hat noch niemand bestätigt: antippen, wenn ihr sie habt.'),
    h('div', { class: 'ordner-liste' }, nachAbteilung(grund.map((g) => ({ ...g, name: g.zutat }))).map((gruppe) => {
      const leerZahl = gruppe.eintraege.filter((g) => istLeer(g.status)).length;
      return h('details', {
        class: 'ordner',
        open: zustand.ui.offenerVorrat.includes(gruppe.name),
        ontoggle: (e) => {
          const rest = zustand.ui.offenerVorrat.filter((n) => n !== gruppe.name);
          zustand.ui.offenerVorrat = e.currentTarget.open ? [...rest, gruppe.name] : rest;
        },
      },
        h('summary', { class: 'ordner-kopf' },
          h('span', { class: 'ordner-name' }, gruppe.name),
          h('span', { class: `ordner-zahl${leerZahl ? ' warnung' : ''}` }, leerZahl ? `${leerZahl} leer` : String(gruppe.eintraege.length)),
        ),
        h('div', { class: 'chips ordner-chips' }, gruppe.eintraege.map((g) => h('button', {
          type: 'button',
          class: `chip chip-vorrat${g.status === 'unbekannt' ? ' chip-unbekannt' : ''}`,
          'aria-pressed': String(istLeer(g.status)),
          'aria-label': `${g.zutat}: ${g.status === 'da' ? 'da' : g.status === 'unbekannt' ? 'noch nicht bestätigt, antippen wenn da' : 'leer'}`,
          onclick: () => setze(g.zutat, { status: g.status === 'da' ? 'leer' : 'da', seit: tag }),
        }, g.zutat))),
      );
    })),
    grundAnpassen(ctx, setze),
  );
}

/** Suchen, hinzufügen oder aus dem Grundvorrat nehmen. */
function grundAnpassen(ctx, setze) {
  const { daten, zustand } = ctx;
  zustand.ui.vorratSuche ??= '';
  const bekannte = new Map();
  for (const r of daten.rezepte) for (const z of r.zutaten ?? []) {
    const k = normName(z.name);
    if (k && !bekannte.has(k)) bekannte.set(k, z.name.trim());
  }
  for (const v of daten.vorrat) bekannte.set(normName(v.zutat), v.zutat);

  const treffer = h('div', { class: 'chips' });
  function zeichne() {
    const s = normName(zustand.ui.vorratSuche);
    if (!s) { treffer.replaceChildren(); return; }
    // Varianten zum Sammelbegriff zusammenfassen: „Basmati-Reis“ zeigt „Reis“
    const passend = [...new Set([...bekannte.values()]
      .filter((n) => normName(n).includes(s) || normName(standardBegriff(n) ?? '').includes(s))
      .map((n) => standardBegriff(n) ?? n))]
      .sort((a, b) => a.localeCompare(b, 'de')).slice(0, 12);
    const neu = !bekannte.has(s) && !passend.some((n) => normName(n) === s);
    treffer.replaceChildren(
      ...passend.map((n) => {
        const drin = grundBegriff(n, daten.vorrat) != null;
        return h('button', {
          type: 'button', class: `chip${drin ? ' chip-raus' : ''}`,
          onclick: () => {
            // Feste Begriffe: false nimmt heraus, null holt zurück. Eigene Zutaten: true/false.
            const fest = standardBegriff(n) === n;
            setze(n, { basis: drin ? false : (fest ? null : true), status: 'da', seit: null });
            toast(drin ? `„${n}“ ist jetzt kein Grundvorrat mehr.` : `„${n}“ gehört jetzt zum Grundvorrat.`, 'ok');
          },
        }, drin ? `− ${n}` : `+ ${n}`);
      }),
      neu ? h('button', {
        type: 'button', class: 'chip',
        onclick: () => {
          const name = zustand.ui.vorratSuche.trim();
          setze(name, { basis: true, status: 'da', seit: null });
          zustand.ui.vorratSuche = '';
          toast(`„${name}“ gehört jetzt zum Grundvorrat.`, 'ok');
        },
      }, `+ „${zustand.ui.vorratSuche.trim()}“ neu`) : null,
    );
  }
  zeichne();

  return h('details', { class: 'filter-klappe grund-anpassen', open: !!zustand.ui.vorratSuche },
    h('summary', {}, 'Grundvorrat anpassen'),
    h('p', { class: 'hinweis' }, 'Zutat suchen. Mit + kommt sie in den Grundvorrat, mit − wird sie wieder normal eingekauft.'),
    h('input', {
      type: 'search', class: 'eingabe', placeholder: 'Zutat suchen oder neu eingeben', value: zustand.ui.vorratSuche,
      'aria-label': 'Zutat für den Grundvorrat suchen',
      oninput: (e) => { zustand.ui.vorratSuche = e.target.value; zeichne(); },
    }),
    treffer,
  );
}
