import { h, icon, knopf, sterne, sichererLink, ich, ichFisch, personWahl, personenWahl, toast, meineKi, zeichnung } from '../ui.js';
import { anKiSchicken, kiHinweis } from '../ki.js';
import { normName, skaliereMenge } from '../einkauf.js';
import { schrittKopf, schrittTeile } from '../kochen.js';
import { HAUSHALT_PERSONEN } from '../kueche.js';
import { abneigungen, durchschnitt, istFisch, magNichtIn, magNichtText } from '../regeln.js';
import { nachKueche } from '../ordnung.js';
import { fotoBereich, vorschau } from '../foto.js';
import { heuteText } from '../claude.js';
import { reste, restText, restDringend } from '../vorrat.js';
import { heute, kurzDatum, tageZwischen, wochentagName } from '../datum.js';
import { rezeptLoeschen } from '../db.js';

// ── Liste ──────────────────────────────────────────────────

export function rezeptListe(el, ctx) {
  const { daten, zustand } = ctx;
  zustand.ui.rezeptSuche ??= '';
  zustand.ui.rezeptTag ??= null;
  zustand.ui.offeneOrdner ??= [];
  // Auswahl für einen Abend im Wochenplan: antippen trägt das Rezept dort ein
  const fuerDatum = zustand.ansicht === 'waehlen' ? zustand.param?.datum : null;
  const planFuer = fuerDatum ? daten.wochenplan.find((p) => p.datum === fuerDatum) : null;
  const waehle = (r) => {
    ctx.aendern('wochenplan', { datum: fuerDatum, rezept_id: r?.id ?? null });
    toast(r ? `${r.titel} am ${wochentagName(fuerDatum)}.` : `${wochentagName(fuerDatum)} bleibt frei.`, 'ok');
    history.back();
  };

  const alleTags = [...new Set(daten.rezepte.flatMap((r) => r.tags ?? []))].sort((a, b) => a.localeCompare(b, 'de'));
  const zuletzt = (id) => daten.gegessen.filter((g) => g.rezept_id === id).map((g) => g.datum).sort().at(-1);
  const nachTitel = (a, b) => a.titel.localeCompare(b.titel, 'de');

  const eintrag = (r) => {
    const schnitt = durchschnitt(daten.bewertungen, r.id);
    const z = zuletzt(r.id);
    const info = [
      r.dauer_min ? `${r.dauer_min} min` : null,
      z ? `zuletzt ${tageZwischen(z, heute()) === 0 ? 'heute' : `am ${kurzDatum(z)}`}` : 'noch nie gegessen',
    ].filter(Boolean).join(', ');
    // Beim Auswählen: schon an einem Abend in der Nähe geplant?
    const geplant = fuerDatum ? daten.wochenplan.filter((p) => p.rezept_id === r.id && p.datum !== fuerDatum && Math.abs(tageZwischen(p.datum, fuerDatum)) < 7) : [];
    return h('li', {},
      h('button', { type: 'button', class: `rezept-eintrag${r.bild ? ' mit-bild' : ''}${planFuer?.rezept_id === r.id ? ' aktuell' : ''}`, onclick: () => (fuerDatum ? waehle(r) : ctx.navigiere('rezept', r.id)) },
        vorschau(r),
        h('span', { class: 'rezept-eintrag-titel' }, r.titel),
        h('span', { class: 'rezept-eintrag-info' }, info),
        h('span', { class: 'rezept-eintrag-fuss' },
          schnitt != null ? h('span', { class: 'sterne' }, sterne(schnitt)) : null,
          istFisch(r) ? h('span', { class: `marke marke-fisch${fuerDatum && !planFuer?.fisch_ok ? ' warnung' : ''}` }, fuerDatum && !planFuer?.fisch_ok ? 'Fisch, isst nicht jeder!' : 'Fisch & Meer') : null,
          (() => {
            // Beim Auswählen zählt, wer an dem Abend isst; sonst alle
            const t = magNichtIn(r, abneigungen(daten.personen, fuerDatum ? planFuer?.fuer : null));
            return t.length ? h('span', { class: `marke marke-fisch${fuerDatum ? ' warnung' : ''}` }, magNichtText(t)) : null;
          })(),
          planFuer?.rezept_id === r.id ? h('span', { class: 'marke' }, 'gerade geplant') : null,
          geplant.length ? h('span', { class: 'marke marke-fast' }, `schon am ${geplant.map((p) => wochentagName(p.datum).slice(0, 2)).join(', ')}`) : null,
        ),
      ));
  };

  const ordner = (name, rezepte) => {
    const offen = zustand.ui.offeneOrdner.includes(name);
    return h('details', {
      class: 'ordner',
      open: offen,
      ontoggle: (e) => {
        const liste = zustand.ui.offeneOrdner.filter((n) => n !== name);
        zustand.ui.offeneOrdner = e.currentTarget.open ? [...liste, name] : liste;
      },
    },
      h('summary', { class: 'ordner-kopf' },
        h('span', { class: 'ordner-name' }, name),
        h('span', { class: 'ordner-zahl' }, String(rezepte.length)),
      ),
      h('ul', { class: 'rezept-liste' }, rezepte.map(eintrag)),
    );
  };

  const bereich = h('div', { class: 'ordner-liste' });
  function zeichne() {
    const s = normName(zustand.ui.rezeptSuche);
    const gefiltert = !!s || !!zustand.ui.rezeptTag;
    const treffer = daten.rezepte
      .filter((r) => !zustand.ui.rezeptTag || (r.tags ?? []).includes(zustand.ui.rezeptTag))
      .filter((r) => !s || normName(r.titel).includes(s) || (r.zutaten ?? []).some((z) => normName(z.name).includes(s)))
      .sort(nachTitel);
    if (!treffer.length) {
      bereich.replaceChildren(h('div', { class: 'leer-zustand' }, zeichnung('muschel'), h('p', {}, daten.rezepte.length
        ? 'Kein Rezept passt zur Suche.'
        : 'Noch keine Rezepte. Lege das erste an. Titel und Zutaten reichen für den Anfang.')));
      return;
    }
    // Bei Suche oder Filter: Treffer direkt zeigen, sonst nach Küche in Ordnern
    if (gefiltert) {
      bereich.replaceChildren(
        h('p', { class: 'zaehler' }, treffer.length === 1 ? '1 Rezept gefunden' : `${treffer.length} Rezepte gefunden`),
        h('ul', { class: 'rezept-liste' }, treffer.map(eintrag)),
      );
      return;
    }
    bereich.replaceChildren(...nachKueche(treffer).map((g) => ordner(g.name, g.rezepte)));
  }

  const tagFilter = alleTags.length ? h('details', { class: 'filter-klappe', open: !!zustand.ui.rezeptTag },
    h('summary', {}, zustand.ui.rezeptTag ? `Filter: ${zustand.ui.rezeptTag}` : 'Nach Tag filtern'),
    h('div', { class: 'chips', role: 'group', 'aria-label': 'Nach Tag filtern' },
      [null, ...alleTags].map((t) => h('button', {
        type: 'button',
        class: 'chip',
        'aria-pressed': String(zustand.ui.rezeptTag === t),
        onclick: () => { zustand.ui.rezeptTag = t; ctx.render(); },
      }, t ?? 'Alle'))),
  ) : null;

  const kopf = fuerDatum
    ? h('div', { class: 'waehlen-kopf' },
      h('h1', {}, `Für ${wochentagName(fuerDatum)}, ${kurzDatum(fuerDatum)}`),
      h('p', { class: 'hinweis' }, 'Küche aufklappen und Rezept antippen, dann steht es im Wochenplan.'),
      planFuer?.rezept_id ? knopf('Abend frei lassen', () => waehle(null), 'zweit') : null,
    )
    // Ein einziger Einstieg: selbst eintragen oder von der KI schreiben lassen, beides auf der nächsten Seite
    : h('button', { type: 'button', class: 'neu-welle', onclick: () => ctx.navigiere('rezept-form', null) },
      h('span', { class: 'neu-welle-plus', 'aria-hidden': 'true' }, icon('neu', 26)),
      h('span', { class: 'neu-welle-text' },
        h('strong', {}, 'Neues Rezept'),
        h('span', {}, 'Mit deiner KI oder selbst eintragen'),
      ),
    );
  const heuteBlock = fuerDatum ? null : heuteVorschlag(ctx);
  el.append(
    kopf,
    heuteBlock,
    h('div', { class: 'suche-leiste' }, h('input', {
      type: 'search',
      class: 'eingabe',
      placeholder: `${daten.rezepte.length} Rezepte durchsuchen`,
      'aria-label': 'Rezepte durchsuchen',
      value: zustand.ui.rezeptSuche,
      oninput: (e) => { zustand.ui.rezeptSuche = e.target.value; zeichne(); },
    })),
    tagFilter,
    bereich,
  );
  zeichne();
}

