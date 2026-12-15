import { h, knopf, toast } from '../ui.js';
import { umschreibText, umschreibenEinlesen } from '../claude.js';

/**
 * Ein Rezept von einer KI ändern lassen: Wunsch → Prompt kopieren → Antwort einfügen → dieses Rezept aktualisieren.
 * Es entsteht kein neues Rezept; Bild, Bewertungen und Log bleiben.
 */
export default function umschreiben(el, ctx) {
  const rezept = ctx.daten.rezepte.find((r) => r.id === ctx.zustand.param);
  if (!rezept) {
    el.append(h('p', { class: 'leer-zustand' }, 'Rezept nicht gefunden.'));
    return;
  }
  const wahl = (ctx.zustand.ui.umschreiben ??= {});
  if (wahl.id !== rezept.id) Object.assign(wahl, { id: rezept.id, wunsch: '', antwort: '' });

  const wunsch = h('textarea', {
    id: 'umschreib-wunsch', class: 'textfeld', rows: 3, value: wahl.wunsch,
    placeholder: 'z. B. Nudeln nicht im Thermomix, sondern im Topf kochen',
    oninput: (e) => { wahl.wunsch = e.target.value; },
  });
  const antwort = h('textarea', {
    class: 'textfeld gross', rows: 8, value: wahl.antwort, spellcheck: 'false', autocapitalize: 'off',
    placeholder: 'Ganze Antwort der KI hier einfügen',
    oninput: (e) => { wahl.antwort = e.target.value; },
  });
  const fehlerBox = h('div', { class: 'fehler-box', role: 'alert', hidden: true });
  const vorschauBox = h('div', { class: 'umschreib-vorschau', hidden: true });

  async function kopieren() {
    if (!wahl.wunsch.trim()) { toast('Schreib zuerst, was anders sein soll.'); wunsch.focus(); return; }
    const text = umschreibText(rezept, wahl.wunsch);
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Zwischenablage nicht verfügbar');
      await navigator.clipboard.writeText(text);
      toast('Kopiert. In Claude oder ChatGPT einfügen, die Antwort dann hier unten einfügen.', 'ok');
    } catch {
      ctx.navigiere('claude', { modus: 'anzeigen', text });
    }
  }

  function ansehen() {
    const e = umschreibenEinlesen(antwort.value, rezept);
    if (!e.ok) {
      vorschauBox.hidden = true;
      fehlerBox.replaceChildren(h('strong', {}, 'Nicht übernommen'), h('ul', {}, e.fehler.map((f) => h('li', {}, f))));
      fehlerBox.hidden = false;
      fehlerBox.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    fehlerBox.hidden = true;
    vorschauBox.replaceChildren(
      h('h2', {}, 'Das ändert sich'),
      e.unterschiede.length
        ? h('ul', { class: 'unterschiede' }, e.unterschiede.map((u) => h('li', {}, u)))
        : h('p', { class: 'hinweis' }, 'Die Antwort ist gleich wie das bisherige Rezept.'),
      h('div', { class: 'knopf-stapel' },
        knopf('Rezept aktualisieren', async () => {
          await ctx.aendern('rezepte', e.aenderung);
          wahl.wunsch = '';
          wahl.antwort = '';
          toast(`„${e.aenderung.titel}“ ist aktualisiert.`, 'ok');
          history.back();
        }, 'primaer'),
      ),
    );
    vorschauBox.hidden = false;
    vorschauBox.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  el.append(
    h('h1', {}, 'Mit KI ändern'),
    h('p', { class: 'hinweis' }, `„${rezept.titel}“ wird angepasst, es entsteht kein neues Rezept. Bild, Bewertungen und Log bleiben.`),
    h('section', { class: 'claude-block oben' },
      h('h2', {}, '1. Was soll anders sein?'),
      h('div', { class: 'claude-wahl' },
        h('label', { class: 'claude-label', for: 'umschreib-wunsch' }, 'Deine Änderung'),
        wunsch,
      ),
      h('div', { class: 'knopf-stapel' }, knopf('Prompt kopieren', kopieren, 'primaer')),
    ),
    h('section', { class: 'abschnitt' },
      h('h2', {}, '2. Antwort einfügen'),
      h('p', { class: 'hinweis' }, 'Die KI erklärt kurz die Änderung und gibt das ganze Rezept als JSON aus. Kopier die Antwort und füg sie hier ein.'),
      antwort,
      fehlerBox,
      h('div', { class: 'knopf-stapel' }, knopf('Änderungen ansehen', ansehen, 'primaer')),
    ),
    vorschauBox,
  );
}
