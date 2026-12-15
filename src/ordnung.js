// Ordnung für Listen: Rezepte nach Küche, Einkauf nach Abteilung im Laden.
import { normName } from './einkauf.js';

/**
 * Küchen in Prüfreihenfolge. Zuerst zählen die Tags (in dieser Reihenfolge),
 * dann Wörter im Titel. Der erste Tag in `tags` wird gesetzt, wenn man die Küche selbst wählt.
 */
export const KUECHEN = [
  { name: 'Suppen & Eintöpfe', tags: ['Suppe', 'Eintopf'], woerter: ['suppe', 'süppchen', 'eintopf', 'topf', 'cremesuppe', 'brühe'] },
  { name: 'Asiatisch', tags: ['asiatisch', 'thai', 'thailändisch', 'chinesisch', 'japanisch', 'vietnamesisch', 'koreanisch'], woerter: ['asia', 'mie-', 'mie ', 'wok', 'sushi', 'teriyaki', 'pak choi', 'ramen', 'pho', 'bami', 'nasi', 'udon', 'satay', 'thai'] },
  { name: 'Indisch', tags: ['indisch'], woerter: ['dal', 'masala', 'tikka', 'paneer', 'korma', 'tandoori', 'biryani', 'chana', 'naan'] },
  { name: 'Italienisch', tags: ['italienisch', 'pasta', 'pizza'], woerter: ['pasta', 'risotto', 'lasagne', 'gnocchi', 'rigatoni', 'polenta', 'pizza', 'spaghetti', 'penne', 'tortellini', 'ravioli', 'carbonara', 'bolognese', 'saltimbocca', 'formaggi', 'tagliatelle', 'parmigiana'] },
  { name: 'Mexikanisch & Amerikanisch', tags: ['mexikanisch', 'amerikanisch', 'tex-mex', 'burger'], woerter: ['fajita', 'burrito', 'taco', 'quesadilla', 'enchilada', 'chili con', 'burger', 'nachos', 'pulled', 'mac and cheese', 'cheese-'] },
  { name: 'Mediterran & Orientalisch', tags: ['mediterran', 'griechisch', 'orientalisch', 'türkisch', 'spanisch', 'französisch', 'arabisch'], woerter: ['mediterran', 'griechisch', 'gyros', 'feta', 'couscous', 'falafel', 'halloumi', 'tahin', 'shakshuka', 'paella', 'tajine', 'orientalisch', 'bulgur', 'hummus'] },
  { name: 'Deutsch & Hausmannskost', tags: ['deutsch', 'hausmannskost', 'schweizerisch', 'österreichisch', 'bayerisch'], woerter: ['gulasch', 'schweinebauch', 'tafelspitz', 'kartoffel', 'spätzle', 'knödel', 'klöße', 'schnitzel', 'sauerkraut', 'rösti', 'braten', 'magronen', 'püree', 'frikadelle', 'rouladen', 'maultaschen', 'kraut', 'spargel', 'geschnetzeltes'] },
];
export const SONSTIGES = 'Sonstiges';

const tagSet = (rezept) => new Set((rezept.tags ?? []).map(normName));

/** Name der Küche für ein Rezept. */
export function kuecheVon(rezept) {
  const tags = tagSet(rezept);
  for (const k of KUECHEN) if (k.tags.some((t) => tags.has(normName(t)))) return k.name;
  const titel = normName(rezept.titel);
  for (const k of KUECHEN) if (k.woerter.some((w) => titel.includes(w))) return k.name;
  return SONSTIGES;
}

/** Selbst gewählte Küche (über Tags), sonst null. */
export function kuecheGewaehlt(rezept) {
  const tags = tagSet(rezept);
  return KUECHEN.find((k) => k.tags.some((t) => tags.has(normName(t))))?.name ?? null;
}

/** Ersetzt die Küchen-Tags in einer Tag-Liste. name = null entfernt sie nur. */
export function setzeKuecheTags(tags, name) {
  const alle = new Set(KUECHEN.flatMap((k) => k.tags.map(normName)));
  const rest = tags.filter((t) => !alle.has(normName(t)));
  const k = KUECHEN.find((x) => x.name === name);
  return k ? [k.tags[0], ...rest] : rest;
}

/** Gruppiert Rezepte nach Küche, in der Reihenfolge von KUECHEN, Sonstiges zuletzt. */
export function nachKueche(rezepte) {
  const reihenfolge = [...KUECHEN.map((k) => k.name), SONSTIGES];
  const gruppen = new Map(reihenfolge.map((n) => [n, []]));
  for (const r of rezepte) gruppen.get(kuecheVon(r)).push(r);
  return reihenfolge.map((name) => ({ name, rezepte: gruppen.get(name) })).filter((g) => g.rezepte.length);
}

