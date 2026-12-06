# Konto löschen im Profil (T-84) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ein angemeldeter User löscht im Profil sein Konto samt Garden-, Catalog- und Assistent-Daten; danach ist er abgemeldet und sieht auf `/anmelden` einen Hinweis.

**Architecture:** Die App orchestriert (Ansatz A): `DELETE /api/catalog/account`, `DELETE /api/garden/account`, bei freigeschalteten Konten `{ account: 'delete' }` an den Assistenten, zuletzt Cognito `deleteUser()`. Jeder Schritt ist idempotent; bei einem Fehler bricht die App vor Cognito ab.

**Tech Stack:** Hono-Services mit DynamoDB (lib-dynamodb), Python-Agent (pydantic, boto3, moto), CDK, React + TanStack Query + react-i18next, Amplify v6, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-06-konto-loeschen-design.md`

## Global Constraints

- `userId` im Backend nur aus dem `sub`-Claim (`c.get('user').id`), im Agenten nur `caller.user_id`.
- Löschen nur unter `USER#<sub>`; `GLOBAL`-Einträge (auch veröffentlichte Sorten) bleiben unberührt.
- Services löschen mit einzelnen `DeleteCommand`s (Parallelität 25 wie `DELETE_CONCURRENCY`), kein `BatchWriteItem`: Die Service-Rollen haben `Query` und `DeleteItem` schon, kein neues IAM-Recht.
- Logs nennen nur Anzahlen und die User-ID, nie E-Mail-Adressen.
- UI-Texte nur über `t()`, neue Texte in `de` und `en`; Fehler der Services nur als Schlüssel.
- Neue Seiten/Zustände in `e2e/tests/pages.ts`; Screenshot-Baselines nur über `pnpm --filter e2e test:docker --update-snapshots=changed`.
- Datenschutzerklärung in beiden Sprachen, gleiche Absatzanzahl, `PRIVACY_UPDATED = '2026-12-06'` bleibt (Datum des PR, schon gesetzt) — bei späterem PR-Datum anpassen.
- Kostengrenzen und Guardrail des Assistenten bleiben unverändert; die Löschanfrage zählt nicht gegen das Kontingent.

## Review Focus

1. Zweiter Versuch nach einem Fehler in Schritt 2–4: Alle Endpunkte liefern 204/200 auch ohne Daten, Cognito wird erst nach allen Datenschritten aufgerufen.
2. Mehr als 25 bzw. mehr als eine Query-Seite Einträge eines Users: alles gelöscht (Integrationstest mit 60 Einträgen).
3. Veröffentlichte Sorte eines gelöschten Users: globale Sorte bleibt in `/public/plants` und bei anderen Usern sichtbar.
4. E-Mail-Bestätigung mit anderer Groß-/Kleinschreibung oder Leerzeichen am Rand: Knopf wird aktiv; andere Adresse: Knopf bleibt gesperrt.
5. Dialog während des Löschens: nicht schließbar (Escape, Abbrechen gesperrt), Knopf zeigt Fortschritt.

---

### Task 1: Garden-Service löscht alle Daten des Aufrufers

**Files:**
- Modify: `services/garden/src/garden/repository.ts` (neue Methode)
- Modify: `services/garden/src/app.ts` (`GardenStore` + Route)
- Create: `services/garden/src/garden/account.integration.test.ts`
- Modify: `docs/architecture/garden.md` (Endpunkt in der Liste)

**Interfaces:**
- Produces: `GardenRepository.deleteUserData(userId: string): Promise<number>` (Anzahl gelöschter Einträge); Route `DELETE /api/garden/account` → 204.

- [ ] **Step 1: Write the failing integration test** `account.integration.test.ts` (Muster wie `settings.integration.test.ts`, `startDynamoDbTable(gardenTable, 'garden')`):
  - `it('deletes all beds, plantings, sowings, settings and imports of the caller only')`: USER_A legt über die API ein Beet mit Pflanzung, eine Charge und Einstellungen an, dazu per `PutCommand` ein `importSk('i-1')`-Eintrag; USER_B ein Beet. `DELETE /account` als A → 204. Danach `GET /beds` A → `[]`, `GET /sowings` A → `[]`, `GET /settings` A → Standardwerte, Query auf `userPk(A)` → 0 Items; `GET /beds` B → 1 Beet.
  - `it('deletes more items than one page or one batch')`: 60 Pflanzungen per `PutCommand` mit je ~8 KB Füllfeld (zwingt mehrere Query-Seiten), `DELETE /account` → 204, Query → 0 Items.
  - `it('answers 204 when there is nothing to delete')`: zweimal `DELETE /account` für USER_C → beide 204.