/** Wer isst an dem Abend, in Worten: „Ihr esst zusammen, ohne Fisch.“ */
function werText(plan) {
  if (plan?.fuer) return `Nur ${plan.fuer} isst${plan.fisch_ok ? ', Fisch ist erlaubt' : ', ohne Fisch'}.`;
  return 'Ihr esst zusammen, ohne Fisch.';
}

/**
 * „Was koche ich …?“ für einen Abend: Prompt für eine KI (Claude, ChatGPT …), die neue Gerichte vorschlägt,
 * zuerst die Reste verbraucht und nachfragt, bis eins passt. Das JSON landet direkt an dem Abend.
 * Die Regeln des Abends (zusammen oder allein, Fisch, wer was nicht mag) kommen aus dem Wochenplan.
 */
function tagInhalt(ctx, tag) {
  const { daten } = ctx;
  const wuensche = (ctx.zustand.ui.tagWunsch ??= {});
  const plan = daten.wochenplan.find((p) => p.datum === tag);
  const wann = tag === heute() ? 'heute' : `am ${wochentagName(tag)}`;

  function kopieren() {
    const text = heuteText({ ...daten, heute: heute(), tag, wunsch: wuensche[tag] ?? '', planHeute: plan });
    anKiSchicken(meineKi(), text, {
      zeigen: (t) => ctx.navigiere('claude', { modus: 'anzeigen', text: t }),
      danach: 'Hin und her, bis es passt. Das JSON dann hier unter „Antwort einfügen“.',
    });
  }

  return h('div', { class: 'heute-karte-inhalt' },
    h('p', { class: 'hinweis' }, `Der Text geht an deine KI. Sie schlägt drei neue Gerichte vor. Du sagst, was dir gefällt und was nicht, bis eins passt. Das Rezept fügst du hier ein, dann steht es gleich ${wann} im Wochenplan.`),
    h('p', { class: `tag-ki-wer${plan?.fuer ? ' allein' : ''}` }, icon('personen', 18), h('span', {}, werText(plan))),
    h('label', { class: 'feld' },
      h('span', {}, 'Worauf hast du Lust? (optional)'),
      h('textarea', {
        class: 'textfeld', rows: 2, value: wuensche[tag] ?? '',
        placeholder: 'z. B. was Warmes, schnell, gern mit Nudeln',
        oninput: (e) => { wuensche[tag] = e.target.value; },
      }),
    ),
    h('div', { class: 'knopf-stapel' },
      knopf('An meine KI schicken', kopieren, 'primaer'),
      knopf('Antwort einfügen', () => ctx.navigiere('claude', { modus: 'rezepte', fuerDatum: tag }), 'zweit'),
      kiHinweis(meineKi(), ctx),
    ),
  );
}