// ── Einkauf ───────────────────────────────────────────────

/**
 * Abteilungen in der Reihenfolge eines typischen Ladenwegs.
 * `pruefen` legt fest, in welcher Reihenfolge die Wörter geprüft werden:
 * Spezielles (TK, Gewürz, Dose) vor Allgemeinem (Gemüse), damit
 * „Erbsen, TK“ in die Tiefkühlung und „Paprika edelsüß“ zu den Gewürzen kommt.
 */
const ABTEILUNGEN = [
  { name: 'Obst & Gemüse', pruefen: 9, woerter: [
    'zwiebel', 'schalotte', 'knoblauch', 'ingwer', 'möhre', 'karotte', 'paprika', 'zucchini', 'brokkoli', 'blumenkohl', 'tomate', 'gurke',
    'salat', 'rucola', 'spinat', 'lauch', 'porree', 'sellerie', 'kohlrabi', 'kürbis', 'kartoffel', 'süßkartoffel', 'pastinake', 'spargel',
    'pilz', 'champignon', 'aubergine', 'fenchel', 'rosenkohl', 'kohl', 'pak choi', 'frühlingszwiebel', 'chili', 'jalapeño', 'avocado',
    'zitrone', 'limette', 'apfel', 'birne', 'banane', 'mango', 'ananas', 'beere', 'orange', 'granatapfel', 'petersilie', 'koriander',
    'dill', 'minze', 'schnittlauch', 'basilikum', 'thymian', 'rosmarin', 'liebstöckel', 'majoran', 'salbei', 'zitronengras', 'kresse',
    'suppengemüse', 'meerrettich', 'radieschen', 'rote bete', 'mais', 'erbsen', 'bohnen', 'marroni', 'maronen', 'kräuter', 'gemüse',
  ] },
  { name: 'Brot & Backwaren', pruefen: 6, woerter: ['brot', 'baguette', 'toast', 'brötchen', 'tortilla', 'wrap', 'fladenbrot', 'naan', 'ciabatta', 'croûton'] },
  { name: 'Fleisch & Wurst', pruefen: 4, woerter: [
    'hähnchen', 'huhn', 'hühner', 'geflügel', 'pute', 'schwein', 'rind', 'kalb', 'lamm', 'hack', 'speck', 'schinken', 'bacon', 'wurst',
    'salami', 'chorizo', 'bündnerfleisch', 'gyros', 'steak', 'filet', 'schnitzel', 'tafelspitz', 'geschnetzeltes', 'bauch',
  ] },
  { name: 'Fisch', pruefen: 3, woerter: ['fisch', 'lachs', 'thunfisch', 'garnele', 'shrimp', 'forelle', 'kabeljau', 'muschel', 'tintenfisch', 'scampi'] },
  { name: 'Kühlregal', pruefen: 5, woerter: [
    'milch', 'sahne', 'butter', 'käse', 'joghurt', 'quark', 'schmand', 'crème', 'creme', 'mascarpone', 'ricotta', 'mozzarella', 'parmesan',
    'feta', 'gouda', 'cheddar', 'gruyère', 'emmentaler', 'appenzeller', 'gorgonzola', 'taleggio', 'fontina', 'halloumi', 'paneer',
    'ei', 'eier', 'eigelb', 'eiweiß', 'gnocchi', 'blätterteig', 'pizzateig', 'kloßteig', 'tofu', 'rösti', 'schmelzkäse',
  ] },
  { name: 'Nudeln, Reis & Vorrat', pruefen: 7, woerter: [
    'nudel', 'pasta', 'spaghetti', 'rigatoni', 'makkaroni', 'penne', 'lasagne', 'reis', 'polenta', 'grieß', 'griess', 'couscous', 'bulgur',
    'quinoa', 'linsen', 'mehl', 'stärke', 'zucker', 'hefe', 'backpulver', 'nüsse', 'nuss', 'erdnüsse', 'cashew', 'mandel', 'kerne',
    'haferflocken', 'shirataki', 'paniermehl', 'semmelbrösel', 'erythrit',
  ] },
  { name: 'Dosen & Gläser', pruefen: 1, woerter: [
    'dose', 'stückige tomaten', 'passierte', 'tomatenmark', 'kokosmilch', 'aus der dose', 'konserv', 'eingelegt', 'gewürzgurke',
    'getrocknete tomaten', 'oliven', 'kapern', 'mus', 'erdnusscreme', 'tahin', 'sauerkraut', 'kichererbsen', 'kidneybohnen',
  ] },
  { name: 'Gewürze, Öl & Soßen', pruefen: 2, woerter: [
    'salz', 'pfeffer', 'gewürz', 'gemahlen', 'getrocknet', 'edelsüß', 'rosenscharf', 'de la vera', 'curry', 'kümmel', 'cumin', 'muskat',
    'zimt', 'oregano', 'paprika edelsüß', 'paprikapulver', 'kurkuma', 'garam masala', 'cayenne', 'chiliflocken', 'oregano, getr', 'lorbeer', 'paste', 'brühe', 'bouillon', 'fond',
    'öl', 'essig', 'balsamico', 'sojasauce', 'sauce', 'soße', 'senf', 'ketchup', 'mayonnaise', 'salatcreme', 'sambal', 'sirup', 'honig',
    'wasabi', 'mangopulver', 'vanille', 'gekörnte',
  ] },
  { name: 'Tiefkühl', pruefen: 0, woerter: [', tk', ' tk', 'tk ', 'tiefgekühlt', 'tiefkühl'] },
  { name: 'Süßes & Snacks', pruefen: 1.5, woerter: ['schokolade', 'schoki', 'keks', 'chips', 'gummibär', 'popcorn', 'süßigkeit', 'eiscreme'] },
  { name: 'Getränke & Wein', pruefen: 8, woerter: [
    'wein', 'bier', 'malzbier', 'möhrensaft', 'orangensaft', 'apfelsaft', 'sekt', 'prosecco',
    'mineralwasser', 'sprudel', 'saft', 'kaffee', 'espresso', 'tee', 'cola', 'limo', 'spezi',
  ] },
  { name: 'Drogerie & Haushalt', pruefen: -1, woerter: [
    'klopapier', 'toilettenpapier', 'küchenrolle', 'taschentuch', 'taschentücher', 'spülmittel', 'schwamm', 'spültabs', 'spülmaschinentabs',
    'waschmittel', 'weichspüler', 'seife', 'duschgel', 'shampoo', 'zahnpasta', 'zahnbürste', 'zahnseide', 'müllbeutel', 'müllsack',
    'mülltüte', 'alufolie', 'backpapier', 'frischhaltefolie', 'batterie', 'kerze', 'teelicht', 'deo', 'putzmittel', 'reiniger',
  ] },
];
export const ABTEILUNG_SONST = 'Sonstiges';
const PRUEF_REIHENFOLGE = [...ABTEILUNGEN].sort((a, b) => a.pruefen - b.pruefen);

