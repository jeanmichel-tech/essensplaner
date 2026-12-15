// Einmalige Frage beim Öffnen: Wer benutzt dieses Handy, und mit welcher KI arbeitet die Person?
// Gespeichert wird nur auf diesem Handy. Was auf einem anderen Handy gewählt wird, zählt hier nicht.
import { h, knopf, toast, ich, personen, personAnlegen, setzeMeineKi, meineKi } from './ui.js';
import { KIS, kiVon } from './ki.js';

let spaeter = false; // „Später“ gilt nur, bis die App neu geöffnet wird

/** Muss gefragt werden? */
export const fragenNoetig = () => !spaeter && (!ich() || !meineKi());

/**
 * Zeigt das Fenster, falls auf diesem Handy noch Person oder KI fehlt.
 * @param bekannte Namen aus den gemeinsamen Daten (Bewertungen, Wochenplan)
 */
export function willkommen(bekannte = [], fertig) {
  if (!fragenNoetig() || document.querySelector('.frage-fenster')) return false;
  const fenster = h('dialog', { class: 'frage-fenster', 'aria-labelledby': 'willkommen-titel' });
  const schliessen = () => { fenster.close(); fenster.remove(); fertig?.(); };
  fenster.addEventListener('cancel', (e) => e.preventDefault()); // nicht aus Versehen wegwischen

  function werBistDu() {
    const namen = [...new Set([...personen().map((p) => p.name), ...bekannte.filter(Boolean)])];
    let neuName = '';
    let fisch = null;
    const feld = h('input', {
      class: 'eingabe', placeholder: 'Dein Name', autocomplete: 'given-name', 'aria-label': 'Dein Name',
      oninput: (e) => { neuName = e.target.value; },
    });
    const fischKnoepfe = [[true, 'Ich esse Fisch'], [false, 'Kein Fisch']].map(([wert, text]) => h('button', {
      type: 'button', class: 'segment-knopf wahl', 'aria-pressed': 'false',
      onclick: () => { fisch = wert; fischKnoepfe.forEach((k, i) => k.setAttribute('aria-pressed', String((i === 0) === wert))); },
    }, text));
    const weiter = (name, f) => { personAnlegen(name, f); meineKi() ? fertigMit(`Hallo ${ich()}!`) : welcheKi(); };

    fenster.replaceChildren(...[
      h('h2', { id: 'willkommen-titel' }, 'Wer bist du?'),
      h('p', {}, 'Die App merkt sich das nur auf diesem Handy. Dein Name steht an deinen Bewertungen.'),
      namen.length ? h('div', { class: 'chips', role: 'group', 'aria-label': 'Wer bist du?' },
        namen.map((n) => h('button', { type: 'button', class: 'chip person-chip', onclick: () => weiter(n, null) }, n))) : null,
      h('form', { class: 'frage-neu', onsubmit: (e) => {
        e.preventDefault();
        if (!neuName.trim()) { toast('Bitte deinen Namen eingeben.'); feld.focus(); return; }
        if (fisch === null) { toast('Isst du Fisch? Bitte kurz antippen.'); return; }
        weiter(neuName, fisch);
      } },
      h('span', { class: 'frage-klein' }, namen.length ? 'Nicht dabei? Neu anlegen:' : 'Dein Name:'),
      feld,
      h('div', { class: 'segment zwei', role: 'group', 'aria-label': 'Isst du Fisch?' }, fischKnoepfe),
      h('button', { type: 'submit', class: 'knopf knopf-zweit' }, 'Weiter')),
      knopf('Später', () => { spaeter = true; schliessen(); }, 'leise'),
    ].filter(Boolean)); // leere Teile weglassen, sonst steht „null“ da
  }

  function welcheKi() {
    fenster.replaceChildren(
      h('h2', { id: 'willkommen-titel' }, `Mit welcher KI arbeitest du, ${ich()}?`),
      h('p', {}, 'Die App schickt dir Rezept- und Planungsideen direkt an deine KI. Du kannst das später in den Einstellungen ändern.'),
      h('div', { class: 'chips frage-kis', role: 'group', 'aria-label': 'Deine KI' },
        KIS.map((k) => h('button', {
          type: 'button', class: 'chip', onclick: () => {
            setzeMeineKi(k.id);
            fertigMit(k.id === 'andere' ? 'Gespeichert. Die App kopiert den Text, du fügst ihn in deiner KI ein.' : `Gespeichert: ${kiVon(k.id).name}.`);
          },
        }, k.id === 'andere' ? 'Andere KI' : k.name))),
      knopf('Später', () => { spaeter = true; schliessen(); }, 'leise'),
    );
  }

  function fertigMit(text) { schliessen(); toast(text, 'ok'); }

  if (ich() && personen().some((p) => p.name === ich())) welcheKi(); else werBistDu();
  document.body.append(fenster);
  fenster.showModal();
  return true;
}
