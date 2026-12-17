// Zutaten lesen, Mengen zusammenfassen, Einkaufsliste bauen.

const EINHEITEN = {
  g: ['g', 'gr', 'gramm'],
  kg: ['kg', 'kilo', 'kilogramm'],
  ml: ['ml', 'milliliter'],
  l: ['l', 'liter'],
  EL: ['el', 'essl', 'esslöffel'],
  TL: ['tl', 'teel', 'teelöffel'],
  Stk: ['stk', 'stück', 'st'],
  Prise: ['prise', 'prisen'],
  Dose: ['dose', 'dosen'],
  Pck: ['pck', 'päckchen', 'packung', 'packungen', 'pkg'],
  Bund: ['bund'],
  Zehe: ['zehe', 'zehen'],
  Tasse: ['tasse', 'tassen'],
  Becher: ['becher'],
  Scheibe: ['scheibe', 'scheiben'],
  Glas: ['glas', 'gläser'],
  Handvoll: ['handvoll'],
};
const EINHEIT_MAP = new Map();
for (const [kanonisch, namen] of Object.entries(EINHEITEN)) for (const n of namen) EINHEIT_MAP.set(n, kanonisch);

const BRUECHE = { '½': 0.5, '¼': 0.25, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3 };
const ZAHL = String.raw`(?:\d+\s*[½¼¾⅓⅔]|\d+(?:[.,]\d+)?(?:\s*\/\s*\d+)?|[½¼¾⅓⅔])`;

export const normName = (n) => (n ?? '').toString().trim().toLowerCase().replace(/\s+/g, ' ');

function einheitVon(wort) {
  return EINHEIT_MAP.get((wort ?? '').toLowerCase().replace(/\.$/, ''));
}

function zahlLesen(t) {
  t = t.replace(/\s+/g, '');
  const bruchZeichen = t.match(/^(\d*)([½¼¾⅓⅔])$/);
  if (bruchZeichen) return Number(bruchZeichen[1] || 0) + BRUECHE[bruchZeichen[2]];
  const bruch = t.match(/^(\d+)\/(\d+)$/);
  if (bruch) return Number(bruch[2]) ? Number(bruch[1]) / Number(bruch[2]) : null;
  return Number(t.replace(',', '.'));
}

/** "200 g" → {zahl: 200, einheit: 'g'}; "etwas" → {zahl: null, text: 'etwas'} */
export function parseMenge(text) {
  const t = (text ?? '').toString().trim();
  if (!t) return { zahl: null, einheit: '', text: '' };
  const m = t.match(new RegExp(`^(${ZAHL})\\s*(.*)$`));
  if (!m) return { zahl: null, einheit: '', text: t };
  const zahl = zahlLesen(m[1]);
  if (zahl == null || Number.isNaN(zahl)) return { zahl: null, einheit: '', text: t };
  const rest = m[2].trim();
  return { zahl, einheit: rest ? (einheitVon(rest) ?? rest) : '', text: t };
}

/** Eine Textzeile wie "200 g Mehl" oder "2 Zwiebeln" → {menge, name} */
export function zeileZuZutat(zeile) {
  const t = (zeile ?? '').toString().trim().replace(/^[-•*]\s*/, '');
  if (!t) return null;
  const m = t.match(new RegExp(`^(${ZAHL})\\s*(\\S+)?\\s*(.*)$`));
  if (!m) return { menge: '', name: t };
  const [, zahl, wort, rest] = m;
  if (wort && einheitVon(wort) && rest) return { menge: `${zahl.trim()} ${wort}`, name: rest.trim() };
  return { menge: zahl.trim(), name: [wort, rest].filter(Boolean).join(' ').trim() };
}

export function zahlText(z) {
  const r = Math.round(z * 100) / 100;
  return String(r).replace('.', ',');
}

const GLYPHE = { 0.25: '¼', 0.5: '½', 0.75: '¾' };