- [ ] **Step 2: Run it** — `dockerd` läuft; `pnpm --filter @hochbeet/garden-service exec vitest run src/garden/account.integration.test.ts` → FAIL (404 bzw. Route fehlt).
- [ ] **Step 3: Implement** `deleteUserData()`: `this.query(userId)`, Keys `{ PK, SK }` in Blöcken von `DELETE_CONCURRENCY` über `this.delete()`; Rückgabe Anzahl. `'deleteUserData'` in `GardenStore`. Route `app.delete('/account', …)`: löschen, `logger.info('account data deleted', { items })` (Logger-API wie in service-kit), 204.
- [ ] **Step 4: Run** dieselbe Datei → PASS; dann `pnpm --filter @hochbeet/garden-service test` → PASS.
- [ ] **Step 5: Doku** `docs/architecture/garden.md`: `DELETE /api/garden/account` (T-84) mit einem Satz.
- [ ] **Step 6: Commit** `feat(garden): delete all data of the caller (T-84)`

### Task 2: Catalog-Service löscht eigene Sorten, Anpassungen und Importe des Aufrufers

**Files:**
- Modify: `services/catalog/src/catalog/repository.ts`, `services/catalog/src/catalog/service.ts` (`CatalogStore`), `services/catalog/src/app.ts`
- Create: `services/catalog/src/catalog/account.integration.test.ts`
- Modify: `docs/architecture/catalog.md`

**Interfaces:**
- Produces: `CatalogRepository.deleteUserData(userId: string): Promise<number>`; Route `DELETE /api/catalog/account` → 204.

- [ ] **Step 1: Write the failing integration test** (Muster `publication.integration.test.ts`, `startCatalogTable`, Seed per `writeSeed`/`seedItems`):
  - `it('deletes own plants, overrides and imports of the caller only')`: A legt eigene Sorte an und passt eine globale an; B legt eigene Sorte an. `DELETE /account` als A → 204. `GET /plants` A enthält keine eigene Sorte und keine angepasste (`overridden` überall false); Query `userPk(A)` → 0; B sieht seine Sorte.
  - `it('keeps an accepted variety in the global catalogue and drops pending requests')`: A schlägt zwei Sorten vor, Admin nimmt eine an; `DELETE /account` als A. `GET /public/plants` enthält die angenommene Sorte (gleiche ID); B sieht sie in `GET /plants` als `source: 'GLOBAL'`; Admin-Warteschlange ist leer.
  - `it('answers 204 when there is nothing to delete')`.
- [ ] **Step 2: Run** `pnpm --filter @hochbeet/catalog-service exec vitest run src/catalog/account.integration.test.ts` → FAIL.
- [ ] **Step 3: Implement** `deleteUserData()` über `queryPartition(userPk(userId))` und `DeleteCommand` in Blöcken von 25 (Konstante `DELETE_CONCURRENCY = 25` neben `WRITE_CONCURRENCY`); `'deleteUserData'` in `CatalogStore`; Route `app.delete('/account', …)` → 204 mit Log der Anzahl. Die Route liegt außerhalb von `/admin/*`.
- [ ] **Step 4: Run** Datei → PASS; `pnpm --filter @hochbeet/catalog-service test` → PASS (Fake-Stores in `app.test.ts` ggf. um `deleteUserData` ergänzen).
- [ ] **Step 5: Doku** `docs/architecture/catalog.md`: Endpunkt; angenommene Sorten bleiben ohne Bezug zum User global.
- [ ] **Step 6: Commit** `feat(catalog): delete own plants and overrides of the caller (T-84)`

### Task 3: Assistent löscht Gedächtnis und Kontingent (Contracts, Agent, Infra)

