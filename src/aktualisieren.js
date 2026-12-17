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
    // Nicht im Kochmodus (dort wird geblättert) und nicht in Feldern oder Fenstern
    if (document.querySelector('dialog[open], .ansicht-kochen') || e.target.closest?.('textarea, input, select')) return;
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
      new Promise((r) => setTimeout(r, 1300)), // die Welle deckt gerade den Bildschirm
    ]);
    if (ergebnis === 'neu') { location.reload(); return; }
    await new Promise((r) => setTimeout(r, 1500));
    flut.remove();
    laeuft = false;
  }
}

/** Eine Welle rollt gemächlich von links nach rechts über den Bildschirm, vorne mit Schaumkronen. */
function wellenFlut() {
  const kante = 'M82 0 C93 9 84 22 94 34 C103 46 86 58 95 71 C102 82 89 92 92 100';
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 100 100');
  svg.setAttribute('preserveAspectRatio', 'none');
  svg.innerHTML = `
    <defs><linearGradient id="flut-farbe" x1="0" x2="1">
      <stop offset="0" stop-color="#00808d" stop-opacity="0"/>
      <stop offset="0.5" stop-color="#14b8b8" stop-opacity="0.5"/>
      <stop offset="0.93" stop-color="#3fd6d0" stop-opacity="0.82"/>
      <stop offset="1" stop-color="#bff3ee" stop-opacity="0.95"/>
    </linearGradient></defs>
    <path d="${kante} H0 V0 Z" fill="url(#flut-farbe)"/>
    <path class="schaum schaum-weich" d="${kante}"/>
    <path class="schaum schaum-gross" d="${kante}"/>
    <path class="schaum schaum-klein" d="${kante}"/>`;
  const el = h('div', { class: 'wellen-flut', 'aria-hidden': 'true' }, svg);
  document.body.append(el);
  return el;
}

let ac = null;
let rohdaten = null; // die geladene Aufnahme (noch nicht entpackt)
let puffer = null; // die entpackte Aufnahme, bereit zum Abspielen
const TONDATEI = `${import.meta.env.BASE_URL}welle.m4a`;

/** Lädt die Aufnahme einmal vor, damit sie beim Loslassen gleich da ist. */
export function wellenTonVorladen() {
  if (rohdaten || !wellentonAn()) return;
  rohdaten = fetch(TONDATEI).then((r) => r.arrayBuffer()).catch(() => { rohdaten = null; return null; });
}

async function entpacken() {
  if (puffer) return puffer;
  wellenTonVorladen();
  const daten = await rohdaten;
  if (!daten || !ac) return null;
  puffer ??= await ac.decodeAudioData(daten.slice(0));
  return puffer;
}

/**
 * iPhone: Ton gibt es erst, wenn das Abspielen bei einem echten Tippen freigeschaltet wurde.
 * Runterziehen zählt dafür nicht, weil es eine Wischbewegung ist. Deshalb schaltet jedes normale
 * Tippen den Ton frei (still, ohne hörbaren Laut), auch wieder nach dem Zurückkehren in die App.
 */
function tonFreischalten() {
  if (!wellentonAn()) return;
  try {
    // „ambient“ hält sich an den Lautlos-Schalter
    if (navigator.audioSession) navigator.audioSession.type = 'ambient';
    ac ??= new (window.AudioContext || window.webkitAudioContext)();
    if (ac.state !== 'running') {
      ac.resume();
      const stille = ac.createBufferSource();
      stille.buffer = ac.createBuffer(1, 1, 22050);
      stille.connect(ac.destination);
      stille.start();
    }
    entpacken().catch(() => {});
  } catch { /* ohne Ton geht es auch */ }
}
for (const art of ['pointerup', 'touchend', 'click', 'keydown']) addEventListener(art, tonFreischalten, { passive: true, capture: true });

/**
 * Eine echte, ruhig auslaufende Welle (Aufnahme vom Nauset Beach, „Groov3“, CC BY-SA 4.0,
 * Wikimedia Commons, gekürzt und ein- und ausgeblendet).
 */
async function wellenRauschen() {
  try {
    tonFreischalten();
    if (!ac) return;
    const welle = await entpacken();
    if (!welle) return;
    if (ac.state !== 'running') await ac.resume().catch(() => {});
    const quelle = ac.createBufferSource();
    quelle.buffer = welle;
    const laut = ac.createGain();
    laut.gain.value = 0.8;
    quelle.connect(laut).connect(ac.destination);
    quelle.start();
  } catch { /* ohne Ton geht es auch */ }
}
