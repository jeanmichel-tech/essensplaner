// Gleich nach „gegessen“: Ist von den eingekauften Sachen noch was übrig?
// Dieselbe Frage wie oben im Vorrat, nur sofort als Fenster für diesen Abend.
import { h, toast } from './ui.js';
import { normName } from './einkauf.js';
import { heute } from './datum.js';
import { vielleichtUebrig } from './vorrat.js';

/** Fragen für einen Abend (oder leer, wenn für ihn nichts eingekauft wurde). */
export function fragenFuerAbend(daten, datum) {
  return vielleichtUebrig({ ...daten, einkaufAbgehakt: daten.einkauf_abgehakt, heute: heute() })
    .filter((f) => f.datum === datum);
}

/** Öffnet das Fenster, falls es für den Abend etwas zu fragen gibt. */
export function uebrigFragen(ctx, datum) {
  if (document.querySelector('.frage-fenster, .nachricht-fenster')) return;
  const fragen = fragenFuerAbend(ctx.daten, datum);
  if (!fragen.length) return;

  const tag = heute();
  const antworten = new Map();
  const fenster = h('dialog', { class: 'frage-fenster uebrig-fenster', 'aria-labelledby': 'uebrig-titel' });
  const schliessen = () => { fenster.close(); fenster.remove(); };
  fenster.addEventListener('close', () => fenster.remove());

  const antworte = (f, da) => {
    const zeile = ctx.daten.vorrat.find((v) => normName(v.zutat) === f.key);
    ctx.aendern('vorrat', { zutat: zeile?.zutat ?? f.name, status: da ? 'da' : 'leer', seit: tag });
    antworten.set(f.key, da);
    zeige();
    if (antworten.size === fragen.length) {
      const uebrig = fragen.filter((x) => antworten.get(x.key)).map((x) => x.name);
      setTimeout(() => {
        schliessen();
        toast(uebrig.length ? `Gemerkt: ${uebrig.join(', ')} ist noch da.` : 'Alles aufgebraucht, gemerkt.', 'ok');
      }, 350);
    }
  };

  const zeige = () => fenster.replaceChildren(
    h('h2', { id: 'uebrig-titel' }, 'Noch was übrig vom Kochen?'),
    h('p', {}, 'Was noch da ist, merkt sich die App eine Woche lang und plant es mit ein.'),
    h('ul', { class: 'frage-liste' }, fragen.map((f) => {
      const a = antworten.get(f.key);
      return h('li', { class: 'frage-zeile' },
        h('span', { class: 'frage-text' }, h('strong', {}, f.name), h('span', {}, f.rezept)),
        h('div', { class: 'frage-knoepfe' },
          h('button', { type: 'button', class: `segment-knopf${a === true ? ' ja' : ''}`, 'aria-pressed': String(a === true), onclick: () => antworte(f, true) }, 'Ja'),
          h('button', { type: 'button', class: `segment-knopf${a === false ? ' nein' : ''}`, 'aria-pressed': String(a === false), onclick: () => antworte(f, false) }, 'Nein'),
        ),
      );
    })),
    h('button', { type: 'button', class: 'knopf knopf-leise', onclick: schliessen }, 'Später im Vorrat'),
  );
  zeige();
  document.body.append(fenster);
  fenster.showModal();
}
