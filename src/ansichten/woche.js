import { h, icon, knopf, toast, sterne } from '../ui.js';
import { heute, kurzDatum, kw, plusTage, wocheTage, wochenStart, wochentagName } from '../datum.js';
import { durchschnitt, vorschlag } from '../regeln.js';
import { exportText } from '../claude.js';

export function wochenNav(ctx) {
  const start = ctx.zustand.woche;
  const tage = wocheTage(start);
  const springe = (n) => { ctx.zustand.woche = plusTage(start, n); ctx.render(); };
  const aktuell = start === wochenStart(heute());
  return h('div', { class: 'wochen-nav' },
    h('button', { type: 'button', class: 'pfeil', 'aria-label': 'Vorherige Woche', onclick: () => springe(-7) }, icon('zurueck', 26)),
    h('div', { class: 'wochen-titel' },
      h('strong', {}, aktuell ? 'Diese Woche' : `KW ${kw(start)}`),
      h('span', {}, `${kurzDatum(tage[0])} bis ${kurzDatum(tage[6])}`),
      !aktuell && h('button', { type: 'button', class: 'link', onclick: () => { ctx.zustand.woche = wochenStart(heute()); ctx.render(); } }, 'Zurück zu heute'),
    ),
    h('button', { type: 'button', class: 'pfeil', 'aria-label': 'Nächste Woche', onclick: () => springe(7) }, icon('weiter', 26)),
  );
}

export default function woche(el, ctx) {
  const { daten } = ctx;
  const tage = wocheTage(ctx.zustand.woche);
  const rezeptVon = (id) => daten.rezepte.find((r) => r.id === id);

  function wuerfeln(datum, ausser = []) {
    const r = vorschlag({
      rezepte: daten.rezepte,
      bewertungen: daten.bewertungen,
      gegessen: daten.gegessen,
      plan: daten.wochenplan.filter((p) => p.rezept_id),
      datum,
      ausser,
    });
    if (!r) {
      if (!daten.rezepte.length) toast('Noch keine Rezepte. Lege zuerst unter „Rezepte“ welche an.');
      else toast(ausser.length ? 'Kein anderes Rezept passt gerade.' : 'Kein Rezept passt: Alle sind Fisch, schon geplant oder in den letzten 7 Tagen gegessen.');
      return;
    }
    ctx.aendern('wochenplan', { datum, rezept_id: r.id });
  }

  function gegessenUmschalten(datum, rezept) {
    const eintrag = daten.gegessen.find((g) => g.datum === datum && g.rezept_id === rezept.id);
    if (eintrag) ctx.entfernen('gegessen', { id: eintrag.id });
    else ctx.aendern('gegessen', { id: crypto.randomUUID(), datum, rezept_id: rezept.id });
  }

  function auswahl(datum, aktuell) {
    const sortiert = [...daten.rezepte].sort((a, b) => a.titel.localeCompare(b.titel, 'de'));
    return h('label', { class: 'auswahl' },
      h('span', { class: 'unsichtbar' }, `Rezept für ${wochentagName(datum)} wählen`),
      h('select', {
        onchange: (e) => {
          if (!e.target.value) return;
          ctx.aendern('wochenplan', { datum, rezept_id: e.target.value === 'frei' ? null : e.target.value });
        },
        value: '',
      },
      h('option', { value: '' }, aktuell ? 'Anderes Rezept wählen …' : 'Selbst wählen …'),
      aktuell ? h('option', { value: 'frei' }, 'Abend frei lassen') : null,
      sortiert.filter((r) => r.id !== aktuell).map((r) => h('option', { value: r.id }, r.titel))),
    );
  }

  el.append(wochenNav(ctx));

  const liste = h('ol', { class: 'abende' });
  for (const datum of tage) {
    const plan = daten.wochenplan.find((p) => p.datum === datum);
    const rezept = plan?.rezept_id ? rezeptVon(plan.rezept_id) : null;
    const istHeute = datum === heute();
    const vorbei = datum < heute();
    const gegessen = rezept && daten.gegessen.some((g) => g.datum === datum && g.rezept_id === rezept.id);
    const schnitt = rezept && durchschnitt(daten.bewertungen, rezept.id);

    liste.append(h('li', { class: `abend${rezept ? '' : ' abend-frei'}${istHeute ? ' abend-heute' : ''}${vorbei ? ' abend-vorbei' : ''}` },
      h('div', { class: 'abend-tag' },
        h('span', { class: 'wochentag' }, wochentagName(datum)),
        h('span', { class: 'datum' }, istHeute ? `heute, ${kurzDatum(datum)}` : kurzDatum(datum)),
      ),
      h('div', { class: 'abend-inhalt' },
        rezept
          ? h('button', { type: 'button', class: 'abend-rezept', onclick: () => ctx.navigiere('rezept', rezept.id) },
            h('span', { class: 'abend-titel' }, rezept.titel),
            h('span', { class: 'abend-info' },
              rezept.dauer_min ? h('span', {}, `${rezept.dauer_min} min`) : null,
              (rezept.geraete ?? []).slice(0, 2).map((g) => h('span', {}, g)),
              schnitt != null ? h('span', { class: 'sterne', 'aria-label': `${schnitt} von 5 Sternen` }, sterne(schnitt)) : null,
            ))
          : h('p', { class: 'abend-leer' }, 'Frei'),
        h('div', { class: 'abend-knoepfe' },
          rezept
            ? [
              knopf('Neu würfeln', () => wuerfeln(datum, [rezept.id]), 'zweit'),
              !istHeute && !vorbei ? null : knopf(gegessen ? '✓ Gegessen' : 'Gegessen?', () => gegessenUmschalten(datum, rezept), gegessen ? 'erledigt' : 'zweit', { 'aria-pressed': String(!!gegessen) }),
            ]
            : knopf('Vorschlag', () => wuerfeln(datum), 'primaer'),
          auswahl(datum, rezept?.id),
        ),
      ),
    ));
  }
  el.append(liste);

  async function kopieren() {
    const text = exportText({ ...daten, wochenTage: tage, heute: heute() });
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Zwischenablage nicht verfügbar');
      await navigator.clipboard.writeText(text);
      toast('Kopiert. Jetzt in Claude einfügen und die Antwort hier wieder einfügen.');
    } catch {
      ctx.navigiere('claude', { modus: 'anzeigen', text });
    }
  }

  el.append(h('section', { class: 'claude-block' },
    h('h2', {}, 'Mit Claude planen'),
    h('p', {}, 'Kopiert Bewertungen, Gegessen-Log, Vorrat und Rezeptnamen. Den Plan, den Claude zurückgibt, fügst du danach hier ein.'),
    h('div', { class: 'knopf-stapel' },
      knopf('Mit Claude planen', kopieren, 'primaer'),
      knopf('Plan von Claude einfügen', () => ctx.navigiere('claude', { modus: 'einfuegen' }), 'zweit'),
    ),
  ));
}
