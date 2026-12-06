# Datenschutzerklärung und Impressum Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Öffentliche Seiten `/datenschutz` und `/impressum` (Deutsch/Englisch), Links darauf und auf GitHub überall in der App, und kein Speichern von IP-Adressen im API-Zugriffsprotokoll.

**Architecture:** Zwei React-Seiten unter einem eigenen `LegalLayout` direkt an der Root-Route (für Abgemeldete, Gäste und Angemeldete). Texte im neuen i18n-Namespace `legal`, Links im Fließtext über `Trans` mit benannten Komponenten. Betreiberdaten und Repo-URL als Konstanten in `src/lib/legal.ts`. Ein Baustein `LegalLinks` für Seitenleiste, mobilen Seitenfuß und Anmeldeseiten.

**Tech Stack:** React, TanStack Router, react-i18next, Tailwind/shadcn, Playwright, CDK-Assertions.

**Spec:** `docs/superpowers/specs/2026-12-06-datenschutz-impressum-design.md`

## Global Constraints

- Betreiber (aus https://andi-john-dev.de/impressum): Andreas John, Johann-Strauß-Straße 13, 84494 Neumarkt-Sankt Veit, Deutschland, E-Mail `andi-john-dev@gmx.net`.
- Aufsichtsbehörde: Bayerisches Landesamt für Datenschutzaufsicht (BayLDA), Promenade 18, 91522 Ansbach, https://www.lda.bayern.de.
- Repository: https://github.com/andreas-john-dev/hochbeet-planner-v2, Lizenz MIT.
- Rechtsgrundlage Impressum: § 5 DDG (nicht mehr TMG), § 18 Abs. 2 MStV.
- Fakten für die Erklärung (geprüft im Code): Region `eu-central-1`; CloudFront ohne Zugriffslogs; API-Logs und Fehlerlogs 30 Tage mit User-ID; CloudTrail-Ereignisverlauf von AWS hält Anmeldung/Registrierung bei Cognito mit IP-Adresse 90 Tage (nicht abschaltbar); DynamoDB mit Point-in-Time-Recovery 35 Tage; Cognito-Plan Lite (keine Bedrohungserkennung); Assistent nur für Gruppen `ai-testers`/Admins, Modell Claude Haiku 4.5 über EU-Inferenzprofil (`eu.`), Guardrail, Unterhaltungen 7 Tage (`ASSISTANT_CONVERSATION_DAYS`), Vorlieben bis zur Löschung im Profil, Tageskontingent, Tracing ohne Inhalte; Veröffentlichungsanfragen tragen `requestedBy` (User-ID), Admins sehen sie.
- Kein Cookie-Banner; `localStorage` nur für Anmeldung, Gastdaten, Farbschema, Sprache, Seitenleiste (§ 25 Abs. 2 Nr. 2 TDDDG).
- Löschung vorerst per E-Mail; Verweis auf kommendes „Konto löschen“ nicht versprechen.
- URLs bleiben deutsch; alle Texte in beiden Sprachen, Englisch hat den Typ der deutschen Datei.

## Review Focus

- Abgemeldeter Besuch von `/datenschutz` darf nicht auf `/anmelden` umleiten, angemeldeter nicht auf `/beete` → Test in Task 2 für alle drei Zustände.
- Direkter Aufruf der englischen Seite (Sprache `en` im Browser) zeigt englischen Text, Adresse bleibt identisch → Test in Task 2.
- Eingeklappte Seitenleiste: Links bleiben erreichbar und benannt (Axe) → Test in Task 3.
- Telefon (iphone-Projekt): Links unten auf der Seite sind nicht von der Bottom-Navigation verdeckt → Test in Task 3 (`toBeInViewport` nach Scrollen).
- Externe Links öffnen sicher (`rel="noreferrer"`), Mail-Link ist `mailto:` → Assertions in Task 2.

---

### Task 1: IP-Adresse aus dem API-Zugriffsprotokoll

**Files:**
- Modify: `infra/lib/shared/ServiceApiStack.ts:149`
- Test: `infra/test/CatalogStatelessStack.test.ts:114`, `infra/test/GardenStatelessStack.test.ts:100`
- Modify: `docs/architecture/infrastructure.md` (Abschnitt Logs: „ohne IP-Adresse“)

- [ ] **Step 1:** In beiden Tests neben der bestehenden Assertion prüfen, dass `Format` `sourceIp` nicht enthält (`expect(JSON.stringify(stage.Properties.AccessLogSettings.Format)).not.toContain('sourceIp')` über `template.findResources('AWS::ApiGatewayV2::Stage')`).
- [ ] **Step 2:** `pnpm --filter infra test` → FAIL.
- [ ] **Step 3:** Zeile `ip: '$context.identity.sourceIp'` entfernen, Kommentar: keine IP-Adressen speichern (Datenschutzerklärung).
- [ ] **Step 4:** `pnpm --filter infra test` → PASS; Doku anpassen.
- [ ] **Step 5:** Commit `fix(infra): stop logging client IPs in API access logs`.

### Task 2: Seiten Datenschutz und Impressum

**Files:**
- Create: `apps/web/src/lib/legal.ts` (`OPERATOR`, `REPOSITORY_URL`, `SUPERVISORY_AUTHORITY`, `PRIVACY_UPDATED = '2026-12-06'`)
- Create: `apps/web/src/locales/{de,en}/legal.ts`, registrieren in `locales/{de,en}/index.ts`
- Create: `apps/web/src/routes/legal/LegalLayout.tsx`, `PrivacyPage.tsx`, `ImprintPage.tsx`, `LegalText.tsx`
- Modify: `apps/web/src/router.tsx` (Routen `/datenschutz`, `/impressum` unter `legalLayout` an `rootRoute`, ohne `beforeLoad`)
- Test: `e2e/tests/legal.spec.ts`, Einträge in `e2e/tests/pages.ts`

**Interfaces:**
- Produces: `OPERATOR: { name; street; postalCode; city; country; email }`, `REPOSITORY_URL: string` aus `@/lib/legal`; Namespace `legal` mit `legal:privacy.*`, `legal:imprint.*`, `legal:links.{privacy,imprint,openSource}`.
- `LegalText({ i18nKey }: { i18nKey: string })`: rendert einen Absatz per `Trans` mit benannten Komponenten `github`, `mail`, `authority` (Links) und `strong`.

Textform: je Abschnitt `{ title: string; body: readonly string[] }`, Absätze über `` `${section}.body.${i}` `` mit `LegalText`. Abschnitte der Erklärung wie im Spec (1–15), Inhalte aus Global Constraints. Impressum: Angaben nach § 5 DDG, Kontakt, Verantwortlich nach § 18 Abs. 2 MStV, Haftung für Inhalte und Links, Hinweis auf MIT-Lizenz statt „alle Rechte vorbehalten“, privates nicht kommerzielles Projekt. `LegalLayout`: Kopf wie `AuthLayout` (Logo → `/`, `LanguageToggle`, `ThemeToggle`), `main` mit `max-w-3xl`, unten `LegalLinks` (Task 3; bis dahin Platzhalter weglassen).

- [ ] **Step 1: Playwright** `legal.spec.ts`:
  - `privacy page is public`: für `access` in `public`, `guest`, `user`: `open(page, '/datenschutz', 'Datenschutzerklärung')`, `expect(page).toHaveURL(/\/datenschutz$/)`.
  - `imprint shows operator`: `/impressum` enthält „Andreas John“, „Johann-Strauß-Straße 13“, „84494 Neumarkt-Sankt Veit“; Link `andi-john-dev@gmx.net` hat `href` `mailto:andi-john-dev@gmx.net`.
  - `privacy links to GitHub`: Link mit `href` = Repo-URL und `rel` enthält `noreferrer`.
  - englisch (`test.use({ language: 'en' })`): Überschriften „Privacy policy“ und „Legal notice“, Adresse gleich.
- [ ] **Step 2:** `pnpm --filter e2e test legal --project=desktop-chrome` → FAIL.
- [ ] **Step 3:** Implementieren (Dateien oben).
- [ ] **Step 4:** `pages.ts`: `datenschutz`, `impressum` (`access: 'public'`) und `en-datenschutz`, `en-impressum` (`language: 'en'`).
- [ ] **Step 5:** `pnpm --filter e2e test legal a11y --project=desktop-chrome`, `pnpm lint`, `pnpm typecheck` → PASS.
- [ ] **Step 6:** Commit `feat(web): add privacy policy and imprint pages`.

### Task 3: Links in Seitenleiste, Seitenfuß und Anmeldeseiten

**Files:**
- Create: `apps/web/src/components/layout/LegalLinks.tsx` — `LegalLinks({ variant }: { variant: 'row' | 'icons' })`: „Datenschutz“, „Impressum“, „Open Source auf GitHub“; `icons` mit lucide-Icons, Name als `sr-only` und `title`.
- Modify: `AppShell.tsx` (Sidebar-Fuß: `row` ausgeklappt, `icons` eingeklappt; im `main` unter dem Inhalt `md:hidden` als `row`), `AuthLayout.tsx` (Fuß), `LegalLayout.tsx` (Fuß), `SignUpPage.tsx` (Satz unter dem Button mit Link zur Erklärung über `Trans`), Texte in `locales/{de,en}/legal.ts` (`links.*`, `signUpHint`).
- Test: `e2e/tests/legal.spec.ts`; Baselines `shell.spec.ts-snapshots` neu.

- [ ] **Step 1: Playwright:**
  - `sidebar links to legal pages`: angemeldet auf `/beete`, Klick „Datenschutz“ → `/datenschutz`; nach Einklappen (`sidebar.spec.ts`-Muster) Link per Name „Impressum“ erreichbar.
  - `sign-in page links`: abgemeldet `/anmelden` hat Links Datenschutz, Impressum, GitHub; `/registrieren` enthält Link „Datenschutzerklärung“ im Hinweis.
  - `phone footer links` (nur `iphone`): `/beete`, zum Ende scrollen, Link „Impressum“ `toBeInViewport()`.
- [ ] **Step 2:** Test → FAIL.
- [ ] **Step 3:** Implementieren.
- [ ] **Step 4:** `pnpm --filter e2e test legal sidebar a11y`, alle Projekte → PASS; `pnpm --filter e2e test:docker --update-snapshots=changed` (dockerd starten), Diff der Baselines ansehen.
- [ ] **Step 5:** Commit `feat(web): link privacy policy, imprint and GitHub`.

### Task 4: Doku, Issue, PR

- [ ] `CLAUDE.md`: Rechtliche Seiten (`/datenschutz`, `/impressum`, `src/routes/legal/`, Konstanten `src/lib/legal.ts`) und Regel: Änderungen an der Datenverarbeitung (neue Dienste, Logs, Speicherdauer) passen die Datenschutzerklärung im selben PR an.
- [ ] `docs/architecture/frontend.md`: Routen ergänzen.
- [ ] Issue T-83 aus dem Spec anlegen; `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm synth` → grün.
- [ ] Push auf `claude/happy-cannon-4cjndl`, PR „T-83: Datenschutzerklärung und Impressum“ mit `Closes #<T-83>`.