**Files:**
- Modify: `packages/contracts/src/api/assistant.ts`
- Modify: `agents/bed-assistant/src/bed_assistant/prompt.py` (Modell + Parser), `quota.py`, `app.py`, `messages.py`
- Modify: `agents/bed-assistant/tests/test_quota.py`, `tests/test_app.py`
- Modify: `infra/lib/assistant/AssistantStack.ts`, `infra/test/AssistantStack.test.ts`
- Modify: `docs/architecture/assistant.md`, `docs/architecture/infrastructure.md`

**Interfaces:**
- Produces (TS): `AssistantAccountRequestSchema = z.object({ account: z.literal('delete'), language: AssistantLanguageSchema.optional() })`, `AssistantAccountDeletedResponseSchema = z.object({ memories: int≥0, events: int≥0, quotaDays: int≥0 })`, Typen per `z.infer`.
- Produces (Py): `AccountRequest(BaseModel)` mit `account: Literal["delete"]`, `language`; `parse_account_request(payload) -> AccountRequest` (Fehler → `InvalidRequestError` mit Meldung `unknown_account_request`); `Quota.clear(user_id: str) -> int`; `DailyQuota.clear`.
- Response: 200 `{"memories": n, "events": m, "quotaDays": k}`; 503 mit `account_unavailable` bei Ausnahme.

- [ ] **Step 1: Write failing tests**
  - `test_quota.py::test_clear_deletes_only_the_users_counters`: `take("u-1")` an zwei Tagen (zwei `DailyQuota` mit verschiedenem `today`), `take("u-2")`; `clear("u-1") == 2`; Scan zeigt nur noch `USER#u-2`; `clear("u-1") == 0`.
  - `test_app.py::test_deleting_the_account_forgets_memory_and_quota_of_the_caller_only`: `FakeQuota` bekommt `clear()` (zeichnet `cleared` auf, gibt 1 zurück); `call({"account": "delete"}, headers(["admins"], sub="u-2"), quota, memory=memory)` → 200, Body `{"memories": 1, "events": 4, "quotaDays": 1}`, `memory.by_user` nur `u-1`, `quota.cleared == ["u-2"]`, `quota.users == []`.
  - `test_app.py::test_deleting_the_account_without_memory_clears_the_quota`: `memory=None` → 200, `{"memories": 0, "events": 0, "quotaDays": 1}`.
  - `test_app.py::test_account_requests_need_the_group_and_a_known_action`: ohne Token 401, Gruppe `x` 403, `{"account": "keep"}` 400, `FakeMemory(fail=True)` mit Fehler in `forget` → 503.
  - `infra/test/AssistantStack.test.ts` `it('lets the runtime count, read and delete quota counters')`: Policy der Runtime-Rolle hat auf die Kontingent-Tabelle genau `dynamodb:UpdateItem`, `dynamodb:Query`, `dynamodb:DeleteItem`.
- [ ] **Step 2: Run** `(cd agents/bed-assistant && uv run pytest tests/test_quota.py tests/test_app.py -q)` → FAIL; `pnpm --filter infra exec vitest run test/AssistantStack.test.ts` → FAIL.
- [ ] **Step 3: Implement**
  - Contracts: Schemas mit Doc-Kommentar (gleicher Pfad wie Fragen, zählt nicht gegen das Kontingent, T-84).
  - `DailyQuota.clear`: `self._table.query(KeyConditionExpression=Key("PK").eq(f"USER#{user_id}"))` mit Paginierung, `delete_item` je Eintrag.
  - `app.py`: in `handle()` nach der Gruppenprüfung und vor `memory`: `if isinstance(payload, dict) and "account" in payload:` → `account_response(request, caller, memory, quota)`; dort `memory.forget` (falls Memory) und `quota.clear` in `asyncio.to_thread`, Log `"account deleted"` mit `userId` und Anzahlen.
  - `messages.py`: `account_unavailable` („Dein Konto lässt sich gerade nicht vollständig löschen. Versuch es gleich noch einmal.“ / „Your account cannot be fully deleted right now. Please try again in a moment.“), `unknown_account_request` („Unbekannte Anfrage zum Konto.“ / „Unknown request about the account.“).
  - Infra: Aktionen der Kontingent-Anweisung `['dynamodb:UpdateItem', 'dynamodb:Query', 'dynamodb:DeleteItem']`.
