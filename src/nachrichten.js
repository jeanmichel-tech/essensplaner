// Kleine Nachrichten an die anderen im Haushalt („Ich koche heute für uns“).
// Sie liegen in der gemeinsamen Datenbank und erscheinen beim nächsten Öffnen auf dem anderen Handy.
import { h, ich, toast } from './ui.js';

const VERWALTER = 'abendessen_verwalter';
/** Verwaltung ist pro Handy an oder aus (kein echter Schutz, nur aus dem Weg). */
export const istVerwalter = () => localStorage.getItem(VERWALTER) === 'ja';
export const setzeVerwalter = (an) => (an ? localStorage.setItem(VERWALTER, 'ja') : localStorage.removeItem(VERWALTER));

/** Ist die Nachricht für diese Person bestimmt? */
export const fuerMich = (n, name) => !!name && n.von !== name && (!n.an || n.an === name);

/** Ungelesene Nachrichten für diese Person, älteste zuerst. */
export function ungelesen(nachrichten, name) {
  return (nachrichten ?? [])
    .filter((n) => fuerMich(n, name) && !(n.gelesen_von ?? []).includes(name))
    .sort((a, b) => String(a.erstellt_am).localeCompare(String(b.erstellt_am)));
}

const wann = (zeit) => {
  const d = new Date(zeit);
  if (Number.isNaN(d.getTime())) return '';
  const tag = d.toDateString() === new Date().toDateString() ? 'heute' : d.toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'numeric' });
  return `${tag}, ${d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })} Uhr`;
};
export { wann as nachrichtZeit };

/** Zeigt ungelesene Nachrichten nacheinander in einem Fenster. „Danke!“ markiert sie als gelesen. */
export function neueNachrichtenZeigen(nachrichten, aendern) {
  const name = ich();
  if (document.querySelector('.frage-fenster, .nachricht-fenster')) return;
  const offen = ungelesen(nachrichten, name);
  if (!offen.length) return;

  const fenster = h('dialog', { class: 'nachricht-fenster', 'aria-labelledby': 'nachricht-titel' });
  fenster.addEventListener('cancel', (e) => e.preventDefault());
  let i = 0;
  const zeige = () => {
    const n = offen[i];
    fenster.replaceChildren(
      h('p', { class: 'nachricht-kopf', id: 'nachricht-titel' }, offen.length > 1 ? `Nachricht ${i + 1} von ${offen.length}` : 'Neue Nachricht'),
      h('p', { class: 'nachricht-text' }, n.text),
      h('p', { class: 'nachricht-von' }, `${n.von}, ${wann(n.erstellt_am)}`),
      h('button', {
        type: 'button', class: 'knopf knopf-primaer', onclick: () => {
          aendern('nachrichten', { ...n, gelesen_von: [...new Set([...(n.gelesen_von ?? []), name])] });
          i += 1;
          if (i < offen.length) zeige(); else { fenster.close(); fenster.remove(); }
        },
      }, i + 1 < offen.length ? 'Weiter' : 'Danke!'),
    );
  };
  zeige();
  document.body.append(fenster);
  fenster.showModal();
}

export function nachrichtSenden(aendern, { text, an }) {
  const t = text.trim();
  if (!t) { toast('Schreib zuerst etwas.'); return false; }
  if (t.length > 500) { toast('Höchstens 500 Zeichen.'); return false; }
  aendern('nachrichten', {
    id: crypto.randomUUID(), text: t, von: ich() || 'Jemand', an: an || null,
    erstellt_am: new Date().toISOString(), gelesen_von: [],
  });
  return true;
}