/** Aufklappbare Karte „Was koche ich heute?“ auf der Rezepte-Seite. */
function heuteVorschlag(ctx) {
  const restNamen = reste(ctx.daten.vorrat, heute()).filter(restDringend).map(restText);
  return h('details', { class: 'heute-karte', open: !!ctx.zustand.ui.heuteOffen, ontoggle: (e) => { ctx.zustand.ui.heuteOffen = e.currentTarget.open; } },
    h('summary', {},
      h('span', { class: 'heute-karte-titel' }, 'Was koche ich heute?'),
      h('span', { class: 'heute-karte-sub' }, restNamen.length ? `Neue Ideen, auch für Reste, die bald weg müssen: ${restNamen.join(', ')}` : 'Neue Ideen von deiner KI, passend zu dem, was da ist'),
    ),
    tagInhalt(ctx, heute()),
  );
}

/** Eigene Seite „Was koche ich am …?“, geöffnet von einem Tag im Wochenplan. */
export function tagKi(el, ctx) {
  const tag = ctx.zustand.param?.datum ?? heute();
  if (tag < heute()) { el.append(h('p', { class: 'hinweis' }, 'Dieser Abend ist schon vorbei.')); return; }
  const restNamen = reste(ctx.daten.vorrat, heute()).filter(restDringend).map(restText);
  el.append(
    h('h1', {}, tag === heute() ? 'Was koche ich heute?' : `Was koche ich am ${wochentagName(tag)}?`),
    h('p', { class: 'hinweis' }, `${wochentagName(tag)}, ${kurzDatum(tag)}${restNamen.length ? ` · Reste, die bald weg müssen: ${restNamen.join(', ')}` : ''}. Wer isst, stellst du im Wochenplan am Tag ein.`),
    h('section', { class: 'heute-karte tag-ki' }, tagInhalt(ctx, tag)),
  );
}

