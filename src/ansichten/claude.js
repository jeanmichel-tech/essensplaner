import { h, knopf, toast } from '../ui.js';
import { kurzDatum, wocheTage, wochentagName } from '../datum.js';
import { planEinlesen } from '../claude.js';

export default function claude(el, ctx) {
  const { modus, text } = ctx.zustand.param ?? {};

  if (modus === 'anzeigen') {
    const feld = h('textarea', { class: 'textfeld gross', readonly: true, rows: 14, value: text });
    el.append(
      h('h1', {}, 'Text für Claude'),
      h('p', { class: 'hinweis' }, 'Automatisches Kopieren hat nicht geklappt. Markiere den Text und kopiere ihn von Hand.'),
      feld,
      h('div', { class: 'knopf-stapel' },
        knopf('Alles markieren', () => { feld.focus(); feld.select(); feld.setSelectionRange(0, feld.value.length); }, 'primaer'),
        knopf('Zurück zur Woche', () => history.back(), 'zweit'),
      ),
    );
    return;
  }

  const tage = wocheTage(ctx.zustand.woche);
  const feld = h('textarea', {
    class: 'textfeld gross',
    rows: 10,
    placeholder: '{"woche": [{"tag": "Montag", "rezept": "…"}, …]}',
    spellcheck: 'false',
    autocapitalize: 'off',
    'aria-describedby': 'claude-fehler',
  });
  const fehlerBox = h('div', { id: 'claude-fehler', class: 'fehler-box', role: 'alert', hidden: true });

  async function uebernehmen() {
    const e = planEinlesen(feld.value, { rezepte: ctx.daten.rezepte, wochenTage: tage, wochenplan: ctx.daten.wochenplan });
    if (!e.ok) {
      fehlerBox.replaceChildren(
        h('strong', {}, 'Plan nicht übernommen'),
        h('ul', {}, e.fehler.map((f) => h('li', {}, f))),
      );
      fehlerBox.hidden = false;
      fehlerBox.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    // Erst die neuen Rezepte speichern, der Plan verweist auf sie.
    if (e.neueRezepte.length) await ctx.aendern('rezepte', e.neueRezepte);
    await ctx.aendern('wochenplan', e.eintraege);
    const neu = e.neueRezepte.length;
    toast(`Plan übernommen: ${e.eintraege.length} Abende${neu ? `, ${neu === 1 ? '1 neues Rezept' : `${neu} neue Rezepte`} (Tag „von Claude“)` : ''}.`, 'ok');
    ctx.navigiere('woche', null, { ersetzen: true });
  }

  el.append(
    h('h1', {}, 'Plan von Claude einfügen'),
    h('p', { class: 'hinweis' }, `Gilt für die Woche vom ${kurzDatum(tage[0])} bis ${kurzDatum(tage[6])} Füg einfach die ganze Antwort von Claude ein, die App sucht sich das JSON heraus. Neue Gerichte werden als Rezepte angelegt.`),
    h('label', { class: 'feld' }, h('span', {}, 'Antwort von Claude'), feld),
    fehlerBox,
    h('div', { class: 'knopf-stapel' },
      knopf('Plan übernehmen', uebernehmen, 'primaer'),
      knopf('Abbrechen', () => history.back(), 'zweit'),
    ),
    h('details', { class: 'erklaerung' },
      h('summary', {}, 'Welches Format wird erwartet?'),
      h('pre', {}, '{"woche": [\n  {"tag": "Montag", "rezept": "Spaghetti Bolognese"},\n  {"tag": "Dienstag", "rezept": "frei"}\n]}'),
      h('p', {}, `„tag“ ist ein Wochentag (${wochentagName(tage[0])} bis ${wochentagName(tage[6])}) oder ein Datum wie ${tage[0]}. „rezept“ muss wie ein vorhandenes Rezept heißen oder wie ein Titel unter „neue_rezepte“. Neue Rezepte werden mit Zutaten und Schritten angelegt.`),
    ),
  );
}
