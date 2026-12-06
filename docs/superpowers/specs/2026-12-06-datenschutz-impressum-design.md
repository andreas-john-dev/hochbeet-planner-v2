# Datenschutzerklärung und Impressum (T-83) – Design

## Anlass und Ziel

Die App ist öffentlich, jeder kann sich registrieren, und sie wird auf LinkedIn geteilt. Dort kam die
berechtigte Kritik, dass Angaben zum Datenschutz fehlen und auf die Website gehören. Ziel ist Vertrauen:
Wer überlegt, ein Konto anzulegen, findet vor der Registrierung eine ehrliche, konkrete Erklärung,
was mit seinen Daten passiert, und dass alles offen auf GitHub nachprüfbar ist.

## Ziele

- Öffentliche Seiten `/datenschutz` und `/impressum`, erreichbar ohne Anmeldung, im Gastmodus und
  angemeldet, auf Deutsch und Englisch.
- Die Datenschutzerklärung beschreibt, was die App tatsächlich tut (Stand des Codes), nicht einen
  Musterbaustein.
- Abschnitt „Open Source“ mit Link auf das Repository und Hinweis auf die MIT-Lizenz.
- Links „Datenschutz“, „Impressum“ und „Open Source auf GitHub“ in der Seitenleiste (auch eingeklappt),
  im Menü „Mehr“ auf dem Telefon und auf den Anmeldeseiten (Anmelden, Registrieren, Passwort vergessen).
  Auf der Registrierung zusätzlich ein Satz mit Link zur Datenschutzerklärung beim Absenden.
- Die IP-Adresse fällt aus dem Zugriffsprotokoll der HTTP API (`ServiceApiStack`), damit die App
  selbst keine IP-Adressen speichert.

## Nicht-Ziele

- Konto löschen im Profil: eigenes Issue T-84 (#199). Bis dahin nennt die Erklärung die Löschung per E-Mail.
- Cookie-Banner: Die App nutzt nur `localStorage` für Funktionen, die der User selbst auslöst
  (Anmeldung, Gastdaten, Farbschema, Sprache, Seitenleiste), kein Tracking; dafür ist keine Einwilligung nötig
  (§ 25 Abs. 2 Nr. 2 TDDDG).
- Rechtsberatung: Der Text ist ein sorgfältiger Entwurf, keine anwaltliche Prüfung.

## Anti-Ziele

- Aussagen, die nicht stimmen oder nicht geprüft sind (z. B. „keinerlei IP-Verarbeitung“).
- Generator-Text, der Dienste nennt, die die App nicht nutzt.

## Ansätze

- **A – React-Seite, Texte über `t()`** in `src/locales/{de,en}/legal.ts`, Links über `Trans`.
  Folgt den Konventionen (Lint auf feste Texte, Typprüfung Englisch gegen Deutsch). **Gewählt.**
- B – Markdown-Dateien je Sprache: angenehm zu bearbeiten, aber der Markdown-Parser kann bewusst
  keine Links (Schutz vor Links aus Modellantworten); ihn zu erweitern berührt diesen Schutz.
- C – statische HTML-Seiten in `public/`: ohne JavaScript lesbar, aber eigenes Aussehen, kein
  dunkles Design, kein Sprachumschalter.

## Inhalt der Datenschutzerklärung

1. Verantwortlicher (Name, Anschrift, E-Mail; Angaben vom Betreiber)
2. Kurz gesagt: kein Tracking, keine Werbung, keine Cookies zu Analysezwecken, Nutzung ohne Konto
   möglich, Quelltext offen
3. Hosting bei Amazon Web Services (Frankfurt, `eu-central-1`; Auslieferung über CloudFront),
   AWS als Auftragsverarbeiter, Drittlandbezug der US-Muttergesellschaft
4. Aufruf der Website: technische Verarbeitung der IP-Adresse für die Verbindung, keine Zugriffslogs
5. Gastmodus: Daten nur im Browser (`localStorage`)
6. Konto: E-Mail, Passwort (nur als Hash bei Cognito), Bestätigungscode per E-Mail;
   Wegwerf-Adressen sind erlaubt, mit Hinweis auf Code-Empfang und „Passwort vergessen“
7. Gartendaten: Beete, Pflanzungen, Anzucht, eigene Sorten, Einstellungen in DynamoDB (Frankfurt);
   Sicherungen 35 Tage
8. Veröffentlichung eigener Sorten: Admins sehen die Anfrage; angenommene Sorten werden Teil des
   globalen Katalogs
9. Beet-Assistent: nur für freigeschaltete Gruppen; Claude Haiku über Amazon Bedrock mit
   EU-Inferenzprofil (Regionen in der EU), Guardrail, Unterhaltungen 7 Tage, Vorlieben bis zur
   Löschung im Profil, Tageskontingent; Tracing ohne Inhalte
10. Protokolle: API-Zugriffe und Fehler 30 Tage, mit User-ID, ohne IP-Adresse
11. Lokaler Speicher im Browser: was dort liegt und wofür
12. Speicherdauer, Rechtsgrundlagen (Art. 6 Abs. 1 lit. b und f DSGVO)
13. Rechte der Betroffenen (Art. 15–21), Löschung vorerst per E-Mail, Beschwerderecht bei der
    zuständigen Aufsichtsbehörde
14. Open Source: Link aufs Repository, MIT-Lizenz, Verarbeitung im Code nachprüfbar
15. Stand (Datum)

## Impressum

Angaben nach § 5 DDG: Name, Anschrift, E-Mail. Hinweis, dass es ein privates, nicht kommerzielles
Projekt ist.

## Vom Betreiber entschieden

- Umfang B: Datenschutzerklärung und Impressum jetzt, Konto löschen als eigenes Issue (#199).
- Ansatz A.
- IP-Adresse aus dem API-Zugriffsprotokoll entfernen.
- Hinweis auf Wegwerf-Adressen, Link auf GitHub und Vermerk Open Source.

## Dem Umsetzenden überlassen (meine Vorschläge)

- Eigenes schlichtes Layout `LegalLayout` direkt unter der Root-Route (Logo, Sprache, Farbschema,
  Link zurück), weil die Seiten für alle Zustände gelten und nicht in `AppShell` oder `AuthLayout`
  hängen sollen.
- Prüfen, ob CloudTrail bei Cognito-Anmeldungen die IP festhält, und den Text danach formulieren.
- Tests: Playwright für Erreichbarkeit (abgemeldet, Gast, angemeldet), Links und Sprachwechsel;
  Einträge in `e2e/tests/pages.ts` (de und en) für Axe und Screenshots; CDK-Assertion, dass das
  Zugriffsprotokoll kein `sourceIp` enthält.
- Doku: Routen in `docs/architecture/frontend.md`, Protokolle in `docs/architecture/infrastructure.md`,
  in `CLAUDE.md` der Hinweis, dass Änderungen an der Datenverarbeitung die Datenschutzerklärung anpassen.
