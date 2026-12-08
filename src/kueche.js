// Was es in eurer Küche gibt. Steht in den Rezepten und im Text für Claude.
export const GERAETE = ['Herd', 'Pfanne', 'Topf', 'Ofen', 'Airfryer', 'Thermomix', 'Grill'];

// So viele essen, wenn ihr zusammen esst. Rezepte werden darauf umgerechnet.
export const HAUSHALT_PERSONEN = 2;

/** Für wie viele Personen ein Abend gekocht wird. */
export const personenFuer = (planEintrag) => (planEintrag?.fuer ? 1 : HAUSHALT_PERSONEN);
