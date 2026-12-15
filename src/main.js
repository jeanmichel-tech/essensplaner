import '@fontsource-variable/fredoka/wght.css';
import '@fontsource-variable/nunito/wght.css';
import './style.css';
import * as db from './db.js';
import { h, icon, knopf, toast } from './ui.js';
import { heute, wochenStart } from './datum.js';
import { vielleichtUebrig } from './vorrat.js';
import woche from './ansichten/woche.js';
import einkauf from './ansichten/einkauf.js';
import vorrat from './ansichten/vorrat.js';
import { rezeptListe, rezeptDetail, tagKi } from './ansichten/rezepte.js';
import rezeptForm from './ansichten/rezept-form.js';
import log from './ansichten/log.js';
import claude from './ansichten/claude.js';
import umschreiben from './ansichten/umschreiben.js';
import einstellungen from './ansichten/einstellungen.js';
import { willkommen } from './willkommen.js';
import nachrichtenSeite from './ansichten/nachrichten.js';
import { neueNachrichtenZeigen } from './nachrichten.js';
import kochModus, { kochenVerlassen } from './ansichten/kochen.js';

const TABS = [
  ['woche', 'Woche'],
  ['einkauf', 'Einkauf'],
  ['vorrat', 'Vorrat'],
  ['rezepte', 'Rezepte'],
  ['log', 'Log'],
];

const ANSICHTEN = {
  woche: { render: woche, titel: 'Wochenplan' },
  einkauf: { render: einkauf, titel: 'Einkaufsliste' },
  vorrat: { render: vorrat, titel: 'Vorrat' },
  rezepte: { render: rezeptListe, titel: 'Rezepte' },
  log: { render: log, titel: 'Gegessen' },
  rezept: { render: rezeptDetail, tab: 'rezepte', zurueck: true },
  waehlen: { render: rezeptListe, tab: 'woche', zurueck: true, titel: 'Rezept wählen' },
  tagKi: { render: tagKi, tab: 'woche', zurueck: true, titel: 'Mit KI', formular: true },
  'rezept-form': { render: rezeptForm, tab: 'rezepte', zurueck: true, formular: true },
  umschreiben: { render: umschreiben, tab: 'rezepte', zurueck: true, titel: 'Rezept ändern', formular: true },
  kochen: { render: kochModus, tab: 'rezepte', zurueck: true, titel: 'Kochmodus', formular: true, ohneLeiste: true },
  claude: { render: claude, tab: 'woche', zurueck: true, formular: true },
  einstellungen: { render: einstellungen, zurueck: true },
  nachrichten: { render: nachrichtenSeite, zurueck: true, titel: 'Nachrichten', formular: true },
};

const zustand = { ansicht: 'woche', param: null, woche: wochenStart(heute()), ui: {} };
const app = document.getElementById('app');

// ── Haushalts-Code: steht im Link hinter #k= ───────────────

