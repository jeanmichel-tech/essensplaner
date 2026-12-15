// Kleine Symbole für die Einkaufsliste und Vorschläge für „Ich brauche noch …“.
// Jeder Eintrag: Anzeigename, Emoji, Wörter, an denen er erkannt wird (Kleinschreibung, Wortanfang reicht).
import { normName } from './einkauf.js';

export const KATALOG = [
  // Obst & Gemüse
  ['Karotten', '🥕', ['karotte', 'möhre', 'möhren']],
  ['Kartoffeln', '🥔', ['kartoffel']],
  ['Süßkartoffeln', '🍠', ['süßkartoffel']],
  ['Zwiebeln', '🧅', ['zwiebel', 'schalotte']],
  ['Knoblauch', '🧄', ['knoblauch']],
  ['Tomaten', '🍅', ['tomate', 'cherrytomate', 'rispentomate']],
  ['Gurke', '🥒', ['gurke', 'salatgurke']],
  ['Paprika', '🫑', ['paprika']],
  ['Chili', '🌶️', ['chili', 'peperoni', 'jalapeño']],
  ['Brokkoli', '🥦', ['brokkoli', 'broccoli']],
  ['Salat', '🥬', ['salat', 'rucola', 'spinat', 'pak choi', 'mangold', 'kohl']],
  ['Mais', '🌽', ['mais']],
  ['Aubergine', '🍆', ['aubergine']],
  ['Avocado', '🥑', ['avocado']],
  ['Pilze', '🍄', ['pilz', 'champignon']],
  ['Ingwer', '🫚', ['ingwer']],
  ['Erbsen', '🫛', ['erbse', 'zuckerschote']],
  ['Bohnen', '🫘', ['bohne', 'kidneybohne', 'kichererbse', 'linse']],
  ['Kräuter', '🌿', ['petersilie', 'basilikum', 'koriander', 'schnittlauch', 'dill', 'minze', 'thymian', 'rosmarin', 'kräuter', 'salbei']],
  ['Zucchini', '🥒', ['zucchini']],
  ['Äpfel', '🍎', ['apfel', 'äpfel']],
  ['Birnen', '🍐', ['birne']],
  ['Bananen', '🍌', ['banane']],
  ['Zitronen', '🍋', ['zitrone', 'limette']],
  ['Orangen', '🍊', ['orange', 'mandarine', 'clementine']],
  ['Trauben', '🍇', ['traube', 'weintraube']],
  ['Erdbeeren', '🍓', ['erdbeere']],
  ['Beeren', '🫐', ['heidelbeere', 'blaubeere', 'himbeere', 'beere']],
  ['Melone', '🍉', ['melone']],
  ['Ananas', '🍍', ['ananas']],
  ['Mango', '🥭', ['mango']],
  ['Kiwi', '🥝', ['kiwi']],
  ['Pfirsiche', '🍑', ['pfirsich', 'nektarine']],
  ['Kokos', '🥥', ['kokos']],
  // Brot & Backwaren
  ['Brot', '🍞', ['brot', 'toast', 'brötchen', 'ciabatta']],
  ['Baguette', '🥖', ['baguette']],
  ['Brezen', '🥨', ['breze', 'brezel']],
  ['Croissants', '🥐', ['croissant']],
  ['Wraps', '🫓', ['wrap', 'tortilla', 'fladenbrot', 'naan']],
  // Kühlregal
  ['Milch', '🥛', ['milch', 'hafermilch']],
  ['Butter', '🧈', ['butter']],
  ['Käse', '🧀', ['käse', 'gouda', 'parmesan', 'mozzarella', 'feta', 'cheddar', 'emmentaler', 'halloumi']],
  ['Eier', '🥚', ['ei', 'eier']],
  ['Joghurt', '🥣', ['joghurt', 'quark', 'skyr']],
  ['Sahne', '🥛', ['sahne', 'schmand', 'crème fraîche', 'creme fraiche', 'saure sahne']],
  ['Tofu', '🧊', ['tofu']],
  // Fleisch
  ['Hähnchen', '🍗', ['hähnchen', 'huhn', 'hühner', 'pute', 'geflügel']],
  ['Hackfleisch', '🥩', ['hack', 'rind', 'steak', 'schwein', 'schnitzel', 'lamm', 'kalb']],
  ['Speck', '🥓', ['speck', 'bacon', 'schinken']],
  ['Wurst', '🌭', ['wurst', 'würstchen', 'salami', 'chorizo']],
  ['Fisch', '🐟', ['fisch', 'lachs', 'thunfisch', 'forelle']],
  ['Garnelen', '🦐', ['garnele', 'shrimp', 'scampi']],
  // Vorrat
  ['Nudeln', '🍝', ['nudel', 'pasta', 'spaghetti', 'penne', 'rigatoni', 'tagliatelle', 'lasagne', 'gnocchi']],
  ['Reis', '🍚', ['reis', 'risotto']],
  ['Mehl', '🌾', ['mehl']],
  ['Haferflocken', '🥣', ['haferflocken', 'müsli', 'cornflakes']],
  ['Zucker', '🍬', ['zucker']],
  ['Salz', '🧂', ['salz']],
  ['Öl', '🫒', ['öl', 'olive']],
  ['Honig', '🍯', ['honig']],
  ['Nüsse', '🥜', ['nuss', 'nüsse', 'erdnuss', 'mandel', 'cashew']],
  ['Dosentomaten', '🥫', ['dose', 'passierte', 'stückige tomaten', 'tomatenmark', 'kokosmilch']],
  ['Brühe', '🍲', ['brühe', 'bouillon', 'fond']],
  ['Ketchup', '🍅', ['ketchup']],
  // Süßes & Snacks
  ['Schokolade', '🍫', ['schokolade', 'schoki']],
  ['Kekse', '🍪', ['keks', 'kekse', 'cookies']],
  ['Chips', '🍿', ['chips', 'popcorn', 'flips']],
  ['Gummibärchen', '🍬', ['gummibär', 'süßigkeit']],
  ['Eis', '🍨', ['eis', 'eiscreme']],
  ['Kuchen', '🍰', ['kuchen', 'torte']],
  // Getränke
  ['Wasser', '💧', ['mineralwasser', 'sprudel', 'wasser']],
  ['Saft', '🧃', ['saft']],
  ['Kaffee', '☕', ['kaffee', 'espresso']],
  ['Tee', '🍵', ['tee']],
  ['Bier', '🍺', ['bier']],
  ['Wein', '🍷', ['wein', 'rotwein', 'weißwein']],
  ['Sekt', '🥂', ['sekt', 'prosecco']],
  ['Cola', '🥤', ['cola', 'limo', 'limonade', 'spezi']],
  // Drogerie & Haushalt
  ['Klopapier', '🧻', ['klopapier', 'toilettenpapier', 'küchenrolle', 'taschentuch', 'taschentücher']],
  ['Spülmittel', '🧽', ['spülmittel', 'schwamm', 'spültabs', 'spülmaschinentabs']],
  ['Waschmittel', '🫧', ['waschmittel', 'weichspüler']],
  ['Seife', '🧼', ['seife', 'duschgel', 'shampoo']],
  ['Zahnpasta', '🪥', ['zahnpasta', 'zahnbürste', 'zahnseide']],
  ['Müllbeutel', '🗑️', ['müllbeutel', 'müllsack', 'mülltüte']],
  ['Alufolie', '🧾', ['alufolie', 'backpapier', 'frischhaltefolie']],
  ['Batterien', '🔋', ['batterie']],
  ['Kerzen', '🕯️', ['kerze', 'teelicht']],
  ['Blumen', '💐', ['blume', 'strauß']],
].map(([name, emoji, woerter]) => ({ name, emoji, woerter }));

