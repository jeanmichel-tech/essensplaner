import { h, knopf } from '../ui.js';
import { normName } from '../einkauf.js';

const STATUS = ['da', 'fast leer', 'leer'];

export default function vorrat(el, ctx) {
  const { daten, zustand } = ctx;
  zustand.ui.vorratSuche ??= '';

  // Alle bekannten Zutaten: aus Rezepten und aus dem Vorrat
  const zutaten = new Map();
  for (const r of daten.rezepte) for (const z of r.zutaten ?? []) {
    const k = normName(z.name);
    if (k && !zutaten.has(k)) zutaten.set(k, { name: z.name.trim(), status: null, zeile: null });
  }
  for (const v of daten.vorrat) zutaten.set(normName(v.zutat), { name: v.zutat, status: v.status, zeile: v });
  const alle = [...zutaten.values()].sort((a, b) => a.name.localeCompare(b.name, 'de'));

  function setze(eintrag, status) {
    if (eintrag.status === status) ctx.entfernen('vorrat', { zutat: eintrag.zeile.zutat });
    else ctx.aendern('vorrat', { zutat: eintrag.zeile?.zutat ?? eintrag.name, status });
  }

  const liste = h('ul', { class: 'vorrat-liste' });
  const suche = h('input', {
    type: 'search',
    class: 'eingabe',
    placeholder: 'Zutat suchen oder neu eingeben',
    value: zustand.ui.vorratSuche,
    enterkeyhint: 'done',
    'aria-label': 'Zutat suchen oder hinzufügen',
    oninput: (e) => { zustand.ui.vorratSuche = e.target.value; zeichne(); },
  });

  function zeichne() {
    const s = normName(zustand.ui.vorratSuche);
    const treffer = alle.filter((z) => !s || normName(z.name).includes(s));
    const neu = s && !zutaten.has(s);
    liste.replaceChildren(
      ...treffer.map((z) => h('li', { class: 'vorrat-zeile' },
        h('span', { class: 'vorrat-name' }, z.name),
        h('div', { class: 'segment', role: 'group', 'aria-label': `Status ${z.name}` },
          STATUS.map((st) => h('button', {
            type: 'button',
            class: `segment-knopf st-${st.replace(' ', '-')}`,
            'aria-pressed': String(z.status === st),
            onclick: () => setze(z, st),
          }, st)),
        ),
      )),
      neu ? h('li', { class: 'vorrat-neu' },
        knopf(`„${zustand.ui.vorratSuche.trim()}“ als „da“ hinzufügen`, () => {
          ctx.aendern('vorrat', { zutat: zustand.ui.vorratSuche.trim(), status: 'da' });
          zustand.ui.vorratSuche = '';
          ctx.render();
        }, 'zweit')) : null,
      !treffer.length && !neu ? h('li', { class: 'leer-zustand' }, 'Noch keine Zutaten. Sie erscheinen hier, sobald Rezepte angelegt sind, oder du gibst oben eine ein.') : null,
    );
  }

  const zaehlung = STATUS.map((st) => `${daten.vorrat.filter((v) => v.status === st).length} ${st}`).join(', ');
  el.append(
    h('p', { class: 'hinweis' }, `Tippe den Status an. Nochmal tippen entfernt ihn. Stand: ${zaehlung}.`),
    h('div', { class: 'suche-leiste' }, suche),
    liste,
  );
  zeichne();
}
