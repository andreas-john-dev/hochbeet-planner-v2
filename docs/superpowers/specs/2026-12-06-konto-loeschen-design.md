# T-84: Konto löschen im Profil – Design

Issue: #199. Abhängig von T-83 (#200, geschlossen).

## Ziel und Anlass

Wer ein Konto hat, löscht es im Profil selbst, mit allen Daten. Das Recht auf Löschung
(Art. 17 DSGVO) braucht dann keine E-Mail an den Betreiber mehr, und die Datenschutzerklärung
verweist auf das Profil statt auf die Mail.

## Ziele

- Karte „Konto löschen“ im Profil mit Bestätigungsdialog, Deutsch und Englisch.
- Gelöscht werden: Cognito-User, alle Einträge unter `USER#<sub>` in Garden- und Catalog-Tabelle,
  Kontingent und Gedächtnis des Assistenten (Vorlieben und Unterhaltungen).
- Danach ist der User abgemeldet und landet auf der Anmeldeseite mit einem Hinweis.
- Datenschutzerklärung in beiden Sprachen angepasst, `PRIVACY_UPDATED` gesetzt.

## Nicht-Ziele

- Gastdaten im Browser löschen (kein Konto; Website-Daten löschen reicht, steht in der Erklärung).
- Wartefrist, Rückgängig oder Bestätigungs-Mail.
- Admin-Werkzeug zum Löschen fremder Konten.
- Löschen von Vorlieben ehemals freigeschalteter User (siehe Grenzen).

## Anti-Ziele (wäre ein Fehlschlag, auch wenn es technisch funktioniert)

- Daten ohne Konto: Der Cognito-User wird nie gelöscht, solange noch ein Datenschritt fehlschlägt.
- Daten anderer User oder globale Sorten werden angefasst.
- Die E-Mail-Adresse landet in Logs.

## Entscheidungen des Users

- **Veröffentlichte Sorten bleiben im globalen Katalog.** Die globale Kopie hat dieselbe ID, aber
  keinen Verweis auf den User; Pflanzungen anderer User zeigen weiter auf sie. Gelöscht wird nur
  die private Kopie (`USER#<sub>`, Status `PUBLISHED`). Offene Anfragen verschwinden mit der
  eigenen Sorte aus der Admin-Warteschlange (GSI1 hängt am selben Item).
- **Ansatz A: Die App löscht Schritt für Schritt** (siehe Ansätze).

## Ansätze

| Ansatz | Kurz | Abwägung |
| --- | --- | --- |
| **A (gewählt)** | Die App ruft nacheinander Catalog, Garden, Assistent und zuletzt Cognito `DeleteUser` mit dem eigenen Access-Token auf. | Jeder Service löscht nur seine Daten, keine neuen Rechte außer am Kontingent, gleiches Muster wie die Gastübernahme. Bricht der Browser ab, bleibt das Konto mit Teildaten bestehen; ein zweiter Versuch erledigt den Rest. |
| B | Ein Backend-Endpunkt löscht alles inkl. `AdminDeleteUser`. | Läuft auch nach geschlossenem Browser durch, braucht aber eine Lambda mit Rechten auf alle Tabellen, Memory und Cognito; bricht die Service-Grenzen. |
| C | Ein Endpunkt löscht den User und schickt ein Event über EventBridge, je Service ein Konsument. | Entkoppelt und erweiterbar, aber: drei Konsumenten (einer davon neu für Memory und Kontingent), Event-Regeln, DLQs, Alarme, cdk-nag. Löscht der Endpunkt den User zuerst, entstehen bei einem fehlgeschlagenen Konsumenten genau die Daten ohne Konto, die das Issue verhindern will, und sie fallen nur über DLQ und Alarm auf. Lohnt erst mit deutlich mehr Services. |

## Ablauf (Ansatz A)

1. User öffnet im Profil „Konto löschen…“. Der Dialog erklärt, was gelöscht wird und dass
   angenommene Sorten anonym im Katalog bleiben, und verlangt die eigene E-Mail-Adresse
   (Vergleich ohne Groß-/Kleinschreibung und Leerzeichen am Rand). Erst dann ist „Endgültig
   löschen“ aktiv.
2. Die App führt `deleteAccountData()` und danach `deleteAccount()` aus:
   1. `DELETE /api/garden/account`
   2. `DELETE /api/catalog/account`
   3. nur wenn `canUseAssistant(user, false)`: POST an den Assistenten mit `{ account: 'delete' }`
   4. Cognito `deleteUser()` über den Auth-Adapter
3. Jeder Schritt ist idempotent (204 bzw. Erfolg auch ohne Daten). Schlägt ein Schritt fehl, hört
   die App auf und zeigt die Meldung im Dialog; „Endgültig löschen“ bleibt aktiv, ein neuer Versuch
   beginnt wieder bei Schritt 1.
