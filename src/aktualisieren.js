// Ziehen zum Aktualisieren: Ganz oben nach unten ziehen und loslassen.
// Dann läuft eine Welle von links nach rechts über den Bildschirm, mit kurzem Rauschen (abschaltbar).
// Gibt es eine neue Version der App, lädt sie neu. Sonst holt sie nur die Daten frisch.
import { h, icon } from './ui.js';

const SCHWELLE = 72; // so weit ziehen (nach Dämpfung), dann löst es aus
const TON = 'abendessen_wellenton';

export const wellentonAn = () => localStorage.getItem(TON) !== 'aus';
export const setzeWellenton = (an) => localStorage.setItem(TON, an ? 'an' : 'aus');

/**
 * @param aktualisieren async () => 'neu' | 'daten' (neu = neue Version, Seite wird neu geladen)
 */
export function ziehenZumAktualisieren(aktualisieren) {
  const text = h('span', { class: 'zieh-text' }, 'Ziehen zum Aktualisieren');
  const welle = icon('welle', 22);
  const anzeige = h('div', { class: 'zieh-anzeige', 'aria-hidden': 'true' }, welle, text);
  document.body.append(anzeige);

  let start = null;
  let weg = 0;
  let laeuft = false;
  let kopfUnten = 60;

  const zeige = (px) => {
    anzeige.style.setProperty('--zug', `${px}px`);
    anzeige.style.top = `${kopfUnten - 44}px`;
    anzeige.classList.toggle('sichtbar', px > 4);
    anzeige.classList.toggle('bereit', px >= SCHWELLE);
    welle.style.transform = `rotate(${Math.min(px, SCHWELLE) * 2.5}deg)`;
    text.textContent = px >= SCHWELLE ? 'Loslassen zum Aktualisieren' : 'Ziehen zum Aktualisieren';
  };

  addEventListener('touchstart', (e) => {
    start = null;
    if (laeuft || window.scrollY > 0 || e.touches.length > 1) return;
    if (document.querySelector('dialog[open]') || e.target.closest?.('textarea, input, select, .ansicht-kochen')) return;
    start = e.touches[0].clientY;
    weg = 0;
    kopfUnten = document.querySelector('.kopf')?.getBoundingClientRect().bottom ?? 60;
  }, { passive: true });

  addEventListener('touchmove', (e) => {
    if (start == null) return;
    const dy = e.touches[0].clientY - start;
    if (dy <= 0 || window.scrollY > 0) { weg = 0; zeige(0); return; }
    weg = Math.min(130, dy * 0.5); // gedämpft, fühlt sich an wie Gummi
    if (e.cancelable) e.preventDefault(); // kein Gummiband-Scrollen der Seite
    zeige(weg);
  }, { passive: false });

  addEventListener('touchend', () => {
    if (start == null) return;
    start = null;
    const los = weg >= SCHWELLE;
    weg = 0;
    zeige(0);
    if (los) ausloesen();
  });

  async function ausloesen() {
    laeuft = true;
    if (wellentonAn()) wellenRauschen();
    const flut = wellenFlut();
    const [ergebnis] = await Promise.all([
      aktualisieren().catch(() => 'fehler'),
      new Promise((r) => setTimeout(r, 650)), // die Welle deckt gerade den Bildschirm
    ]);
    if (ergebnis === 'neu') { location.reload(); return; }
    await new Promise((r) => setTimeout(r, 700));
    flut.remove();
    laeuft = false;
  }
}

/** Eine Welle läuft einmal von links nach rechts über den Bildschirm. */
function wellenFlut() {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 100 100');
  svg.setAttribute('preserveAspectRatio', 'none');
  svg.innerHTML = `
    <defs><linearGradient id="flut-farbe" x1="0" x2="1">
      <stop offset="0" stop-color="#00808d" stop-opacity="0"/>
      <stop offset="0.45" stop-color="#14b8b8" stop-opacity="0.55"/>
      <stop offset="1" stop-color="#2fd3cf" stop-opacity="0.85"/>
    </linearGradient></defs>
    <path d="M0 0 H82 C93 9 84 22 94 34 C103 46 86 58 95 71 C102 82 89 92 92 100 H0 Z" fill="url(#flut-farbe)"/>
    <path d="M82 0 C93 9 84 22 94 34 C103 46 86 58 95 71 C102 82 89 92 92 100" fill="none" stroke="#fff" stroke-opacity="0.9" stroke-width="1.6" vector-effect="non-scaling-stroke" stroke-dasharray="7 4"/>`;
  const el = h('div', { class: 'wellen-flut', 'aria-hidden': 'true' }, svg);
  document.body.append(el);
  return el;
}

let ac = null;
/** Kurzes Wellenrauschen: anschwellen, brechen, auslaufen. Nur aus Rauschen gebaut, ohne Tondatei. */
function wellenRauschen() {
  try {
    // iPhone: „ambient“ hält sich an den Stummschalter
    if (navigator.audioSession) navigator.audioSession.type = 'ambient';
    ac ??= new (window.AudioContext || window.webkitAudioContext)();
    ac.resume();
    const t = ac.currentTime + 0.02;
    const dauer = 2;
    const rate = ac.sampleRate;

    // Tiefes Rauschen: die Welle rollt an
    const tief = ac.createBuffer(1, rate * dauer, rate);
    const d = tief.getChannelData(0);
    let letzter = 0;
    for (let i = 0; i < d.length; i++) {
      letzter = (letzter + 0.02 * (Math.random() * 2 - 1)) / 1.02;
      d[i] = letzter * 3.5;
    }
    const rollen = ac.createBufferSource();
    rollen.buffer = tief;
    const filter = ac.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(250, t);
    filter.frequency.linearRampToValueAtTime(1800, t + 0.6);
    filter.frequency.exponentialRampToValueAtTime(300, t + dauer);
    const laut = ac.createGain();
    laut.gain.setValueAtTime(0.0001, t);
    laut.gain.exponentialRampToValueAtTime(0.45, t + 0.55);
    laut.gain.exponentialRampToValueAtTime(0.0001, t + dauer);
    rollen.connect(filter).connect(laut).connect(ac.destination);
    rollen.start(t);
    rollen.stop(t + dauer);

    // Helles Zischen: die Welle bricht
    const hell = ac.createBuffer(1, rate * 1.3, rate);
    const z = hell.getChannelData(0);
    for (let i = 0; i < z.length; i++) z[i] = Math.random() * 2 - 1;
    const gischt = ac.createBufferSource();
    gischt.buffer = hell;
    const hoch = ac.createBiquadFilter();
    hoch.type = 'highpass';
    hoch.frequency.value = 1800;
    const zisch = ac.createGain();
    zisch.gain.setValueAtTime(0.0001, t + 0.45);
    zisch.gain.exponentialRampToValueAtTime(0.16, t + 0.62);
    zisch.gain.exponentialRampToValueAtTime(0.0001, t + 1.75);
    gischt.connect(hoch).connect(zisch).connect(ac.destination);
    gischt.start(t + 0.45);
    gischt.stop(t + 1.75);
  } catch { /* ohne Ton geht es auch */ }
}