- [ ] **Step 4: Run** die Tests aus Step 2 → PASS; dann `pnpm --filter @hochbeet/bed-assistant lint typecheck test`, `pnpm --filter infra test`, `pnpm --filter @hochbeet/contracts test` → PASS.
- [ ] **Step 5: Doku** `assistant.md` (Anfrage `{ account: 'delete' }`, Grenze für ehemals freigeschaltete User), `infrastructure.md` (Rechte der Runtime an der Kontingent-Tabelle).
- [ ] **Step 6: Commit** `feat(assistant): delete memory and quota on account deletion (T-84)`

### Task 4: Frontend-Logik – Auth-Adapter, lokale API, Mocks, Ablauf

**Files:**
- Modify: `apps/web/src/lib/auth/types.ts`, `amplify-adapter.ts`, `mock-adapter.ts`, `mock-adapter.test.ts`, `amplify-adapter.test.ts`
- Modify: `apps/web/src/lib/auth/context.ts`, `apps/web/src/components/AuthProvider.tsx`
- Modify: `apps/web/src/lib/local-api/routes.ts` (+ bestehender Test der Routen)
- Modify: `apps/web/src/mocks/assistant.ts`, `apps/web/src/mocks/store.ts`, `apps/web/src/mocks/fetch.test.ts`
- Create: `apps/web/src/lib/account.ts`, `apps/web/src/lib/account.test.ts`

**Interfaces:**
- Produces: `AuthAdapter.deleteAccount(): Promise<void>` (Amplify: `amplifyAuth.deleteUser()` über `call()`; Mock: Konto aus `accounts` entfernen, `session: null`).
- Produces: `AuthContextValue.deleteAccount: () => Promise<void>` (Adapter, dann `update(null, false)`).
- Produces: `deleteAccountData(api: ApiFetch, options: { assistant: boolean }): Promise<void>` in `src/lib/account.ts` — Reihenfolge catalog → garden → (assistant); `useDeleteAccount()` (Mutation: `deleteAccountData(api, { assistant: canUseAssistant(user, guest) })`, dann `auth.deleteAccount()`, dann `queryClient.clear()`).
- Produces: `MockStore.clearAssistantQuota(userId: string): number`.

- [ ] **Step 1: Write failing tests**
  - `account.test.ts`: `it('deletes catalog, garden and assistant data in this order')` (Fake-`api` zeichnet `[method, path, body]` auf; Assistent-Body `{ account: 'delete', language }` mit `ASSISTANT_SESSION_HEADER`); `it('skips the assistant for accounts without it')`; `it('stops at the first failure')` (garden wirft `ApiError(500)` → Promise rejected, Assistent nicht aufgerufen).
  - `mock-adapter.test.ts`: `it('deletes the account and signs out')` → `getCurrentUser()` null, `signIn` mit alten Daten → `AuthFailure('NotAuthorizedException')`, der Admin kann sich weiter anmelden.
  - `amplify-adapter.test.ts`: `deleteAccount` ruft `deleteUser` (gemockt wie die übrigen Amplify-Aufrufe) und wandelt Fehler in `AuthFailure`.
  - Lokale API: `DELETE /api/garden/account` leert Beete, Pflanzungen, Chargen, Einstellungen und behält `ownPlants`/`overrides`; `DELETE /api/catalog/account` leert `ownPlants`/`overrides` und behält den Garten; beide 204, auch zweimal.
  - `fetch.test.ts`: `{ account: 'delete' }` an den Mock-Assistenten als Admin → 200 mit `memories` = Anzahl gesäter Vorlieben, danach `memory: 'list'` leer; als User ohne Gruppe → 403.
