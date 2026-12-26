# Hochbeet-Planer – Hinweise für Claude Code

Web-App zum Planen von Hochbeeten mit Warnungen zu Pflanzabstand, Nachbarschaft, Starkzehrern und Fruchtfolge.
TypeScript-Monorepo: React-Frontend, serverless AWS-Backend, CDK; dazu ein Python-Agent (Beet-Assistent auf Bedrock AgentCore).

## Referenzen

- `docs/architecture.md` – Überblick über Architektur, Bausteine und Grundregeln; Details je Thema in `docs/architecture/` (`domain.md`, `rules.md`, `catalog.md`, `garden.md`, `backend.md`, `assistant.md`, `frontend.md`, `infrastructure.md`, `testing.md`). **Verbindlich.**
- `README.md` – Einstieg ins Repo: Funktionen, Stack, Loslegen, wichtigste Befehle.
- `docs/startkatalog.md` – 56 Sorten mit Abständen, Familie, Bedarf, Standzeit und Nachbarn; Quelle für `packages/catalog-seed`.
- GitHub-Issues – alle Aufgaben. Label `task` = umsetzbarer Task (T-01 …), Label `epic` = User Story mit Task-Liste.

## Arbeitsweise

1. Arbeite immer genau ein Issue ab. Lies es zuerst vollständig, inklusive „Abhängig von“.
   In Cloud-Sessions die eingebauten GitHub-Tools oder REST nutzen: `gh api repos/{owner}/{repo}/issues/{N}`.
   `gh issue view` und andere GraphQL-Befehle können dort blockiert sein.
2. Prüfe, ob alle Abhängigkeiten geschlossen sind. Wenn nicht: melden statt anfangen.
3. Plane kurz, implementiere dann mit Tests.
4. Branch: `t-<nr>-<kurzname>`, z. B. `t-12-starkzehrer`.
   PR-Titel: `T-12: Regel Starkzehrer`. PR-Beschreibung enthält `Closes #<issue>` und die abgehakten Akzeptanzkriterien.
5. Weicht die Umsetzung von der Architektur ab, aktualisiere das passende Dokument (`docs/architecture.md` oder `docs/architecture/*.md`) im selben PR und begründe es in der PR-Beschreibung.
6. Ist etwas fachlich unklar, frag nach, statt zu raten.

## Definition of Done

- `pnpm lint`, `pnpm typecheck` und `pnpm test` laufen grün.
- Neue Logik ist durch Tests abgedeckt, UI-Änderungen durch mindestens einen Playwright-Test.
- Infrastruktur: `cdk synth` ohne `cdk-nag`-Fehler, CDK-Assertion-Tests für neue Ressourcen.
- Alle Akzeptanzkriterien des Issues sind erfüllt.
- Diese Datei ist aktualisiert, falls sich Befehle oder Konventionen geändert haben.

## Befehle

Node 22, pnpm 10 (über `packageManager` in `package.json`), für den Agenten uv (Python 3.13 aus `.python-version`). Alle Root-Befehle laufen über Turborepo.

