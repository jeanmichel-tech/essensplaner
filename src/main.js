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
import { ziehenZumAktualisieren, wellenTonVorladen } from './aktualisieren.js';
import kochModus, { kochenVerlassen, laufendeTimer } from './ansichten/kochen.js';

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

// Die Welle unten am Kopf: weiche Sinus-Wellen mit unterschiedlich hohen Kämmen, die langsam
// nach links laufen. Der Windsurfer reitet darauf (Höhe und Neigung geglättet) und springt
// ab und zu über einen Kamm, der ihm entgegenkommt. Alles hängt an der Uhr, damit beim
// Wechseln der Seite nichts von vorn losfährt.
const WELLE_BREITE = 360; // eine Kachel, danach wiederholt sie sich
const WELLE_HOEHE = 18; // so hoch ist der Wellenstreifen unten am Kopf
const WELLE_TEMPO = 26; // px pro Sekunde nach links
const SURFER_RUNDE = 64; // Sekunden für hin und zurück
const SURFER_GROESSE = 36;
const welleY = (x) => {
  const w = (2 * Math.PI * x) / WELLE_BREITE;
  return 9 + 4.2 * Math.sin(2 * w) + 2.6 * Math.sin(w + 0.8) + 1 * Math.sin(3 * w + 2);
};
// Die Welle als Maske für den Kopf (oben sichtbar, unter der Linie durchsichtig)
(() => {
  let d = `M0 ${welleY(0).toFixed(2)}`;
  for (let x = 3; x <= WELLE_BREITE; x += 3) d += ` L${x} ${welleY(x).toFixed(2)}`;
  d += ` V0 H0Z`;
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='${WELLE_BREITE}' height='${WELLE_HOEHE}' viewBox='0 0 ${WELLE_BREITE} ${WELLE_HOEHE}' preserveAspectRatio='none'><path d='${d}' fill='#000'/></svg>`;
  document.documentElement.style.setProperty('--welle', `url("data:image/svg+xml,${encodeURIComponent(svg)}")`);
})();

const surferZustand = { y: null, winkel: 0, zuletzt: 0, sprungAb: 0, naechsterSprung: 0 };
function surferBewegen(jetztMs) {
  const kopfEl = document.querySelector('.kopf');
  const el = kopfEl?.querySelector('.surfer');
  const ruhig = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const sek = Date.now() / 1000;
  const versatz = ruhig ? 0 : (sek * WELLE_TEMPO) % WELLE_BREITE;
  if (kopfEl) kopfEl.style.setProperty('--welle-x', `${(-versatz).toFixed(1)}px`);
  if (el) {
    const z = surferZustand;
    const dt = Math.min(0.1, (jetztMs - (z.zuletzt || jetztMs)) / 1000);
    z.zuletzt = jetztMs;
    const breite = kopfEl.clientWidth;
    const hoehe = kopfEl.clientHeight;
    const t = (sek % SURFER_RUNDE) / SURFER_RUNDE;
    const hin = t < 0.5;
    const anteil = hin ? t * 2 : (1 - t) * 2;
    const weich = 0.75 * anteil + 0.25 * (1 - Math.cos(anteil * Math.PI)) / 2;
    const x = ruhig ? 30 : -SURFER_GROESSE + weich * (breite + SURFER_GROESSE * 2);
    const mitte = x + SURFER_GROESSE / 2;
    const wasser = (px) => hoehe - WELLE_HOEHE + welleY(px + versatz);
    // Ziel: Brett auf dem Wasser, Neigung über die Brettlänge gemessen
    const zielY = Math.min(wasser(mitte - 11), wasser(mitte), wasser(mitte + 11)); // liegt oben auf
    const zielWinkel = Math.atan2(wasser(mitte + 13) - wasser(mitte - 13), 26) * (180 / Math.PI) * 0.7;
    // sanft nachziehen statt hoppeln
    const k = z.y == null || ruhig ? 1 : 1 - Math.exp(-dt / 0.18);
    z.y = z.y == null ? zielY : z.y + (zielY - z.y) * k;
    z.winkel += (zielWinkel - z.winkel) * k;
    // Sprung: oben auf einem hohen Kamm, ab und zu
    let hub = 0;
    let kipp = 0;
    const sprungDauer = 1.1;
    if (!ruhig && sek - z.sprungAb < sprungDauer) {
      const p = (sek - z.sprungAb) / sprungDauer;
      hub = 15 * Math.sin(Math.PI * p);
      kipp = -14 * Math.sin(2 * Math.PI * p);
    } else if (!ruhig && sek > z.naechsterSprung && welleY(mitte + versatz) < 3.2 && x > 10 && x < breite - 46) {
      z.sprungAb = sek;
      z.naechsterSprung = sek + 9 + Math.random() * 14;
    }
    const oben = z.y - SURFER_GROESSE + 2 - hub; // Brett liegt im Wasser, nicht darunter
    const richtung = hin || ruhig ? 1 : -1;
    el.style.transform = `translate(${x.toFixed(1)}px, ${oben.toFixed(1)}px) rotate(${(z.winkel + richtung * kipp).toFixed(1)}deg) scaleX(${richtung})`;
  }
  requestAnimationFrame(surferBewegen);
}
requestAnimationFrame(surferBewegen);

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
  // Antippen: ein kleiner Sprung (nur zum Spaß)
  return h('span', {
    class: 'surfer',
    'aria-hidden': 'true',
    // Fährt er gerade vor der Sonne (oder dem Zurück-Pfeil), geht der Tipp an den Knopf dahinter
    onclick: (e) => {
      e.stopPropagation();
      const surferEl = e.currentTarget;
      surferEl.style.pointerEvents = 'none';
      const darunter = document.elementFromPoint(e.clientX, e.clientY)?.closest('button');
      surferEl.style.pointerEvents = '';
      if (darunter) { darunter.click(); return; }
      const sek = Date.now() / 1000;
      if (sek - surferZustand.sprungAb > 1.1) surferZustand.sprungAb = sek;
    },
  }, svg);
}

/** Die Sonne steht wie draußen: morgens hell, zur Kochzeit Abendrot, nachts der Mond. */
function tageszeit() {
  const std = new Date().getHours();
  if (std >= 22 || std < 6) return 'nacht';
  if (std >= 17) return 'abend';
  if (std < 10) return 'morgen';
  return 'tag';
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
      ? h('span', { class: 'kopf-sonne-platz' }, h('span', { class: `kopf-sonne sonne-${tageszeit()}`, 'aria-hidden': 'true' }, icon('einstellungen', 20)))
      : h('button', { type: 'button', class: 'kopf-sonne-knopf', 'aria-label': 'Einstellungen', onclick: () => navigiere('einstellungen') },
        h('span', { class: `kopf-sonne sonne-${tageszeit()}`, 'aria-hidden': 'true' }, icon('einstellungen', 20))),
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

/** Läuft ein Kochvorgang und man ist auf einer anderen Seite: Knopf zurück zum aktuellen Schritt */
function weiterKochen() {
  const k = zustand.ui.kochen;
  if (!k || k.beendet || zustand.ansicht === 'kochen') return null;
  const r = db.daten.rezepte.find((x) => x.id === k.id);
  if (!r) return null;
  const zahl = r.schritte?.length ?? 0;
  const stand = k.schritt === 0 ? 'Bereitlegen' : k.schritt > zahl ? 'Fertig' : `Schritt ${k.schritt} von ${zahl}`;
  const t = laufendeTimer()[0];
  return h('div', { class: 'weiter-kochen' },
    h('button', { type: 'button', class: 'weiter-kochen-knopf', onclick: () => navigiere('kochen', k.id) },
      h('span', { class: 'weiter-kochen-symbol' }, icon('kochen', 22)),
      h('span', { class: 'weiter-kochen-text' },
        h('strong', {}, 'Zurück zum Kochen'),
        h('span', {}, `${r.titel} · ${stand}`),
      ),
      t ? h('span', { class: 'weiter-kochen-timer', 'data-timer': String(t.id), 'aria-label': `Timer ${t.name}` }) : null,
    ),
    h('button', {
      type: 'button', class: 'weiter-kochen-zu', 'aria-label': 'Kochen beenden',
      onclick: () => { zustand.ui.kochen = null; render(); },
    }, '×'),
  );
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
    weiterKochen(),
    def.ohneLeiste ? null : leiste(zustand.param?.modus === 'rezepte' ? 'rezepte' : def.tab ?? zustand.ansicht),
  ].filter(Boolean));
  document.body.classList.toggle('ohne-leiste', !!def.ohneLeiste);
  document.body.classList.toggle('mit-weiter-kochen', !!app.querySelector('.weiter-kochen'));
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

/**
 * Ziehen zum Aktualisieren: Gibt es eine neue Version der App, lädt die Seite neu.
 * Sonst nur die Daten frisch holen und die Ansicht bleibt, wo sie ist.
 */
async function aktualisieren() {
  const skript = (text) => text?.match(/assets\/index-[\w-]+\.js/)?.[0];
  try {
    const html = await fetch(location.pathname, { cache: 'no-store' }).then((r) => r.text());
    const neu = skript(html);
    const alt = skript([...document.scripts].map((s) => s.src).join(' '));
    if (neu && alt && neu !== alt) return 'neu';
  } catch { /* offline: nur Daten versuchen */ }
  await db.ladeAlles();
  render();
  toast('Aktualisiert.', 'ok');
  return 'daten';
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
  ziehenZumAktualisieren(aktualisieren);
  setTimeout(wellenTonVorladen, 3000);
  db.beiFehler((e) => toast(`Nicht gespeichert: ${e.message}`, 'fehler'));
  document.addEventListener('visibilitychange', abgleichen);
  setInterval(abgleichen, 30000);
}
let gestartet = false;

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}

start();
