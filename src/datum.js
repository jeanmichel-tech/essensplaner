// Datumswerte immer als Text 'JJJJ-MM-TT' in lokaler Zeit (keine Zeitzonen-Fallen).

export const WOCHENTAGE = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];

export function iso(d) {
  const j = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const t = String(d.getDate()).padStart(2, '0');
  return `${j}-${m}-${t}`;
}

export function ausIso(s) {
  const [j, m, t] = s.split('-').map(Number);
  return new Date(j, m - 1, t);
}

export const heute = () => iso(new Date());

export function plusTage(s, n) {
  const d = ausIso(s);
  d.setDate(d.getDate() + n);
  return iso(d);
}

/** Tage von a bis b (b - a), robust gegen Sommerzeit. */
export const tageZwischen = (a, b) => Math.round((ausIso(b) - ausIso(a)) / 86400000);

export const wochentagIndex = (s) => (ausIso(s).getDay() + 6) % 7; // Montag = 0

export const wochentagName = (s) => WOCHENTAGE[wochentagIndex(s)];

export const wochenStart = (s) => plusTage(s, -wochentagIndex(s));

export const wocheTage = (start) => Array.from({ length: 7 }, (_, i) => plusTage(start, i));

export function kurzDatum(s) {
  const d = ausIso(s);
  return `${d.getDate()}.${d.getMonth() + 1}.`;
}

/** ISO-Kalenderwoche */
export function kw(s) {
  const donnerstag = plusTage(s, 3 - wochentagIndex(s));
  const jahrStart = `${donnerstag.slice(0, 4)}-01-01`;
  return Math.floor(tageZwischen(jahrStart, donnerstag) / 7) + 1;
}
