import { KIS, kiVon } from './ki.js';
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
  welle: 'M2.5 9.5c2.4 0 2.4-2 4.8-2s2.4 2 4.7 2 2.4-2 4.7-2 2.4 2 4.8 2 M2.5 15.5c2.4 0 2.4-2 4.8-2s2.4 2 4.7 2 2.4-2 4.7-2 2.4 2 4.8 2',
  funken: 'M11 3.5l1.9 4.6 4.6 1.9-4.6 1.9L11 16.5l-1.9-4.6L4.5 10l4.6-1.9z M18 14.5l.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9z',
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

// Kleine Strichzeichnungen für leere Seiten und schöne Momente, im Stil des Surfers
const ZEICHNUNGEN = {
  // Topf mit Dampf (Log)
  topf: `<path d="M22 46h56l-4 26a8 8 0 0 1-8 7H34a8 8 0 0 1-8-7z" class="z-flaeche"/>
    <path d="M22 46h56l-4 26a8 8 0 0 1-8 7H34a8 8 0 0 1-8-7zM16 46h68M26 52h-8M74 52h8"/>
    <path d="M38 36c-4-5 4-8 0-13M50 36c-4-5 4-8 0-13M62 36c-4-5 4-8 0-13" class="z-hell"/>`,
  // Strandtasche (Einkauf leer)
  korb: `<path d="M24 42h52l-5 36H29z" class="z-flaeche"/>
    <path d="M24 42h52l-5 36H29zM36 42c0-14 28-14 28 0"/>
    <path d="M27 56h46M29 68h42" class="z-hell"/>`,
  // Muschel (Rezepte leer)
  muschel: `<path d="M50 78c-18 0-30-12-30-28 0-14 13-26 30-26s30 12 30 26c0 16-12 28-30 28z" class="z-flaeche"/>
    <path d="M50 78c-18 0-30-12-30-28 0-14 13-26 30-26s30 12 30 26c0 16-12 28-30 28zM50 78V26M50 78 31 34M50 78l19-44M50 78 22 46M50 78l28-32"/>
    <path d="M42 78h16l-3 6H45z"/>`,
  // Surfer auf der Welle (Einkauf fertig)
  surfer: `<path d="M8 74c10-6 18-6 28 0s18 6 28 0 18-6 28 0" class="z-hell"/>
    <path d="M47 18c14 9 17 27 7 41h-4z" class="z-segel"/>
    <path d="M47 17l3 43M33 39l21 2"/>
    <circle cx="31" cy="27" r="4" class="z-kopf"/>
    <path d="M31 31l2 15-5 13M33 46l5 13M32 35l9 4"/>
    <path d="M18 62c18 4 36 4 54-1-1 4-5 5-9 6-14 2-28 2-42-1-3-1-4-2-3-4z" class="z-brett"/>`,
};
export function zeichnung(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 100 90');
  svg.setAttribute('class', `zeichnung zeichnung-${name}`);
  svg.setAttribute('aria-hidden', 'true');
  svg.innerHTML = ZEICHNUNGEN[name] ?? '';
  return svg;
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

// Alle Personen, die auf diesem Handy angelegt sind: [{name, fisch}]. Eine davon ist aktiv (ich()).
const PERSONEN = 'abendessen_personen';
export function personen() {
  let liste = [];
  try { liste = JSON.parse(localStorage.getItem(PERSONEN) || '[]'); } catch { liste = []; }
  if (!Array.isArray(liste)) liste = [];
  liste = liste.filter((p) => p && typeof p.name === 'string' && p.name.trim());
  // Bisher gab es nur eine Person: die übernehmen
  if (ich() && !liste.some((p) => p.name === ich())) liste.unshift({ name: ich(), fisch: ichFisch() });
  return liste;
}
const speicherePersonen = (liste) => localStorage.setItem(PERSONEN, JSON.stringify(liste));

/** Die KI der aktiven Person (Eintrag aus KIS) oder null, wenn noch keine gewählt ist. */
export function meineKi() {
  const id = personen().find((p) => p.name === ich())?.ki;
  return id ? kiVon(id) : null;
}

/** KI-Auswahl als Chips. */
function kiChips(gewaehlt, waehlen) {
  const knoepfe = KIS.map((k) => h('button', {
    type: 'button', class: 'chip', 'aria-pressed': String(gewaehlt === k.id),
    onclick: () => { waehlen(k.id); knoepfe.forEach((b, i) => b.setAttribute('aria-pressed', String(KIS[i].id === k.id))); },
  }, k.id === 'andere' ? 'Andere KI' : k.name));
  return h('div', { class: 'chips', role: 'group', 'aria-label': 'Deine KI' }, knoepfe);
}

/** Legt eine Person an (oder findet sie) und macht sie auf diesem Handy aktiv. */
export function personAnlegen(name, fisch) {
  const liste = personen();
  const da = liste.find((p) => p.name.toLowerCase() === name.trim().toLowerCase());
  if (da) { if (fisch != null) da.fisch = fisch; } else liste.push({ name: name.trim(), fisch: !!fisch });
  speicherePersonen(liste);
  const weg = JSON.parse(localStorage.getItem('abendessen_personen_weg') || '[]');
  localStorage.setItem('abendessen_personen_weg', JSON.stringify(weg.filter((n) => n.toLowerCase() !== name.trim().toLowerCase())));
  aktiviere(da?.name ?? name.trim());
}

/** Speichert die KI der aktiven Person. */
export function setzeMeineKi(id) {
  const liste = personen();
  const p = liste.find((x) => x.name === ich());
  if (!p) return;
  p.ki = id;
  speicherePersonen(liste);
}

/** Macht eine Person auf diesem Handy aktiv. */
export function aktiviere(name) {
  const p = personen().find((x) => x.name === name);
  setzeIch(name);
  setzeIchFisch(!!p?.fisch);
}

/**
 * „Wer benutzt dieses Handy?“: alle angelegten Personen als Knöpfe, antippen macht sie aktiv.
 * Darunter Fisch-Vorliebe der aktiven Person und „Person hinzufügen“.
 * @param bekannte Namen, die schon in den Daten vorkommen (z. B. Bewertungen)
 * @param fertig nach jeder Änderung
 */
export function personWahl(bekannte, fertig) {
  const liste = personen();
  const weg = JSON.parse(localStorage.getItem('abendessen_personen_weg') || '[]');
  for (const n of new Set(bekannte.filter(Boolean))) if (!weg.includes(n) && !liste.some((p) => p.name === n)) liste.push({ name: n, fisch: false });
  const aktiv = ich();
  const aktivePerson = liste.find((p) => p.name === aktiv);

  const knoepfe = liste.map((p) => h('button', {
    type: 'button', class: 'chip person-chip', 'aria-pressed': String(p.name === aktiv),
    onclick: () => {
      speicherePersonen(liste);
      aktiviere(p.name);
      toast(`Auf diesem Handy ist jetzt ${p.name} aktiv.`, 'ok');
      fertig?.();
    },
  }, p.name));

  const fischKnoepfe = aktivePerson ? [
    [true, 'Isst Fisch und Meeresfrüchte'],
    [false, 'Nichts aus dem Meer'],
  ].map(([wert, text]) => h('button', {
    type: 'button', class: 'segment-knopf wahl', 'aria-pressed': String(!!aktivePerson.fisch === wert),
    onclick: () => {
      aktivePerson.fisch = wert;
      speicherePersonen(liste);
      setzeIchFisch(wert);
      fertig?.();
    },
  }, text)) : [];

  let neuName = '';
  let neuFisch = false;
  let neuKi = null;
  const feld = h('input', {
    class: 'eingabe', placeholder: liste.length ? 'Weitere Person, z. B. Becky' : 'Dein Vorname', autocomplete: 'off', 'aria-label': 'Name der neuen Person',
    oninput: (e) => { neuName = e.target.value; },
  });
  const neuFischKnoepfe = [[true, 'Isst Fisch'], [false, 'Kein Fisch']].map(([wert, text]) => h('button', {
    type: 'button', class: 'segment-knopf wahl', 'aria-pressed': String(neuFisch === wert),
    onclick: () => { neuFisch = wert; neuFischKnoepfe.forEach((k, i) => k.setAttribute('aria-pressed', String((i === 0) === wert))); },
  }, text));

  function hinzufuegen() {
    const name = neuName.trim();
    if (!name) { toast('Bitte einen Namen eingeben.'); feld.focus(); return; }
    const da = liste.find((p) => p.name.toLowerCase() === name.toLowerCase());
    if (da) Object.assign(da, { fisch: neuFisch, ...(neuKi ? { ki: neuKi } : {}) }); else liste.push({ name, fisch: neuFisch, ki: neuKi });
    localStorage.setItem('abendessen_personen_weg', JSON.stringify(weg.filter((n) => n.toLowerCase() !== name.toLowerCase())));
    speicherePersonen(liste);
    if (!aktiv) aktiviere(da?.name ?? name);
    toast(aktiv ? `${name} angelegt. Antippen, um ${name} auf diesem Handy aktiv zu machen.` : `Hallo ${name}! Gespeichert für dieses Handy.`, 'ok');
    fertig?.();
  }

  return h('div', { class: 'person-wahl' },
    liste.length ? h('div', { class: 'chips', role: 'group', 'aria-label': 'Wer benutzt dieses Handy' }, knoepfe) : null,
    aktivePerson ? h('span', { class: 'person-fisch-titel' }, `${aktivePerson.name} und Fisch:`) : null,
    aktivePerson ? h('div', { class: 'segment zwei', role: 'group', 'aria-label': `Fisch für ${aktivePerson.name}` }, fischKnoepfe) : null,
    aktivePerson ? h('span', { class: 'person-fisch-titel' }, `Mit welcher KI arbeitet ${aktivePerson.name}?`) : null,
    aktivePerson ? kiChips(aktivePerson.ki ?? null, (id) => {
      aktivePerson.ki = id;
      speicherePersonen(liste);
      toast(id === 'andere' ? 'Gespeichert. Die App kopiert den Text, du fügst ihn in deiner KI ein.' : `Gespeichert: ${kiVon(id).name}.`, 'ok');
    }) : null,
    liste.length && !aktivePerson ? h('p', { class: 'hinweis' }, 'Tippe auf deinen Namen.') : null,
    h('details', { class: 'person-neu', open: !liste.length },
      h('summary', {}, liste.length ? 'Person hinzufügen' : 'Wer bist du?'),
      feld,
      h('div', { class: 'segment zwei', role: 'group', 'aria-label': 'Fisch für die neue Person' }, neuFischKnoepfe),
      h('span', { class: 'person-fisch-titel' }, 'Mit welcher KI arbeitest du? (optional)'),
      kiChips(neuKi, (id) => { neuKi = id; }),
      knopf(liste.length ? 'Hinzufügen' : 'Speichern', hinzufuegen, 'primaer'),
    ),
    aktivePerson && liste.length > 1 ? knopf(`${aktivePerson.name} von diesem Handy entfernen`, () => {
      if (!confirm(`${aktivePerson.name} aus der Liste auf diesem Handy entfernen? Bewertungen bleiben erhalten.`)) return;
      speicherePersonen(liste.filter((p) => p !== aktivePerson));
      localStorage.setItem('abendessen_personen_weg', JSON.stringify([...weg, aktivePerson.name]));
      localStorage.removeItem('abendessen_ich');
      fertig?.();
    }, 'leise') : null,
  );
}

/** Abschnitt mit Überschrift */
export function abschnitt(titel, ...inhalt) {
  return h('section', { class: 'abschnitt' }, titel && h('h2', {}, titel), ...inhalt);
}

export function knopf(text, onclick, art = 'primaer', extra = {}) {
  return h('button', { type: 'button', class: `knopf knopf-${art}`, onclick, ...extra }, text);
}
