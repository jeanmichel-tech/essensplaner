import { h, knopf, toast, ich, setzeIch } from '../ui.js';
import { demoModus, ladeAlles } from '../db.js';

export default function einstellungen(el, ctx) {
  const name = h('input', { class: 'eingabe', value: ich(), placeholder: 'Dein Vorname', 'aria-label': 'Dein Vorname' });

  el.append(
    h('h1', {}, 'Einstellungen'),
    h('section', { class: 'abschnitt' },
      h('h2', {}, 'Wer benutzt dieses Handy?'),
      h('p', { class: 'hinweis' }, 'Der Name steht an deinen Bewertungen.'),
      h('div', { class: 'zeile' }, name, knopf('Speichern', () => {
        if (!name.value.trim()) return toast('Bitte einen Namen eingeben.');
        setzeIch(name.value);
        toast('Name gespeichert.', 'ok');
      }, 'primaer')),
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
    ),
  );
}