- [ ] **Step 2: Run** `pnpm --filter web exec vitest run src/lib/account.test.ts src/lib/auth src/lib/local-api src/mocks` → FAIL.
- [ ] **Step 3: Implement** gemäß Interfaces. Lokale Routen über `repo.read()`/`repo.write()` mit Spread (`{ ...garden, beds: [], plantings: [], sowings: [], settings: undefined }` bzw. `ownPlants: [], overrides: {}`), `noContent()`. Mock-Assistent: Zweig `'account' in raw` mit `parseJson(request, AssistantAccountRequestSchema)`, Antwort `{ memories: store.forget(id), events: 0, quotaDays: store.clearAssistantQuota(id) }`.
- [ ] **Step 4: Run** Step-2-Befehl → PASS; `pnpm --filter web typecheck lint` → PASS.
- [ ] **Step 5: Commit** `feat(web): delete account data and the Cognito user (T-84)`

### Task 5: Profilkarte, Dialog, Hinweis auf der Anmeldeseite, Playwright

**Files:**
- Create: `apps/web/src/components/profile/DeleteAccountCard.tsx`
- Modify: `apps/web/src/routes/ProfilePage.tsx` (letzte Karte, nur mit `user`)
- Modify: `apps/web/src/routes/auth/search.ts` (+ Test), `apps/web/src/routes/auth/SignInPage.tsx`
- Modify: `apps/web/src/locales/{de,en}/profile.ts`, `apps/web/src/locales/{de,en}/auth.ts`
- Create: `e2e/tests/account.spec.ts`; Modify: `e2e/tests/pages.ts`; Screenshot-Baselines
- Modify: `docs/architecture/frontend.md`, `CLAUDE.md`

**Interfaces:**
- Consumes: `useDeleteAccount()` aus Task 4.
- Produces: `hinweis: 'geloescht'` in `SignInSearch`, Text `auth:signIn.accountDeleted`.

Texte (de / en):
- Karte: Titel „Konto löschen“ / „Delete account“; Beschreibung „Löscht dein Konto mit allen Beeten, Anzucht-Chargen, eigenen Sorten, Einstellungen und allem, was sich der Beet-Assistent gemerkt hat. Das lässt sich nicht rückgängig machen.“ / „Deletes your account with all beds, seedlings, own varieties, settings and everything the bed assistant remembers. This cannot be undone.“; Knopf „Konto löschen…“ / „Delete account…“.
- Dialog: Titel „Konto endgültig löschen?“ / „Delete your account for good?“; Text wie Karte plus „Sorten, die in den gemeinsamen Katalog übernommen wurden, bleiben dort, ohne Hinweis auf dich.“ / „Varieties accepted into the shared catalogue stay there, without any reference to you.“; Feld „Gib zur Bestätigung deine E-Mail-Adresse ein“ / „Enter your email address to confirm“; Knopf „Endgültig löschen“ / „Delete for good“, während des Löschens „Wird gelöscht…“ / „Deleting…“.
- Anmeldeseite: „Dein Konto und deine Daten sind gelöscht.“ / „Your account and your data have been deleted.“

- [ ] **Step 1: Write failing tests**
  - `search.test.ts`: `parseSignInSearch({ hinweis: 'geloescht' }).hinweis === 'geloescht'`.
  - `e2e/tests/account.spec.ts`:
    - `test('deletes the account and its data after confirmation')` (Desktop und mobil, alle Projekte): `signInAs(page, 'user')`, `seedGarden` mit einem Beet; `/profil`, „Konto löschen…“; „Endgültig löschen“ disabled; falsche Adresse → disabled; `  TEST@example.com ` → enabled; klicken → URL `/anmelden`, Text „Dein Konto und deine Daten sind gelöscht.“; Anmelden mit `test@example.com`/`Gemuese1!` zeigt die Fehlermeldung falscher Daten; im `localStorage` (`hochbeet-mock-api`) hat `test@example.com` keine Beete mehr.
    - `test('deletes what the assistant remembers for enabled accounts')`: `signInAs(page, 'admin')`, `seedAssistantMemories()`, löschen → in `hochbeet-mock-assistant-memory` ist die Liste des Admins leer.
    - `test('keeps the account when a step fails and lets the user try again')`: `page.route('**/api/garden/account', …)` antwortet einmal 500; Fehlermeldung im Dialog, Konto noch angemeldet (`/profil` erreichbar), zweiter Klick löscht.
    - `test('shows the card in English')` mit `test.use({ language: 'en' })`: Dialog-Titel englisch.
  - `pages.ts`: `{ id: 'profil-konto-loeschen', path: '/profil', heading: 'Profil', access: 'user', setup: openDeleteAccountDialog }` und dieselbe mit `language: 'en'` (`en-profil-konto-loeschen`, heading „Profile“).
