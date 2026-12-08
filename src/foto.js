// Rezeptfotos: aufnehmen oder auswählen, verkleinern, speichern, anzeigen.
import { h, knopf, toast } from './ui.js';
import { ladeFoto, loescheFoto, speichereFoto } from './db.js';

/** Eigenes Foto (data:-URL) oder Link von Cookidoo/Claude */
export const istEigenesFoto = (rezept) => (rezept.bild ?? '').startsWith('data:');
const istLink = (bild) => /^https:\/\//.test(bild ?? '');
export const bildQuelle = (rezept) => (istEigenesFoto(rezept) || istLink(rezept.bild) ? rezept.bild : null);

/** Bild verkleinern, bis es als JPEG unter `maxZeichen` bleibt. */
async function verkleinern(datei, kante, maxZeichen) {
  const bitmap = await createImageBitmap(datei, { imageOrientation: 'from-image' });
  let groesse = kante;
  for (let versuch = 0; versuch < 6; versuch++) {
    const f = Math.min(1, groesse / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * f);
    canvas.height = Math.round(bitmap.height * f);
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    for (const q of [0.8, 0.7, 0.6]) {
      const url = canvas.toDataURL('image/jpeg', q);
      if (url.length < maxZeichen) return url;
    }
    groesse = Math.round(groesse * 0.8);
  }
  throw new Error('Das Foto ist zu groß.');
}

/** Öffnet Kamera/Galerie und speichert das Foto am Rezept. */
export function fotoWaehlen(rezept, fertig) {
  const eingabe = h('input', { type: 'file', accept: 'image/*', hidden: true });
  eingabe.addEventListener('change', async () => {
    const datei = eingabe.files?.[0];
    eingabe.remove();
    if (!datei) return;
    toast('Foto wird gespeichert …');
    try {
      const [gross, klein] = await Promise.all([verkleinern(datei, 1200, 650000), verkleinern(datei, 320, 50000)]);
      await speichereFoto(rezept.id, { klein, gross });
      toast('Foto gespeichert.', 'ok');
      fertig?.();
    } catch (e) {
      console.error(e);
      toast(`Foto ging nicht: ${e.message}`, 'fehler');
    }
  });
  document.body.append(eingabe);
  eingabe.click();
}

/** Kleines Vorschaubild für Listen (oder null). */
export function vorschau(rezept) {
  const quelle = bildQuelle(rezept);
  if (!quelle) return null;
  return h('img', {
    class: 'rezept-vorschau', src: quelle, alt: '', loading: 'lazy', decoding: 'async',
    referrerpolicy: 'no-referrer', onerror: (e) => e.currentTarget.remove(),
  });
}

/** Großes Bild oben im Rezept, mit Knöpfen zum Hinzufügen, Ändern und Entfernen. */
export function fotoBereich(rezept, ctx) {
  const quelle = bildQuelle(rezept);
  const knoepfe = h('div', { class: 'foto-knoepfe' },
    knopf(istEigenesFoto(rezept) ? 'Foto ändern' : quelle ? 'Eigenes Foto hochladen' : 'Foto hinzufügen', () => fotoWaehlen(rezept, ctx.render), 'zweit'),
    istEigenesFoto(rezept) ? knopf('Foto entfernen', async () => {
      if (!confirm('Foto von diesem Rezept entfernen?')) return;
      await loescheFoto(rezept.id);
      toast('Foto entfernt.');
    }, 'leise') : null,
  );
  if (!quelle) return h('div', { class: 'foto-bereich leer' }, knoepfe);

  const bild = h('img', {
    class: 'rezept-foto', src: quelle, alt: `Foto: ${rezept.titel}`, decoding: 'async', referrerpolicy: 'no-referrer',
    onerror: (e) => e.currentTarget.closest('.foto-bild')?.remove(),
  });
  // Eigenes Foto: erst das kleine zeigen, dann das große nachladen
  if (istEigenesFoto(rezept)) ladeFoto(rezept.id).then((gross) => { if (gross) bild.src = gross; }).catch(() => {});
  return h('div', { class: 'foto-bereich' },
    h('figure', { class: 'foto-bild' }, bild,
      istLink(quelle) ? h('figcaption', {}, 'Beispielfoto aus der Quelle') : null),
    knoepfe,
  );
}

/** Breites Bild für die Abendkarte im Wochenplan (oder null). Eigene Fotos laden groß nach. */
export function abendBild(rezept) {
  const quelle = bildQuelle(rezept);
  if (!quelle) return null;
  const bild = h('img', {
    class: 'abend-bild', src: quelle, alt: '', decoding: 'async', referrerpolicy: 'no-referrer',
    onerror: (e) => e.currentTarget.remove(),
  });
  if (istEigenesFoto(rezept)) ladeFoto(rezept.id).then((gross) => { if (gross) bild.src = gross; }).catch(() => {});
  return bild;
}
