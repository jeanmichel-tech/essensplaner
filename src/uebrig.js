// Gleich nach „gegessen“: Ist von den eingekauften Sachen noch was übrig?
// Dieselbe Frage wie oben im Vorrat, nur sofort als Fenster für diesen Abend.
import { h, toast } from './ui.js';
import { normName } from './einkauf.js';
import { heute } from './datum.js';
import { vielleichtUebrig, REST_MENGEN } from './vorrat.js';
import { parseMenge } from './einkauf.js';

/**
 * Wie viel ist noch da? Grobe Kacheln oder eine genaue Menge („100 ml“).
 * @param beispiel Menge aus dem Rezept, daraus wird der Platzhalter („z. B. 100 ml“)
 */
export function mengeWahl(beispiel, fertig) {
  const p = parseMenge(beispiel);
  const platz = p.zahl != null ? `genau, z. B. ${Math.max(1, Math.round(p.zahl / 2))} ${p.einheit || 'Stück'}` : 'genau, z. B. 100 g';
  const feld = h('input', { class: 'eingabe menge-genau', type: 'text', placeholder: platz, enterkeyhint: 'done', 'aria-label': 'Genaue Menge' });
  const genau = () => { const t = feld.value.trim(); if (t) fertig(t); else feld.focus(); };
  feld.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); genau(); } });
  return h('div', { class: 'menge-wahl' },
    h('span', { class: 'menge-frage' }, 'Wie viel ungefähr?'),
    h('div', { class: 'chips' }, REST_MENGEN.map((m) => h('button', { type: 'button', class: 'chip', onclick: () => fertig(m) }, m))),
    h('div', { class: 'menge-genau-zeile' }, feld, h('button', { type: 'button', class: 'knopf knopf-zweit', onclick: genau }, 'OK')),
  );
}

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

  const waehlt = new Set(); // „Ja“ getippt, Menge fehlt noch
  const antworte = (f, da, menge = null) => {
    const zeile = ctx.daten.vorrat.find((v) => normName(v.zutat) === f.key);
    ctx.aendern('vorrat', { ...(zeile ?? {}), zutat: zeile?.zutat ?? f.name, status: da ? 'da' : 'leer', seit: tag, menge: da ? menge : null });
    antworten.set(f.key, { da, menge });
    waehlt.delete(f.key);
    zeige();
    if (antworten.size === fragen.length) {
      const uebrig = fragen.filter((x) => antworten.get(x.key)?.da).map((x) => `${x.name} (${antworten.get(x.key).menge})`);
      setTimeout(() => {
        schliessen();
        toast(uebrig.length ? `Gemerkt: ${uebrig.join(', ')}.` : 'Alles aufgebraucht, gemerkt.', 'ok');
      }, 450);
    }
  };

  const zeige = () => fenster.replaceChildren(
    h('h2', { id: 'uebrig-titel' }, 'Noch was übrig vom Kochen?'),
    h('p', {}, 'Was noch da ist, merkt sich die App eine Woche lang und plant es mit ein. Mit Menge weiß die Einkaufsliste, ob es reicht.'),
    h('ul', { class: 'frage-liste' }, fragen.map((f) => {
      const a = antworten.get(f.key);
      const istJa = a?.da === true || waehlt.has(f.key);
      return h('li', { class: `frage-zeile${waehlt.has(f.key) ? ' mit-menge' : ''}` },
        h('span', { class: 'frage-text' }, h('strong', {}, f.name), h('span', {}, a?.da ? `noch da: ${a.menge}` : f.rezept)),
        h('div', { class: 'frage-knoepfe' },
          h('button', { type: 'button', class: `segment-knopf${istJa ? ' ja' : ''}`, 'aria-pressed': String(istJa), onclick: () => { waehlt.add(f.key); zeige(); } }, 'Ja'),
          h('button', { type: 'button', class: `segment-knopf${a?.da === false ? ' nein' : ''}`, 'aria-pressed': String(a?.da === false), onclick: () => antworte(f, false) }, 'Nein'),
        ),
        waehlt.has(f.key) ? mengeWahl(f.menge, (m) => antworte(f, true, m)) : null,
      );
    })),
    h('button', { type: 'button', class: 'knopf knopf-leise', onclick: schliessen }, 'Später im Vorrat'),
  );
  zeige();
  document.body.append(fenster);
  fenster.showModal();
}