const CODE_SPEICHER = 'abendessen_haushalt';
const codeAus = (text) => (text ?? '').match(/(?:#|^|[?&])k=([A-Za-z0-9_-]{16,})/)?.[1]
  ?? ((text ?? '').trim().match(/^[A-Za-z0-9_-]{24,}$/)?.[0] ?? null);

function codeErmitteln() {
  const ausLink = codeAus(location.hash);
  if (ausLink) {
    localStorage.setItem(CODE_SPEICHER, ausLink);
    return ausLink;
  }
  const gespeichert = localStorage.getItem(CODE_SPEICHER);
  // Code wieder in den Link schreiben, damit „Zum Home-Bildschirm“ ihn mitnimmt.
  if (gespeichert) history.replaceState(history.state, '', `#k=${gespeichert}`);
  return gespeichert;
}

// ── Navigation ─────────────────────────────────────────────

function navigiere(ansicht, param = null, { ersetzen = false } = {}) {
  zustand.ansicht = ansicht;
  zustand.param = param;
  const s = { ansicht, param };
  if (ersetzen) history.replaceState(s, '', location.href);
  else history.pushState(s, '', location.href);
  render();
  window.scrollTo(0, 0);
}

// Die App soll sich wie eine App anfühlen: kein Zoomen mit zwei Fingern (iOS ignoriert user-scalable=no)
for (const art of ['gesturestart', 'gesturechange', 'gestureend']) {
  document.addEventListener(art, (e) => e.preventDefault(), { passive: false });
}
document.addEventListener('touchmove', (e) => { if (e.touches.length > 1) e.preventDefault(); }, { passive: false });

window.addEventListener('popstate', (e) => {
  const s = e.state ?? { ansicht: 'woche', param: null };
  zustand.ansicht = ANSICHTEN[s.ansicht] ? s.ansicht : 'woche';
  zustand.param = s.param ?? null;
  render();
});

// Kleiner Windsurfer, der über die Welle fährt. Die Startzeit hängt an der Uhr,
// damit er beim Wechseln der Seite nicht jedes Mal von vorn losfährt.
const SURFER_RUNDE = 64; // Sekunden für hin und zurück
function surfer() {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 40 40');
  svg.setAttribute('aria-hidden', 'true');
  svg.innerHTML = `
    <path d="M17.6 5 C27.5 11 29.5 23 21.5 32 L19.2 32 Z" fill="#f2553f"/>
    <path d="M18.4 12 C23.5 15 25.5 20 25.3 24.5 L19.3 25.5 Z" fill="#ffb238"/>
    <line x1="17.6" y1="4.5" x2="19.6" y2="33" stroke="#17384a" stroke-width="1.3" stroke-linecap="round"/>
    <line x1="11.5" y1="19.5" x2="25" y2="20.5" stroke="#17384a" stroke-width="1.2" stroke-linecap="round"/>
    <circle cx="10.6" cy="13.4" r="2.3" fill="#17384a"/>
    <path d="M10.8 15.8 L11.8 24.5 M11.8 24.5 L9 32.6 M11.8 24.5 L14.6 32.6 M11.2 18 L15.5 20" stroke="#17384a" stroke-width="1.6" stroke-linecap="round" fill="none"/>
    <path d="M3 33.2 Q20 36.4 37.5 32.4 Q37 35.4 33 36 Q19 38.2 4.6 35.6 Q2.6 35 3 33.2 Z" fill="#fff"/>`;
  const fahrt = h('span', { class: 'surfer', style: `animation-delay: -${((Date.now() / 1000) % SURFER_RUNDE).toFixed(1)}s` },
    h('span', { class: 'surfer-wippen' }, svg));
  return fahrt;
}

function kopf(def) {
  const aufEinstellungen = zustand.ansicht === 'einstellungen';
  return h('header', { class: 'kopf' },
    def.zurueck
      ? h('button', { type: 'button', class: 'kopf-knopf', 'aria-label': 'Zurück', onclick: () => history.back() }, icon('zurueck', 26))
      : h('span', { class: 'kopf-platz' }),
    h('span', { class: 'kopf-titel' }, def.titel ?? ''),
    // Die Sonne ist der Knopf zu den Einstellungen
    aufEinstellungen
      ? h('span', { class: 'kopf-sonne-platz' }, h('span', { class: 'kopf-sonne', 'aria-hidden': 'true' }))
      : h('button', { type: 'button', class: 'kopf-sonne-knopf', 'aria-label': 'Einstellungen', onclick: () => navigiere('einstellungen') },
        h('span', { class: 'kopf-sonne', 'aria-hidden': 'true' })),
    surfer(),
  );
}

function leiste(aktiv) {
  return h('nav', { class: 'leiste', 'aria-label': 'Bereiche' },
    TABS.map(([id, text]) => h('button', {
      type: 'button',
      class: 'leiste-knopf',
      'aria-current': aktiv === id ? 'page' : null,
      onclick: () => (aktiv === id && zustand.ansicht === id ? window.scrollTo({ top: 0, behavior: 'smooth' }) : navigiere(id)),
    }, icon(id, 26), h('span', {}, text), id === 'vorrat' ? vorratZeichen() : null)));
}

/** Punkt am Vorrat-Tab, wenn die App nach Resten fragt. */
function vorratZeichen() {
  const n = vielleichtUebrig({ ...db.daten, einkaufAbgehakt: db.daten.einkauf_abgehakt, heute: heute() }).length;
  return n ? h('span', { class: 'leiste-zeichen', 'aria-label': `${n} Fragen` }, String(n)) : null;
}

function render() {
  const def = ANSICHTEN[zustand.ansicht] ?? ANSICHTEN.woche;
  if (zustand.ansicht !== 'kochen') kochenVerlassen();
  const inhalt = h('main', { class: `inhalt ansicht-${zustand.ansicht}`, id: 'inhalt' });
  // Leere Teile (null/false) überspringen, statt „null“ anzuzeigen
  const anhaengen = inhalt.append.bind(inhalt);
  inhalt.append = (...kinder) => anhaengen(...kinder.flat(Infinity).filter((k) => k != null && k !== false));
  const ctx = {
    daten: db.daten,
    zustand,
    navigiere,
    render,
    aendern: db.aendern,
    entfernen: db.entfernen,
  };
  try {
    def.render(inhalt, ctx);
  } catch (e) {
    console.error(e);
    inhalt.replaceChildren(h('div', { class: 'fehler-box' }, `Anzeige fehlgeschlagen: ${e.message}`));
  }
  // Leere Teile weglassen: replaceChildren schreibt sonst „null“ auf die Seite
  app.replaceChildren(...[
    kopf(def),
    db.demoModus ? h('p', { class: 'demo-hinweis' }, 'Demo: Daten bleiben nur auf diesem Gerät.') : null,
    inhalt,
    def.ohneLeiste ? null : leiste(zustand.param?.modus === 'rezepte' ? 'rezepte' : def.tab ?? zustand.ansicht),
  ].filter(Boolean));
  document.body.classList.toggle('ohne-leiste', !!def.ohneLeiste);
}

// ── Abgleich mit dem anderen Handy ─────────────────────────

async function abgleichen() {
  if (document.visibilityState !== 'visible') return;
  try {
    const geaendert = await db.ladeAlles();
    const tippt = ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName);
    if (geaendert && !ANSICHTEN[zustand.ansicht]?.formular && !tippt) render();
    neueNachrichtenZeigen(db.daten.nachrichten, db.aendern);
  } catch { /* offline: beim nächsten Mal */ }
}

// ── Start ──────────────────────────────────────────────────

function startBild(titel, text, ...inhalt) {
  app.replaceChildren(h('main', { class: 'start' },
    h('img', { class: 'start-bild', src: './topf.png', alt: '', width: 180, height: 180 }),
    h('h1', {}, titel),
    text ? h('p', {}, text) : null,
    ...inhalt,
  ));
}

function codeEingabe(meldung) {
  const feld = h('input', { class: 'eingabe', placeholder: 'Link oder Code einfügen', autocapitalize: 'off', autocomplete: 'off', spellcheck: 'false', 'aria-label': 'Link oder Haushalts-Code' });
  startBild('Abendessen', meldung ?? 'Öffne den gemeinsamen Link oder füge ihn hier ein.',
    h('form', { class: 'start-form', onsubmit: (e) => {
      e.preventDefault();
      const code = codeAus(feld.value);
      if (!code) { toast('Darin steht kein gültiger Code. Er folgt im Link auf „#k=“.', 'fehler'); return; }
      localStorage.setItem(CODE_SPEICHER, code);
      history.replaceState(null, '', `#k=${code}`);
      start();
    } }, feld, h('button', { type: 'submit', class: 'knopf knopf-primaer' }, 'Öffnen')),
  );
}

async function start() {
  const code = db.demoModus ? 'demo' : codeErmitteln();
  if (!code) return codeEingabe();
  db.verbinde(code);

  startBild('Abendessen', 'Lädt …');
  try {
    if (!(await db.zugangOk())) {
      localStorage.removeItem(CODE_SPEICHER);
      return codeEingabe('Dieser Code passt zu keinem Haushalt. Prüfe den Link.');
    }
    await db.ladeAlles();
  } catch (e) {
    return startBild('Keine Verbindung', `Die Daten konnten nicht geladen werden (${e.message}).`,
      knopf('Erneut versuchen', start, 'primaer'));
  }

  history.replaceState({ ansicht: 'woche', param: null }, '', location.href);
  render();
  const nachrichtenZeigen = () => neueNachrichtenZeigen(db.daten.nachrichten, db.aendern);
  if (!willkommen([...db.daten.bewertungen.map((b) => b.person), ...db.daten.wochenplan.map((p) => p.fuer)], () => { render(); nachrichtenZeigen(); })) nachrichtenZeigen();
  if (gestartet) return;
  gestartet = true;
  db.beiAenderung(render);
  db.beiFehler((e) => toast(`Nicht gespeichert: ${e.message}`, 'fehler'));
  document.addEventListener('visibilitychange', abgleichen);
  setInterval(abgleichen, 30000);
}
let gestartet = false;

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}

start();
