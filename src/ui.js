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
  kochen: 'M4 11h16v2.5a6.5 6.5 0 0 1-6.5 6.5h-3A6.5 6.5 0 0 1 4 13.5z M2.5 11h19 M9 7.5c0-1.5 1.5-1.5 1.5-3 M14 7.5c0-1.5 1.5-1.5 1.5-3',
  timer: 'M12 8v4.5l3 2 M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16z M9.5 2.5h5',
  personen: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z M2.5 20a6.5 6.5 0 0 1 13 0 M16 4.3a3.5 3.5 0 0 1 0 6.4 M18 14.2a6.5 6.5 0 0 1 3.5 5.8',
  wuerfel: 'M5 5h14v14H5z M9 9h.01 M15 9h.01 M12 12h.01 M9 15h.01 M15 15h.01',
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

/** Stepper „− 2 Personen +“ */
export function personenWahl(anzahl, aendern) {
  return h('div', { class: 'stepper', role: 'group', 'aria-label': 'Anzahl Personen' },
    h('button', { type: 'button', class: 'stepper-knopf', 'aria-label': 'Eine Person weniger', disabled: anzahl <= 1, onclick: () => aendern(anzahl - 1) }, '−'),
    h('span', { class: 'stepper-wert', 'aria-live': 'polite' }, icon('personen', 22), `${anzahl} ${anzahl === 1 ? 'Person' : 'Personen'}`),
    h('button', { type: 'button', class: 'stepper-knopf', 'aria-label': 'Eine Person mehr', disabled: anzahl >= 24, onclick: () => aendern(anzahl + 1) }, '+'),
  );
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

export { GERAETE } from './kueche.js';

// Wer dieses Handy benutzt. Bleibt auf dem Gerät, jedes Handy hat seine eigene Person.
export const ich = () => localStorage.getItem('abendessen_ich') || '';
export const setzeIch = (name) => localStorage.setItem('abendessen_ich', name.trim());
/** Isst die Person auf diesem Handy Fisch und Meeresfrüchte? Ohne Angabe: nein. */
export const ichFisch = () => localStorage.getItem('abendessen_fisch') === 'ja';
export const setzeIchFisch = (ja) => localStorage.setItem('abendessen_fisch', ja ? 'ja' : 'nein');

/**
 * Auswahl „Wer bist du?“ mit Namen und Fisch-Vorliebe.
 * @param bekannte Namen, die schon vorkommen (z. B. aus Bewertungen)
 * @param fertig wird nach dem Speichern aufgerufen
 */
export function personWahl(bekannte, fertig) {
  let name = ich();
  let fisch = ichFisch();
  const feld = h('input', {
    class: 'eingabe', value: name, placeholder: 'Dein Vorname', autocomplete: 'given-name', 'aria-label': 'Dein Vorname',
    oninput: (e) => { name = e.target.value; markiere(); },
  });
  const namen = [...new Set(bekannte.filter(Boolean))].sort((a, b) => a.localeCompare(b, 'de'));
  const namenKnoepfe = namen.map((n) => h('button', {
    type: 'button', class: 'chip', onclick: () => { name = n; feld.value = n; markiere(); },
  }, n));
  const fischKnoepfe = [
    [true, 'Ich esse Fisch und Meeresfrüchte'],
    [false, 'Nichts aus dem Meer für mich'],
  ].map(([wert, text]) => h('button', {
    type: 'button', class: 'segment-knopf wahl', onclick: () => { fisch = wert; markiere(); },
  }, text));
  function markiere() {
    namenKnoepfe.forEach((k, i) => k.setAttribute('aria-pressed', String(namen[i] === name.trim())));
    fischKnoepfe.forEach((k, i) => k.setAttribute('aria-pressed', String((i === 0) === fisch)));
  }
  markiere();
  return h('div', { class: 'person-wahl' },
    namen.length ? h('div', { class: 'chips', role: 'group', 'aria-label': 'Bekannte Namen' }, namenKnoepfe) : null,
    feld,
    h('div', { class: 'segment zwei', role: 'group', 'aria-label': 'Fisch und Meeresfrüchte' }, fischKnoepfe),
    knopf('Speichern', () => {
      if (!name.trim()) return toast('Bitte einen Namen eingeben.');
      setzeIch(name);
      setzeIchFisch(fisch);
      toast(`Hallo ${name.trim()}! Gespeichert für dieses Handy.`, 'ok');
      fertig?.();
    }, 'primaer'),
  );
}

/** Abschnitt mit Überschrift */
export function abschnitt(titel, ...inhalt) {
  return h('section', { class: 'abschnitt' }, titel && h('h2', {}, titel), ...inhalt);
}

export function knopf(text, onclick, art = 'primaer', extra = {}) {
  return h('button', { type: 'button', class: `knopf knopf-${art}`, onclick, ...extra }, text);
}
