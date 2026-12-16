// Datenzugriff: Supabase (gemeinsam) oder Demo-Modus (nur dieses Gerät).
// Alle Daten liegen zusätzlich in `daten`, damit die Ansichten sofort reagieren.
import { createClient } from '@supabase/supabase-js';
import { heute, plusTage } from './datum.js';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;
export const demoModus = !SUPABASE_URL || !SUPABASE_KEY;

/** Tabelle → Felder des Schlüssels */
export const TABELLEN = {
  rezepte: ['id'],
  bewertungen: ['rezept_id', 'person'],
  gegessen: ['id'],
  vorrat: ['zutat'],
  wochenplan: ['datum'],
  einkauf_abgehakt: ['woche', 'zutat'],
  nachrichten: ['id'],
  personen: ['name'],
  einkauf_extra: ['id'],
};

export const daten = Object.fromEntries(Object.keys(TABELLEN).map((t) => [t, []]));

const zuhoerer = new Set();
export const beiAenderung = (fn) => zuhoerer.add(fn);
const melde = () => zuhoerer.forEach((fn) => fn());

let fehlerAnzeige = (e) => console.error(e);
export const beiFehler = (fn) => { fehlerAnzeige = fn; };

const schluessel = (t, row) => TABELLEN[t].map((k) => row[k]).join('|');
const passt = (row, match) => Object.entries(match).every(([k, v]) => row[k] === v);

function ersetze(liste, t, row) {
  const k = schluessel(t, row);
  const i = liste.findIndex((r) => schluessel(t, r) === k);
  if (i < 0) return [...liste, row];
  const neu = [...liste];
  neu[i] = { ...neu[i], ...row };
  return neu;
}

const sortiert = (t, liste) => [...liste].sort((a, b) => schluessel(t, a).localeCompare(schluessel(t, b)));

// ── Backends ───────────────────────────────────────────────

