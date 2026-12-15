import { h, knopf, toast } from '../ui.js';
import { heute, kurzDatum, wocheTage, wochentagName } from '../datum.js';
import { planEinlesen, KUECHE_TAGS, KI_TAGS } from '../claude.js';
import { GERAETE } from '../kueche.js';
import { timerAus } from '../kochen.js';

/** „3 Timer“: wie viele Schritte eine Zeit wie „12 Min.“ haben, aus der die App Timer macht. */
function timerText(r) {
  const n = r.schritte.filter((x) => timerAus(x).length).length;
  return n ? `${n} ${n === 1 ? 'Schritt' : 'Schritte'} mit Timer` : 'keine Timer erkannt';
}

export default function claude(el, ctx) {
  const { modus, text, fuerHeute } = ctx.zustand.param ?? {};
  // Aus „Was koche ich …?“: das neue Rezept kommt gleich an diesen Abend
  const fuerDatum = ctx.zustand.param?.fuerDatum ?? (fuerHeute ? heute() : null);
  const anDem = fuerDatum === heute() ? 'heute' : fuerDatum ? `am ${wochentagName(fuerDatum)}` : '';

  if (modus === 'anzeigen') {
    const feld = h('textarea', { class: 'textfeld gross', readonly: true, rows: 14, value: text });
    el.append(
      h('h1', {}, 'Text für deine KI'),
      h('p', { class: 'hinweis' }, 'Automatisches Kopieren hat nicht geklappt. Markiere den Text, kopiere ihn von Hand und füg ihn in deiner KI ein.'),
      feld,
      h('div', { class: 'knopf-stapel' },
        knopf('Alles markieren', () => { feld.focus(); feld.select(); feld.setSelectionRange(0, feld.value.length); }, 'primaer'),
        knopf('Zurück zur Woche', () => history.back(), 'zweit'),
      ),
    );
    return;
  }

  const tage = wocheTage(ctx.zustand.woche);
  const rezepteModus = modus === 'rezepte';
  const feld = h('textarea', {
    class: 'textfeld gross',
    rows: 10,
    placeholder: rezepteModus ? 'Antwort der KI hier einfügen' : '{"woche": [{"tag": "Montag", "rezept": "…"}, …]}',
    spellcheck: 'false',
    autocapitalize: 'off',
    'aria-describedby': 'claude-fehler',
  });
  const fehlerBox = h('div', { id: 'claude-fehler', class: 'fehler-box', role: 'alert', hidden: true });

  const auswahlBox = h('div', { class: 'neu-auswahl', hidden: true });

  /** Nur Rezepte, kein Plan: Vorschau zeigen, auswählen, anlegen. */
  function rezepteZeigen(e) {
    const gewaehlt = new Set(e.neueRezepte.map((r) => r.id));
    const anlegen = knopf('', async () => {
      const rows = e.neueRezepte.filter((r) => gewaehlt.has(r.id));
      if (!rows.length) return toast('Bitte mindestens ein Rezept auswählen.');
      await ctx.aendern('rezepte', [...rows, ...(e.bilder ?? []).map((b) => ({ id: b.id, bild: b.bild }))]);
      toast(`${rows.length === 1 ? '1 Rezept' : `${rows.length} Rezepte`} angelegt (Tag „von KI“).`, 'ok');
      // Aus „Was koche ich …?“: das eine Rezept gleich an dem Abend einplanen
      if (fuerDatum && rows.length === 1) {
        const vorher = ctx.daten.wochenplan.find((p) => p.datum === fuerDatum && p.rezept_id);
        const alt = vorher && ctx.daten.rezepte.find((r) => r.id === vorher.rezept_id);
        await ctx.aendern('wochenplan', { datum: fuerDatum, rezept_id: rows[0].id });
        toast(`${rows[0].titel} steht ${anDem} im Wochenplan${alt ? ` (statt ${alt.titel})` : ''}.`, 'ok');
      }
      // Ein einzelnes Rezept gleich öffnen
      if (rows.length === 1) ctx.navigiere('rezept', rows[0].id, { ersetzen: true });
      else ctx.navigiere('rezepte', null, { ersetzen: true });
    }, 'primaer');
    const beschrifte = () => { anlegen.textContent = gewaehlt.size === 1 ? (fuerDatum ? `Anlegen und ${anDem} kochen` : '1 Rezept anlegen') : `${gewaehlt.size} Rezepte anlegen`; };
    beschrifte();
    auswahlBox.replaceChildren(...[
      h('h2', {}, 'Welche wollt ihr behalten?'),
      e.schonDa?.length ? h('p', { class: 'hinweis' }, `Schon vorhanden und übersprungen: ${e.schonDa.join(', ')}.`) : null,
      h('ul', { class: 'einkauf-liste' }, e.neueRezepte.map((r) => h('li', {},
        h('label', { class: 'einkauf-zeile' },
          h('input', { type: 'checkbox', checked: true, onchange: (ev) => { if (ev.target.checked) gewaehlt.add(r.id); else gewaehlt.delete(r.id); beschrifte(); } }),
          h('span', { class: 'einkauf-text' },
            h('span', { class: 'einkauf-name' }, r.titel),
            h('span', { class: 'einkauf-detail' }, [
              r.dauer_min ? `${r.dauer_min} min` : null,
              `${r.zutaten.length} ${r.zutaten.length === 1 ? 'Zutat' : 'Zutaten'}, ${r.schritte.length} ${r.schritte.length === 1 ? 'Schritt' : 'Schritte'}`,
              timerText(r),
              r.geraete.join(', ') || null,
              r.tags.filter((t) => !KI_TAGS.includes(t)).join(', ') || null,
            ].filter(Boolean).join(' · ')),
          ),
        )))),
      h('div', { class: 'knopf-stapel' }, anlegen),
    ].filter(Boolean));
    auswahlBox.hidden = false;
    fehlerBox.hidden = true;
    auswahlBox.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  /** Nur Bilder für vorhandene Rezepte: Vorschau, auswählen, übernehmen. */
  function bilderZeigen(e) {
    const gewaehlt = new Set(e.bilder.map((b) => b.id));
    const knopfSpeichern = knopf('', async () => {
      const rows = e.bilder.filter((b) => gewaehlt.has(b.id)).map((b) => ({ id: b.id, bild: b.bild }));
      if (!rows.length) return toast('Bitte mindestens ein Bild auswählen.');
      await ctx.aendern('rezepte', rows);
      toast(`${rows.length === 1 ? '1 Bild' : `${rows.length} Bilder`} übernommen.`, 'ok');
      ctx.navigiere('rezepte', null, { ersetzen: true });
    }, 'primaer');
    const beschrifte = () => { knopfSpeichern.textContent = gewaehlt.size === 1 ? '1 Bild übernehmen' : `${gewaehlt.size} Bilder übernehmen`; };
    beschrifte();
    auswahlBox.replaceChildren(...[
      h('h2', {}, 'Passen die Bilder?'),
      h('p', { class: 'hinweis' }, 'Haken weg bei allem, was nicht passt. Bilder, die nicht laden, sind schon abgewählt.'),
      e.eigenesFoto?.length ? h('p', { class: 'hinweis' }, `Behalten eure eigenen Fotos: ${e.eigenesFoto.join(', ')}.`) : null,
      e.unbekannt?.length ? h('p', { class: 'hinweis' }, `Nicht gefunden: ${e.unbekannt.join(', ')}.`) : null,
      h('ul', { class: 'einkauf-liste' }, e.bilder.map((b) => {
        const haken = h('input', { type: 'checkbox', checked: true, onchange: (ev) => { if (ev.target.checked) gewaehlt.add(b.id); else gewaehlt.delete(b.id); beschrifte(); } });
        const detail = h('span', { class: 'einkauf-detail' }, b.vorher ? 'ersetzt das bisherige Bild' : 'neu');
        return h('li', {},
          h('label', { class: 'einkauf-zeile bild-zeile' },
            haken,
            h('span', { class: 'einkauf-text' }, h('span', { class: 'einkauf-name' }, b.titel), detail),
            h('img', {
              class: 'rezept-vorschau', src: b.bild, alt: '', referrerpolicy: 'no-referrer',
              onerror: (ev) => { ev.currentTarget.remove(); haken.checked = false; gewaehlt.delete(b.id); detail.textContent = 'Bild lädt nicht'; beschrifte(); },
            }),
          ));
      })),
      h('div', { class: 'knopf-stapel' }, knopfSpeichern),
    ].filter(Boolean));
    auswahlBox.hidden = false;
    fehlerBox.hidden = true;
    auswahlBox.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  async function uebernehmen() {
    const e = planEinlesen(feld.value, { rezepte: ctx.daten.rezepte, wochenTage: tage, wochenplan: ctx.daten.wochenplan });
    if (e.ok && !e.eintraege.length && !e.neueRezepte.length && e.bilder?.length) return bilderZeigen(e);
    if (e.ok && !e.eintraege.length) return rezepteZeigen(e);
    if (!e.ok) {
      auswahlBox.hidden = true;
      fehlerBox.replaceChildren(
        h('strong', {}, rezepteModus ? 'Nicht übernommen' : 'Plan nicht übernommen'),
        h('ul', {}, e.fehler.map((f) => h('li', {}, f))),
      );
      fehlerBox.hidden = false;
      fehlerBox.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    // Erst die neuen Rezepte speichern, der Plan verweist auf sie.
    if (e.neueRezepte.length) await ctx.aendern('rezepte', e.neueRezepte);
    if (e.bilder?.length) await ctx.aendern('rezepte', e.bilder.map((b) => ({ id: b.id, bild: b.bild })));
    // Vergangene Abende bleiben, wie sie waren.
    const offen = e.eintraege.filter((x) => x.datum >= heute());
    const alt = e.eintraege.length - offen.length;
    if (offen.length) await ctx.aendern('wochenplan', offen);
    const neu = e.neueRezepte.length;
    toast(`Plan übernommen: ${offen.length} Abende${alt ? ` (${alt} vergangene${alt === 1 ? 'r' : ''} übersprungen)` : ''}${neu ? `, ${neu === 1 ? '1 neues Rezept' : `${neu} neue Rezepte`} (Tag „von KI“)` : ''}.`, 'ok');
    ctx.navigiere('woche', null, { ersetzen: true });
  }

  el.append(
    h('h1', {}, rezepteModus ? 'Antwort einfügen' : 'Plan einfügen'),
    h('p', { class: 'hinweis' }, rezepteModus
      ? 'Füg die ganze Antwort deiner KI ein, ein einzelnes Rezept oder mehrere, oder Bilder für vorhandene Rezepte. Danach wählst du aus, was übernommen wird. Ist etwas falsch, wird nichts gespeichert.'
      : `Gilt für die Woche vom ${kurzDatum(tage[0])} bis ${kurzDatum(tage[6])} Füg einfach die ganze Antwort deiner KI ein, die App sucht sich das JSON heraus. Neue Gerichte werden als Rezepte angelegt.`),
    h('label', { class: 'feld' }, h('span', {}, 'Antwort deiner KI'), feld),
    fehlerBox,
    h('div', { class: 'knopf-stapel' },
      knopf(rezepteModus ? 'Ansehen und auswählen' : 'Plan übernehmen', uebernehmen, 'primaer'),
      knopf('Abbrechen', () => history.back(), 'zweit'),
    ),
    auswahlBox,
    rezepteModus ? h('details', { class: 'erklaerung' },
      h('summary', {}, 'Welches Format wird erwartet?'),
      h('pre', {}, '{"neue_rezepte": [{\n  "titel": "…", "portionen": 2, "dauer_min": 25,\n  "geraete": ["Pfanne"],\n  "tags": ["italienisch", "schnell"],\n  "zutaten": [{"menge": "200 g", "name": "Spaghetti"}],\n  "schritte": ["Nudeln kochen (ca. 10 Min.): …"]\n}]}'),
      h('p', {}, `Geräte nur: ${GERAETE.join(', ')}. Der erste Tag ist die Küche: ${KUECHE_TAGS.join(', ')}. Zeiten wie „12 Min.“ in den Schritten werden beim Kochen zu Timern. "quelle" und "bild" sind freiwillig.`),
    ) : h('details', { class: 'erklaerung' },
      h('summary', {}, 'Welches Format wird erwartet?'),
      h('pre', {}, '{"woche": [\n  {"tag": "Montag", "rezept": "Spaghetti Bolognese"},\n  {"tag": "Dienstag", "rezept": "frei"}\n]}'),
      h('p', {}, `„tag“ ist ein Wochentag (${wochentagName(tage[0])} bis ${wochentagName(tage[6])}) oder ein Datum wie ${tage[0]}. „rezept“ muss wie ein vorhandenes Rezept heißen oder wie ein Titel unter „neue_rezepte“. Neue Rezepte werden mit Zutaten und Schritten angelegt.`),
    ),
  );
}