4. Nach Erfolg: Query-Cache leeren, abmelden (Amplify `deleteUser` meldet lokal ab) und auf
   `/anmelden` mit Hinweis „Dein Konto wurde gelöscht.“ navigieren.
5. Während des Löschens lässt sich der Dialog nicht schließen; der Knopf zeigt den Fortschritt.

Garden vor Catalog: Gibt der User nach einem Fehler auf, zeigt keine Pflanzung auf eine gelöschte eigene Sorte (solche Pflanzungen verschwänden sonst unsichtbar aus den Beeten). Entscheidend bleibt: Cognito zuletzt.

## Bausteine

- **Contracts:** Schema `AssistantAccountRequestSchema` (`{ account: 'delete', language? }`) und
  Antwort (Anzahl gelöschter Vorlieben, Ereignisse und Kontingent-Tage); keine Typen von Hand.
- **Garden-Service:** `DELETE /account` → `GardenRepository.deleteUserData(userId): Promise<number>`
  (Query über `USER#<sub>`, Löschen mit einzelnen `DeleteItem` in Blöcken von 25; die Service-Rollen haben dafür schon die Rechte).
  Log nur mit Anzahl.
- **Catalog-Service:** dasselbe für die Catalog-Tabelle; Einträge unter `GLOBAL` bleiben.
- **Agent:** Zweig für `{ account: 'delete' }` neben `memory`: `memory.forget(sub)` (falls
  Memory konfiguriert) und neues `Quota.clear(sub)` (Query `USER#<sub>`, Löschen). Zählt nicht
  gegen das Kontingent, eigene Session wie die Memory-Anfragen.
- **Infra:** Runtime-Rolle zusätzlich `dynamodb:Query` und `dynamodb:DeleteItem` auf die
  Kontingent-Tabelle; Assertion-Test. Die HTTP APIs brauchen keine neuen Einträge (Routen unter
  dem Authorizer). Cognito braucht nichts: der SPA-Client nutzt SRP, das Access-Token darf
  `DeleteUser`.
- **Frontend:** `AuthAdapter.deleteAccount()` (Amplify `deleteUser`, Mock entfernt Konto und
  Session); `deleteAccount()` in `src/lib/account.ts` mit Hook; `DeleteAccountCard` in
  `src/components/profile/` als letzte Karte (nicht im Gastmodus); Hinweis auf der Anmeldeseite.
- **Lokale API und Mock:** `DELETE /api/garden/account` und `DELETE /api/catalog/account` in
  `src/lib/local-api/routes.ts` (löscht den Speicher des Users), Assistent-Mock kennt
  `{ account: 'delete' }`.
- **Datenschutzerklärung:** Abschnitt `deletion` in beiden Sprachen: Löschung im Profil, sofort;
  angenommene Sorten bleiben ohne Hinweis im Katalog; Sicherungen nach höchstens 35 Tagen,
  Protokolle nach den genannten Fristen. `PRIVACY_UPDATED` auf das Datum des PR.
- **Doku:** `docs/architecture/garden.md`, `catalog.md`, `assistant.md`, `frontend.md`,
  `infrastructure.md` (Rechte der Runtime), `CLAUDE.md` (eine Zeile zu Konto löschen).

## Tests

- Unit: `deleteAccount()` (Reihenfolge, Abbruch vor Cognito bei Fehler, Assistent nur wenn
  freigeschaltet), Service-Apps (204, auch ohne Daten), Mock-Adapter.
- Integration (DynamoDB Local): je Service löscht nur den Aufrufer, ein zweiter User bleibt
  vollständig; Catalog: globale (auch veröffentlichte) Sorte bleibt, offene Anfrage verschwindet
  aus der Warteschlange; mehr als 25 Einträge (Blöcke).
- Agent (pytest): `account: delete` löscht Memory und Kontingent nur des Aufrufers, ohne Memory
  nur das Kontingent; nicht freigeschaltet → 403 wie bisher.
- Infra: Assertion auf die Kontingent-Rechte.
- Playwright (Desktop und mobil): frisch registrierter Mock-User mit Beet löscht sein Konto,
  landet mit Hinweis auf `/anmelden`, Anmelden scheitert danach; falsche E-Mail lässt den Knopf
  gesperrt. `pages.ts`: Profil mit offenem Dialog (de und en).

## Grenzen

- Wer früher für den Assistenten freigeschaltet war und es nicht mehr ist, erreicht den Agenten
  nicht (Authorizer der Runtime). Gemerkte Vorlieben löscht der Betreiber dann auf Anfrage. Das
  gilt schon heute für „Gedächtnis löschen“ und betrifft praktisch nur Testkonten.
- Schließt der Browser mitten im Ablauf, bleibt das Konto mit Teildaten; der User kann erneut
  löschen.

## Offen für die Umsetzung

- Genaue Texte (Dialog, Hinweis, Datenschutzerklärung) im Stil der bestehenden.
- Wie der Hinweis zur Anmeldeseite kommt (Search-Parameter oder Router-State).