```bash
pnpm install
pnpm build                       # Builds (aktuell nur apps/web via Vite)
pnpm lint                        # ESLint (Flat Config aus packages/eslint-config)
pnpm typecheck                   # tsc --noEmit je Paket
pnpm test                        # Unit- und Integrationstests (Vitest), ohne e2e; Service-Integrationstests brauchen Docker
pnpm synth                       # cdk synth inkl. cdk-nag über Turborepo; baut apps/web vorher (läuft auch in der CI)
pnpm format                      # Prettier schreiben; pnpm format:check prüft nur
pnpm exec vitest                 # Alle Vitest-Projekte in einem Prozess (Watch-Modus)
pnpm --filter web dev            # Frontend lokal
pnpm --filter e2e test:docker    # Playwright im offiziellen Image wie in der CI (Docker; in Cloud-Sessions vorher dockerd starten)
pnpm --filter e2e test:docker --update-snapshots=changed   # Screenshot-Baselines neu erzeugen (Diff vorher ansehen)
pnpm --filter e2e test           # Playwright direkt; schneller, aber Screenshots weichen außerhalb des Images leicht ab
pnpm --filter e2e screenshots    # Ganzseiten-Screenshots aller Seiten nach e2e/screenshots-out/
pnpm --filter e2e icons          # App-Icons (favicon.ico, apple-touch-icon.png) aus apps/web/public/favicon.svg neu rendern (T-79)
pnpm --filter e2e og-image       # Linkvorschau apps/web/public/og-image.png (1200 × 630) aus einem Beet im Editor neu rendern (T-82)
pnpm --filter e2e lighthouse     # Lighthouse mobil gegen den Produktions-Build (vite preview), Schwelle 90; Berichte in e2e/lighthouse-out/
SMOKE_BASE_URL=https://… pnpm --filter e2e smoke   # Smoke-Tests gegen eine deployte Stage; mit SMOKE_USER_EMAIL/-PASSWORD auch angemeldet
pnpm --filter infra cdk synth    # CDK-CLI direkt, z. B. auch `cdk diff` oder `cdk ls`
(cd agents/bed-assistant && uv sync)   # Python-Umgebung des Agenten; pnpm lint/typecheck/test/build rufen ruff, mypy, pytest und scripts/build.sh über uv auf
pnpm --filter @hochbeet/bed-assistant format   # ruff format für den Agenten (Prettier kennt kein Python)
pnpm --filter @hochbeet/contracts schemas      # JSON Schemas für den Agenten neu exportieren (nach Änderungen an SuggestionListSchema)
(cd agents/bed-assistant && PYTHONPATH=src uv run python -m evaluation --models haiku,nova-lite)   # Modellvergleich gegen prod; braucht AWS-Rolle und Smoke-User, sonst Workflow „Assistant evaluation“ (nur von Hand)
(cd agents/bed-assistant && PYTHONPATH=src uv run python -m evaluation.guardrail <id> <version>)   # Guardrail-Regression per ApplyGuardrail (T-81): Gartenfragen durch, Themenfremdes blockiert; braucht AWS-Rolle, nur von Hand
```

