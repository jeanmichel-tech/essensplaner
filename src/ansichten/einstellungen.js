import { h, knopf, toast, personWahl } from '../ui.js';
import { istVerwalter, setzeVerwalter } from '../nachrichten.js';
import { demoModus, ladeAlles } from '../db.js';

export default function einstellungen(el, ctx) {
  const bekannt = [...ctx.daten.bewertungen.map((b) => b.person), ...ctx.daten.wochenplan.map((p) => p.fuer)];

  // Verwalter-Modus: fünfmal auf die Überschrift tippen. Gezählt wird beim Loslassen des Fingers,
  // weil das iPhone schnelle Tipps auf Text sonst als Markieren versteht.
  let tipps = 0;
  let uhr = null;
  const titelTipp = (e) => {
    e.preventDefault();
    tipps += 1;
    clearTimeout(uhr);
    uhr = setTimeout(() => { tipps = 0; }, 2500);
    if (tipps >= 2 && tipps < 5) { toast(`Noch ${5 - tipps}× tippen …`); return; }
    if (tipps < 5) return;
    tipps = 0;
    setzeVerwalter(!istVerwalter());
    toast(istVerwalter() ? 'Verwaltung ist auf diesem Handy an.' : 'Verwaltung ist auf diesem Handy aus.', 'ok');
    ctx.render();
  };

  el.append(
    h('h1', { class: 'tipp-titel', onpointerup: titelTipp }, 'Einstellungen'),
    istVerwalter() ? h('section', { class: 'abschnitt verwaltung' },
      h('h2', {}, 'Verwaltung'),
      h('p', { class: 'hinweis' }, 'Nur auf diesem Handy sichtbar. Ausschalten: fünfmal auf „Einstellungen“ tippen.'),
      knopf('Nachricht schreiben', () => ctx.navigiere('nachrichten'), 'primaer'),
    ) : null,
    h('section', { class: 'abschnitt' },
      h('h2', {}, 'Wer benutzt dieses Handy?'),
      h('p', { class: 'hinweis' }, 'Tippe auf den Namen, der dieses Handy benutzt. Der Name steht an den Bewertungen. Wer allein isst, bekommt Fisch nur vorgeschlagen, wenn er ihn mag.'),
      personWahl(bekannt, () => ctx.render()),
    ),
    demoModus
      ? h('section', { class: 'abschnitt' },
        h('h2', {}, 'Demo-Modus'),
        h('p', { class: 'hinweis' }, 'Es ist keine Datenbank eingerichtet. Alles wird nur auf diesem Gerät gespeichert. Die Anleitung im README erklärt, wie ihr die gemeinsame Datenbank anlegt.'))
      : h('section', { class: 'abschnitt' },
        h('h2', {}, 'Gemeinsamer Link'),
        h('p', { class: 'hinweis' }, 'Mit diesem Link sieht das zweite Handy dieselben Daten. Wer ihn hat, kann alles lesen und ändern, also nur privat weitergeben.'),
        knopf('Link kopieren', async () => {
          try {
            await navigator.clipboard.writeText(location.href);
            toast('Link kopiert.', 'ok');
          } catch {
            prompt('Link kopieren:', location.href);
          }
        }, 'zweit'),
        knopf('Anderen Haushalts-Code eingeben', () => {
          if (!confirm('Den gespeicherten Code von diesem Gerät entfernen? Du brauchst danach den Link erneut.')) return;
          localStorage.removeItem('abendessen_haushalt');
          location.replace(location.pathname);
        }, 'leise'),
      ),
    h('section', { class: 'abschnitt' },
      h('h2', {}, 'Daten'),
      knopf('Jetzt neu laden', async () => {
        try { await ladeAlles(); ctx.render(); toast('Aktualisiert.', 'ok'); } catch (e) { toast(`Laden fehlgeschlagen: ${e.message}`, 'fehler'); }
      }, 'zweit'),
      h('p', { class: 'hinweis version' }, `Version vom ${__VERSION__}`),
    ),
  );
}