- [ ] **Step 2: Run** `pnpm --filter web exec vitest run src/routes/auth` und `pnpm --filter e2e test --project=desktop-chrome account.spec.ts` (lokale Config mit `executablePath: '/opt/pw-browsers/chromium'`) → FAIL.
- [ ] **Step 3: Implement** `DeleteAccountCard` nach dem Muster von `AssistantMemoryCard` (Dialog `role="alertdialog"`, `FormMessage tone="error"`, roter Knopf); Vergleich `input.trim().toLowerCase() === user.email.toLowerCase()`; während `isPending` `onOpenChange` ignorieren und Abbrechen deaktivieren; Fehler über `apiErrorMessage()` bzw. `authErrorMessage()` für `AuthFailure`; nach Erfolg `navigate({ to: '/anmelden', search: { hinweis: 'geloescht' } })`. Hinweis in `SignInPage` über `notices`.
- [ ] **Step 4: Run** Step-2-Befehle → PASS; danach alle drei Projekte für `account.spec.ts`, `a11y.spec.ts`, `legal.spec.ts`; `dockerd` starten und `pnpm --filter e2e test:docker --update-snapshots=changed`, Diff der Bilder ansehen (nur Profil-Seiten dürfen sich ändern).
- [ ] **Step 5: Doku** `frontend.md` (Karte, Ablauf, Hinweis), `CLAUDE.md` eine Zeile: Konto löschen über `DeleteAccountCard` mit `useDeleteAccount()` aus `src/lib/account.ts` (erst Daten, zuletzt Cognito), neue datenhaltende Services brauchen einen `DELETE /api/<service>/account` und einen Schritt dort.
- [ ] **Step 6: Commit** `feat(web): delete the account from the profile (T-84)`

### Task 6: Datenschutzerklärung

**Files:**
- Modify: `apps/web/src/locales/{de,en}/legal.ts` (`privacy.sections.deletion`)
- Modify: `apps/web/src/lib/legal.ts` (`PRIVACY_UPDATED` falls PR-Datum ≠ 2026-12-06)
- Modify: `e2e/tests/legal.spec.ts`

Neuer Abschnitt `deletion` (ein Absatz, de):
„Konto und Gartendaten bleiben gespeichert, solange du dein Konto hast. Im Profil kannst du dein Konto jederzeit löschen; die App löscht dann sofort dein Konto, deine Gartendaten, eigenen Sorten und alles, was sich der Beet-Assistent gemerkt hat. Sorten, die in den gemeinsamen Katalog übernommen wurden, bleiben dort ohne Hinweis auf dich. Aus den Sicherungen der Datenbank verschwinden die Daten nach höchstens 35 Tagen, aus den Protokollen nach den oben genannten Fristen.“
en entsprechend („…you can delete your account in your profile at any time; the app then immediately deletes your account, your garden data, own varieties and everything the bed assistant remembers. Varieties accepted into the shared catalogue stay there without any reference to you. The data disappears from the database backups after 35 days at most, and from the logs after the periods stated above.“).

- [ ] **Step 1: Write the failing test** in `legal.spec.ts` (`privacy policy says what becomes public and what is logged` erweitern oder neuer Test `privacy policy explains deleting the account in the profile`): enthält „Im Profil kannst du dein Konto jederzeit löschen“ und „35 Tagen“.
- [ ] **Step 2: Run** `pnpm --filter e2e test --project=desktop-chrome legal.spec.ts` → FAIL.
- [ ] **Step 3: Implement** Texte in beiden Sprachen.
- [ ] **Step 4: Run** → PASS; `pnpm --filter web test` (Absatz-/Tag-Test) → PASS; Screenshots der Datenschutzseiten über `test:docker --update-snapshots=changed`.
- [ ] **Step 5: Commit** `docs(legal): describe account deletion in the profile (T-84)`

### Task 7: Gesamtprüfung

- [ ] `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm test` (dockerd läuft), `pnpm synth` → grün.
- [ ] `pnpm --filter e2e test:docker` → grün.
