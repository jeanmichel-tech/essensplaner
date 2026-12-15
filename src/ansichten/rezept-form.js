import { h, knopf, toast, GERAETE, ich, ichFisch } from '../ui.js';
import { normName, zeileZuZutat } from '../einkauf.js';
import { HAUSHALT_PERSONEN } from '../kueche.js';
import { fischErkannt } from '../regeln.js';
import { KUECHEN, kuecheGewaehlt, kuecheVon, setzeKuecheTags } from '../ordnung.js';
import { einzelRezeptText, sammelText } from '../claude.js';
import { heute } from '../datum.js';

export default function rezeptForm(el, ctx) {
  const { daten } = ctx;
  const vorher = ctx.zustand.param ? daten.rezepte.find((r) => r.id === ctx.zustand.param) : null;
  const zutaten = (vorher?.zutaten ?? []).map((z) => ({ ...z }));
  if (!zutaten.length) zutaten.push({ menge: '', name: '' }, { menge: '', name: '' }, { menge: '', name: '' });

  const titel = h('input', { class: 'eingabe', required: true, value: vorher?.titel ?? '', placeholder: 'z. B. Ofengemüse mit Feta', autocapitalize: 'sentences' });
  const dauer = h('input', { class: 'eingabe kurz', type: 'number', inputmode: 'numeric', min: 0, max: 1440, value: vorher?.dauer_min ?? '', placeholder: '30' });
  const portionen = h('input', { class: 'eingabe kurz', type: 'number', inputmode: 'numeric', min: 1, max: 24, value: vorher?.portionen ?? HAUSHALT_PERSONEN });
  const quelle = h('input', { class: 'eingabe', type: 'url', inputmode: 'url', value: vorher?.quelle ?? '', placeholder: 'https://… oder „Kochbuch S. 42“' });
  const tags = h('input', { class: 'eingabe', value: (vorher?.tags ?? []).join(', '), placeholder: 'asiatisch, Pizza, Grill', autocapitalize: 'off' });
  const schritte = h('textarea', { class: 'textfeld', rows: 6, value: (vorher?.schritte ?? []).join('\n'), placeholder: 'Ein Schritt pro Zeile. Mengen musst du nicht wiederholen, die App setzt sie selbst dazu.' });

  const geraeteGewaehlt = new Set(vorher?.geraete ?? []);
  const geraete = h('div', { class: 'chips', role: 'group', 'aria-label': 'Geräte' }, GERAETE.map((g) => h('button', {
    type: 'button',
    class: 'chip',
    'aria-pressed': String(geraeteGewaehlt.has(g)),
    onclick: (e) => {
      if (geraeteGewaehlt.has(g)) geraeteGewaehlt.delete(g); else geraeteGewaehlt.add(g);
      e.currentTarget.setAttribute('aria-pressed', String(geraeteGewaehlt.has(g)));
    },
  }, g)));

  const vorhandeneTags = [...new Set(daten.rezepte.flatMap((r) => r.tags ?? []))].sort((a, b) => a.localeCompare(b, 'de'));
  const tagVorschlaege = vorhandeneTags.length ? h('div', { class: 'chips klein' }, vorhandeneTags.map((t) => h('button', {
    type: 'button',
    class: 'chip',
    onclick: () => {
      const liste = tags.value.split(',').map((x) => x.trim()).filter(Boolean);
      if (!liste.some((x) => normName(x) === normName(t))) tags.value = [...liste, t].join(', ');
      markiereKueche();
    },
  }, `+ ${t}`))) : null;

  // Küche: wird als Tag gespeichert, ohne Wahl rät die App aus dem Titel
  const tagListe = () => tags.value.split(',').map((x) => x.trim()).filter(Boolean);
  const kuecheHinweis = h('p', { class: 'feld-hinweis' });
  const kuecheNamen = [null, ...KUECHEN.map((k) => k.name)];
  const kuecheKnoepfe = kuecheNamen.map((name) => h('button', {
    type: 'button', class: 'chip',
    onclick: () => { tags.value = setzeKuecheTags(tagListe(), name).join(', '); markiereKueche(); },
  }, name ?? 'Automatisch'));
  function markiereKueche() {
    const gewaehlt = kuecheGewaehlt({ tags: tagListe() });
    kuecheKnoepfe.forEach((k, i) => k.setAttribute('aria-pressed', String(kuecheNamen[i] === gewaehlt)));
    kuecheHinweis.textContent = gewaehlt ? '' : `Die App ordnet es gerade ein unter: ${kuecheVon({ titel: titel.value, tags: tagListe() })}.`;
  }
  markiereKueche();

  // Fisch: null = automatisch aus den Zutaten, true/false = selbst festgelegt
  let fisch = typeof vorher?.fisch === 'boolean' ? vorher.fisch : null;
  const fischHinweis = h('p', { class: 'feld-hinweis' });
  const fischKnoepfe = [[null, 'Automatisch'], [true, 'Ja, Fisch'], [false, 'Kein Fisch']].map(([wert, text]) => h('button', {
    type: 'button', class: 'segment-knopf', onclick: () => { fisch = wert; markiereFisch(); },
  }, text));
  function markiereFisch() {
    const werte = [null, true, false];
    fischKnoepfe.forEach((k, i) => k.setAttribute('aria-pressed', String(werte[i] === fisch)));
    const erkannt = fischErkannt({ tags: tags.value.split(','), zutaten });
    fischHinweis.textContent = fisch === null
      ? `Die App erkennt gerade: ${erkannt ? 'Fisch oder Meeresfrüchte' : 'kein Fisch'}.`
      : `Du hast festgelegt: ${fisch ? 'Fisch oder Meeresfrüchte' : 'kein Fisch'}. Die App rät hier nicht mehr.`;
  }
  markiereFisch();

  const zutatenListe = h('ul', { class: 'zutaten-form' });
  function zeichneZutaten() {
    zutatenListe.replaceChildren(...zutaten.map((z, i) => h('li', { class: 'zutat-zeile' },
      h('input', { class: 'eingabe menge', value: z.menge, placeholder: 'Menge', 'aria-label': `Menge ${i + 1}`, oninput: (e) => { z.menge = e.target.value; } }),
      h('input', { class: 'eingabe', value: z.name, placeholder: 'Zutat', 'aria-label': `Zutat ${i + 1}`, oninput: (e) => { z.name = e.target.value; } }),
      h('button', { type: 'button', class: 'entfernen', 'aria-label': `Zutat ${i + 1} entfernen`, onclick: () => { zutaten.splice(i, 1); zeichneZutaten(); } }, '×'),
    )));
    markiereFisch();
  }
  zeichneZutaten();

  const mehrere = h('textarea', { class: 'textfeld', rows: 5, placeholder: '200 g Mehl\n2 Zwiebeln\n1 Prise Salz' });

  function speichern() {
    const t = titel.value.trim();
    if (!t) { toast('Bitte einen Titel eingeben.', 'fehler'); titel.focus(); return; }
    if (daten.rezepte.some((r) => r.id !== vorher?.id && normName(r.titel) === normName(t))) {
      toast(`Es gibt schon ein Rezept „${t}“. Bitte einen anderen Titel wählen.`, 'fehler');
      titel.focus();
      return;
    }
    const d = dauer.value.trim() ? Math.max(0, Math.min(1440, parseInt(dauer.value, 10))) : null;
    const row = {
      id: vorher?.id ?? crypto.randomUUID(),
      titel: t,
      dauer_min: Number.isNaN(d) ? null : d,
      portionen: Math.max(1, Math.min(24, parseInt(portionen.value, 10) || HAUSHALT_PERSONEN)),
      geraete: GERAETE.filter((g) => geraeteGewaehlt.has(g)),
      tags: [...new Map(tags.value.split(',').map((x) => x.trim()).filter(Boolean).map((x) => [normName(x), x])).values()],
      quelle: quelle.value.trim() || null,
      zutaten: zutaten.filter((z) => z.name.trim()).map((z) => ({ menge: z.menge.trim(), name: z.name.trim() })),
      schritte: schritte.value.split('\n').map((s) => s.trim()).filter(Boolean),
      fisch,
    };
    ctx.aendern('rezepte', row);
    toast(vorher ? 'Änderungen gespeichert.' : 'Rezept angelegt.', 'ok');
    ctx.navigiere('rezept', row.id, { ersetzen: true });
  }

  el.append(
    h('h1', {}, vorher ? 'Rezept bearbeiten' : 'Neues Rezept'),
    vorher ? null : promptBlock(ctx),
    vorher ? null : h('h2', { class: 'zwischentitel' }, 'Oder selbst eintragen'),
    h('form', { class: 'formular', oninput: () => { markiereFisch(); markiereKueche(); }, onsubmit: (e) => { e.preventDefault(); speichern(); } },
      h('label', { class: 'feld' }, h('span', {}, 'Titel'), titel),
      h('div', { class: 'zwei-felder' },
        h('label', { class: 'feld' }, h('span', {}, 'Dauer in Minuten'), dauer),
        h('label', { class: 'feld' }, h('span', {}, 'Für Personen'), portionen),
      ),
      h('div', { class: 'feld' }, h('span', {}, 'Geräte'), geraete),
      h('div', { class: 'feld' },
        h('span', {}, 'Küche'),
        h('div', { class: 'chips', role: 'group', 'aria-label': 'Küche' }, kuecheKnoepfe),
        kuecheHinweis,
      ),
      h('label', { class: 'feld' }, h('span', {}, 'Tags, mit Komma getrennt'), tags), tagVorschlaege,
      h('div', { class: 'feld' },
        h('span', {}, 'Zutaten'),
        zutatenListe,
        knopf('Weitere Zutat', () => { zutaten.push({ menge: '', name: '' }); zeichneZutaten(); zutatenListe.lastChild?.querySelector('.menge')?.focus(); }, 'zweit'),
        h('details', { class: 'erklaerung' },
          h('summary', {}, 'Mehrere Zutaten auf einmal einfügen'),
          h('p', {}, 'Eine Zutat pro Zeile. Menge und Einheit werden erkannt.'),
          mehrere,
          knopf('Zeilen übernehmen', () => {
            const neu = mehrere.value.split('\n').map(zeileZuZutat).filter(Boolean);
            if (!neu.length) return toast('Keine Zeilen gefunden.');
            for (let i = zutaten.length - 1; i >= 0; i--) if (!zutaten[i].name.trim() && !zutaten[i].menge.trim()) zutaten.splice(i, 1);
            zutaten.push(...neu);
            mehrere.value = '';
            zeichneZutaten();
            toast(`${neu.length} Zutaten übernommen.`, 'ok');
          }, 'zweit'),
        ),
      ),
      h('div', { class: 'feld' },
        h('span', {}, 'Fisch oder Meeresfrüchte?'),
        h('div', { class: 'segment', role: 'group', 'aria-label': 'Fisch oder Meeresfrüchte' }, fischKnoepfe),
        fischHinweis,
      ),
      h('label', { class: 'feld' }, h('span', {}, 'Zubereitung'), schritte),
      h('label', { class: 'feld' }, h('span', {}, 'Quelle oder Link'), quelle),
      h('div', { class: 'knopf-stapel' },
        h('button', { type: 'submit', class: 'knopf knopf-primaer' }, vorher ? 'Änderungen speichern' : 'Rezept anlegen'),
        knopf('Abbrechen', () => history.back(), 'leise'),
      ),
    ),
  );
}