Paketnamen für `--filter`: `web`, `infra`, `e2e`, `@hochbeet/<paket>` für `packages/*`,
`@hochbeet/catalog-service` und `@hochbeet/garden-service` (gemeinsamer Service-Code in `@hochbeet/service-kit`), `@hochbeet/bed-assistant` für den Agenten in `agents/bed-assistant`, `@hochbeet/assistant-tools` für die Gateway-Tools in `services/assistant-tools`.
Interne Pakete exportieren ihren TypeScript-Quelltext direkt (`exports` → `src/index.ts`) und brauchen keinen eigenen Build.
Deployment: `deploy.yml` deployt jeden grünen `main`-Commit per OIDC nach `prod` und führt danach die Smoke-Tests aus;
einmalige Einrichtung und Fehlersuche in `docs/deployment.md`.
Die CI (`.github/workflows/ci.yml`) führt bei jedem PR und auf `main` format:check, lint, typecheck, test (`--concurrency=2`, sonst laufen Tests auf dem Runner in den 5-s-Timeout), build und synth aus, dazu Playwright je Projekt als parallele Matrix (Job `e2e`) und Lighthouse (Job `lighthouse`);
der Turborepo-Cache liegt in `.turbo` und wird per `actions/cache` geteilt. `lint`, `typecheck` und `test` hängen in `turbo.json` am Transit-Knoten `transit` (T-77), damit eine Änderung in einem internen Paket den Cache der abhängigen Pakete ungültig macht; neue Tasks, die Quelltext anderer Pakete lesen, bekommen ebenfalls `"dependsOn": ["transit"]`. Kein Script darf `transit` heißen.
Frontend (`apps/web`): Routen code-basiert in `src/router.tsx` (deutsche Pfade `/beete`, `/anzucht`, `/katalog`, `/profil`, `/admin`),
Seiten in `src/routes/`, shadcn/ui-Komponenten in `src/components/ui/` (Konfiguration `components.json`), Import-Alias `@/` → `src/`.
Farbschema über `useTheme()` aus `src/lib/theme.ts`; Wochenlabels über `formatWeek(date, language)` aus `@hochbeet/garden-rules` (ebenso `weekHint()`/`windowText()` mit der Sprache, Befunde über `locale` an `evaluateBed()`/`evaluateSowings()`).
Texte über i18next: UI-Texte nur über `t()` (`useTranslation('<bereich>')` aus react-i18next, außerhalb von Komponenten `i18n.t()` aus `src/lib/i18n.ts`), neue Texte immer in beiden Sprachen in `src/locales/{de,en}/<bereich>.ts` (Englisch ist en-GB und hat den Typ der deutschen Datei); Sprache über `useLanguage()`, Datums-Locale über `useDateLocale()` aus `src/lib/i18n.ts`; reine Funktionen mit Texten bekommen die Sprache als Parameter (`language: Language`, intern `i18n.getFixedT(language, '<bereich>')`); Codes wie Kategorie oder Phase haben keine Label-Tabellen, ihre Texte stehen unter dem Code als Schlüssel (``t(`catalog:feeder.${feeder}`)``). Feste Texte in JSX meldet `pnpm lint` (`i18next/no-literal-string` aus `@hochbeet/eslint-config/i18n`, außer in Tests und `src/routes/dev`); die Regel sieht JSX nur in Komponenten, die als `function` geschrieben sind, und keine Attribute wie `aria-label`.
Anmeldung über `useAuth()` aus `src/lib/auth/context.ts` (im Gastmodus `guest: true` ohne `user`, Daten über die lokale API im Browser); API-Aufrufe nur über `createApiClient()` aus `src/lib/api.ts` (sendet das ID-Token). Seiten, die ein Konto brauchen, bekommen im Router `beforeLoad: accountOnly` und in `nav-items.ts` `accountOnly`. Die Seitenleiste in `AppShell` lässt sich auf dem Desktop zur Icon-Leiste einklappen (T-80, `useSidebarCollapsed()` aus `src/lib/sidebar.ts`, pro Gerät im `localStorage`); neue Einträge brauchen dort ein Icon und behalten ihren Namen als `sr-only`-Text und `title`.
Dev-Server und Playwright nutzen Mock-Auth (`apps/web/config.dev.json`): `test@example.com` bzw. `admin@example.com`, Passwort `Gemuese1!`, Code `123456`.
Auch die API ist dort gemockt (`"apiMode": "mock"`): `apps/web/src/mocks/` nutzt pro Testuser die lokale API aus `src/lib/local-api/` (Garden-Service und User-Teil des Catalog-Service im Browser, auch Grundlage des Gastmodus) plus eigene Routen für Veröffentlichung und Admin. Neue Endpunkte des Garden-Service oder für eigene Sorten in `src/lib/local-api/routes.ts` ergänzen, übergreifende bzw. Admin-Endpunkte in `src/mocks/handlers.ts`; gespeicherte Formen des Gastspeichers nur mit neuer Version und Migrationsschritt in `src/lib/local-api/store.ts` ändern (die Version steht auch als `GUEST_STORAGE_VERSION` in `e2e/tests/garden.ts`).
Daten im Frontend über `useApi()` und die Query-Hooks in `src/lib/garden.ts`; Antworten als Stream (Assistent) über `useApiStream()`.
Beet-Assistent im Editor: `AssistantChat` und `SuggestionList` (`src/components/editor/`), auf dem Desktop als schwebendes Panel über dem Arbeitsbereich (T-78; der abgedeckte Rand steht als `coverRight` im Editor-Store, `fit()` lässt ihn frei; der Editor ist über `staticData.wide` der Route breiter als die übrigen Seiten), Antworten als einfaches Markdown über `Markdown`/`MarkdownInline` (`src/components/Markdown.tsx`, Parser `src/lib/markdown.ts`, nie als HTML), Vorschläge im Beet über `src/lib/editor/suggestions.ts`, mit der Logik in `src/lib/assistant.ts` (`canUseAssistant()`, `askAssistant()`, SSE-Parser); im Mock beantwortet `src/mocks/assistant.ts` Fragen mit einer festen, gestreamten Antwort (auf Englisch bei `language: 'en'`), Playwright-Helfer in `e2e/tests/assistant-helpers.ts`. Die App schickt ihre Sprache als `language` im Request (nicht als Header); der Agent antwortet in ihr, seine eigenen Meldungen stehen in `agents/bed-assistant/src/bed_assistant/messages.py`, und die Tools bekommen sie über `Accept-Language` des MCP-Clients, das der Interceptor als Argument `__language` setzt (Texte der Tools in `services/assistant-tools/src/messages.ts`). Ebenso schickt die App ihre Ansicht als `view` (T-76): In der einfachen Ansicht nimmt der Agent den Prompt `system_prompt(language, 'SIMPLE')` ohne Fruchtfolge, Termine und Anzucht, der Chat hat kein `list_sowings` (`CHAT_TOOLS`), `evaluate_bed` bekommt `view` (gesetzt vom Hook `ViewArgument`, nur räumliche Regeln einer Woche), und Vorschläge starten diese Woche. In prod erreicht die App die Runtime über CloudFront unter `/api/assistant/invocations`.
Gedächtnis des Assistenten: Session-ID pro Unterhaltung („Neue Unterhaltung“ im Chat), Vorlieben im Profil über `AssistantMemoryCard` (`src/components/profile/`) mit den Hooks aus `src/lib/assistant-memory.ts` (Body `{ memory: 'list' | 'forget' }` an denselben Pfad); der Mock merkt sich Sätze, die mit „Ich“ beginnen, Playwright sät Vorlieben mit `seedAssistantMemories()`.
Übernahme der Gastdaten nach der Anmeldung: `GuestImportDialog` mit der Logik in `src/lib/guest-import.ts` (erst `POST /api/catalog/import`, dann `POST /api/garden/import`, idempotent per `importId`).
Katalog unter `/katalog`, `/katalog/$plantId`, `/katalog/neu` und `/katalog/$plantId/bearbeiten`: Filter, Labels und Anpassungs-Diff (`overrideFor`, `changedFields` gegen `plant.global`) in `src/lib/catalog.ts`, Formular eigener Sorten in `src/lib/plant-form.ts`, Aussaat & Anzucht (`frostSensitive`, `sowing` mit Fenstern in ISO-KW) über `SowingFields` mit `src/lib/sowing-form.ts` und Texten aus `src/lib/sowing.ts`; Aussaatkalender der Detailseite über `SowingCalendar` mit der Berechnung in `src/lib/sowing-calendar.ts`.
Anzucht-Chargen (`SowingBatch`, eine Sorte je Aussaatwoche) liegen im Garden-Service unter `/api/garden/sowings` (auch in der lokalen API, Gastspeicher ab Version 3); Pflanzungen verweisen über `sowingId` (nur bei `TRANSPLANT`) auf sie, Stückzahlen immer über `plantCount()`/`plannedCount()` aus `@hochbeet/garden-rules`. Im Frontend `useSowings()`/`useSaveSowing()`/`useDeleteSowing()` aus `src/lib/garden.ts`; Seite Anzucht unter `/anzucht` (`SowingsPage`, `src/components/sowings/`) mit Phasen, Bestand, Filter und Vorbelegung des Auspflanzens in `src/lib/sowings.ts`.
Anzuchtplan aus den Beeten (`SowingPlanDialog`, auf `/anzucht` und in der Beetübersicht): `buildSowingPlan()`/`saveSowingPlan()` in `src/lib/sowing-plan.ts`, Pflanzungen aller Beete über `useAllPlantings()`.
Aufgaben der Woche (`WeeklyTasksCard`, oben auf `/anzucht` und kompakt in der Beetübersicht): `weeklyTasks()`/`taskDone()` in `src/lib/weekly-tasks.ts`, nie gespeichert; der Editor öffnet über `?woche=<Montag>` auf einer Woche (`parseBedEditorSearch()` in `src/lib/editor/search.ts`).
Garten-Einstellungen (letzter Frost als `MM-DD`) über `useGardenSettings()`/`useSaveGardenSettings()` aus `src/lib/garden.ts` (`GET`/`PUT /api/garden/settings`, ein `PUT` ohne `view` behält die Ansicht), im Profil über `GardenSettingsCard`; das Datum eines Jahres liefert `lastFrostDate()` aus `@hochbeet/garden-rules`.
Ansicht (Epic #161): `view: 'SIMPLE' | 'EXPERT'` in den Garten-Einstellungen (Standard einfach), im Frontend nur über `useView()` aus `src/lib/view.ts` (optimistisch), Umschalter `ViewSwitch`/`ViewOptions` aus `src/components/ViewChoice.tsx` (Profilkarte `ViewCard`, Editor-Kopf, auf dem Telefon im Menü „Mehr“); Navigationspunkte nur für die Expertenansicht mit `expertOnly` in `nav-items.ts`. Im Editor schaltet die einfache Ansicht (T-75) Zeitachse, Geister, Daten, Herkunft, Anzucht und „Erde erneuert“ ab: neue Pflanzungen über `simplePlanting()`, Entfernen über `simpleRemoval()` (`src/lib/editor/simple.ts`), Warnungen mit `scope: 'SIMPLE'` (`seasonFindings()`, `showSuggestions()`), Komponenten (`PlantingDetails`, `FindingsList`) mit Prop `simple`; die Expertenansicht bleibt dabei unverändert. Bestandsuser hat die einmalige Custom Resource `Custom::GardenViewMigration` (`services/garden/src/migration/`, `VIEW_MIGRATION_VERSION` nie erhöhen) auf `EXPERT` gesetzt.
Datenschutzerklärung und Impressum (T-83) unter `/datenschutz` und `/impressum` (`src/routes/legal/`, eigenes `LegalLayout`, für alle erreichbar), Texte im Namespace `legal` mit Tags für Links (`splitTags()`), Betreiberdaten und Stand (`PRIVACY_UPDATED`) in `src/lib/legal.ts`, Links über `LegalLinks` (`src/components/layout/`). Ändert sich, welche Daten die App verarbeitet, wo oder wie lange (neue Dienste, Logs, Aufbewahrung, Browser-Speicher), die Datenschutzerklärung in beiden Sprachen im selben PR anpassen und `PRIVACY_UPDATED` setzen; IP-Adressen nicht protokollieren.
Konto löschen (T-84) im Profil über `DeleteAccountCard` mit `useDeleteAccount()` aus `src/lib/account.ts`: erst `DELETE /api/<service>/account` je Service und der Assistent (`{ account: 'delete' }`), zuletzt Cognito über `deleteAccount()` aus `useAuth()`; ein neuer Service mit User-Daten braucht einen solchen idempotenten Endpunkt und einen Schritt in `deleteAccountData()`. Fehler der Mock-API in Playwright über `MOCK_FAILURES_KEY` (`src/mocks/store.ts`), weil `page.route()` die Mock-API im Browser nicht sieht.
Admin-Bereich unter `/admin` (`src/routes/admin/`, `AdminLayout` zeigt Nicht-Admins eine 403-Seite); Ähnlichkeit und Korrekturen in `src/lib/admin.ts`, Sortenformular für alle Fälle in `src/components/catalog/PlantFormFields.tsx`.
Beet-Editor unter `/beete/$bedId`: SVG in cm über einen `viewBox`, Viewport-Mathematik in `src/lib/editor/`, Zustand-Store je Beet; jede Pflanzung hat `data-testid="planting-<id>"` plus `data-x`/`data-y`/`data-length-cm`;
Platzierlogik rein in `src/lib/editor/placement.ts`, Drag & Drop mit `@dnd-kit/core` nur in `BedEditorPage`.
Die gewählte Woche steht als `week` (Montag) im Editor-Store; Zeitachse und Geister in `src/lib/editor/timeline.ts`.
Neue Pflanzungen (Palette und Vorschläge) bekommen `origin` über `defaultOrigin()` und das Ende über `plannedEnd()` aus `@hochbeet/garden-rules` (Direktsaat mit `directSowExtraWeeks`); umgeschaltet wird im Panel über `withOrigin()` (`src/lib/editor/details.ts`).
Warnungen im Editor: Saison, Status je Pflanzung und Liste über `src/lib/editor/warnings.ts` (mit dem letzten Frost des Users für die Frostregel und den Chargen für die Anzucht-Regeln, `evaluateBed(…, { lastFrost, sowings })`); Pflanzungen tragen `data-status` (`warning`/`hint`/`positive`).
Erneuerungen der Erde (Saisongrenzen) pflegt der Beet-Dialog über `src/lib/soil-renewals.ts`.
Änderungen an Pflanzungen im Editor laufen über `commit({ before, after })` in `BedEditorPage`, damit sie in der Undo-Historie (`src/lib/editor/history.ts`) landen; mehrere Änderungen einer Aktion als Liste an `commit()` sind ein Undo-Schritt.
Auspflanzen aus der Anzucht im Editor: Chargen in der Palette über `availableSowings()` (`src/lib/sowings.ts`), Mengenabfrage `PlantOutDialog`, neue Pflanzungen über `sowingPlantings()`/`rowLengthFor()`/`singlePositions()` in `src/lib/editor/placement.ts`; Herkunft im Panel mit `withSowing()` aus `src/lib/editor/details.ts`.
Unter `md` ersetzen Bottom-Sheets (`src/components/ui/sheet.tsx`) die Seitenleisten des Editors; Touch-Gesten in Playwright über `touchDrag()` in `e2e/tests/mobile.spec.ts` (CDP mit Zeitstempeln).
Playwright läuft auf Deutsch; englische Tests mit `test.use({ language: 'en' })` (Fixture-Option in `e2e/tests/fixtures.ts`, `null` folgt der Browsersprache `locale`). In Playwright-Tests mit `signInAs(page, 'user' | 'admin' | 'guest')` aus `e2e/tests/fixtures.ts` angemeldet (bzw. im Gastmodus) starten (nutzt den `storageState`, den das Projekt `setup` per Anmeldung in `e2e/.auth/` ablegt), Beete, Pflanzungen, eigene Sorten und Anzucht-Chargen (`sowings`, Builder `sowing()`) mit `seedGarden()` aus `e2e/tests/garden.ts` vorbelegen (Gäste mit `seedGuestGarden()`, passend zum `access` mit `seedFor()`) (auch für mehrere User, z. B. eine Anfrage eines anderen Users); `signInAs()`, `seedGarden()` und `seedGuestGarden()` belegen die Expertenansicht vor (`SEED_VIEW`), die einfache mit `view: 'SIMPLE'` im Garden bzw. ein neuer User mit `signInAs(page, 'user', { view: null })`, ein neuer Gast ohne `seedGuestGarden()`; Seiten in `e2e/tests/pages.ts` haben ein `access`-Feld.
Neue Seiten in `e2e/tests/pages.ts` eintragen (mit `access`, übersetzte Seiten zusätzlich als Eintrag mit `language: 'en'`, bei Seiten, die Daten brauchen, mit `seed`, für Zustände wie ein offenes Panel mit `setup`): Tests, axe-Prüfung (`a11y.spec.ts`, WCAG 2.1 AA) und PR-Screenshots nutzen diese Liste.
Oberfläche schlicht halten (Abschnitt „Schlichte Oberfläche“ in `docs/architecture/frontend.md`): keine Untertitel unter Seitentiteln, keine „·“-Verkettungen, keine verschachtelten Rahmen, Badges nur für Ausnahmen.
Ladezustände mit `Skeleton`/`SkeletonList` aus `src/components/ui/skeleton.tsx`, Fehlermeldungen von API-Aufrufen immer über `apiErrorMessage()`.
Der Workflow `screenshots.yml` kommentiert in jedem PR mit Frontend-Änderungen Desktop- und Mobil-Screenshots der geänderten Seiten
(Vergleich mit `main`); die Bilder liegen im Branch `screenshots`, der nie gemergt wird.
Screenshots (Tests und PR-Kommentar) laden `e2e/screenshot.css`: Fest positionierte Leisten tragen `data-screenshot`, damit sie in Ganzseiten-Aufnahmen an den Seitenrändern bleiben.
Screenshot-Baselines entstehen nur mit `test:docker` (Image `mcr.microsoft.com/playwright:v<Version>-noble`, auch im CI-Job; Version mit `@playwright/test` synchron halten).
Playwright-Projekte: `desktop-chrome`, `iphone` (iPhone-Viewport mit Chromium), `pixel`; die Uhr ist in `e2e/tests/fixtures.ts` auf den 7. Oktober 2026 fixiert.
TypeScript bleibt vorerst auf 6.0, weil typescript-eslint TypeScript 7 noch nicht unterstützt.
Vor Änderungen an `turbo.json` oder Turborepo-Befehlen die zur installierten Version passende Doku in `node_modules/turbo/docs/` lesen.

## Konventionen

- TypeScript strict, kein `any`. Zod-Schemas in `packages/contracts` sind die einzige Quelle für API-Typen.
- `packages/garden-rules` ist reines TypeScript ohne AWS- oder React-Abhängigkeiten; Typen kommen aus `packages/contracts` (`import type`).
- Neue Regeln in `packages/garden-rules/src/rules/` als `(ctx: RuleContext) => Finding[]` und in `BED_RULES` in `src/engine.ts` eintragen, mit ihren Regelcodes (`ids`) und `timeDependent` (braucht die Regel mehr als die Pflanzungen einer Woche, fehlt sie in der einfachen Ansicht); Testdaten mit den Buildern aus `src/test-utils.ts`. Jede Regel liefert `params` und ihren Text über `ctx.texts` (Sortennamen über `ctx.plantName`, Familien über `ctx.familyName`); neue Regelcodes in `RULE_IDS`/`SOWING_RULE_IDS` (`src/findings.ts`) mit Parametern in `FindingParams` und Texten in beiden Sprachen (`src/messages/{de,en}.ts`), getestet in beiden Sprachen. Ohne `locale` bleiben die Texte deutsch (Services, Assistent-Tools). Einstiegspunkte für App und Services sind nur `evaluateBed()` (Beet, optional mit `sowings` für die Anzucht-Regeln; `scope: 'SIMPLE'` mit `week` für die einfache Ansicht, nur räumliche Regeln) und `evaluateSowings()` (Befunde an Anzucht-Chargen für die Anzucht-Seite). Der Performance-Test (200 Pflanzungen < 50 ms, auch mit beiden Werten von `scope`) muss grün bleiben.
- `packages/catalog-seed`: Sorten in `src/data.ts` mit fester ULID, die nie geändert wird (Snapshot `report/ids.txt`), und englischem Namen und englischer Familie (`translations.en`, Pflicht); Kurzformen der Nachbarlisten löst `resolveSeed()` auf. Ändert sich der Widerspruchsreport, mit `pnpm --filter @hochbeet/catalog-seed test -u` neu schreiben. Beim Deploy spielt `Custom::CatalogSeed` geänderte Sorten automatisch ein (Handler in `services/catalog/src/seed/`).
- `packages/plant-icons`: ein Icon pro Sorte in `src/icons/*.ts` (48 × 48, flach, höchstens drei Farben); neue Sorten brauchen ein Icon, sonst schlägt der Test fehl. In der App `<PlantIcon plant={…} />` aus `@hochbeet/plant-icons/react`; Galerie unter `/dev/icons`.
- `packages/contracts`: Grundtypen in `primitives.ts`, Domäne in `domain.ts`, Requests/Responses je Service in `api/`. Typen immer per `z.infer` aus den Schemas ableiten, nie doppelt schreiben.
- Längen immer in cm, Positionen auf dem 5-cm-Raster. Daten als ISO-Strings, Wochen nach ISO-8601, Rechnen mit date-fns (Locale `de`).
- Die `userId` kommt im Backend ausschließlich aus dem `sub`-Claim des JWT.
- Routen ohne Anmeldung nur unter `/api/<service>/public/` und nur lesend ohne User-Daten: in der App ist der Pfad über `PUBLIC_PREFIX` frei, in der HTTP API braucht jede Route einen Eintrag in `publicGetPaths` (`ServiceApiStack`), gecacht über `FrontendStack.addPublicApiBehavior()`.
- Services: Hono-Lambdalith je Service, Routen unter `/api/<service>`, gebaut mit `createServiceApp()` und `parseBody()` aus `@hochbeet/service-kit` (User aus den Claims des JWT-Authorizers, Logging, Fehler in der Sprache aus `Accept-Language`). Infra je Service: `ServiceApiStack` in `infra/lib/shared/` plus eigener Stateful-Stack. Integrationstests (`*.integration.test.ts`) laufen gegen DynamoDB Local via Testcontainers; in Cloud-Sessions vorher `dockerd` starten.
- Warnungen werden nie gespeichert und blockieren nie das Speichern.
- UI-Texte auf Deutsch und Englisch (Deutsch ist Standard und Quelle), im Frontend nur über `t()`; eigene Meldungen der Contract-Schemas als Schlüssel (`messageKey()`) mit Texten in beiden Sprachen in `packages/contracts/src/messages/{de,en}.ts`, Fehler der Services und der lokalen API nur als Schlüssel (`new NotFoundError('bedNotFound')`, `error('bedNotFound', 404)`), Text in der Sprache aus `Accept-Language` (Standard Deutsch); im Frontend `withContractMessages(zodResolver(…), language)` bzw. `localizeMessage()`. URLs bleiben deutsch. Sortennamen und Familien nur über `plantName()`/`familyName()` anzeigen (aus `@hochbeet/contracts`, im Frontend auch `usePlantNames()`, `byPlantName()` und `matchesPlantName()` aus `src/lib/plant-names.ts`); Übersetzungen (`translations`) haben nur globale Sorten, verglichen und gespeichert werden immer `name`/`family`. Code, Bezeichner, Kommentare und Commits auf Englisch (Conventional Commits), die Doku auf Deutsch.
- Region `eu-central-1`, Stage-Konfiguration in `infra/lib/config/stages.ts` (zunächst nur `prod`).
- Werte zwischen Stacks über SSM-Parameter; Namen nur in `infra/lib/config/ssm.ts` definieren.
- Beet-Assistent (`agents/bed-assistant`): Python 3.13 mit Strands Agents, ruff, mypy strict, pytest; Requests spiegeln `AssistantRequestSchema` aus `packages/contracts` (Grenzen reicht Infra als Umgebungsvariablen durch). Deployt als Code-Zip (`dist/` aus `scripts/build.sh`, Wheels für Linux ARM64) auf die AgentCore Runtime in `infra/lib/assistant/`; die Runtime-Rolle bekommt nur `bedrock:InvokeModel*` auf das konfigurierte Modell, nie Marketplace-Rechte. Kostengrenzen (Tageskontingent, `maxTokens`, `maxToolCalls`, `suggestionRounds`, `historyMessages`, Gruppen, Budget) nie lockern, ohne den User zu fragen.
- Guardrail des Assistenten (T-63): `AssistantGuardrail` in `infra/lib/assistant/guardrail.ts` (Inhaltsfilter mit Prompt-Angriff, verbotene Themen, Stufe Standard über das Guardrail-Profil aus der Stage-Konfiguration), Meldungen `ASSISTANT_BLOCKED_MESSAGES` aus `packages/contracts` je Sprache (der Guardrail selbst kennt nur die deutschen, der Agent ersetzt sie); der Agent bekommt `GUARDRAIL_ID`/`GUARDRAIL_VERSION` und prüft im Chat nur die letzte Frage und die Antwort (die User-Nachricht ist genau die Frage; Beet-ID und Vorlieben stehen im Systemprompt, T-81), bei Vorschlägen den Wunsch vorab per `ApplyGuardrail`. Filter, Stärken und Themen nie lockern oder entfernen und nicht auf die ganze Unterhaltung ausweiten (Kosten), ohne den User zu fragen; nach Änderungen an den Themen die Regression `evaluation.guardrail` gegen die neue Version laufen lassen. Im Mock blockiert das Wort „Fußball“ (`MOCK_BLOCKED_WORD`).
- Tracing des Assistenten (T-47): ADOT über `start_tracing()` in `agents/bed-assistant/src/bed_assistant/telemetry.py`, nur mit `TRACING=true`; Spans enthalten nie Fragen, Antworten, Prompts oder Tool-Ein-/Ausgaben (Strands-Redaktion und ADOT-Einstellungen dort nicht lockern). Voraussetzung im Konto: X-Ray Transaction Search (`docs/deployment.md`).
- Gedächtnis des Assistenten (AgentCore Memory, `agents/bed-assistant/src/bed_assistant/memory.py`): Actor ist immer `sub` aus dem geprüften Token, Vorlieben liegen unter `/users/<sub>/preferences`; Lesen und Löschen nur über den Namespace des Aufrufers, Datensätze außerhalb genau dieses Namespace werden verworfen.
- Modellvergleich (`agents/bed-assistant/evaluation/`, Ergebnisse in `docs/assistant-evaluation.md`): Testfälle in `cases.py` mit regelbasierten Prüfungen, Modelle und Preise in `models.py`; der Lauf nutzt den Agenten-Code selbst und bleibt unter 1 € (Grenze im Skript, nie anheben, ohne den User zu fragen). Nie automatisch starten.
- Strukturierte Ausgaben des Agents (z. B. Pflanzvorschläge) als Zod-Schema in `packages/contracts`, als JSON Schema nach `agents/bed-assistant/src/bed_assistant/schemas/` exportiert (`agentSchemas` in `src/json-schemas.ts`); der Agent baut daraus sein Modell (`schema_model.py`), nie von Hand gespiegelt.
- Tools des Assistenten: nur lesend, im AgentCore Gateway als ein Lambda-Target (`services/assistant-tools`, Definitionen in `src/tools.ts`, Ein-/Ausgaben als Zod-Schemas in `packages/contracts/src/api/assistant.ts`). Neue Tools dort ergänzen; sie rufen die Service-APIs nur über `createApiReader()` mit dem User-Token auf, das der Request-Interceptor setzt, nie direkt auf Tabellen und nie mit einer vom Modell gelieferten `userId`. Neue Tools auch im Systemprompt (`agents/bed-assistant/src/bed_assistant/prompt.py`) nennen; Stückzahlen und Aussaatfenster wie in der App über `plannedCount()`/`batchStock()`/`windowText()` aus `@hochbeet/garden-rules`.
- cdk-nag 3: Ausnahmen per `Validations.of(construct).acknowledge({ id, reason })` (nicht `NagSuppressions`) und in `docs/architecture/infrastructure.md` unter „cdk-nag“ eintragen.

## Was nicht aus Sessions passiert

- Kein `cdk deploy` aus einer Entwickler- oder Claude-Code-Session. Deployt wird nur über GitHub Actions nach dem Merge auf `main` (OIDC-Rolle).
- Keine AWS-Zugangsdaten, Tokens oder `.env`-Dateien mit Secrets ins Repo.
- Playwright gegen `prod` läuft in der Pipeline; in Sessions gegen den Dev-Server mit Mock-API.

## Prompt-Vorlage

```text
Setze Issue #<N> um. Halte dich an CLAUDE.md und docs/architecture.md (mit docs/architecture/).
Plane zuerst, implementiere mit Tests, führe lint, typecheck und test aus
und öffne einen PR mit "Closes #<N>".
```