// ── Detail ─────────────────────────────────────────────────

export function bewertungsBereich(rezept, ctx, { titel = 'Bewertungen' } = {}) {
  const name = ich();
  const alle = ctx.daten.bewertungen.filter((b) => b.rezept_id === rezept.id).sort((a, b) => a.person.localeCompare(b.person, 'de'));

  const andere = alle.filter((b) => b.person !== name).map((b) => h('li', { class: 'bewertung' },
    h('span', { class: 'bewertung-kopf' }, h('strong', {}, b.person), h('span', { class: 'sterne' }, sterne(b.sterne))),
    b.notiz ? h('p', {}, b.notiz) : null,
  ));

  if (!name) {
    const bekannt = alle.map((b) => b.person);
    return h('section', { class: 'abschnitt' },
      titel ? h('h2', {}, titel) : null,
      andere.length ? h('ul', { class: 'bewertungen' }, andere) : null,
      h('p', { class: 'hinweis' }, 'Wer bist du? Einmal pro Handy, damit eure Bewertungen getrennt bleiben.'),
      personWahl(bekannt, () => ctx.render()),
    );
  }

  const meine = alle.find((b) => b.person === name);
  let gewaehlt = meine?.sterne ?? 0;
  const sternKnoepfe = [1, 2, 3, 4, 5].map((n) => h('button', {
    type: 'button',
    class: 'stern',
    'aria-label': `${n} ${n === 1 ? 'Stern' : 'Sterne'}`,
    onclick: () => { gewaehlt = n; markiere(); if (n === 5) funkeln(); },
  }, '★'));
  // Fünf Sterne: die Sterne funkeln einmal kurz
  const funkeln = () => sternKnoepfe.forEach((k, i) => {
    k.classList.remove('funkelt');
    void k.offsetWidth; // Animation neu starten
    k.style.animationDelay = `${i * 60}ms`;
    k.classList.add('funkelt');
  });
  const markiere = () => sternKnoepfe.forEach((k, i) => {
    k.classList.toggle('an', i < gewaehlt);
    k.setAttribute('aria-pressed', String(i + 1 === gewaehlt));
  });
  markiere();
  const notiz = h('textarea', { class: 'textfeld', rows: 2, placeholder: 'Notiz, z. B. „mehr Knoblauch“', value: meine?.notiz ?? '' });

  return h('section', { class: 'abschnitt' },
    titel ? h('h2', {}, titel) : null,
    andere.length ? h('ul', { class: 'bewertungen' }, andere) : null,
    h('div', { class: 'meine-bewertung' },
      h('p', { class: 'meine-kopf' }, `Deine Bewertung, ${name}`),
      h('div', { class: 'sterne-wahl', role: 'group', 'aria-label': 'Sterne' }, sternKnoepfe),
      notiz,
      knopf(meine ? 'Bewertung ändern' : 'Bewertung speichern', () => {
        if (!gewaehlt) return toast('Bitte erst Sterne antippen.');
        ctx.aendern('bewertungen', { rezept_id: rezept.id, person: name, sterne: gewaehlt, notiz: notiz.value.trim() || null, geaendert_am: new Date().toISOString() });
        toast('Bewertung gespeichert.', 'ok');
      }, 'primaer'),
    ),
  );
}

/** Personenzahl, für die gerade gekocht wird (pro Rezept gemerkt, bis die App neu lädt). */
export function gewaehltePersonen(ctx, rezept) {
  ctx.zustand.ui.personen ??= {};
  return ctx.zustand.ui.personen[rezept.id] ?? HAUSHALT_PERSONEN;
}
export const grundPortionen = (rezept) => rezept.portionen || HAUSHALT_PERSONEN;

/** Schritt als Text mit hervorgehobenen Mengen */
export function schrittInhalt(schritt, rezept, faktor, { mitTitel = true } = {}) {
  const kopf = schrittKopf(schritt);
  const { teile } = schrittTeile(kopf.text, rezept.zutaten ?? [], faktor, { titel: kopf.titel });
  return [mitTitel && kopf.titel ? [h('strong', { class: 'schritt-titel' }, kopf.titel), ' '] : null, teile.map((t) => (t.art === 'menge'
    ? h('strong', { class: 'menge-text' }, t.text)
    : t.art === 'hinweis' ? h('span', { class: 'menge-hinweis' }, t.text) : t.text))];
}