/**
 * Prompt für Claude. Anzahl per Plus/Minus: bei 1 ein Rezept genau nach Wunsch,
 * ab 2 mehrere passende Rezepte für die Sammlung. Antwort kommt über „Antwort einfügen“ zurück.
 */
function promptBlock(ctx) {
  const wahl = (ctx.zustand.ui.einzel ??= { wunsch: '', kontext: false, anzahl: 1 });
  wahl.anzahl ??= 1;
  const MAX = 12;

  const wunsch = h('textarea', {
    id: 'einzel-wunsch', class: 'textfeld', rows: 2, value: wahl.wunsch,
    oninput: (e) => { wahl.wunsch = e.target.value; },
  });
  const wunschLabel = h('label', { class: 'claude-label', for: 'einzel-wunsch' });
  const haken = h('label', { class: 'claude-haken' },
    h('input', { type: 'checkbox', checked: wahl.kontext, onchange: (e) => { wahl.kontext = e.target.checked; } }),
    h('span', {}, 'Vorrat und vorhandene Rezepte mitschicken, damit nichts doppelt wird'),
  );
  const mehrHinweis = h('p', { class: 'claude-klein' }, 'Eure vorhandenen Rezepte und Bewertungen gehen mit, damit Claude nichts doppelt vorschlägt und euren Geschmack trifft.');
  const wert = h('span', { class: 'stepper-wert', 'aria-live': 'polite' });
  const minus = h('button', { type: 'button', class: 'stepper-knopf', 'aria-label': 'Ein Rezept weniger', onclick: () => setze(wahl.anzahl - 1) }, '−');
  const plus = h('button', { type: 'button', class: 'stepper-knopf', 'aria-label': 'Ein Rezept mehr', onclick: () => setze(wahl.anzahl + 1) }, '+');

  function setze(n) {
    wahl.anzahl = Math.min(MAX, Math.max(1, n));
    const eins = wahl.anzahl === 1;
    wert.textContent = eins ? '1 Rezept' : `${wahl.anzahl} Rezepte`;
    minus.disabled = wahl.anzahl <= 1;
    plus.disabled = wahl.anzahl >= MAX;
    wunschLabel.textContent = eins ? 'Was möchtest du kochen?' : 'Worauf habt ihr Lust? (optional)';
    wunsch.placeholder = eins
      ? 'z. B. Pizzabrötchen, überbacken, mit Creme fraîche'
      : 'z. B. schnelle Feierabendküche, mal was Indisches, Ofengerichte';
    haken.hidden = !eins;
    mehrHinweis.hidden = eins;
  }
  setze(wahl.anzahl);

  async function erzeugen() {
    const eins = wahl.anzahl === 1;
    if (eins && !wahl.wunsch.trim()) { toast('Schreib zuerst kurz, was du kochen möchtest.'); wunsch.focus(); return; }
    const text = eins
      ? einzelRezeptText({ wunsch: wahl.wunsch, mitKontext: wahl.kontext, rezepte: ctx.daten.rezepte, vorrat: ctx.daten.vorrat, heute: heute() })
      : sammelText({ ...ctx.daten, anzahl: wahl.anzahl, wunsch: wahl.wunsch, fischName: ichFisch() ? ich() || null : null });
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Zwischenablage nicht verfügbar');
      await navigator.clipboard.writeText(text);
      toast('Prompt kopiert. In Claude einfügen, das JSON danach unter „Antwort einfügen“ zurückgeben.', 'ok');
    } catch {
      ctx.navigiere('claude', { modus: 'anzeigen', text });
    }
  }

  return h('section', { class: 'claude-block oben' },
    h('h2', {}, 'Mit Claude'),
    h('p', {}, 'Prompt kopieren, in Claude einfügen, das fertige JSON hier wieder einfügen.'),
    h('div', { class: 'claude-wahl' },
      h('span', { class: 'claude-label' }, 'Wie viele?'),
      h('div', { class: 'stepper claude-stepper', role: 'group', 'aria-label': 'Anzahl Rezepte' }, minus, wert, plus),
      wunschLabel,
      wunsch,
      haken,
      mehrHinweis,
    ),
    h('div', { class: 'knopf-stapel' },
      knopf('Prompt erzeugen', erzeugen, 'primaer'),
      knopf('Antwort einfügen', () => ctx.navigiere('claude', { modus: 'rezepte' }), 'zweit'),
    ),
  );
}
