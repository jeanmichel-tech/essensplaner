// Was es in eurer Küche gibt. Steht in den Rezepten und im Text für Claude.
export const GERAETE = ['Herd', 'Pfanne', 'Topf', 'Ofen', 'Airfryer', 'Thermomix', 'Grill'];

// So viele essen, wenn ihr zusammen esst. Rezepte werden darauf umgerechnet.
export const HAUSHALT_PERSONEN = 2;

/** Für wie viele Personen ein Abend gekocht wird. */
export const personenFuer = (planEintrag) => (planEintrag?.fuer ? 1 : HAUSHALT_PERSONEN);

// Wie ihr kocht. Steht im Text für Claude, damit Vorschläge dazu passen.
/** Erfahrungen vom Kochen: gelten für jedes neue oder geänderte Rezept */
export const KOCH_REGELN = [
  'Soße großzügig bemessen: Sie soll alles gut umhüllen, und es darf eher ein Ticken zu viel sein als zu wenig. Was übrig bleibt, lassen wir einfach im Topf.',
  'Gemüse großzügig rechnen, besonders was beim Garen stark zusammenfällt (Spinat, Mangold, Pilze, Zucchini). Lieber eine Handvoll mehr.',
  'Jeder Schritt eindeutig: welches Gefäß oder Gerät (Topf, Pfanne, Thermomix …), was genau hinein kommt und was danach damit passiert. Sobald etwas zusammengeführt wird, ausdrücklich schreiben, was wohin kommt, z. B. „Nudeln abgießen und in die Pfanne zur Soße geben, alles gut vermischen“, statt nur „vermengen“.',
];

export const GEWOHNHEITEN = [
  'Reis kochen wir immer im Thermomix mit dem Reis-Programm aus Cookidoo. Dafür reicht uns die Reismenge.',
  'Wir haben ein Cookidoo-Abo. Thermomix-Rezepte aus Cookidoo sind willkommen.',
  'Am liebsten läuft etwas im Thermomix nebenher (Reis, Kartoffeln, Soße), während wir parallel in der Pfanne oder im Ofen arbeiten. Sag gern, was der Thermomix übernehmen kann.',
];