/** Rundet eine umgerechnete Menge so, wie man in der Küche abmisst. */
export function rundeMenge(z, einheit = '') {
  if (['g', 'ml'].includes(einheit)) {
    const schritt = z >= 100 ? 10 : z >= 20 ? 5 : 1;
    return String(Math.max(schritt === 1 ? 1 : schritt, Math.round(z / schritt) * schritt));
  }
  if (['kg', 'l'].includes(einheit)) return zahlText(z);
  const viertel = Math.max(0.25, Math.round(z * 4) / 4);
  const ganz = Math.floor(viertel);
  const rest = viertel - ganz;
  if (!rest) return String(ganz);
  return `${ganz || ''}${GLYPHE[rest]}`;
}

/** "200 g" mit Faktor 1,5 → "300 g". Text ohne Zahl bleibt, wie er ist. */
export function skaliereMenge(menge, faktor = 1) {
  const t = (menge ?? '').toString().trim();
  if (!t || faktor === 1) return t;
  const m = t.match(new RegExp(`^(${ZAHL})(\\s*)(.*)$`));
  if (!m) return t;
  const zahl = zahlLesen(m[1]);
  if (zahl == null || Number.isNaN(zahl)) return t;
  const einheit = einheitVon(m[3].split(/\s+/)[0]) ?? '';
  return `${rundeMenge(zahl * faktor, einheit)}${m[2]}${m[3]}`.trim();
}

function mengeText(eintrag) {
  const teile = [];
  for (const [einheit, summe] of eintrag.summen) {
    let z = summe;
    let e = einheit;
    if (e === 'g' && z >= 1000) { z /= 1000; e = 'kg'; }
    if (e === 'ml' && z >= 1000) { z /= 1000; e = 'l'; }
    teile.push(e ? `${zahlText(z)} ${e}` : zahlText(z));
  }
  for (const f of new Set(eintrag.freitext)) teile.push(f);
  return teile.join(' + ');
}

/**
 * Baut die Einkaufsliste.
 * @param rezepte Rezepte aus dem Wochenplan (ein Rezept zweimal geplant = zweimal in der Liste);
 *                optional mit `faktor` für die Personenzahl
 * @param vorrat  [{zutat, status}]
 * @returns {{liste: Array, vorhanden: Array}} vorhanden = wegen Vorrat "da" ausgeblendet
 */
export function einkaufsliste(rezepte, vorrat = []) {
  const map = new Map();
  for (const r of rezepte) {
    const faktor = r.faktor ?? 1;
    for (const z of r.zutaten ?? []) {
      const key = normName(z.name);
      if (!key) continue;
      if (!map.has(key)) map.set(key, { key, name: z.name.trim(), summen: new Map(), freitext: [], rezepte: new Set() });
      const e = map.get(key);
      e.rezepte.add(r.titel);
      const p = parseMenge(z.menge);
      if (p.zahl == null) {
        if (p.text) e.freitext.push(p.text);
        continue;
      }
      let { zahl, einheit } = p;
      zahl *= faktor;
      if (einheit === 'kg') { zahl *= 1000; einheit = 'g'; }
      if (einheit === 'l') { zahl *= 1000; einheit = 'ml'; }
      e.summen.set(einheit, (e.summen.get(einheit) ?? 0) + zahl);
    }
  }
  const imVorrat = new Map(vorrat.map((v) => [normName(v.zutat), v]));
  const alle = [...map.values()]
    .map((e) => {
      const v = imVorrat.get(e.key);
      let status = v?.status ?? null;
      let rest = null;
      // Ein Rest mit Menge deckt nicht unbedingt alles: genaue Menge abziehen, grobe nur als Hinweis
      if (status === 'da' && v.menge) {
        let { zahl, einheit } = parseMenge(v.menge);
        if (einheit === 'kg') { zahl *= 1000; einheit = 'g'; }
        if (einheit === 'l') { zahl *= 1000; einheit = 'ml'; }
        const brauche = zahl != null ? e.summen.get(einheit) : null;
        if (brauche == null || brauche - zahl > 0.0001) {
          if (brauche != null) e.summen.set(einheit, brauche - zahl);
          status = null;
          rest = v.menge;
        }
      }
      return { key: e.key, name: e.name, menge: mengeText(e), rezepte: [...e.rezepte], status, rest };
    })
    .sort((a, b) => a.name.localeCompare(b.name, 'de'));
  return {
    liste: alle.filter((e) => e.status !== 'da'),
    vorhanden: alle.filter((e) => e.status === 'da'),
  };
}