// Kurze Wörter nur als ganzes Wort (sonst steckt „ei“ in „Reis“ und „tee“ in „Steak“)
function passt(text, wort) {
  if (wort.length > 3) return text.includes(wort);
  return new RegExp(`(^|[^a-zäöüß])${wort}([^a-zäöüß]|$)`).test(text);
}

/** Katalog-Eintrag für einen Namen oder null. Spezielles vor Allgemeinem: „Süßkartoffel“ vor „Kartoffel“. */
export function eintragVon(name) {
  const n = normName(name).replace(/\(.*?\)/g, ' ');
  let best = null;
  for (const k of KATALOG) {
    for (const w of k.woerter) {
      if (passt(n, w) && (!best || w.length > best.laenge)) best = { k, laenge: w.length };
    }
  }
  return best?.k ?? null;
}

/** Emoji für einen Namen, sonst null. */
export const symbolVon = (name) => eintragVon(name)?.emoji ?? null;

/** Vorschläge beim Tippen: passende Katalog-Einträge, zuerst die, deren Name so anfängt. */
export function vorschlaege(text, anzahl = 8) {
  const t = normName(text);
  if (!t) return [];
  const treffer = KATALOG.filter((k) => normName(k.name).includes(t) || k.woerter.some((w) => w.startsWith(t) || (t.length >= 4 && t.includes(w))));
  const rang = (k) => (normName(k.name).startsWith(t) ? 0 : k.woerter.some((w) => w.startsWith(t)) ? 1 : 2);
  return treffer.sort((a, b) => rang(a) - rang(b) || a.name.localeCompare(b.name, 'de')).slice(0, anzahl);
}

/** Was man ohne Tippen oft braucht. */
export const OFT = ['Milch', 'Eier', 'Brot', 'Butter', 'Bananen', 'Äpfel', 'Käse', 'Joghurt', 'Klopapier', 'Kaffee', 'Tomaten', 'Karotten']
  .map((n) => KATALOG.find((k) => k.name === n));