function supabaseBackend(code) {
  const c = createClient(SUPABASE_URL, SUPABASE_KEY, {
    global: { headers: { 'x-haushalt': code } },
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const pruefe = ({ data, error }) => {
    if (error) throw new Error(error.message);
    return data;
  };
  // Alte Einträge nicht laden (Supabase liefert höchstens 1000 Zeilen pro Abfrage).
  const filter = {
    einkauf_abgehakt: (q) => q.gte('woche', plusTage(heute(), -35)),
    wochenplan: (q) => q.gte('datum', plusTage(heute(), -120)),
    gegessen: (q) => q.order('datum', { ascending: false }).limit(1000),
    nachrichten: (q) => q.gte('erstellt_am', plusTage(heute(), -60)),
    // Offene immer, gekaufte nur die letzten 60 Tage (für „Zuletzt gekauft“)
    einkauf_extra: (q) => q.or(`gekauft_am.is.null,gekauft_am.gte.${plusTage(heute(), -60)}`),
  };
  return {
    async zugangOk() { return pruefe(await c.rpc('haushalt_ok')) === true; },
    async liste(t) {
      let q = c.from(t).select('*');
      if (filter[t]) q = filter[t](q);
      return pruefe(await q);
    },
    async speichere(t, rows) { pruefe(await c.from(t).upsert(rows, { onConflict: TABELLEN[t].join(',') })); },
    async loesche(t, match) { pruefe(await c.from(t).delete().match(match)); },
    async ladeFoto(id) { return pruefe(await c.from('fotos').select('bild').eq('rezept_id', id).maybeSingle())?.bild ?? null; },
    async speichereFoto(id, bild) { pruefe(await c.from('fotos').upsert({ rezept_id: id, bild, geaendert_am: new Date().toISOString() })); },
    async loescheFoto(id) { pruefe(await c.from('fotos').delete().eq('rezept_id', id)); },
  };
}

function demoBackend() {
  const SPEICHER = 'abendessen_demo';
  const lies = () => JSON.parse(localStorage.getItem(SPEICHER) || '{}');
  const schreibe = (d) => localStorage.setItem(SPEICHER, JSON.stringify(d));
  return {
    async zugangOk() { return true; },
    async liste(t) { return lies()[t] ?? []; },
    async speichere(t, rows) {
      const d = lies();
      for (const row of rows) d[t] = ersetze(d[t] ?? [], t, row);
      schreibe(d);
    },
    async loesche(t, match) {
      const d = lies();
      d[t] = (d[t] ?? []).filter((r) => !passt(r, match));
      schreibe(d);
    },
    // Fotos getrennt, damit der Rest klein bleibt
    async ladeFoto(id) { return JSON.parse(localStorage.getItem('abendessen_demo_fotos') || '{}')[id] ?? null; },
    async speichereFoto(id, bild) {
      const f = JSON.parse(localStorage.getItem('abendessen_demo_fotos') || '{}');
      f[id] = bild;
      localStorage.setItem('abendessen_demo_fotos', JSON.stringify(f));
    },
    async loescheFoto(id) {
      const f = JSON.parse(localStorage.getItem('abendessen_demo_fotos') || '{}');
      delete f[id];
      localStorage.setItem('abendessen_demo_fotos', JSON.stringify(f));
    },
  };
}

let backend = null;

export function verbinde(code) {
  backend = demoModus ? demoBackend() : supabaseBackend(code);
}

export const zugangOk = () => backend.zugangOk();

/** Lädt alles neu. Gibt true zurück, wenn sich etwas geändert hat. */
export async function ladeAlles() {
  const namen = Object.keys(TABELLEN);
  const ergebnisse = await Promise.all(namen.map((t) => backend.liste(t)));
  let geaendert = false;
  namen.forEach((t, i) => {
    const neu = sortiert(t, ergebnisse[i] ?? []);
    if (JSON.stringify(neu) !== JSON.stringify(sortiert(t, daten[t]))) {
      daten[t] = neu;
      geaendert = true;
    }
  });
  return geaendert;
}

async function schreibe(aktion) {
  try {
    await aktion();
  } catch (e) {
    fehlerAnzeige(e);
    try { await ladeAlles(); melde(); } catch { /* offline: Anzeige bleibt */ }
  }
}

/** Speichert eine oder mehrere Zeilen (sofort sichtbar, dann ans Backend). */
export function aendern(t, rowOderRows) {
  const rows = Array.isArray(rowOderRows) ? rowOderRows : [rowOderRows];
  for (const row of rows) daten[t] = ersetze(daten[t], t, row);
  melde();
  // Immer die ganze Zeile schicken: Ein Teil (z. B. nur id und bild) scheitert in der
  // Datenbank an Pflichtfeldern wie dem Titel, weil „upsert“ sie wie ein neues Rezept prüft.
  const ganz = rows.map((row) => daten[t].find((r) => schluessel(t, r) === schluessel(t, row)) ?? row);
  return schreibe(() => backend.speichere(t, ganz));
}

export function entfernen(t, match) {
  daten[t] = daten[t].filter((r) => !passt(r, match));
  melde();
  return schreibe(() => backend.loesche(t, match));
}

/** Rezept samt Bewertungen und Log löschen; im Wochenplan wird der Abend frei. */
export async function rezeptLoeschen(id) {
  const plan = daten.wochenplan.filter((p) => p.rezept_id === id).map((p) => ({ ...p, rezept_id: null }));
  if (plan.length) await aendern('wochenplan', plan);
  await entfernen('bewertungen', { rezept_id: id });
  await entfernen('gegessen', { rezept_id: id });
  await entfernen('rezepte', { id });
}

// ── Fotos (groß, nur bei Bedarf geladen) ───────────────────

const fotoCache = new Map();

/** Großes eigenes Foto eines Rezepts oder null. */
export async function ladeFoto(id) {
  if (fotoCache.has(id)) return fotoCache.get(id);
  const bild = await backend.ladeFoto(id);
  fotoCache.set(id, bild);
  return bild;
}

/** Speichert ein eigenes Foto: klein im Rezept (für Listen), groß in „fotos“. */
export async function speichereFoto(id, { klein, gross }) {
  fotoCache.set(id, gross);
  await aendern('rezepte', { id, bild: klein });
  await backend.speichereFoto(id, gross);
}

export async function loescheFoto(id) {
  fotoCache.delete(id);
  await aendern('rezepte', { id, bild: null });
  await backend.loescheFoto(id);
}
