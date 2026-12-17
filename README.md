# Abendessen

Unser Wochenplan fürs Abendessen, für zwei Handys. Eine statische Web-App (GitHub Pages), die gemeinsamen Daten liegen in Supabase (Free-Tier). Keine Anmeldung, kein KI-Aufruf: Vorschläge kommen aus festen Regeln, Claude ist nur über die Zwischenablage angebunden.

**Bereiche:** Woche · Einkauf · Vorrat · Rezepte · Log, dazu Einstellungen (die Sonne mit dem Zahnrad oben rechts). Ganz oben nach unten ziehen und loslassen aktualisiert alles, auch auf eine neue Version der App: Eine Welle rollt über den Bildschirm, mit kurzem Rauschen (in den Einstellungen abschaltbar, bei lautlos still). Das Rauschen ist ein Ausschnitt aus „NausetBeach.ogg“ von Groov3 (Wikimedia Commons, CC BY-SA 4.0), gekürzt und ein-/ausgeblendet: `public/welle.m4a`.

---

## Einrichtung (einmalig, ca. 20 Minuten)

### 1. Datenbank in Supabase anlegen

1. Auf [supabase.com](https://supabase.com) ein kostenloses Konto anlegen.
2. **New project**: Name z. B. `abendessen`, Region **Central EU (Frankfurt)**, ein Datenbank-Passwort vergeben (das braucht die App nicht, nur gut aufheben).
3. Links **SQL Editor** → **New query**. Den kompletten Inhalt von [`supabase/schema.sql`](supabase/schema.sql) hineinkopieren → **Run**.
4. Unten im Ergebnis steht eine Zeile `code` mit 32 Zeichen. Das ist euer **Haushalts-Code**. Kopieren und sicher aufheben (z. B. im Passwort-Manager).
   Später noch einmal ansehen: `select code from public.haushalt;` im SQL Editor.
5. **Project Settings → Data API**: die **Project URL** kopieren (`https://….supabase.co`).
   **Project Settings → API Keys**: den **anon**- oder **publishable**-Key kopieren. *Nicht* den `service_role`- oder `secret`-Key nehmen.

> Der anon-Key landet im Browser und ist für sich allein harmlos: Ohne Haushalts-Code lassen die Zugriffsregeln der Datenbank nichts lesen oder schreiben.

### 2. App auf GitHub veröffentlichen

1. Auf [github.com](https://github.com) ein neues Repository anlegen, Name z. B. `essensplaner`, **Public** (GitHub Pages ist nur für öffentliche Repos kostenlos; im Code stehen keine Geheimnisse).
2. Im Projektordner im Terminal:

   ```bash
   git init -b main
   ```

   ```bash
   git add -A && git commit -m "Abendessen-App"
   ```

   ```bash
   git remote add origin https://github.com/DEIN-NAME/essensplaner.git
   ```

   ```bash
   git push -u origin main
   ```

3. Im Repository auf GitHub: **Settings → Secrets and variables → Actions → New repository secret**, zweimal:
   - `VITE_SUPABASE_URL` = die Project URL aus Schritt 1.5
   - `VITE_SUPABASE_ANON_KEY` = der anon/publishable-Key aus Schritt 1.5
4. **Settings → Pages → Build and deployment → Source: GitHub Actions**.
5. **Actions** → „Veröffentlichen“ → **Run workflow** (oder einfach erneut pushen). Nach 1–2 Minuten ist die Seite online unter
   `https://DEIN-NAME.github.io/essensplaner/`

Jeder weitere `git push` auf `main` testet und veröffentlicht automatisch neu.

### 3. Euer gemeinsamer Link

```
https://DEIN-NAME.github.io/essensplaner/#k=EUER-HAUSHALTS-CODE
```

Der Teil hinter `#` wird nie an GitHub geschickt. Den Link nur privat weitergeben (z. B. per Signal/WhatsApp an deine Partnerin oder deinen Partner). Wer ihn hat, kann alles lesen und ändern.

### 4. Auf dem Handy speichern

**iPhone (Safari):** Link in **Safari** öffnen (nicht in WhatsApp-Vorschau oder Chrome) → Teilen-Symbol → **Zum Home-Bildschirm** → Hinzufügen.

**Android (Chrome):** Link in Chrome öffnen → Menü ⋮ → **App installieren** bzw. **Zum Startbildschirm hinzufügen**.

Danach startet die App wie eine normale App mit dem Lagunen-Teller-Icon. Fragt sie doch nach dem Code, den Link oder nur den Code einfügen, er wird dann auf dem Gerät gespeichert.

Beim ersten Start fragt die App einmal pro Handy „Wer bist du?“ und ob du Fisch und Meeresfrüchte isst. Der Name steht an euren Bewertungen. In den Einstellungen könnt ihr mehrere Personen anlegen (z. B. beide), jede mit eigener Fisch-Einstellung und eigener KI (Claude, ChatGPT, Gemini, Le Chat, Copilot oder eine andere). Antippen macht eine Person auf diesem Handy aktiv.

**Beim ersten Öffnen** fragt die App auf jedem Handy einmal „Wer bist du?“ und „Mit welcher KI arbeitest du?“. Gespeichert wird nur auf diesem Handy, die Antwort auf einem Handy gilt nicht für das andere. „Später“ verschiebt die Frage bis zum nächsten Öffnen.

**Verwaltung und kleine Nachrichten:** In den Einstellungen fünfmal schnell auf die Überschrift „Einstellungen“ tippen, dann erscheint auf diesem Handy der Bereich „Verwaltung“ (genauso wieder ausschalten). Dort unter „Nachricht schreiben“ eine kurze Nachricht an alle oder an eine Person senden, z. B. „Ich koche heute für uns“. Sie erscheint beim nächsten Öffnen auf dem anderen Handy, bis sie mit „Danke!“ weggetippt wird. Unter „Gesendet“ steht, wer sie gelesen hat. Für bestehende Datenbanken einmal `supabase/update-2026-12-nachrichten.sql` ausführen.

**An meine KI schicken:** Überall, wo die App einen Text für die KI baut, öffnet dieser Knopf die KI aus deinem Profil. Bei Claude, ChatGPT und Le Chat steht der Text schon im neuen Chat, du musst nur noch abschicken. Ist der Text für einen Link zu lang (z. B. Wochenplanung mit vielen Rezepten) oder kann die KI das nicht (Gemini, Copilot, andere), öffnet sich ein leerer Chat. Der Text liegt immer auch in der Zwischenablage. Die Antwort kopierst du wie bisher zurück in die App. Neue Rezepte von der KI bekommen den Tag „von KI“.

---

## So funktioniert's

| Bereich | Was passiert |
|---|---|
| **Woche** | 7 Abende (Mo–So). „Vorschlag“ füllt einen freien Abend, „Neu würfeln“ tauscht aus, „Selbst wählen“ öffnet die Rezepte nach Küche, antippen trägt ein. Heute steht groß oben mit „Kochen starten“, darunter der Rest der Woche. Die ganze Karte öffnet das Rezept. „Woche würfeln“ füllt alle freien Abende ab heute: nichts doppelt, nichts aus den letzten 7 Tagen, kein Fisch, Gerichte mit Verderblichem zuerst. Vergangene Abende lassen sich nicht mehr umplanen. „Zusammen“ antippen macht daraus „Nur ich“: Dann isst nur die Person auf diesem Handy, und wenn sie Fisch mag, darf auch Fisch vorkommen. Bei heute und vergangenen Abenden „Gegessen?“ antippen, das schreibt ins Log. |
| **Einkauf** | Eine durchgehende Liste für alle geplanten Abende ab heute, egal in welcher Woche, dazu alles, was im Vorrat leer ist (z. B. Knoblauch). Gleiche Zutaten zusammengerechnet. Umschaltbar: „Nach Bereich im Laden“ (Obst & Gemüse, Kühlregal …) oder „Nach Rezept“ (pro Abend). Häkchen gelten pro Abend: Kommt später ein Abend mit derselben Zutat dazu, steht nur die neue Menge wieder offen. Leeren Grundvorrat abhaken setzt ihn im Vorrat wieder auf „da“. **Ich brauche noch …** (oben): eigene Sachen eintragen (auch mit Menge, „2 Packungen Klopapier“). Beim Tippen erscheinen Kacheln mit Symbol, ohne Text das zuletzt Gekaufte und was man oft braucht. Ein Tipp auf eine Kachel setzt sie drauf, ein zweiter nimmt sie wieder runter. Gilt auf allen Handys (Tabelle `einkauf_extra`). Alle Zeilen bekommen ein kleines Symbol ([`src/symbole.js`](src/symbole.js)). |
| **Vorrat** | Drei Teile. **Grundvorrat** (Zwiebeln, Knoblauch, Salz, Öl, Reis, Gewürze …) gilt immer als da, nach Abteilung in Ordnern. Was leer ist, einmal antippen, dann steht es auf der Einkaufsliste. Über „Grundvorrat anpassen“ Zutaten hinzufügen oder herausnehmen. **Reste**: Nach einem gekochten Abend fragt die App bei eingekauften Zutaten „Noch was übrig?“ (Zahl am Vorrat-Tab). Reste zählen 7 Tage und werden bei der Planung zuerst verbraucht. Alles andere wird einfach eingekauft. |
| **Rezepte** | In Ordnern nach Küche (Asiatisch, Italienisch, Deutsch & Hausmannskost, Suppen & Eintöpfe …), aufklappbar. Die Küche erkennt die App an Tags und Titel oder du wählst sie im Rezept. Suche und Tag-Filter zeigen die Treffer direkt. Titel, Personenzahl, Zutaten (Menge + Name, auch mehrere Zeilen auf einmal einfügbar), Schritte, Dauer, Geräte, Tags, Quelle/Link. Mit „−/+“ auf andere Personenzahl umrechnen. In den Schritten steht die Menge direkt hinter der Zutat. Bewertung 1–5 Sterne + Notiz pro Person. **Fotos**: „Foto hinzufügen“ im Rezept (Kamera oder Galerie), am Ende des Kochmodus fragt die App danach. Eigene Fotos werden verkleinert und hinter dem Haushalts-Code gespeichert. Cookidoo-Rezepte zeigen das Cookidoo-Foto (nur verlinkt), Claude darf einen gefundenen Bildlink mitgeben. **Neues Rezept**: ein Knopf oben, dahinter „Mit Claude“ oder „Selbst eintragen“. Bei Claude die Anzahl mit −/+ wählen: Bei 1 schreibst du genau, was du willst (Vorrat und Rezeptnamen nur mit Häkchen), ab 2 schlägt Claude passende Rezepte für eure Sammlung vor. „Prompt erzeugen“ kopiert den Text. Das JSON kommt über „Antwort einfügen“ zurück. Die App prüft Geräte und Küche (erster Tag) und speichert bei Fehlern nichts. |
| **Kochmodus** | „Kochen starten“ im Rezept: erst alles bereitlegen (abhaken), dann Schritt für Schritt mit großen Knöpfen oder Wischen. Zeiten im Schritt („12 Min.“) werden zu Timer-Knöpfen. Der Bildschirm bleibt an. Am Ende als gegessen eintragen und bewerten. |
| **Log** | Wann ihr was gegessen habt. Nachtragen und Löschen möglich. |

**Regeln für Vorschläge** (in [`src/regeln.js`](src/regeln.js)):
- Kein Fisch und nichts aus dem Meer: Tag „Fisch“/„Meeresfrüchte“ oder Fisch in den Zutaten (Lachs, Garnelen, Muscheln, Tintenfisch …). Fischsauce, Lachsschinken, Muschelnudeln und Sushi-Reis zählen nicht. Im Rezept bearbeiten lässt sich unter „Fisch oder Meeresfrüchte?“ selbst festlegen: Automatisch, Ja oder Nein. Ausnahme: Abende „Nur …“ einer Person, die Fisch isst.
- Nicht innerhalb von 7 Tagen nach dem letzten Essen und nicht zweimal in derselben Woche.
- Gut bewertete Rezepte kommen häufiger dran (Gewicht = Sterne², unbewertet zählt wie 3 Sterne).

**Neue Rezepte mit Claude** (Tab „Rezepte“ → „Neues Rezept“):
1. Anzahl mit −/+ wählen (1 bis 12). Bei 1 eintippen, was ihr kochen wollt; ab 2 optional, worauf ihr Lust habt.
2. „Prompt erzeugen“ → in der Claude-App einfügen. Claude stellt kurz vor und gibt dann das JSON aus. Ändern geht im Chat.
3. Ganze Antwort kopieren → „Antwort einfügen“ → „Ansehen und auswählen“ → abhaken, was ihr behalten wollt → anlegen.

**Was koche ich am …?** (an jedem kommenden Tag im Wochenplan, unten in der Karte): derselbe Ablauf wie unten, aber für genau diesen Abend. Der Prompt übernimmt die Regeln des Tages (zusammen oder „Nur …“, Fisch, was wer nicht mag), und das eingefügte Rezept landet an diesem Tag.

**Was koche ich heute?** (Tab „Rezepte“, unter „Neues Rezept“):
1. Optional eintippen, worauf du Lust hast. „Vorschlag-Prompt kopieren“ → in Claude, ChatGPT oder eine andere KI einfügen.
2. Die KI schlägt drei neue Gerichte vor, die eure Reste verbrauchen, und meidet, was ihr gerade hattet. Sag ihr, was dir gefällt oder nicht, bis eins passt.
3. Mit „das nehmen wir“ gibt sie das JSON aus → „Antwort einfügen“ → „Anlegen und heute kochen“. Das Rezept steht dann heute im Wochenplan.

**Rezept mit KI ändern** (im Rezept unten „Mit KI ändern“):
1. Eintippen, was anders sein soll, z. B. „Nudeln im Topf statt im Thermomix“ → „Prompt kopieren“ → in Claude oder ChatGPT einfügen.
2. Die Antwort einfügen → „Änderungen ansehen“ zeigt, was sich ändert (Dauer, Geräte, Zutaten, Schritte) → „Rezept aktualisieren“.
Es entsteht kein neues Rezept. Bild, Bewertungen und Log bleiben.

**Mit Claude planen** (unten auf „Woche“):
1. Wählen, wie viel Neues ihr wollt („Vor allem Neues“, „Mischung“, „Nur unsere“), optional Wünsche eintippen.
2. „Text für Claude kopieren“ → in der Claude-App auf dem Handy in einen neuen Chat einfügen.
3. Claude stellt eine abgestimmte Woche vor: abwechslungsreich, verderbliche Zutaten werden über mehrere Gerichte aufgebraucht, der Thermomix läuft nebenher, Cookidoo-Rezepte sind willkommen. Im Chat könnt ihr nachsteuern.
4. Die ganze Antwort kopieren → „Antwort von Claude einfügen“. Neue Gerichte werden als Rezepte angelegt (Tag „von Claude“, mit Zutaten, Mengen und Schritten) und eingeplant.

**Was mag wer nicht?** (Einstellungen): Pro Person antippen, was sie nicht isst (Knoblauch, Champignons …), oder eigene Zutaten eintragen. Liegt in der gemeinsamen Datenbank, gilt also auf allen Handys. Beim Würfeln fallen Rezepte weg, die jemand nicht mag, der an dem Abend mitisst („Nur …“: nur dessen Liste). Erkannt wird über Titel, Zutaten und Tags, Mehrzahl und Oberbegriffe zählen mit (Pilze → Champignons, Kohl → Brokkoli, Nüsse → Mandeln). In der Rezeptliste und im Wochenplan steht eine Marke „Becky mag nicht: Knoblauch“. Alle KI-Prompts nennen die Liste.

Im Text stehen eure Rezepte mit Bewertungen und Notizen, das Log der letzten 30 Tage, der Vorrat, Küchengeräte und Gewohnheiten (beides in [`src/kueche.js`](src/kueche.js)) und wer an welchem Abend isst. Bei Fehlern im JSON sagt die App genau, was nicht passt, und übernimmt nichts.

---

## Pflege und Probleme

- **Supabase pausiert** kostenlose Projekte nach etwa 7 Tagen ohne Zugriff. Bei täglicher Nutzung passiert das nicht. Falls doch: App zeigt „Keine Verbindung“ → im Supabase-Dashboard beim Projekt **Restore** klicken, ein paar Minuten warten.
- **„Dieser Code passt zu keinem Haushalt“:** Link prüfen (Code vollständig?). Im SQL Editor `select code from public.haushalt;`.
- **Code wechseln** (z. B. wenn der Link in falsche Hände geraten ist): Im SQL Editor die zwei Zeilen am Ende von `schema.sql` unter „Code wechseln“ ausführen, dann den neuen Link verschicken und auf beiden Handys in den Einstellungen „Anderen Haushalts-Code eingeben“.
- **„Nicht gespeichert: …“** nach dem Einrichten: Prüfen, ob `schema.sql` komplett durchgelaufen ist. Erscheint ein Hinweis auf CORS oder `x-haushalt`, bitte melden: Dann muss der Code-Header anders übergeben werden.
- **Update Dezember 2026 (Personen, „Wer isst“):** Wer die Datenbank vorher angelegt hat, führt einmal [`supabase/update-2026-12-personen.sql`](supabase/update-2026-12-personen.sql) im SQL Editor aus. Für euer Projekt ist das schon erledigt.
- **Update Dezember 2026 („Ich brauche noch …“):** [`supabase/update-2026-12-einkauf-extra.sql`](supabase/update-2026-12-einkauf-extra.sql) einmal ausführen. Für euer Projekt ist das schon erledigt.
- **Update Dezember 2026 (Menge bei Resten):** [`supabase/update-2026-12-vorrat-menge.sql`](supabase/update-2026-12-vorrat-menge.sql) einmal ausführen. Für euer Projekt ist das schon erledigt. Reste haben dann eine grobe Menge („etwa die Hälfte“) oder eine genaue („100 ml“). Eine genaue zieht die Einkaufsliste ab, eine grobe steht dort als Hinweis „Rest da: …“.
- **Update Dezember 2026 („Was mag wer nicht?“):** [`supabase/update-2026-12-mag-nicht.sql`](supabase/update-2026-12-mag-nicht.sql) einmal ausführen. Für euer Projekt ist das schon erledigt.
- **Neue Version kommt nicht an:** App einmal ganz schließen und neu öffnen. Der Offline-Speicher lädt die Seite beim Start neu, sobald Netz da ist.

## Lokal entwickeln

```bash
npm install
```

```bash
cp .env.example .env.local
```

Werte in `.env.local` eintragen (die Datei wird nicht in Git gespeichert). Ohne Werte startet die App im **Demo-Modus**: Daten nur in diesem Browser.

```bash
npm run dev
```

```bash
npm test
```

## Dateien

```
index.html                 Einstieg
public/                    Manifest, Service Worker, Icons, Startbild
src/main.js                Navigation, Haushalts-Code, Abgleich alle 30 s
src/db.js                  Supabase bzw. Demo-Speicher
src/regeln.js              Vorschlagsregeln
src/kueche.js              Küchengeräte und Haushaltsgröße
src/kochen.js              Mengen in den Schritten, Timer
src/einkauf.js             Mengen lesen und zusammenfassen
src/claude.js              Text für Claude, JSON-Plan einlesen
src/ansichten/             Die Bildschirme
src/style.css              Gestaltung „Lagune“ (Strand, Türkis, Koralle)
supabase/schema.sql        Tabellen und Zugriffsregeln
supabase/update-*.sql      Nachträgliche Änderungen für bestehende Datenbanken
tests/                     Tests für Regeln, Einkauf und Claude-Import
design/                    Originalbilder für Icon und Startbild (Higgsfield)
.github/workflows/         Automatisches Veröffentlichen
```