/** Zutaten, die man nicht kauft. */
export const nichtKaufen = (name) => ['wasser', 'leitungswasser', 'eiswasser', 'heißes wasser', 'warmes wasser']
  .includes(normName((name ?? '').replace(/\(.*?\)/g, ' ').replace(/,.*$/, '')));

// Kurze Wörter nur als ganzes Wort, sonst steckt „ei“ in „Eisbergsalat“ oder „Salbei“.
// „öl“ und „mus“ dürfen ein Wort beenden (Sesamöl, Erdnussmus).
const ENDUNG_OK = ['öl', 'mus'];
const wortGrenze = (text, wort) => {
  if (wort.length > 3 || /[ ,-]/.test(wort)) return text.includes(wort);
  const davor = ENDUNG_OK.includes(wort) ? '' : '(^|[^a-zäöüß])';
  return new RegExp(`${davor}${wort}([^a-zäöüß]|$)`).test(text);
};

/** Abteilung im Laden für eine Zutat. */
export function abteilungVon(name, menge = '') {
  const n = normName(name);
  // „1 Dose Tomaten“: die Einheit verrät die Konserve
  if (/\b(dose|dosen|glas|gläser)\b/i.test(menge ?? '')) return 'Dosen & Gläser';
  // Saft von Zitrone oder Limette gehört zum Obst, nicht zu den Getränken
  // Öle (Olivenöl, Sesamöl) gehören zu Öl & Soßen, nicht wegen „Oliven“ zu den Gläsern
  if (/öl($|[ ,(])/.test(n) && !/getrocknete|in öl/.test(n)) return 'Gewürze, Öl & Soßen';
  if (/zitrone|limette|granatapfel/.test(n) && !/pfeffer|gras/.test(n)) return 'Obst & Gemüse';
  for (const a of PRUEF_REIHENFOLGE) if (a.woerter.some((w) => wortGrenze(n, w))) return a.name;
  return ABTEILUNG_SONST;
}

/** Gruppiert Einkaufseinträge ({name}) nach Abteilung, in Ladenreihenfolge. */
export function nachAbteilung(eintraege) {
  const reihenfolge = [...ABTEILUNGEN.map((a) => a.name), ABTEILUNG_SONST];
  const gruppen = new Map(reihenfolge.map((n) => [n, []]));
  for (const e of eintraege) gruppen.get(abteilungVon(e.name, e.menge)).push(e);
  return reihenfolge.map((name) => ({ name, eintraege: gruppen.get(name) })).filter((g) => g.eintraege.length);
}
