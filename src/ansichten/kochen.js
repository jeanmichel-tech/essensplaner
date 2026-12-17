// Kochmodus: Schritt für Schritt durchs Rezept, mit Mengen im Text und Timern.
import { h, icon, knopf, personenWahl, toast } from '../ui.js';
import { skaliereMenge } from '../einkauf.js';
import { schrittKopf, schrittTeile, timerAus } from '../kochen.js';
import { heute } from '../datum.js';
import { gewaehltePersonen, grundPortionen, schrittInhalt, bewertungsBereich } from './rezepte.js';
import { fotoWaehlen, istEigenesFoto } from '../foto.js';
import { uebrigFragen } from '../uebrig.js';

// ── Timer (laufen weiter, auch wenn man die Ansicht wechselt) ──

const timer = [];
let tick = null;
let ton = null; // beim Antippen angelegt, sonst blockiert iOS den Ton

function zeitText(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, '0')}`;
}

function klingeln(t) {
  try {
    const ac = ton;
    if (!ac) throw new Error('kein Ton');
    [0, 0.35, 0.7].forEach((start) => {
      const o = ac.createOscillator();
      const g = ac.createGain();
      o.frequency.value = 880;
      g.gain.setValueAtTime(0.25, ac.currentTime + start);
      g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + start + 0.3);
      o.connect(g).connect(ac.destination);
      o.start(ac.currentTime + start);
      o.stop(ac.currentTime + start + 0.3);
    });
  } catch { /* ohne Ton */ }
  navigator.vibrate?.([300, 150, 300, 150, 300]);
  toast(`Timer fertig: ${t.name}`, 'ok');
}

function aktualisiere() {
  const jetzt = Date.now();
  for (const t of timer) {
    if (!t.fertig && jetzt >= t.ende) { t.fertig = true; klingeln(t); }
  }
  document.querySelectorAll('[data-timer]').forEach((el) => {
    const t = timer.find((x) => String(x.id) === el.dataset.timer);
    if (!t) return;
    el.textContent = t.fertig ? 'fertig!' : zeitText(t.ende - jetzt);
    el.closest('.timer')?.classList.toggle('timer-fertig', t.fertig);
  });
  if (!timer.length) { clearInterval(tick); tick = null; }
}

function starteTimer(name, minuten, neuZeichnen) {
  try {
    ton ??= new (window.AudioContext || window.webkitAudioContext)();
    ton.resume?.();
  } catch { /* ohne Ton */ }
  timer.push({ id: Date.now() + Math.random(), name, ende: Date.now() + minuten * 60000, fertig: false });
  tick ??= setInterval(aktualisiere, 1000);
  neuZeichnen();
}

function timerLeiste(neuZeichnen) {
  if (!timer.length) return null;
  return h('ul', { class: 'timer-leiste', 'aria-label': 'Laufende Timer' }, timer.map((t) => h('li', { class: `timer${t.fertig ? ' timer-fertig' : ''}` },
    icon('timer', 20),
    h('span', { class: 'timer-name' }, t.name),
    h('strong', { class: 'timer-zeit', 'data-timer': String(t.id), role: 'timer' }, t.fertig ? 'fertig!' : zeitText(t.ende - Date.now())),
    h('button', {
      type: 'button', class: 'timer-weg', 'aria-label': `Timer ${t.name} entfernen`,
      onclick: () => { timer.splice(timer.indexOf(t), 1); neuZeichnen(); },
    }, '×'),
  )));
}

// ── Bildschirm anlassen ────────────────────────────────────

let wachhalter = null;
async function wachHalten() {
  try { if (!wachhalter && navigator.wakeLock) wachhalter = await navigator.wakeLock.request('screen'); } catch { /* geht nicht überall */ }
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && wachhalter?.released) { wachhalter = null; wachHalten(); }
});
/** Laufende Timer, für den Knopf „Zurück zum Kochen“ auf anderen Seiten */
export const laufendeTimer = () => timer.filter((t) => !t.fertig || Date.now() - t.ende < 60000);

export function kochenVerlassen() {
  wachhalter?.release?.().catch(() => {});
  wachhalter = null;
}

// ── Ansicht ────────────────────────────────────────────────

export default function kochModus(el, ctx) {
  const rezept = ctx.daten.rezepte.find((r) => r.id === ctx.zustand.param);
  if (!rezept) {
    el.append(h('div', { class: 'leer-zustand' }, h('p', {}, 'Dieses Rezept gibt es nicht mehr.'), knopf('Zu den Rezepten', () => ctx.navigiere('rezepte'), 'primaer')));
    return;
  }
  wachHalten();

  const ui = ctx.zustand.ui;
  if (ui.kochen?.id !== rezept.id) ui.kochen = { id: rezept.id, schritt: 0, bereit: new Set() };
  const k = ui.kochen;
  const schritte = rezept.schritte ?? [];
  const anzahl = schritte.length + 2; // Bereitlegen + Schritte + Fertig
  k.schritt = Math.min(Math.max(0, k.schritt), anzahl - 1);

  const personen = gewaehltePersonen(ctx, rezept);
  const faktor = personen / grundPortionen(rezept);
  const zeichne = () => ctx.render();
  const gehe = (n) => { k.schritt = Math.min(Math.max(0, n), anzahl - 1); zeichne(); window.scrollTo(0, 0); };

  const fortschritt = h('div', { class: 'koch-fortschritt', 'aria-hidden': 'true' },
    Array.from({ length: anzahl }, (_, i) => h('span', { class: i < k.schritt ? 'erledigt' : i === k.schritt ? 'jetzt' : '' })));

  let inhalt;
  if (k.schritt === 0) {
    const zutaten = rezept.zutaten ?? [];
    inhalt = h('div', { class: 'koch-karte' },
      h('p', { class: 'koch-nummer' }, 'Bevor es losgeht'),
      h('h2', { class: 'koch-ueberschrift' }, 'Alles bereitlegen'),
      h('div', { class: 'koch-personen' }, personenWahl(personen, (n) => { ui.personen[rezept.id] = n; zeichne(); })),
      zutaten.length
        ? h('ul', { class: 'bereit-liste' }, zutaten.map((z, i) => h('li', {},
          h('label', { class: `bereit-zeile${k.bereit.has(i) ? ' abgehakt' : ''}` },
            h('input', { type: 'checkbox', checked: k.bereit.has(i), onchange: () => { if (k.bereit.has(i)) k.bereit.delete(i); else k.bereit.add(i); zeichne(); } }),
            h('span', { class: 'bereit-menge' }, skaliereMenge(z.menge, faktor)),
            h('span', {}, z.name),
          ))))
        : h('p', { class: 'hinweis' }, 'Für dieses Rezept sind keine Zutaten eingetragen.'),
    );
  } else if (k.schritt <= schritte.length) {
    const text = schritte[k.schritt - 1];
    const kopf = schrittKopf(text);
    const { zutaten } = schrittTeile(kopf.text, rezept.zutaten ?? [], faktor, { titel: kopf.titel });
    const mitMenge = zutaten.filter((z) => z.menge?.trim());
    const zeiten = timerAus(text);
    inhalt = h('div', { class: 'koch-karte' },
      h('p', { class: 'koch-nummer' }, `Schritt ${k.schritt} von ${schritte.length}`),
      kopf.titel ? h('h2', { class: 'koch-ueberschrift' }, kopf.titel) : null,
      h('p', { class: 'koch-text' }, schrittInhalt(text, rezept, faktor, { mitTitel: false })),
      mitMenge.length ? h('div', { class: 'koch-zutaten' },
        h('h3', {}, 'Dafür brauchst du'),
        h('ul', {}, mitMenge.map((z) => h('li', {}, h('strong', {}, skaliereMenge(z.menge, faktor)), ' ', z.name))),
      ) : null,
      /cookidoo/i.test(text) ? h('a', { class: 'knopf knopf-zweit breit koch-cookidoo', href: 'https://cookidoo.de/', target: '_blank', rel: 'noopener noreferrer' }, 'Cookidoo öffnen') : null,
      zeiten.length ? h('div', { class: 'koch-timer' },
        zeiten.map((t) => knopf([icon('timer', 22), `Timer ${t.text}`], () => starteTimer(`Schritt ${k.schritt}: ${t.text}`, t.minuten, zeichne), 'zweit')),
      ) : null,
    );
  } else {
    const schonEingetragen = ctx.daten.gegessen.some((g) => g.rezept_id === rezept.id && g.datum === heute());
    inhalt = h('div', { class: 'koch-karte koch-fertig' },
      h('p', { class: 'koch-nummer' }, 'Geschafft'),
      h('h2', { class: 'koch-ueberschrift' }, 'Guten Appetit!'),
      h('p', {}, 'Wie war’s? Die Bewertung hilft bei den nächsten Vorschlägen.'),
      h('div', { class: 'koch-bewertung' }, bewertungsBereich(rezept, ctx, { titel: null })),
      h('div', { class: 'koch-foto-frage' },
        h('p', {}, istEigenesFoto(rezept) ? 'Sieht’s heute besser aus als auf dem alten Foto?' : 'Sieht gut aus? Mach ein Foto, dann erkennt ihr das Gericht später in der Liste.'),
        knopf(istEigenesFoto(rezept) ? 'Neues Foto machen' : 'Foto machen', () => fotoWaehlen(rezept, ctx.render), 'zweit'),
      ),
      h('div', { class: 'knopf-stapel' },
        knopf(schonEingetragen ? '✓ Heute als gegessen eingetragen' : 'Heute als gegessen eintragen', () => {
          if (schonEingetragen) return;
          ctx.aendern('gegessen', { id: crypto.randomUUID(), datum: heute(), rezept_id: rezept.id });
          k.beendet = true; // kein „Zurück zum Kochen“ mehr auf anderen Seiten
          toast('Im Log eingetragen.', 'ok');
          uebrigFragen(ctx, heute());
        }, schonEingetragen ? 'erledigt' : 'primaer'),
      ),
    );
  }

  // Wischen: links = weiter, rechts = zurück. Nur bei deutlich waagerechtem Wischen,
  // damit Scrollen nach oben oder unten nie eine Seite umblättert.
  let start = null;
  inhalt.addEventListener('touchstart', (e) => {
    start = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null;
  }, { passive: true });
  inhalt.addEventListener('touchend', (e) => {
    if (!start) return;
    const dx = e.changedTouches[0].clientX - start.x;
    const dy = e.changedTouches[0].clientY - start.y;
    start = null;
    if (Math.abs(dx) > 80 && Math.abs(dx) > 2.5 * Math.abs(dy)) gehe(k.schritt + (dx < 0 ? 1 : -1));
  });

  el.append(
    h('p', { class: 'koch-rezept' }, rezept.titel),
    fortschritt,
    timerLeiste(zeichne),
    inhalt,
    h('div', { class: 'koch-navi' },
      knopf([icon('zurueck', 24), 'Zurück'], () => gehe(k.schritt - 1), 'zweit', { disabled: k.schritt === 0 }),
      k.schritt < anzahl - 1
        ? knopf([k.schritt === 0 ? 'Los geht’s' : k.schritt === schritte.length ? 'Fertig' : 'Weiter', icon('weiter', 24)], () => gehe(k.schritt + 1), 'primaer')
        : knopf('Schließen', () => history.back(), 'primaer'),
    ),
  );
}
