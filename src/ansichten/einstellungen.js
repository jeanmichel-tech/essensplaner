import { h, knopf, toast, personWahl, personen as lokalePersonen } from '../ui.js';
import { istVerwalter, setzeVerwalter } from '../nachrichten.js';
import { demoModus, ladeAlles } from '../db.js';
import { wellentonAn, setzeWellenton } from '../aktualisieren.js';

export default function einstellungen(el, ctx) {
  const bekannt = [...ctx.daten.bewertungen.map((b) => b.person), ...ctx.daten.wochenplan.map((p) => p.fuer)];

  // Verwalter-Modus: fünfmal auf die Überschrift tippen. Gezählt wird beim Loslassen des Fingers,
  // weil das iPhone schnelle Tipps auf Text sonst als Markieren versteht.
  let tipps = 0;
  let uhr = null;
  const titelTipp = (e) => {
    e.preventDefault();
    tipps += 1;
    clearTimeout(uhr);
    uhr = setTimeout(() => { tipps = 0; }, 2500);
    if (tipps >= 2 && tipps < 5) { toast(`Noch ${5 - tipps}× tippen …`); return; }
    if (tipps < 5) return;
    tipps = 0;
    setzeVerwalter(!istVerwalter());
    toast(istVerwalter() ? 'Verwaltung ist auf diesem Handy an.' : 'Verwaltung ist auf diesem Handy aus.', 'ok');
    ctx.render();
  };

  el.append(
    h('h1', { class: 'tipp-titel', onpointerup: titelTipp }, 'Einstellungen'),
    istVerwalter() ? h('section', { class: 'abschnitt verwaltung' },
      h('h2', {}, 'Verwaltung'),
      h('p', { class: 'hinweis' }, 'Nur auf diesem Handy sichtbar. Ausschalten: fünfmal auf „Einstellungen“ tippen.'),
      knopf('Nachricht schreiben', () => ctx.navigiere('nachrichten'), 'primaer'),
    ) : null,
    h('section', { class: 'abschnitt' },
      h('h2', {}, 'Wer benutzt dieses Handy?'),
      h('p', { class: 'hinweis' }, 'Tippe auf den Namen, der dieses Handy benutzt. Der Name steht an den Bewertungen. Wer allein isst, bekommt Fisch nur vorgeschlagen, wenn er ihn mag.'),
      personWahl(bekannt, () => ctx.render()),
    ),
    magNichtBereich(ctx, bekannt),
    demoModus
      ? h('section', { class: 'abschnitt' },
        h('h2', {}, 'Demo-Modus'),
        h('p', { class: 'hinweis' }, 'Es ist keine Datenbank eingerichtet. Alles wird nur auf diesem Gerät gespeichert. Die Anleitung im README erklärt, wie ihr die gemeinsame Datenbank anlegt.'))
      : h('section', { class: 'abschnitt' },
        h('h2', {}, 'Gemeinsamer Link'),
        h('p', { class: 'hinweis' }, 'Mit diesem Link sieht das zweite Handy dieselben Daten. Wer ihn hat, kann alles lesen und ändern, also nur privat weitergeben.'),
        knopf('Link kopieren', async () => {
          try {
            await navigator.clipboard.writeText(location.href);
            toast('Link kopiert.', 'ok');
          } catch {
            prompt('Link kopieren:', location.href);
          }
        }, 'zweit'),
        knopf('Anderen Haushalts-Code eingeben', () => {
          if (!confirm('Den gespeicherten Code von diesem Gerät entfernen? Du brauchst danach den Link erneut.')) return;
          localStorage.removeItem('abendessen_haushalt');
          location.replace(location.pathname);
        }, 'leise'),
      ),
    h('section', { class: 'abschnitt' },
      h('h2', {}, 'Daten'),
      knopf('Jetzt neu laden', async () => {
        try { await ladeAlles(); ctx.render(); toast('Aktualisiert.', 'ok'); } catch (e) { toast(`Laden fehlgeschlagen: ${e.message}`, 'fehler'); }
      }, 'zweit'),
      h('p', { class: 'hinweis' }, 'Oder auf jeder Seite ganz oben nach unten ziehen und loslassen: Dann rollt eine Welle drüber und alles ist frisch, auch eine neue Version der App.'),
      h('span', { class: 'person-fisch-titel' }, 'Wellenrauschen beim Aktualisieren'),
      h('div', { class: 'segment zwei', role: 'group', 'aria-label': 'Wellenrauschen' },
        [[true, 'An'], [false, 'Aus']].map(([wert, text]) => h('button', {
          type: 'button', class: 'segment-knopf wahl', 'aria-pressed': String(wellentonAn() === wert),
          onclick: () => { setzeWellenton(wert); ctx.render(); },
        }, text))),
      h('p', { class: 'hinweis klein' }, 'Ist das Handy auf lautlos, bleibt es still. Rauschen: „Nauset Beach“ von Groov3, CC BY-SA 4.0 (Wikimedia Commons).'),
      h('p', { class: 'hinweis version' }, `Version vom ${__VERSION__}`),
    ),
  );
}

