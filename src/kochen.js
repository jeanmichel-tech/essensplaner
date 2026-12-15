// Kochschritte aufbereiten: Mengen in den Text holen, Mengen umrechnen, Timer finden.
// Reine Logik ohne DOM, damit sie testbar bleibt.
import { normName, skaliereMenge, zahlText } from './einkauf.js';

const ZAHL = String.raw`\d+(?:[.,]\d+)?(?:\s*\/\s*\d+)?|\d*[½¼¾⅓⅔]`;
const MENGEN_EINHEIT = String.raw`kg|g|ml|l|EL|TL|Prisen?|Dosen?|Pck\.?|Päckchen|Bund|Zehen?|Scheiben?|Tassen?|Becher|Gläser|Glas|Stk\.?|Stück|Handvoll`;
// Eine Menge direkt im Schritt, z. B. „150 g“ oder „1 EL“ (nicht „12 Min.“).
const MENGE_IM_TEXT = new RegExp(String.raw`(${ZAHL})\s?(${MENGEN_EINHEIT})(?![A-Za-zÄÖÜäöüß])`, 'g');

// Wörter, die im Schritt nie eine Zutat meinen.
const STOPP = new Set([
  'der', 'die', 'das', 'den', 'dem', 'des', 'ein', 'eine', 'einen', 'einer', 'und', 'oder', 'mit', 'ohne', 'in', 'im',
  'ins', 'auf', 'aus', 'bei', 'bis', 'zu', 'zum', 'zur', 'von', 'vom', 'an', 'am', 'für', 'dann', 'nach', 'noch',
  'etwas', 'alles', 'dazu', 'darin', 'darüber', 'beiseite', 'min', 'minuten', 'std', 'stunde', 'stunden', 'ca',
]);
// Beschreibende Wörter im Zutatennamen, die allein nichts bedeuten.
const BEIWORT = new Set([
  'rot', 'rote', 'roter', 'rotes', 'gelb', 'gelbe', 'grün', 'grüne', 'frisch', 'frische', 'frischer', 'getrocknet',
  'getrocknete', 'gehackt', 'gehackte', 'optional', 'edelsüß', 'scharf', 'groß', 'große', 'klein', 'kleine', 'mittelgroße',
  'tk', 'bio', 'langkorn', 'basmati', 'gemahlen', 'gemahlener', 'ganz', 'ganze', 'weiß', 'weiße', 'schwarz', 'schwarzer',
]);
// Allgemeine Wörter, die nur bei genau gleichem Namen passen (sonst würde „Gemüse“ die Gemüsebrühe finden).
const NUR_GENAU = new Set(['gemüse', 'fleisch', 'wasser', 'sauce', 'soße', 'teig', 'kräuter', 'käse', 'pfanne']);

const stamm = (w) => (w.length > 4 ? w.replace(/(en|n|e|s)$/, '') : w);
const woerter = (t) => (normName(t).replace(/\(.*?\)/g, ' ').match(/[a-zäöüß]+/g) ?? []);

function zutatInfo(z) {
  const teile = woerter(z.name).filter((w) => !STOPP.has(w) && !BEIWORT.has(w) && (w.length >= 3 || w === 'öl' || w === 'ei'));
  const kurzname = z.name.replace(/\s*\(.*?\)\s*/g, ' ').trim();
  // Wofür die Zutat ist, steht in Klammern: „Salz (für das Nudelwasser)“ → nudelwasser
  const klammer = (z.name.match(/\(([^)]*)\)/g) ?? []).join(' ');
  const kontext = (normName(klammer).match(/[a-zäöüß]+/g) ?? [])
    .filter((w) => w.length >= 4 && !STOPP.has(w) && !BEIWORT.has(w) && w !== 'optional')
    .map(stamm);
  return { zutat: z, teile, stamm: teile.map(stamm), kurzname, gleich: teile.join(' '), kontext };
}

/**
 * Steht eine Zutat mehrfach in der Liste (Wasser für die Soße und Wasser für die Nudeln),
 * gehört zu einem Schritt nur der passende Eintrag: der, dessen Zweck („Nudeln“) im Schritt steht,
 * sonst der ohne Zweck. Lässt sich das nicht klären, keiner, statt die Mengen zu addieren.
 */
function eindeutig(treffer, schrittNorm) {
  const gruppen = new Map();
  for (const t of treffer) gruppen.set(t[0].gleich, [...(gruppen.get(t[0].gleich) ?? []), t]);
  const ergebnis = [];
  for (const g of gruppen.values()) {
    if (g.length === 1) { ergebnis.push(g[0]); continue; }
    const mitZweck = g.filter(([i]) => i.kontext.some((k) => schrittNorm.includes(k)));
    const ohneZweck = g.filter(([i]) => !i.kontext.length);
    const wahl = mitZweck.length ? mitZweck : ohneZweck;
    if (wahl.length === 1) ergebnis.push(wahl[0]);
  }
  return ergebnis;
}

/** Wie gut passt ein Wort aus dem Schritt zur Zutat? 2 = gleich, 1 = Teil eines Wortes, 0 = gar nicht. */
function passt(wort, info) {
  const s = stamm(wort);
  if (info.stamm.includes(s)) return 2;
  if (NUR_GENAU.has(wort) || NUR_GENAU.has(s)) return 0;
  for (const t of info.teile) {
    if (s.length >= 5 && t.startsWith(s)) return 1; // Hähnchen → Hähnchenbrustfilet
    if ((s.length >= 4 || s === 'öl') && (t.endsWith(wort) || stamm(t).endsWith(s))) return 1; // Öl → Olivenöl, Brühe → Gemüsebrühe
  }
  return 0;
}

