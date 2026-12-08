import { h, icon, knopf, sterne, sichererLink, ich, personWahl, personenWahl, toast } from '../ui.js';
import { normName, skaliereMenge } from '../einkauf.js';
import { schrittKopf, schrittTeile } from '../kochen.js';
import { HAUSHALT_PERSONEN } from '../kueche.js';
import { durchschnitt, istFisch } from '../regeln.js';
import { heute, kurzDatum, tageZwischen } from '../datum.js';
import { rezeptLoeschen } from '../db.js';

// ── Liste ──────────────────────────────────────────────────

export function rezeptListe(el, ctx) {
  const { daten, zustand } = ctx;
  zustand.ui.rezeptSuche ??= '';
  zustand.ui.rezeptTag ??= null;

  const alleTags = [...new Set(daten.rezepte.flatMap((r) => r.tags ?? []))].sort((a, b) => a.localeCompare(b, 'de'));
  const zuletzt = (id) => daten.gegessen.filter((g) => g.rezept_id === id).map((g) => g.datum).sort().at(-1);

  const liste = h('ul', { class: 'rezept-liste' });
  function zeichne() {
    const s = normName(zustand.ui.rezeptSuche);
    const treffer = daten.rezepte
      .filter((r) => !zustand.ui.rezeptTag || (r.tags ?? []).includes(zustand.ui.rezeptTag))
      .filter((r) => !s || normName(r.titel).includes(s) || (r.zutaten ?? []).some((z) => normName(z.name).includes(s)))
      .sort((a, b) => a.titel.localeCompare(b.titel, 'de'));
    liste.replaceChildren(...treffer.map((r) => {
      const schnitt = durchschnitt(daten.bewertungen, r.id);
      const z = zuletzt(r.id);
      const info = [
        r.dauer_min ? `${r.dauer_min} min` : null,
        z ? `zuletzt ${tageZwischen(z, heute()) === 0 ? 'heute' : `am ${kurzDatum(z)}`}` : 'noch nie gegessen',
      ].filter(Boolean).join(', ');
      return h('li', {},
        h('button', { type: 'button', class: 'rezept-eintrag', onclick: () => ctx.navigiere('rezept', r.id) },
          h('span', { class: 'rezept-eintrag-titel' }, r.titel),
          h('span', { class: 'rezept-eintrag-info' }, info),
          h('span', { class: 'rezept-eintrag-fuss' },
            schnitt != null ? h('span', { class: 'sterne' }, sterne(schnitt)) : null,
            istFisch(r) ? h('span', { class: 'marke marke-fisch' }, 'Fisch & Meer') : null,
          ),
        ));
    }));
    if (!treffer.length) {
      liste.append(h('li', { class: 'leer-zustand' }, daten.rezepte.length
        ? 'Kein Rezept passt zur Suche.'
        : 'Noch keine Rezepte. Lege das erste an. Titel und Zutaten reichen für den Anfang.'));
    }
  }

  el.append(
    knopf([icon('neu', 22), 'Neues Rezept'], () => ctx.navigiere('rezept-form', null), 'primaer', { class: 'knopf knopf-primaer breit' }),
    h('div', { class: 'suche-leiste' }, h('input', {
      type: 'search',
      class: 'eingabe',
      placeholder: 'Rezept oder Zutat suchen',
      'aria-label': 'Rezepte durchsuchen',
      value: zustand.ui.rezeptSuche,
      oninput: (e) => { zustand.ui.rezeptSuche = e.target.value; zeichne(); },
    })),
    alleTags.length ? h('div', { class: 'chips', role: 'group', 'aria-label': 'Nach Tag filtern' },
      [null, ...alleTags].map((t) => h('button', {
        type: 'button',
        class: 'chip',
        'aria-pressed': String(zustand.ui.rezeptTag === t),
        onclick: () => { zustand.ui.rezeptTag = t; ctx.render(); },
      }, t ?? 'Alle'))) : null,
    liste,
  );
  zeichne();
}

// ── Detail ─────────────────────────────────────────────────

function bewertungsBereich(rezept, ctx) {
  const name = ich();
  const alle = ctx.daten.bewertungen.filter((b) => b.rezept_id === rezept.id).sort((a, b) => a.person.localeCompare(b.person, 'de'));

  const andere = alle.filter((b) => b.person !== name).map((b) => h('li', { class: 'bewertung' },
    h('span', { class: 'bewertung-kopf' }, h('strong', {}, b.person), h('span', { class: 'sterne' }, sterne(b.sterne))),
    b.notiz ? h('p', {}, b.notiz) : null,
  ));

  if (!name) {
    const bekannt = alle.map((b) => b.person);
    return h('section', { class: 'abschnitt' },
      h('h2', {}, 'Bewertungen'),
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
    onclick: () => { gewaehlt = n; markiere(); },
  }, '★'));
  const markiere = () => sternKnoepfe.forEach((k, i) => {
    k.classList.toggle('an', i < gewaehlt);
    k.setAttribute('aria-pressed', String(i + 1 === gewaehlt));
  });
  markiere();
  const notiz = h('textarea', { class: 'textfeld', rows: 2, placeholder: 'Notiz, z. B. „mehr Knoblauch“', value: meine?.notiz ?? '' });

  return h('section', { class: 'abschnitt' },
    h('h2', {}, 'Bewertungen'),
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
  const { teile } = schrittTeile(kopf.text, rezept.zutaten ?? [], faktor);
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
    h('h1', { class: 'rezept-titel' }, rezept.titel),
    h('div', { class: 'marken' },
      rezept.dauer_min ? h('span', { class: 'marke' }, `${rezept.dauer_min} min`) : null,
      (rezept.geraete ?? []).map((g) => h('span', { class: 'marke marke-geraet' }, g)),
      (rezept.tags ?? []).map((t) => h('span', { class: 'marke marke-tag' }, t)),
      istFisch(rezept) ? h('span', { class: 'marke marke-fisch' }, 'Fisch & Meer') : null,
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