const VORSCHLAEGE = ['Knoblauch', 'Zwiebeln', 'Champignons', 'Paprika', 'Tomaten', 'Oliven', 'Koriander', 'Kapern', 'Rosinen', 'Aubergine', 'Rosenkohl', 'Chili'];

/**
 * „Was mag wer nicht?“: pro Person antippbare Zutaten, dazu eigene Einträge.
 * Liegt in der gemeinsamen Datenbank, gilt also auf allen Handys.
 */
function magNichtBereich(ctx, bekannt) {
  const zeilen = ctx.daten.personen;
  const namen = [...new Set([
    ...lokalePersonen().map((p) => p.name),
    ...zeilen.map((p) => p.name),
    ...bekannt,
  ].filter(Boolean).map((n) => n.trim()))];
  if (!namen.length) return null;
  ctx.zustand.ui.magNichtOffen ??= null;

  const liste = (name) => zeilen.find((p) => p.name === name)?.mag_nicht ?? [];
  const speichere = (name, neu) => ctx.aendern('personen', { name, mag_nicht: neu, geaendert_am: new Date().toISOString() });
  const gleich = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();

  const person = (name) => {
    const jetzt = liste(name);
    const chips = [...jetzt, ...VORSCHLAEGE.filter((v) => !jetzt.some((j) => gleich(j, v)))];
    let eigenes = '';
    const feld = h('input', {
      class: 'eingabe', placeholder: 'Eigenes, z. B. Fenchel', autocomplete: 'off', enterkeyhint: 'done',
      'aria-label': `Was ${name} nicht mag`,
      oninput: (e) => { eigenes = e.target.value; },
      onkeydown: (e) => { if (e.key === 'Enter') { e.preventDefault(); dazu(); } },
    });
    function dazu() {
      const was = eigenes.trim().replace(/\s+/g, ' ');
      if (!was) { toast('Bitte eine Zutat eintragen.'); feld.focus(); return; }
      if (jetzt.some((j) => gleich(j, was))) { toast(`${was} steht schon drin.`); return; }
      ctx.zustand.ui.magNichtOffen = name;
      speichere(name, [...jetzt, was]);
      toast(`Gemerkt für ${name}: ${was}.`, 'ok');
    }
    return h('details', {
      class: 'mag-nicht-person', open: ctx.zustand.ui.magNichtOffen === name,
      ontoggle: (e) => { if (e.currentTarget.open) ctx.zustand.ui.magNichtOffen = name; },
    },
      h('summary', {},
        h('span', { class: 'mag-nicht-name' }, name),
        h('span', { class: 'mag-nicht-kurz' }, jetzt.length ? jetzt.join(', ') : 'mag alles'),
      ),
      h('div', { class: 'chips', role: 'group', 'aria-label': `Was ${name} nicht mag` }, chips.map((was) => {
        const an = jetzt.some((j) => gleich(j, was));
        return h('button', {
          type: 'button', class: 'chip', 'aria-pressed': String(an),
          onclick: () => {
            ctx.zustand.ui.magNichtOffen = name;
            speichere(name, an ? jetzt.filter((j) => !gleich(j, was)) : [...jetzt, was]);
          },
        }, was);
      })),
      h('div', { class: 'mag-nicht-neu' }, feld, knopf('Dazu', dazu, 'zweit')),
    );
  };

  return h('section', { class: 'abschnitt' },
    h('h2', {}, 'Was mag wer nicht?'),
    h('p', { class: 'hinweis' }, 'Antippen, was jemand nicht isst. Gilt auf allen Handys. Beim Würfeln fallen diese Rezepte weg, wenn die Person an dem Abend mitisst, und die KI bekommt es in jedem Prompt mit.'),
    ...namen.map(person),
  );
}