/** Mengen, die schon im Schritt stehen („150 g Reis“), für andere Personenzahlen umrechnen. */
export function mengenImText(text, faktor = 1) {
  if (faktor === 1) return text;
  return text.replace(MENGE_IM_TEXT, (alles, zahl, einheit) => skaliereMenge(`${zahl} ${einheit}`, faktor));
}

/**
 * Teilt einen Schritt in Stücke: Text, Mengen aus dem Text und Mengen-Hinweise hinter Zutaten.
 * @returns {{teile: Array<{text: string, art?: 'menge'|'hinweis'}>, zutaten: Array}} zutaten = in diesem Schritt erwähnt
 */
export function schrittTeile(schritt, zutaten = [], faktor = 1, { titel = '' } = {}) {
  const infos = zutaten.filter((z) => z?.name?.trim()).map(zutatInfo);
  // Erst schauen, welche Zutaten schon mit Menge im Text stehen, dann aufbauen.
  // Die Überschrift („Nudelwasser aufsetzen“) zählt mit, wenn es um den Zweck einer Zutat geht
  const zweckText = normName(`${titel ?? ''} ${schritt}`);
  const imText = durchgang(schritt, infos, faktor, new Set(), zweckText).imText;
  const { teile, erwaehnt } = durchgang(schritt, infos, faktor, imText, zweckText);
  return { teile, zutaten: zutaten.filter((z) => erwaehnt.has(z)) };
}

function durchgang(schritt, infos, faktor, schonDa, schrittNorm) {
  const gezeigt = new Set(schonDa);
  const imText = new Set();
  const erwaehnt = new Set();
  const teile = [];
  let text = '';
  const textRaus = () => { if (text) teile.push({ text }); text = ''; };

  // Mengen im Text markieren
  const stuecke = [];
  let letzte = 0;
  for (const m of schritt.matchAll(MENGE_IM_TEXT)) {
    if (m.index > letzte) stuecke.push({ text: schritt.slice(letzte, m.index) });
    stuecke.push({ text: skaliereMenge(`${m[1]} ${m[2]}`, faktor), menge: true });
    letzte = m.index + m[0].length;
  }
  if (letzte < schritt.length) stuecke.push({ text: schritt.slice(letzte) });

  let mengeDavor = false;
  for (const st of stuecke) {
    if (st.menge) {
      textRaus();
      teile.push({ text: st.text, art: 'menge' });
      mengeDavor = true;
      continue;
    }
    const re = /[A-Za-zÄÖÜäöüß]+|[^A-Za-zÄÖÜäöüß]+/g;
    for (const [stueck] of st.text.matchAll(re)) {
      text += stueck;
      if (!/^[A-Za-zÄÖÜäöüß]/.test(stueck)) continue;
      const wort = stueck.toLowerCase();
      const davor = mengeDavor;
      mengeDavor = false;
      if (STOPP.has(wort)) continue;
      const treffer = eindeutig(infos.map((i) => [i, passt(wort, i)]).filter(([, p]) => p > 0), schrittNorm);
      if (!treffer.length) continue;
      const beste = Math.max(...treffer.map(([, p]) => p));
      const neu = treffer.filter(([i, p]) => p === beste && !gezeigt.has(i));
      for (const [i] of treffer.filter(([, p]) => p === beste)) erwaehnt.add(i.zutat);
      // „150 g Reis“: Menge steht schon da, kein zweiter Hinweis
      if (davor) { treffer.forEach(([i]) => imText.add(i)); neu.forEach(([i]) => gezeigt.add(i)); continue; }
      const mitMenge = neu.filter(([i]) => i.zutat.menge?.trim());
      neu.forEach(([i]) => gezeigt.add(i));
      if (!mitMenge.length) continue;
      textRaus();
      teile.push({
        art: 'hinweis',
        text: mitMenge.map(([i, p]) => {
          const menge = skaliereMenge(i.zutat.menge, faktor);
          return p === 2 && i.teile.length === 1 ? menge : `${menge} ${i.kurzname}`;
        }).join(' + '),
      });
    }
    if (st.text.trim()) mengeDavor = false;
  }
  textRaus();
  return { teile, erwaehnt, imText };
}

/** Zeiten im Schritt als Timer-Vorschläge, z. B. „12 Min.“ oder „5 bis 6 Min.“ (dann 5). */
export function timerAus(schritt) {
  const re = /(\d+(?:[.,]\d+)?)(?:\s*(?:-|–|bis)\s*(\d+(?:[.,]\d+)?))?\s*(Minuten|Minute|Min\.?|min|Stunden|Stunde|Std\.?)(?![A-Za-zäöü])/gi;
  const gefunden = [];
  for (const m of schritt.matchAll(re)) {
    const zahl = Number(m[1].replace(',', '.'));
    const stunden = /^(stunde|std)/i.test(m[3]);
    const minuten = Math.round(stunden ? zahl * 60 : zahl);
    if (minuten <= 0 || minuten > 600 || gefunden.some((g) => g.minuten === minuten)) continue;
    const bis = m[2] ? `${m[2]}` : null;
    gefunden.push({
      minuten,
      text: stunden
        ? `${zahlText(zahl)}${bis ? `–${bis}` : ''} Std.`
        : `${minuten}${bis ? `–${bis}` : ''} Min.`,
    });
  }
  return gefunden.slice(0, 3);
}

/** „Reis kochen (ca. 25 Min.): 150 g Reis …“ → Überschrift und Text getrennt. */
export function schrittKopf(schritt) {
  const m = schritt.match(/^([^:!?]{3,60}):\s+(\S[\s\S]*)$/);
  // Kein ganzer Satz davor („Zwiebel würfeln. Dann: …“)
  if (!m || /\.\s+[A-ZÄÖÜ]/.test(m[1])) return { titel: null, text: schritt };
  return { titel: m[1].trim(), text: m[2] };
}
