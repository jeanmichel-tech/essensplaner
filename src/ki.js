// „Meine KI“: Jede Person wählt einmal im Profil, mit welcher KI sie arbeitet.
// Die App öffnet dann einen neuen Chat dort, mit dem Prompt schon drin (wenn die KI das per Link kann).
// Der Text liegt immer zusätzlich in der Zwischenablage, falls der Link ihn nicht mitnimmt.
import { h, toast } from './ui.js';

/** link: Adresse mit dem Prompt (Platzhalter {q}); start: Adresse für einen leeren neuen Chat. */
export const KIS = [
  { id: 'claude', name: 'Claude', link: 'https://claude.ai/new?q={q}', start: 'https://claude.ai/new' },
  { id: 'chatgpt', name: 'ChatGPT', link: 'https://chatgpt.com/?q={q}', start: 'https://chatgpt.com/' },
  { id: 'gemini', name: 'Gemini', link: null, start: 'https://gemini.google.com/app' },
  { id: 'lechat', name: 'Le Chat', link: 'https://chat.mistral.ai/chat?q={q}', start: 'https://chat.mistral.ai/chat' },
  { id: 'copilot', name: 'Copilot', link: null, start: 'https://copilot.microsoft.com/' },
  { id: 'andere', name: 'Andere', link: null, start: null },
];

// Längere Links schneiden manche Seiten ab: dann nur den Chat öffnen, der Text ist kopiert.
export const LINK_MAX = 6000;

export const kiVon = (id) => KIS.find((k) => k.id === id) ?? null;

/**
 * Wohin der Text geht.
 * @returns {{url: string|null, mitText: boolean}}
 */
export function kiZiel(ki, text) {
  if (!ki?.start) return { url: null, mitText: false };
  const q = encodeURIComponent(text);
  if (ki.link && q.length <= LINK_MAX) return { url: ki.link.replace('{q}', q), mitText: true };
  return { url: ki.start, mitText: false };
}

/**
 * Text an die eigene KI schicken: kopieren und die KI öffnen.
 * @param ki Eintrag aus KIS oder null (noch nicht gewählt)
 * @param zeigen Rückfall, wenn weder Link noch Zwischenablage gehen: Text auf einer Seite anzeigen
 */
export function anKiSchicken(ki, text, { zeigen, danach = 'Die Antwort kopierst du danach hier unter „Antwort einfügen“.' } = {}) {
  // Kopieren und Öffnen im selben Tipp, sonst blockiert der Browser das neue Fenster
  const kopie = navigator.clipboard?.writeText ? navigator.clipboard.writeText(text) : Promise.reject(new Error('keine Zwischenablage'));
  const { url, mitText } = kiZiel(ki, text);
  if (url) window.open(url, '_blank', 'noopener');
  kopie.then(
    () => {
      if (!ki) toast(`Kopiert. In deiner KI einfügen. ${danach} Tipp: In den Einstellungen deine KI wählen, dann öffnet sie sich direkt.`, 'ok');
      else if (mitText) toast(`${ki.name} ist offen, der Text steht schon drin. Nur noch abschicken. ${danach}`, 'ok');
      else if (url) toast(`${ki.name} ist offen. Text ist kopiert: einfügen und abschicken. ${danach}`, 'ok');
      else toast(`Kopiert. In deiner KI einfügen und abschicken. ${danach}`, 'ok');
    },
    () => {
      if (mitText) toast(`${ki.name} ist offen, der Text steht schon drin. ${danach}`, 'ok');
      else zeigen?.(text);
    },
  );
}

/** Kleine Zeile unter dem Knopf: wohin es geht. */
export function kiHinweis(ki, ctx, { hell = false } = {}) {
  return h('p', { class: `ki-hinweis${hell ? ' hell' : ''}` },
    ki ? `Geht an ${ki.name}. ` : 'Noch keine KI gewählt. ',
    h('button', { type: 'button', class: 'link', onclick: () => ctx.navigiere('einstellungen') }, ki ? 'Ändern' : 'KI wählen'),
  );
}
