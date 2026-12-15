import { h, icon, knopf, toast, sterne, ich, ichFisch, personWahl } from '../ui.js';
import { heute, kurzDatum, kw, plusTage, wocheTage, wochenStart, wochentagName } from '../datum.js';
import { durchschnitt, istFisch, vorschlag, wocheWuerfeln } from '../regeln.js';
import { nachKueche } from '../ordnung.js';
import { exportText } from '../claude.js';
import { abendBild } from '../foto.js';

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
    const fischOk = !!daten.wochenplan.find((p) => p.datum === datum)?.fisch_ok;
    const r = vorschlag({
      fischOk,
      rezepte: daten.rezepte,
      bewertungen: daten.bewertungen,
      gegessen: daten.gegessen,
      plan: daten.wochenplan.filter((p) => p.rezept_id),
      datum,
      ausser,
    });
    if (!r) {
      if (!daten.rezepte.length) toast('Noch keine Rezepte. Lege zuerst unter „Rezepte“ welche an.');
      else toast(ausser.length ? 'Kein anderes Rezept passt gerade.' : `Kein Rezept passt: Alle sind ${fischOk ? '' : 'Fisch, '}schon geplant oder in den letzten 7 Tagen gegessen.`);
      return;
    }
    ctx.aendern('wochenplan', { datum, rezept_id: r.id });
  }

  /** Alle offenen Abende ab heute würfeln. Freie zuerst; sind alle belegt, nach Rückfrage alle neu. */
  function wocheGanz() {
    const offen = tage.filter((d) => d >= heute());
    if (!offen.length) return toast('Diese Woche ist schon vorbei.');
    const belegt = (d) => daten.wochenplan.some((p) => p.datum === d && p.rezept_id);
    let ziel = offen.filter((d) => !belegt(d));
    if (!ziel.length) {
      if (!confirm(`Alle ${offen.length} offenen Abende neu würfeln?`)) return;
      ziel = offen;
    }
    if (!daten.rezepte.length) return toast('Noch keine Rezepte. Lege zuerst unter „Rezepte“ welche an.');
    const fischOkVon = (d) => !!daten.wochenplan.find((p) => p.datum === d)?.fisch_ok;
    const neu = wocheWuerfeln({
      rezepte: daten.rezepte,
      bewertungen: daten.bewertungen,
      gegessen: daten.gegessen,
      plan: daten.wochenplan.filter((p) => p.rezept_id),
      tage: ziel,
      fischOkVon,
    });
    if (!neu.length) return toast('Kein Rezept passt: Alle sind Fisch, schon geplant oder in den letzten 7 Tagen gegessen.');
    ctx.aendern('wochenplan', neu);
    const fehlt = ziel.length - neu.length;
    toast(`${neu.length === 1 ? '1 Abend' : `${neu.length} Abende`} gewürfelt${fehlt ? `, für ${fehlt} passte nichts mehr` : ''}. Einen Abend frei? Beim Tag „Abend frei lassen“ wählen.`, 'ok');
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
      // nach Küche gruppiert, innerhalb alphabetisch
      nachKueche(sortiert.filter((r) => r.id !== aktuell)).map((g) => h('optgroup', { label: g.name },
        g.rezepte.map((r) => h('option', { value: r.id }, istFisch(r) ? `${r.titel} (Fisch)` : r.titel))))),
    );
  }

  /** Zusammen ↔ nur ich. Allein darf es Fisch geben, wenn die Person ihn mag. */
  function werIsstKnopf(datum, plan, gesperrt) {
    const name = ich();
    const allein = plan?.fuer;
    const text = allein ? `Nur ${allein}${plan.fisch_ok ? ', Fisch ok' : ''}` : 'Zusammen';
    // Vergangene Abende sind fest: nur anzeigen, nicht ändern.
    if (gesperrt) return h('span', { class: `wer-isst gesperrt${allein ? ' allein' : ''}` }, icon('personen', 18), text);
    return h('button', {
      type: 'button',
      class: `wer-isst${allein ? ' allein' : ''}`,
      'aria-label': `Wer isst am ${wochentagName(datum)}: ${text}. Antippen zum Ändern.`,
      onclick: () => {
        if (allein) return ctx.aendern('wochenplan', { datum, fuer: null, fisch_ok: false, rezept_id: plan.rezept_id ?? null });
        if (!name) { toast('Sag oben zuerst, wer du bist.'); window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
        ctx.aendern('wochenplan', { datum, fuer: name, fisch_ok: ichFisch(), rezept_id: plan?.rezept_id ?? null });
        toast(ichFisch() ? `Nur du isst: Fisch ist an diesem Abend erlaubt.` : 'Nur du isst an diesem Abend.');
      },
    }, icon('personen', 18), text);
  }

  if (!ich()) {
    const bekannt = [...daten.bewertungen.map((b) => b.person), ...daten.wochenplan.map((p) => p.fuer)];
    el.append(h('section', { class: 'willkommen' },
      h('h2', {}, 'Wer bist du?'),
      h('p', {}, 'Einmal pro Handy. Dann weiß die App, ob du Fisch magst, wenn du allein isst.'),
      personWahl(bekannt, () => ctx.render()),
    ));
  }

  el.append(wochenNav(ctx));
  if (tage[6] >= heute()) {
    el.append(h('div', { class: 'woche-wuerfeln' },
      knopf([icon('wuerfel', 22), 'Woche würfeln'], wocheGanz, 'zweit', { class: 'knopf knopf-zweit breit' }),
      h('p', { class: 'hinweis' }, 'Füllt die freien Abende ab heute: nichts doppelt, nichts aus den letzten 7 Tagen, kein Fisch. Verderbliches kommt nach vorn.'),
    ));
  }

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
      werIsstKnopf(datum, plan, vorbei),
      h('div', { class: 'abend-inhalt' },
        rezept
          ? h('button', { type: 'button', class: 'abend-rezept', onclick: () => ctx.navigiere('rezept', rezept.id) },
            vorbei ? null : abendBild(rezept), // vergangene Abende bleiben schlank
            h('span', { class: 'abend-titel' }, rezept.titel),
            h('span', { class: 'abend-info' },
              rezept.dauer_min ? h('span', {}, `${rezept.dauer_min} min`) : null,
              (rezept.geraete ?? []).slice(0, 2).map((g) => h('span', {}, g)),
              schnitt != null ? h('span', { class: 'sterne', 'aria-label': `${schnitt} von 5 Sternen` }, sterne(schnitt)) : null,
              istFisch(rezept) ? h('span', { class: `marke marke-fisch${plan.fisch_ok ? '' : ' warnung'}` }, plan.fisch_ok ? 'Fisch' : 'Fisch, isst nicht jeder!') : null,
            ))
          : h('p', { class: 'abend-leer' }, 'Frei'),
        // Vergangene Tage lassen sich nicht mehr umplanen, nur „Gegessen“ nachtragen.
        vorbei
          ? (rezept ? h('div', { class: 'abend-knoepfe' },
            knopf(gegessen ? '✓ Gegessen' : 'Gegessen?', () => gegessenUmschalten(datum, rezept), gegessen ? 'erledigt' : 'zweit', { 'aria-pressed': String(!!gegessen) }),
          ) : null)
          : h('div', { class: 'abend-knoepfe' },
            rezept
              ? [
                knopf('Neu würfeln', () => wuerfeln(datum, [rezept.id]), 'zweit'),
                istHeute ? knopf(gegessen ? '✓ Gegessen' : 'Gegessen?', () => gegessenUmschalten(datum, rezept), gegessen ? 'erledigt' : 'zweit', { 'aria-pressed': String(!!gegessen) }) : null,
              ]
              : knopf('Vorschlag', () => wuerfeln(datum), 'primaer'),
            auswahl(datum, rezept?.id),
          ),
      ),
    ));
  }
  el.append(liste);

  const wahl = (ctx.zustand.ui.claude ??= { modus: localStorage.getItem('abendessen_claude_modus') || 'neu', wunsch: '' });

  async function kopieren() {
    const text = exportText({ ...daten, wochenTage: tage, heute: heute(), modus: wahl.modus, wunsch: wahl.wunsch });
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Zwischenablage nicht verfügbar');
      await navigator.clipboard.writeText(text);
      toast('Kopiert. In der Claude-App einfügen, Antwort kopieren und hier unter „Antwort von Claude einfügen“ zurückgeben.');
    } catch {
      ctx.navigiere('claude', { modus: 'anzeigen', text });
    }
  }

  const modusKnoepfe = [['neu', 'Vor allem Neues'], ['mix', 'Mischung'], ['bekannt', 'Nur unsere']].map(([wert, text]) => h('button', {
    type: 'button',
    class: 'segment-knopf',
    'aria-pressed': String(wahl.modus === wert),
    onclick: () => {
      wahl.modus = wert;
      localStorage.setItem('abendessen_claude_modus', wert);
      modusKnoepfe.forEach((k, i) => k.setAttribute('aria-pressed', String(['neu', 'mix', 'bekannt'][i] === wert)));
    },
  }, text));

  el.append(h('section', { class: 'claude-block' },
    h('h2', {}, 'Mit Claude planen'),
    h('p', {}, 'Claude schlägt euch eine abgestimmte Woche vor, gern mit neuen Gerichten, die zu euren Bewertungen, eurer Küche und dem Vorrat passen. Neue Rezepte legt die App beim Einfügen gleich mit an.'),
    h('div', { class: 'claude-wahl' },
      h('span', { class: 'claude-label' }, 'Wie viel Neues?'),
      h('div', { class: 'segment', role: 'group', 'aria-label': 'Wie viel Neues' }, modusKnoepfe),
      h('label', { class: 'claude-label', for: 'claude-wunsch' }, 'Wünsche für diese Woche (optional)'),
      h('textarea', {
        id: 'claude-wunsch',
        class: 'textfeld',
        rows: 3,
        placeholder: 'z. B. Mittwoch was Schnelles, mal wieder asiatisch, Zucchini muss weg',
        value: wahl.wunsch,
        oninput: (e) => { wahl.wunsch = e.target.value; },
      }),
    ),
    h('div', { class: 'knopf-stapel' },
      knopf('Text für Claude kopieren', kopieren, 'primaer'),
      knopf('Antwort von Claude einfügen', () => ctx.navigiere('claude', { modus: 'einfuegen' }), 'zweit'),
    ),
  ));
}
