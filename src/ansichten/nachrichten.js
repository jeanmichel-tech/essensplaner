import { h, knopf, toast, ich, personen } from '../ui.js';
import { nachrichtSenden, nachrichtZeit } from '../nachrichten.js';

const VORSCHLAEGE = [
  'Ich koche heute für uns.',
  'Freu dich aufs Abendessen heute!',
  'Lass dich heute Abend überraschen.',
  'Heute wird es spät, fangt ruhig ohne mich an.',
];

/** Verwaltung: kleine Nachrichten schreiben, die beim nächsten Öffnen auf dem anderen Handy erscheinen. */
export default function nachrichten(el, ctx) {
  const wahl = (ctx.zustand.ui.nachricht ??= { text: '', an: '' });
  const absender = ich();
  const namen = [...new Set([
    ...personen().map((p) => p.name),
    ...ctx.daten.bewertungen.map((b) => b.person),
    ...ctx.daten.wochenplan.map((p) => p.fuer),
  ].filter((n) => n && n !== absender))];

  const feld = h('textarea', {
    class: 'textfeld nachricht-feld', rows: 3, maxlength: 500, value: wahl.text, id: 'nachricht-text',
    placeholder: 'z. B. Ich koche heute für uns.',
    oninput: (e) => { wahl.text = e.target.value; },
  });
  const anKnoepfe = [['', 'Alle'], ...namen.map((n) => [n, n])].map(([wert, text]) => h('button', {
    type: 'button', class: 'chip', 'aria-pressed': String(wahl.an === wert),
    onclick: () => { wahl.an = wert; anKnoepfe.forEach((b, i) => b.setAttribute('aria-pressed', String(i === 0 ? wert === '' : namen[i - 1] === wert))); },
  }, text));

  const gesendet = [...ctx.daten.nachrichten]
    .filter((n) => n.von === absender)
    .sort((a, b) => String(b.erstellt_am).localeCompare(String(a.erstellt_am)));

  el.append(
    h('h1', {}, 'Nachricht schreiben'),
    h('p', { class: 'hinweis' }, 'Erscheint beim nächsten Öffnen der App auf dem anderen Handy, einmal, bis sie weggetippt wird.'),
    h('section', { class: 'abschnitt' },
      h('label', { class: 'person-fisch-titel', for: 'nachricht-text' }, 'Deine Nachricht'),
      feld,
      h('div', { class: 'chips klein', role: 'group', 'aria-label': 'Vorschläge' },
        VORSCHLAEGE.map((v) => h('button', { type: 'button', class: 'chip', onclick: () => { wahl.text = v; feld.value = v; feld.focus(); } }, v))),
      h('span', { class: 'person-fisch-titel' }, 'An'),
      h('div', { class: 'chips', role: 'group', 'aria-label': 'An wen?' }, anKnoepfe),
      h('div', { class: 'knopf-stapel' }, knopf('Senden', () => {
        if (!nachrichtSenden(ctx.aendern, { text: wahl.text, an: wahl.an })) return;
        toast(`Gesendet${wahl.an ? ` an ${wahl.an}` : ''}.`, 'ok');
        ctx.zustand.ui.nachricht = { text: '', an: wahl.an };
        ctx.render();
      }, 'primaer')),
    ),
    h('section', { class: 'abschnitt' },
      h('h2', {}, 'Gesendet'),
      gesendet.length
        ? h('ul', { class: 'nachricht-liste' }, gesendet.map((n) => h('li', {},
          h('p', { class: 'nachricht-liste-text' }, n.text),
          h('p', { class: 'nachricht-liste-info' },
            `${n.an ? `An ${n.an}` : 'An alle'}, ${nachrichtZeit(n.erstellt_am)}. `,
            (n.gelesen_von ?? []).length ? h('strong', { class: 'gelesen' }, `Gelesen von ${n.gelesen_von.join(', ')}`) : 'Noch nicht gelesen'),
          knopf('Löschen', () => {
            if (!confirm('Diese Nachricht löschen?')) return;
            ctx.entfernen('nachrichten', { id: n.id });
            ctx.render();
          }, 'leise'),
        )))
        : h('p', { class: 'hinweis' }, 'Noch keine Nachrichten gesendet.'),
    ),
  );
}
