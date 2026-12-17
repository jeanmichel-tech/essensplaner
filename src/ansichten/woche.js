import { h, icon, knopf, toast, sterne, ich, ichFisch, personWahl, meineKi } from '../ui.js';
import { anKiSchicken, kiHinweis } from '../ki.js';
import { heute, kurzDatum, kw, plusTage, wocheTage, wochenStart, wochentagName } from '../datum.js';
import { abneigungen, durchschnitt, istFisch, magNichtIn, magNichtText, vorschlag, wocheWuerfeln } from '../regeln.js';
import { exportText } from '../claude.js';
import { abendBild } from '../foto.js';
import { uebrigFragen } from '../uebrig.js';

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
  // Was an dem Abend nicht auf den Tisch soll (je nachdem, wer isst)
  const magNichtVon = (d) => abneigungen(daten.personen, daten.wochenplan.find((p) => p.datum === d)?.fuer);

  function wuerfeln(datum, ausser = []) {
    const fischOk = !!daten.wochenplan.find((p) => p.datum === datum)?.fisch_ok;
    const r = vorschlag({
      fischOk,
      magNicht: magNichtVon(datum),
      rezepte: daten.rezepte,
      bewertungen: daten.bewertungen,
      gegessen: daten.gegessen,
      plan: daten.wochenplan.filter((p) => p.rezept_id),
      datum,
      ausser,
    });
    if (!r) {
      if (!daten.rezepte.length) toast('Noch keine Rezepte. Lege zuerst unter „Rezepte“ welche an.');
      else toast(ausser.length ? 'Kein anderes Rezept passt gerade.' : `Kein Rezept passt: Alle sind ${fischOk ? '' : 'Fisch, '}${magNichtVon(datum).length ? 'haben etwas, das jemand nicht mag, ' : ''}schon geplant oder in den letzten 7 Tagen gegessen.`);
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
      magNichtVon,
    });
    if (!neu.length) return toast('Kein Rezept passt: Alle sind Fisch, haben etwas, das jemand nicht mag, oder sind schon geplant oder in den letzten 7 Tagen gegessen.');
    ctx.aendern('wochenplan', neu);
    const fehlt = ziel.length - neu.length;
    toast(`${neu.length === 1 ? '1 Abend' : `${neu.length} Abende`} gewürfelt${fehlt ? `, für ${fehlt} passte nichts mehr` : ''}. Einen Abend frei? Beim Tag „Abend frei lassen“ wählen.`, 'ok');
  }

  function gegessenUmschalten(datum, rezept) {
    const eintrag = daten.gegessen.find((g) => g.datum === datum && g.rezept_id === rezept.id);
    if (eintrag) ctx.entfernen('gegessen', { id: eintrag.id });
    else {
      ctx.aendern('gegessen', { id: crypto.randomUUID(), datum, rezept_id: rezept.id });
      uebrigFragen(ctx, datum);
    }
  }

  /** Rezept selbst aussuchen: auf der Rezepte-Seite, nach Küche sortiert. */
  function auswahl(datum, aktuell) {
    return knopf(aktuell ? 'Anderes Rezept wählen' : 'Selbst wählen', () => ctx.navigiere('waehlen', { datum }), 'leise', {
      class: 'knopf knopf-leise abend-waehlen', 'aria-label': `Rezept für ${wochentagName(datum)} selbst wählen`,
    });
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

  // Heute füllt den ersten Bildschirm, darunter der Rest der Woche
  const heuteDa = tage.includes(heute());
  if (heuteDa) el.append(karte(heute(), true));
  el.append(wochenNav(ctx));
  if (tage[6] >= heute()) {
    el.append(h('div', { class: 'woche-wuerfeln' },
      knopf([icon('wuerfel', 22), 'Woche würfeln'], wocheGanz, 'zweit', { class: 'knopf knopf-zweit breit' }),
      h('p', { class: 'hinweis' }, 'Füllt die freien Abende ab heute: nichts doppelt, nichts aus den letzten 7 Tagen, kein Fisch. Verderbliches kommt nach vorn.'),
    ));
  }

  /** Karte für einen Abend. held = heute, groß oben über dem Rest der Woche. */
  function karte(datum, held = false) {
    const plan = daten.wochenplan.find((p) => p.datum === datum);
    const rezept = plan?.rezept_id ? rezeptVon(plan.rezept_id) : null;
    const istHeute = datum === heute();
    const vorbei = datum < heute();
    const gegessen = rezept && daten.gegessen.some((g) => g.datum === datum && g.rezept_id === rezept.id);
    const schnitt = rezept && durchschnitt(daten.bewertungen, rezept.id);
    const oeffnen = () => ctx.navigiere('rezept', rezept.id);
    const gegessenKnopf = () => knopf(gegessen ? '✓ Gegessen' : 'Gegessen?', () => gegessenUmschalten(datum, rezept), gegessen ? 'erledigt' : 'zweit', { 'aria-pressed': String(!!gegessen) });

    return h(held ? 'section' : 'li', {
      class: `abend${rezept ? ' abend-mit' : ' abend-frei'}${istHeute ? ' abend-heute' : ''}${vorbei ? ' abend-vorbei' : ''}${held ? ' abend-held' : ''}`,
      // Die ganze Karte öffnet das Rezept, nur Knöpfe darin machen ihr eigenes
      onclick: rezept ? (e) => { if (!e.target.closest('button, a, input, select, label')) oeffnen(); } : null,
    },
      h('div', { class: 'abend-tag' },
        h('span', { class: 'wochentag' }, held ? 'Heute' : wochentagName(datum)),
        h('span', { class: 'datum' }, held ? `${wochentagName(datum)}, ${kurzDatum(datum)}` : istHeute ? `heute, ${kurzDatum(datum)}` : kurzDatum(datum)),
      ),
      werIsstKnopf(datum, plan, vorbei),
      h('div', { class: 'abend-inhalt' },
        rezept
          ? h('button', { type: 'button', class: 'abend-rezept', onclick: oeffnen },
            vorbei ? null : abendBild(rezept), // vergangene Abende bleiben schlank
            h('span', { class: 'abend-titel' }, rezept.titel),
            h('span', { class: 'abend-info' },
              rezept.dauer_min ? h('span', {}, `${rezept.dauer_min} min`) : null,
              (rezept.geraete ?? []).slice(0, 2).map((g) => h('span', {}, g)),
              schnitt != null ? h('span', { class: 'sterne', 'aria-label': `${schnitt} von 5 Sternen` }, sterne(schnitt)) : null,
              istFisch(rezept) ? h('span', { class: `marke marke-fisch${plan.fisch_ok ? '' : ' warnung'}` }, plan.fisch_ok ? 'Fisch' : 'Fisch, isst nicht jeder!') : null,
              (() => { const t = magNichtIn(rezept, magNichtVon(datum)); return t.length ? h('span', { class: 'marke marke-fisch warnung' }, magNichtText(t)) : null; })(),
            ))
          : h('p', { class: 'abend-leer' }, held ? 'Noch nichts geplant' : 'Frei'),
        held && rezept && !gegessen
          ? knopf([icon('kochen', 24), 'Kochen starten'], () => ctx.navigiere('kochen', rezept.id), 'primaer', { class: 'knopf knopf-primaer breit knopf-gross abend-kochen' })
          : null,
        // Vergangene Tage lassen sich nicht mehr umplanen, nur „Gegessen“ nachtragen.
        vorbei
          ? (rezept ? h('div', { class: 'abend-knoepfe' }, gegessenKnopf()) : null)
          : h('div', { class: 'abend-knoepfe' },
            rezept
              ? [knopf('Neu würfeln', () => wuerfeln(datum, [rezept.id]), 'zweit'), istHeute ? gegessenKnopf() : null]
              : knopf('Vorschlag', () => wuerfeln(datum), 'primaer'),
            auswahl(datum, rezept?.id),
            knopf([icon('funken', 18), istHeute ? 'Was koche ich heute?' : `Was koche ich am ${wochentagName(datum)}?`], () => ctx.navigiere('tagKi', { datum }), 'leise', {
              class: 'knopf knopf-leise abend-waehlen abend-ki', 'aria-label': `Mit deiner KI ein neues Gericht für ${wochentagName(datum)} finden`,
            }),
          ),
      ),
    );
  }

  const kommende = tage.filter((d) => d > heute() || (!heuteDa && d >= heute()));
  const vorbei = tage.filter((d) => d < heute());
  if (kommende.length) el.append(h('ol', { class: 'abende' }, kommende.map((d) => karte(d))));
  if (vorbei.length) {
    el.append(
      h('h2', { class: 'zwischentitel abende-vorbei-titel' }, 'Schon vorbei'),
      h('ol', { class: 'abende' }, vorbei.map((d) => karte(d))),
    );
  }

  const wahl = (ctx.zustand.ui.claude ??= { modus: localStorage.getItem('abendessen_claude_modus') || 'neu', wunsch: '' });

  function kopieren() {
    const text = exportText({ ...daten, wochenTage: tage, heute: heute(), modus: wahl.modus, wunsch: wahl.wunsch });
    anKiSchicken(meineKi(), text, { zeigen: (t) => ctx.navigiere('claude', { modus: 'anzeigen', text: t }) });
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
    h('h2', {}, 'Mit KI planen'),
    h('p', {}, 'Deine KI schlägt euch eine abgestimmte Woche vor, gern mit neuen Gerichten, die zu euren Bewertungen, eurer Küche und dem Vorrat passen. Neue Rezepte legt die App beim Einfügen gleich mit an.'),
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
      knopf('An meine KI schicken', kopieren, 'primaer'),
      knopf('Antwort einfügen', () => ctx.navigiere('claude', { modus: 'einfuegen' }), 'zweit'),
      kiHinweis(meineKi(), ctx, { hell: true }),
    ),
  ));
}
