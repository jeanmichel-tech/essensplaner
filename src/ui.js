// Kleine DOM-Helfer. Text wird immer als Text eingesetzt, nie als HTML.

const SPAETER = new Set(['value', 'checked', 'selected']);

export function h(tag, props = {}, ...kinder) {
  const el = document.createElement(tag);
  const danach = [];
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'class') el.className = v;
    else if (SPAETER.has(k)) danach.push([k, v]);
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kinder.flat(Infinity)) {
    if (c == null || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  for (const [k, v] of danach) el[k] = v;
  return el;
}

const SVG_NS = 'http://www.w3.org/2000/svg';

/** Einfache Linien-Icons (24×24) */
const ICONS = {
  woche: 'M4 6.5h16v13H4z M4 10.5h16 M8.5 4v4 M15.5 4v4',
  einkauf: 'M5 8h14l-1.2 11.5H6.2z M9 8V6.5a3 3 0 0 1 6 0V8',
  vorrat: 'M7 7h10v12.5H7z M8.5 4.5h7V7h-7z M7 12h10',
  rezepte: 'M5 4.5h10a3 3 0 0 1 3 3v12H8a3 3 0 0 1-3-3z M5 16.5a3 3 0 0 1 3-3h10',
  log: 'M5 12.5l4.5 4.5L19 7.5',
  einstellungen: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z M12 3.5v2.5 M12 18v2.5 M3.5 12H6 M18 12h2.5 M6 6l1.8 1.8 M16.2 16.2 18 18 M6 18l1.8-1.8 M16.2 7.8 18 6',
  neu: 'M12 5v14 M5 12h14',
  zurueck: 'M14.5 5.5 8 12l6.5 6.5',
  weiter: 'M9.5 5.5 16 12l-6.5 6.5',
  laden: 'M19 12a7 7 0 1 1-2.1-5 M19 4.5V9h-4.5',
};

export function icon(name, groesse = 24) {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', groesse);
  svg.setAttribute('height', groesse);
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('class', 'icon');
  const p = document.createElementNS(SVG_NS, 'path');
  p.setAttribute('d', ICONS[name]);
  svg.append(p);
  return svg;
}

let toastZeit;
export function toast(text, art = 'info') {
  document.querySelector('.toast')?.remove();
  const el = h('div', { class: `toast toast-${art}`, role: art === 'fehler' ? 'alert' : 'status' }, text);
  document.body.append(el);
  clearTimeout(toastZeit);
  toastZeit = setTimeout(() => el.remove(), art === 'fehler' ? 6000 : 3200);
}

/** Sterne als Text, z. B. ★★★★☆ */
export function sterne(n) {
  if (n == null) return null;
  const r = Math.round(n);
  return '★'.repeat(r) + '☆'.repeat(5 - r);
}

/** Nur http(s)-Links werden klickbar. */
export function sichererLink(url) {
  try {
    const u = new URL(url);
    return ['http:', 'https:'].includes(u.protocol) ? u.href : null;
  } catch {
    return null;
  }
}

export const GERAETE = ['Herd', 'Pfanne', 'Topf', 'Ofen', 'Thermomix', 'Grill'];

export const ich = () => localStorage.getItem('abendessen_ich') || '';
export const setzeIch = (name) => localStorage.setItem('abendessen_ich', name.trim());

/** Abschnitt mit Überschrift */
export function abschnitt(titel, ...inhalt) {
  return h('section', { class: 'abschnitt' }, titel && h('h2', {}, titel), ...inhalt);
}

export function knopf(text, onclick, art = 'primaer', extra = {}) {
  return h('button', { type: 'button', class: `knopf knopf-${art}`, onclick, ...extra }, text);
}