export function rezeptDetail(el, ctx) {
  const rezept = ctx.daten.rezepte.find((r) => r.id === ctx.zustand.param);
  if (!rezept) {
    el.append(h('div', { class: 'leer-zustand' }, h('p', {}, 'Dieses Rezept gibt es nicht mehr.'), knopf('Zu den Rezepten', () => ctx.navigiere('rezepte'), 'primaer')));
    return;
  }
  const link = rezept.quelle ? sichererLink(rezept.quelle) : null;
  const personen = gewaehltePersonen(ctx, rezept);
  const faktor = personen / grundPortionen(rezept);
  const setzePersonen = (n) => { ctx.zustand.ui.personen[rezept.id] = n; ctx.render(); };
  const gegessenHeute = ctx.daten.gegessen.some((g) => g.rezept_id === rezept.id && g.datum === heute());

  el.append(
    fotoBereich(rezept, ctx),
    h('h1', { class: 'rezept-titel' }, rezept.titel),
    h('div', { class: 'marken' },
      rezept.dauer_min ? h('span', { class: 'marke' }, `${rezept.dauer_min} min`) : null,
      (rezept.geraete ?? []).map((g) => h('span', { class: 'marke marke-geraet' }, g)),
      (rezept.tags ?? []).map((t) => h('span', { class: 'marke marke-tag' }, t)),
      istFisch(rezept) ? h('span', { class: 'marke marke-fisch' }, 'Fisch & Meer') : null,
      (() => { const t = magNichtIn(rezept, abneigungen(ctx.daten.personen)); return t.length ? h('span', { class: 'marke marke-fisch' }, magNichtText(t)) : null; })(),
    ),
    (rezept.schritte ?? []).length
      ? knopf([icon('kochen', 24), 'Kochen starten'], () => ctx.navigiere('kochen', rezept.id), 'primaer', { class: 'knopf knopf-primaer breit knopf-gross' })
      : null,
    rezept.quelle ? h('p', { class: 'quelle' }, 'Quelle: ', link ? h('a', { href: link, target: '_blank', rel: 'noopener noreferrer' }, new URL(link).hostname.replace(/^www\./, '')) : rezept.quelle) : null,

    h('section', { class: 'abschnitt' },
      h('div', { class: 'abschnitt-kopf' }, h('h2', {}, 'Zutaten'), personenWahl(personen, setzePersonen)),
      faktor !== 1 ? h('p', { class: 'hinweis klein' }, `Umgerechnet. Das Rezept ist für ${grundPortionen(rezept)} ${grundPortionen(rezept) === 1 ? 'Person' : 'Personen'} geschrieben.`) : null,
      (rezept.zutaten ?? []).length
        ? h('ul', { class: 'zutaten' }, rezept.zutaten.map((z) => h('li', {}, h('span', { class: 'menge' }, skaliereMenge(z.menge, faktor)), h('span', {}, z.name))))
        : h('p', { class: 'hinweis' }, 'Keine Zutaten eingetragen.'),
    ),
    (rezept.schritte ?? []).length ? h('section', { class: 'abschnitt' },
      h('h2', {}, 'Zubereitung'),
      h('ol', { class: 'schritte' }, rezept.schritte.map((s) => h('li', {}, schrittInhalt(s, rezept, faktor)))),
    ) : null,

    bewertungsBereich(rezept, ctx),

    h('div', { class: 'knopf-stapel' },
      knopf(gegessenHeute ? '✓ Heute gegessen' : 'Heute gegessen', () => {
        if (gegessenHeute) return toast('Ist für heute schon eingetragen. Entfernen kannst du es im Log.');
        ctx.aendern('gegessen', { id: crypto.randomUUID(), datum: heute(), rezept_id: rezept.id });
        toast('Im Log eingetragen.', 'ok');
      }, gegessenHeute ? 'erledigt' : 'zweit'),
      knopf('Mit KI ändern', () => ctx.navigiere('umschreiben', rezept.id), 'zweit'),
      knopf('Bearbeiten', () => ctx.navigiere('rezept-form', rezept.id), 'zweit'),
      knopf('Rezept löschen', async () => {
        if (!confirm(`„${rezept.titel}“ mit allen Bewertungen und Log-Einträgen löschen? Das lässt sich nicht rückgängig machen.`)) return;
        ctx.navigiere('rezepte', null, { ersetzen: true });
        await rezeptLoeschen(rezept.id);
        toast('Rezept gelöscht.');
      }, 'gefahr'),
    ),
  );
}
