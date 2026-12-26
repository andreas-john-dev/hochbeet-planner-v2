# Frontend und Mobile-UX

Teil der [Architektur](../architecture.md). React-SPA: Katalog, Beet-Editor, Anzucht, Barrierefreiheit, Mehrsprachigkeit, Bedienung nach Gerät, Laufzeitkonfiguration und Anmeldung.

Das Frontend ist eine React-SPA, die auf Desktop und Smartphone gleich gut bedienbar ist.

| Bereich | Wahl |
| --- | --- |
| Build | Vite, TypeScript strict |
| Design | Tailwind CSS + shadcn/ui (Radix), Light- und Dark-Mode |
| Routing | TanStack Router |
| Server-State | TanStack Query mit optimistischen Updates |
| Editor-State | Zustand, inklusive Undo/Redo |
| Formulare | react-hook-form + Zod aus `packages/contracts` |
| Drag & Drop | dnd-kit (Pointer-Sensor), Tastatur über einen eigenen Platzier-Modus |
| Zoom/Pan | Pinch-Zoom und Verschieben per Geste |
| Auth | Amplify Library (`aws-amplify/auth`), Login, Registrierung, Passwort vergessen |
| Datum | date-fns mit der Locale der Sprache (`de` bzw. `enGB`) |
| Texte | i18next mit react-i18next, Deutsch und Englisch |

## Katalogansicht

Umsetzung (Stand T-31):

- **Liste (`/katalog`):** Sorten mit Icon, Familie, Bedarf und Kennzeichnung „Angepasst“ bzw. „Eigene Sorte“. Suche über Name und Familie, Filter nach Kategorie (Chips), Bedarf (Chips, abwählbar) und Familie (Auswahlliste). Logik rein in `apps/web/src/lib/catalog.ts` (`filterCatalog`, `families`).
- **Detail (`/katalog/$plantId`):** alle Werte ohne Rahmen; Aussaat & Anzucht zeigt nur der Aussaatkalender darunter (bei einer Anpassung zusätzlich als Wert mit Standard). Geänderte Felder sind hervorgehoben und zeigen „angepasst (Standard: …)“ (`changedFields` vergleicht mit `global`). Gute und schlechte Nachbarn als Chips, die zur jeweiligen Sorte führen.
- **„Für mich anpassen“** (nur globale Sorten): Dialog für Abstand in der Reihe, Reihenabstand, Bedarf, Familie und Standzeit. Beim Speichern bildet `overrideFor` die vollständige Anpassung aus allen Feldern, die vom globalen Stand abweichen; weicht nichts mehr ab, wird sie gelöscht statt gespeichert. „Zurücksetzen“ ruft `DELETE …/override` auf. Danach lädt `useAdjustPlant` den Katalog neu, sodass Editor und Warnungen sofort mit den effektiven Werten rechnen.
- Nachbarlisten, Name, Farbe und Icon lassen sich per API anpassen, im Dialog aber noch nicht.
- **Aussaat & Anzucht** (T-49): einklappbarer Abschnitt `SowingFields` (`components/catalog/`) im Sortenformular (eigene Sorten, globale Sorten, Korrekturen) und im Dialog „Für mich anpassen“: frostempfindlich, Methode (keine Angaben, Direktsaat, Vorkultur, beides) und je Methode die Fenster in KW mit Hinweis „Anfang März“ (`weekHint()` aus `@hochbeet/garden-rules`, seit T-62 dort, weil auch die Tools des Assistenten die Fenster so beschreiben), Vorkulturdauer, Pikieren, Zuschlag bei Direktsaat und Keimdaten. Felder der nicht gewählten Methode werden ignoriert. Formlogik in `lib/sowing-form.ts`, Fehler stehen am Feld. Im Dialog fehlt „Keine Angaben“, wenn die globale Sorte Angaben hat. Für Vergleiche gilt ein fehlendes `frostSensitive` wie `false` (`changedFields`, `overrideFor`). Detailseite und Admin-Vergleich zeigen die Angaben als Text (`sowingLines()`).
- **Aussaatkalender** (T-52): `SowingCalendar` (`components/catalog/`) auf der Detailseite nach den Werten. Ein Jahresband (ISO-Wochen des laufenden Jahres, Monatsachse an den Wochen ausgerichtet) mit den Zeilen Vorkultur, Direktsaat, Auspflanzen und Im Beet / Ernte; neben jeder Zeile steht derselbe Zeitraum als Text („KW 11–16 (Anfang März bis Mitte April)“), die Balken selbst sind `aria-hidden`. Berechnung rein in `lib/sowing-calendar.ts` (`sowingCalendar()`):
  - Auspflanzen = Vorkulturfenster + Vorkulturdauer (früheste Aussaat + kürzeste Dauer bis späteste Aussaat + längste Dauer); frostempfindliche Sorten nicht vor der ersten Woche, die nach dem letzten Frost beginnt (`frostWeek()`; `SowingCalendar` gibt das Frostdatum aus dem Profil über `lastFrost` weiter, Standard 15. Mai).
  - Im Beet = ab Auspflanzen bzw. Direktsaat plus Standzeit, bei Direktsaat plus `directSowExtraWeeks`; beide Wege werden vereinigt. Mehrjährige Sorten laufen bis zum Jahresende („ab …, mehrjährig“).
  - Zeiträume über den Jahreswechsel werden für die Balken geteilt und im Text als einer genannt („KW 40–30“); KW 53 gilt in Jahren mit 52 Wochen als letzte Woche.
  - Darunter die Eckdaten (`sowingFacts()` aus `lib/sowing.ts`) und bei frostempfindlichen Sorten „erst nach dem 15. Mai ins Freie“. Ohne Angaben ein Hinweis, bei eigenen Sorten mit Link „Angaben ergänzen“.

Eigene Sorten (Stand T-32):

- **Formular** unter `/katalog/neu` und `/katalog/$plantId/bearbeiten` (nur eigene Sorten): alle Felder; Familie mit Vorschlägen aus dem Katalog; Standzeit als Auswahl mit Erklärung (eine Kultur, mehrere Jahre, Dauerkultur); Farbe; Icon aus `packages/plant-icons` oder das Kategorie-Icon, das dann der Kategorie folgt. Nachbarn werden per Suche hinzugefügt und als Chips entfernt; eine Sorte kann nicht zugleich guter und schlechter Nachbar sein. Logik in `apps/web/src/lib/plant-form.ts`.
- **Status** auf der Detailseite: privat, angefragt, veröffentlicht oder abgelehnt mit Kommentar der Admins. Abgelehnt ist im Contract `PRIVATE` mit `rejectionComment` (`publicationState()` in `lib/catalog.ts`).
- **„Für alle vorschlagen“** ruft `POST …/publication` auf; nach einer Ablehnung heißt der Knopf „Erneut vorschlagen“. Weil veröffentlichte Sorten nur auf globale Sorten verweisen dürfen, ist der Knopf gesperrt, solange eigene Sorten unter den Nachbarn stehen, und die App nennt sie.
- Eigene Sorten erscheinen sofort in Katalog und Palette des Editors und lassen sich wie globale Sorten pflanzen.

## Beet-Editor

Das Beet wird als SVG mit echtem cm-Maßstab gerendert, nicht als Canvas. SVG bleibt bei jedem Zoom scharf, und jede Pflanzung ist ein DOM-Knoten, den Playwright anklicken und ziehen kann.

- Das 5-cm-Raster wird je nach Zoom fein oder grob eingeblendet.
- Pflanzungen erscheinen als Icon der Sorte plus halbtransparente Standfläche in der Farbe der Sorte.
- Warnungen werden direkt am Objekt markiert (rot für Warnung, grün für gute Nachbarn, immer zusätzlich mit Symbol) und in einer Liste gesammelt.
- Beim Ziehen zeigt eine Vorschau die Warnungen live an, bevor man loslässt.
- Der Wochen-Slider steuert, welche Pflanzungen sichtbar sind.

Umsetzung (Stand T-30):

- **Route:** `/beete/$bedId` (`BedEditorPage`); jede Beetkarte verlinkt dorthin. Unbekannte Beete zeigen „Beet nicht gefunden“. Clientfehler (4xx) wiederholt TanStack Query nicht (`shouldRetry` in `lib/api.ts`).
- **Ansicht:** Der Viewport (`lib/editor/viewport.ts`) besteht aus Verschiebung in px und Maßstab in px pro cm. Er wird in einen `viewBox` umgerechnet, sodass alle Formen in cm gezeichnet werden. Beim ersten Messen passt er das Beet mit Rand ein. Zoom hält den Punkt unter Mauszeiger bzw. Fingern fest (Maßstab 0,05 bis 40 px/cm).
- **Raster:** Die Rasterweite wird aus 5, 10, 25, 50 und 100 cm so gewählt, dass Linien mindestens 8 px auseinanderliegen. Hauptlinien kommen alle 50 bzw. 100 cm; Linien haben unabhängig vom Zoom eine feste Strichstärke.
- **Pflanzungen:** Jede Pflanzung ist ein `<g data-testid="planting-<id>">` (mit `data-plant-id`, `data-kind`, `data-x`, `data-y` und bei Reihen `data-length-cm`) mit Standfläche und einem Icon je Pflanze. Bei Reihen gilt das für jede Pflanze im Abstand in der Reihe. Die Icons sind 8 bis 24 cm groß. Gezeigt werden die Pflanzungen der gewählten Woche.
- **Gesten:** Mausrad zoomt, Ziehen verschiebt, zwei Finger zoomen und verschieben (Pointer Events, `touch-action: none`). Zusätzlich gibt es Buttons für Vergrößern, Verkleinern und Einpassen.
- **Wochen-Slider (`components/editor/WeekSlider.tsx`):**
  - Die gewählte Woche (Montag als ISO-Datum) liegt im Editor-Store und startet mit der aktuellen Woche.
  - Der Slider deckt alle Montage im Jahr der gewählten Woche ab und ist mit Monatsnamen beschriftet (auf dem Smartphone nur die Anfangsbuchstaben). Daneben stehen „KW 19 (4. – 10. Mai 2026)“ und die Buttons Woche zurück, Woche vor und „Heute“. Über den Jahreswechsel hinweg wechselt der Slider ins andere Jahr.
  - Die Woche bestimmt die sichtbaren Pflanzungen, den Start neuer Pflanzungen und „Entfernen ab“.
  - **Geister** (`ghosts()` in `lib/editor/timeline.ts`): Für jede Pflanzung der Woche erscheinen der direkte Vorgänger an derselben Stelle und der direkte Nachfolger blass (30 % Deckkraft) und gestrichelt. Der Vorgänger endet spätestens am Start der Pflanzung, der Nachfolger beginnt frühestens an ihrem Ende und nach der Woche. Dabei überlappen sich die Standflächen. Geister sind nicht anklickbar (`data-testid="ghost-<id>"`, `data-ghost="before" | "after"`). Dauerkulturen ohne Ende haben keinen Nachfolger.
- **Warnungen (`lib/editor/warnings.ts`, `components/editor/FindingsList.tsx`):**
  - `evaluateBed` läuft im Editor bei jeder Änderung über alle Pflanzungen des Beets. Dazu zählen auch die gerade gezogene Pflanzung (Entwurf) und die Vorschau beim Setzen, sodass eine Warnung schon vor dem Loslassen erscheint. Gespeichert wird trotzdem immer.
  - **Markierung am Objekt** für die gewählte Woche: ein Abzeichen oben rechts an der Standfläche, gleich groß bei jedem Zoom; Farbe immer zusammen mit einem Symbol.
    - Warnung: rot „!“, dazu ein roter Umriss.
    - Hinweis (Beetrand): grau „i“.
    - Gute Nachbarn: grün „✓“.
    - Pro Pflanzung zählt der schwerste Befund. Der Status steht auch im Namen für Screenreader („Tomate (Warnung)“).
  - **Liste „Hinweise dieser Saison“** unter dem Editor, mit deutschem Text und Zeitraum in Kalenderwochen; ohne Befunde steht dort „Keine Warnungen“.
    - Saison = von einer Erneuerung der Erde bis zur nächsten (`seasonOf`, Standard 1. März).
    - Befunde außerhalb der gewählten Woche sind blasser.
    - Ein Klick hebt die betroffenen Pflanzungen mit einem Ring hervor und springt in ihre erste Woche (oder bleibt in der aktuellen, wenn der Befund dort gilt). Ein zweiter Klick oder Escape hebt die Markierung auf.
  - **Übersicht:** Eine Beetkarte zeigt die Warnungen der laufenden Saison als Zähler, nur wenn es welche gibt.
- **Saisongrenze:** In den Beet-Einstellungen („Beet bearbeiten“ auf der Karte oder im Editor-Kopf) steht der Abschnitt „Erde erneuert“ (`components/beds/SoilRenewalsField.tsx`, Logik in `lib/soil-renewals.ts`).
  - Die Übersicht je Jahr zeigt das Vorjahr, das laufende und das nächste Jahr sowie jedes Jahr mit eigenen Terminen. Ohne eigenen Termin steht dort „1. März (Standard)“ mit „Anpassen“, das den Standard als eigenen Termin übernimmt.
  - Eigene Termine sind Datumsfelder mit „Entfernen“; „Erneuerung hinzufügen“ legt einen weiteren an. Leere Felder werden verworfen, doppelte Daten abgelehnt.
  - Eigene Termine eines Jahres ersetzen den 1. März dieses Jahres (wie in `soilRenewalsIn`). Der Dialog weist darauf hin.
  - Die Erneuerungen des Slider-Jahres erscheinen als Markierungen auf dem Wochen-Slider (`data-testid="renewal-mark"`, Text „Erde erneuert am …“).
- **Breite und Assistent (Desktop, T-78):**
  - Der Editor nutzt die ganze Breite neben dem Menü (`staticData: { wide: true }` an der Route, ausgewertet in `AppShell`). Die übrigen Seiten bleiben bei `max-w-5xl`.
  - Der Beet-Assistent ist ein schwebendes Panel rechts über dem Arbeitsbereich (320 px, mit Schatten, nicht modal). Das Beet behält seine Breite, Beet und Palette bleiben bedienbar. Escape im Panel schließt es, und der Fokus geht zurück auf „Assistent“.
  - Der abgedeckte Teil steht im Store (`coverRight`, gemessen mit einem `ResizeObserver`). „Auf Beet einpassen“ und eintreffende Vorschläge passen das Beet in den freien Teil links vom Panel ein (`fitToBed(…, coverRightPx)`). Bleiben dort weniger als 200 px (`MIN_VISIBLE_PX`), etwa bei 1024 px Fensterbreite, wird das ganze Beet eingepasst und liegt teils unter dem Panel.
- **Pflanzen hinzufügen (Desktop):**
  - Die Seitenleiste „Pflanzen hinzufügen“ (ab `md`) bietet Suche, Kategorie-Filter, Icons und den Umschalter Einzelpflanze/Reihe.
  - Sorten werden mit dnd-kit (Pointer-Sensor, ab 5 px Bewegung) ins Beet gezogen. Die Vorschau rastet auf 5 cm ein und bleibt im Beet.
  - Eine Reihe läuft in der Hauptreihenrichtung des Beets, zunächst bis zum Rand, höchstens 50 cm. Danach ist sie ausgewählt, und ihr Griff (`role="slider"`) zieht sie in 5-cm-Schritten auf Länge, auch mit den Pfeiltasten.
  - Pflanzdatum ist der Montag der gewählten Woche, das Ende kommt aus dem Lebenszyklus der Sorte.
  - Die Logik liegt rein in `lib/editor/placement.ts` und `lib/editor/palette.ts`.
- **Auspflanzen aus der Anzucht (T-58):**
  - Über der Sortenliste steht „Aus der Anzucht“ mit den Chargen, die in der gewählten Woche freie Jungpflanzen haben: Phase nicht `DONE`, frei > 0, gesät vor dieser Woche (`availableSowings()` in `lib/sowings.ts`, aus `useSowings()`). Je Charge Sorte, Aussaatwoche und „6 frei“.
  - Eine Charge wird wie eine Sorte ins Beet gezogen oder per Tastatur bzw. Tipp gesetzt; die Vorschau trägt die Charge (`Preview.sowing`). Beim Setzen fragt `PlantOutDialog` (Dialog, auf dem Telefon Sheet) „Wie viele?“ (Standard: alle freien) und „Als Reihe“ oder „Als Einzelpflanzen“ (Standard: die Pflanzart der Palette).
  - Reihe: Länge über `rowLengthFor()`, die kürzeste Länge auf dem 5-cm-Raster mit genau der Menge (`floor(Länge / Abstand) + 1`); trifft das Raster die Menge nicht (Abstand unter 5 cm), die längste Reihe mit weniger Pflanzen, nie mehr als gewünscht. Der Dialog nennt Länge und Stückzahl. Einzelpflanzen: `singlePositions()` reiht sie ab dem Ablagepunkt in der Hauptreihenrichtung, im Pflanzabstand auf das Raster aufgerundet, und beginnt am Beetrand eine neue Reihe im Reihenabstand.
  - Die neuen Pflanzungen (`sowingPlantings()`) sind `TRANSPLANT` mit `sowingId` und starten in der gewählten Woche. Sie gehen in einem `commit()` und damit in einem Undo-Schritt; gespeichert wird parallel. Danach laden die Chargen neu, und die freie Menge stimmt; der Rest bleibt für weitere Beete.
- **Herkunft im Detailpanel:** Bei gepflanzten Pflanzungen nennt das Panel die Charge („Aus der Anzucht vom 14. – 20. September 2026, 6 von 18“, `originText()`; vor der Keimung „von“ der geplanten bzw. gesäten Menge) mit Link „Zur Anzucht“ (Anker der Karte auf `/anzucht`) und bietet eine Auswahl „Aus der Anzucht“ mit allen Chargen derselben Sorte und „Keine (z. B. gekauft)“ (`withSowing()` in `lib/editor/details.ts`). Wird eine Pflanzung zur Direktsaat, fällt die Charge weg (`withOrigin()`), weil das Schema `sowingId` nur bei `TRANSPLANT` erlaubt.
- **Tastatur:** Statt des Keyboard-Sensors von dnd-kit gibt es einen eigenen Platzier-Modus.
  - Enter auf einer Sorte setzt eine Vorschau in die Beetmitte und fokussiert das Beet. Pfeiltasten verschieben um 5 cm (mit Umschalt 25 cm), Enter oder ein Klick setzt, Escape bricht ab.
  - Grund: Der Keyboard-Sensor bewegt in Bildschirmpixeln, ausgehend von der Palette. Ein Cursor in Beet-cm passt besser zum Raster und lässt sich ansagen (Live-Region unter dem Beet).
- **Bearbeiten (Desktop):**
  - Pflanzungen sind fokussierbare Buttons (`aria-pressed` = ausgewählt). Klick oder Fokus wählt aus, ein Klick ins Leere oder Escape hebt die Auswahl auf.
  - Mit der Maus gezogen rastet die Pflanzung auf 5 cm ein. Pfeiltasten verschieben die fokussierte Pflanzung (mit Umschalt um 25 cm), Entf löscht sie. Per Touch bleibt Ziehen ein Verschieben der Ansicht; Long-Press kommt mit T-27.
  - Jede ausgewählte Reihe hat ihren Griff.
  - Nach dem Setzen wird nur eine Reihe ausgewählt (für den Griff); nach einer Einzelpflanze bleibt die Palette sichtbar.
- **Detailpanel:** Es ersetzt die Palette, solange etwas ausgewählt ist.
  - Inhalt: Sorte, Position, echte Daten mit KW und Herkunft des Endes (Standzeit, angepasst, entfernt). Ein beim Anlegen vorbelegtes Ende gilt als „aus der Standzeit“.
  - „Ins Beet gekommen als“: Umschalter Direktsaat / Gepflanzt (`origin`), mit Hinweis auf den Zuschlag der Sorte; `withOrigin()` in `lib/editor/details.ts` passt ein vorbelegtes Ende an, ein von Hand gesetztes bleibt. Läuft wie jede Änderung über die Undo-Historie.
  - „Ende anpassen“: Datumsfeld; leer heißt Ende aus der Standzeit. Ändert sich das Ende von außen (Umschalten, Undo), übernimmt das Feld den neuen Wert, ohne das Panel neu aufzubauen.
  - „Entfernen ab KW …“ setzt `removedDate` auf den Montag der im Editor gewählten Woche und ist gesperrt, wenn die Pflanzung später beginnt. Eine entfernte Pflanzung lässt sich wieder ins Beet nehmen.
  - „Pflanzung löschen“ löscht ohne Rückfrage, weil es sich rückgängig machen lässt.
- **Undo/Redo:** Buttons „Rückgängig“/„Wiederholen“ sowie Strg+Z und Strg+Umschalt+Z (oder Strg+Y); in Textfeldern bleibt das native Undo.
  - Jede Änderung ist ein Paar `{ before, after }`; ein Eintrag der Historie fasst die Änderungen einer Aktion zusammen, etwa alle Pflanzungen aus einer Charge (`lib/editor/history.ts`, höchstens 100 Einträge je geöffnetem Beet, nicht gespeichert). Undo nimmt sie in umgekehrter Reihenfolge zurück.
  - Undo schickt den Zustand `before` an die API: PUT, DELETE oder POST für eine gelöschte Pflanzung. Weil der Server beim Anlegen eine neue ID vergibt, ersetzt `remapId` die alte ID in der ganzen Historie.
- **Smartphone (unter `md`, `useMediaQuery` in `lib/media-query.ts`):**
  - Statt Seitenleisten gibt es Bottom-Sheets (`components/ui/sheet.tsx`, Radix Dialog).
  - **Pflanze hinzufügen:** Der Button unter dem Beet öffnet die Palette als Sheet; deren Einträge sind einfache Buttons, damit die Liste per Finger scrollt. Nach der Wahl schließt das Sheet und die Vorschau steht in der Beetmitte. Ein Tipp aufs Beet setzt sie dorthin (5-cm-Raster). „Hier pflanzen“ bestätigt, „Abbrechen“ verwirft.
  - **Bearbeiten:** Ein Tipp auf eine Pflanzung öffnet das Detailpanel als Sheet (`inspecting` im Store). Ein Long-Press-Verschieben öffnet es nicht, damit das Beet sichtbar bleibt.
  - **Verschieben:** Ein Finger verschiebt die Ansicht, zwei zoomen. Bleibt der Finger 200 ms auf einer Pflanzung, folgt sie ihm im Raster (mit kurzer Vibration, wo verfügbar).
    - Bewegt er sich vorher oder kommt ein zweiter Finger dazu, bleibt es Pan bzw. Pinch.
    - Entscheidend ist der Zeitstempel des Events, nicht seine Verarbeitung: Ist der Hauptthread kurz blockiert, wird ein Wisch nicht zum Verschieben.
  - **Browsergesten:** Auf dem Beet unterdrückt ein nicht-passiver `touchstart`-Handler die Gesten des Browsers (Long-Press-Menü, Auswahl). Sonst verschluckt Android nach einem langen Druck den nächsten Tipp. Pointer Events kommen weiter an.
  - **Kein Doppeltipp-Zoom:** `touch-action: manipulation` auf `html`; Pan und Pinch-Zoom der Seite bleiben.
  - **Touch-Ziele** in Sheets und unter dem Beet sind mindestens 44 px hoch.
- **Undo-Warteschlange:** Rückgängig und Wiederholen werden nicht mehr verworfen, solange eine Anfrage läuft. Sie werden eingereiht und nacheinander ausgeführt, sobald keine Anfrage mehr offen ist (`queryClient.isMutating()`). So gehen schnelle Strg+Z nicht verloren, und temporäre IDs sind vorher aufgelöst.
- **State:** Ein Zustand-Store je geöffnetem Beet (`lib/editor/store.ts`) hält Größe, Viewport, Pflanzart, Vorschau, Auswahl, den Entwurf beim Ziehen (Position oder Länge) und die Undo-Historie.
- **Speichern:** Für Pflanzungen gibt es `useSavePlanting` und `useDeletePlanting` in `lib/garden.ts`. Sie ändern den Query-Cache optimistisch, rollen bei Fehlern zurück und laden danach neu. Neue Pflanzungen tragen bis zur Antwort eine temporäre ID (`tmp-…`); erst danach erscheint der Griff.

### Einfache Ansicht (T-75)

In der einfachen Ansicht (Epic #161, `useView()`) zeigt der Editor das Beet, wie es jetzt ist. Er arbeitet auf denselben Daten wie die Expertenansicht; ein Wechsel ändert keine Pflanzung.

- **Woche:** fest der Montag der aktuellen Woche. `BedEditorPage` setzt sie beim Wechsel in die einfache Ansicht zurück, auch wenn der Editor über `?woche=` geöffnet wurde. Es gibt keinen `WeekSlider` und keine Geister. Solange die Einstellungen laden, zeigt der Editor das Beet noch nicht, damit die Zeitachse nicht kurz aufblitzt; kann er sie nicht laden, gilt der Standard (`DEFAULT_GARDEN_VIEW`).
- **Panel `PlantingDetails` (`simple`):** Sorte, Reihe oder Einzelpflanze mit Länge, Position und „Pflanzung entfernen“. Herkunft, Charge, Start, Ende, „Ende anpassen“ und „Entfernen ab“ fehlen. Die Expertenansicht bleibt unverändert.
- **Palette:** ohne „Aus der Anzucht“. Damit gibt es auch kein Auspflanzen aus Chargen.
- **Neue Pflanzungen** aus Palette, Tastatur, Ziehen und übernommenen Vorschlägen laufen über `simplePlanting()` (`lib/editor/simple.ts`). Sie beginnen am Montag der aktuellen Woche, haben kein eigenes Ende (`endDate: null`, also endet die Pflanzung nach der Kulturdauer wie ohne eigenes Ende in der Expertenansicht), `origin` kommt aus `defaultOrigin()`, und eine Charge gibt es nicht. Vorschläge des Assistenten zeichnet `showSuggestions(…, 'SIMPLE')` schon so.
- **Entfernen** (Panel und Entf-Taste) über `simpleRemoval()`: Eine Pflanzung, die in dieser Woche begonnen hat, wird gelöscht. Ältere bekommen `removedDate` = Montag der aktuellen Woche, die Expertenansicht zeigt sie also bis zur Vorwoche. Beides ist ein Undo-Schritt über `commit()`.
- **Warnungen:** `seasonFindings(…, { scope: 'SIMPLE' })` ruft `evaluateBed(…, { scope: 'SIMPLE', week })` auf (T-74). Es gelten nur Pflanzabstand, Nachbarn, Starkzehrer und Beetrand; Fruchtfolge, Frost und Anzucht entfallen. Die Befundliste heißt „Hinweise im Beet“ und zeigt keine Zeiträume (`FindingsList` mit `simple`).
- **Beet-Dialog:** ohne „Erde erneuert“. Beim Speichern bleiben die gespeicherten Termine unverändert, ein neues Beet bekommt keine. Beetübersicht und Vorschau zeigen wie bisher die aktuelle Woche.
- **Hinweis:** Unter dem Beet steht dezent „Mehr Möglichkeiten in der Expertenansicht“. Der Link setzt auf dem Desktop den Fokus auf „Experte“ im Umschalter des Kopfs und öffnet auf dem Telefon das Menü „Mehr“.
- **Telefon:** Die Bottom-Sheets nutzen dieselben Komponenten, die Vereinfachungen gelten dort also genauso.
- **Tests:** `e2e/tests/simple-view.spec.ts` (alle Projekte); `pages.ts` hat Beetübersicht und Editor in der einfachen Ansicht (`beete-einfach`, `beet-editor-einfach`) für axe und Screenshots.

## Barrierefreiheit und Feinschliff

Umsetzung (Stand T-35):

- **WCAG 2.1 AA:** `e2e/tests/a11y.spec.ts` prüft jede Seite aus `pages.ts` in Light- und Dark-Mode mit axe-core (Kontraste, Namen, Landmarks, Überschriften) in allen drei Playwright-Projekten. Dazu prüft ein Test per Tabulator, dass jedes fokussierte Element einen sichtbaren Fokus hat.
- **Fokus:** Ein globaler `:focus-visible`-Rahmen (2 px in `--ring`) gilt für alles ohne eigenen Fokusring, z. B. die Navigation; Bedienelemente mit eigenem Ring behalten ihn.
- **Ladezustände:** Skelette (`components/ui/skeleton.tsx`) in Form der Inhalte statt reiner Ladetexte; Screenreader hören den Ladetext einmal über `role="status"`.
- **Fehlermeldungen:** `apiErrorMessage()` nimmt die Meldung des Service und unterscheidet sonst, in der Sprache der App, abgelaufene Anmeldung (401), fehlende Berechtigung (403), nicht mehr Vorhandenes (404), Serverprobleme (5xx) und fehlende Verbindung. Fehlerseiten von Proxys, die kein JSON sind, behalten ihren Status.
- **Übergänge:** Seiten blenden kurz ein, das Abdunkeln hinter Dialogen ebenso; mit „Bewegung reduzieren“ entfällt beides. Dialoginhalte selbst bewegen sich nicht, damit Fokus und Scrollposition beim Öffnen stabil bleiben.
- **Lighthouse:** `pnpm --filter e2e lighthouse` misst den Produktions-Build in `vite preview` (Mock-Auth und -API aus `config.dev.json`) mit dem mobilen Preset: Anmeldung, Beetübersicht, Editor und Katalog müssen bei Performance und Accessibility mindestens 90 erreichen. Der CI-Job `lighthouse` lädt die Berichte als Artefakt hoch. Lighthouse läuft per `npx` in fester Version statt als Abhängigkeit, weil es `@opentelemetry/api` in den Workspace zieht und damit vitest doppelt auflöst.
- **375 px:** `shell.spec.ts` prüft weiterhin jede Seite auf horizontales Scrollen.
- **Menü einklappen (T-80):**
  - Auf dem Desktop klappt „Menü einklappen“ unten in der Seitenleiste das Menü zu einer Icon-Leiste ein (4rem statt 15rem). Logo, Navigation, Farbschema und Abmelden bleiben als Icons.
  - Die Namen bleiben als zugänglicher Name (`sr-only` bzw. `aria-label`) und erscheinen als Tooltip (`title`); die E-Mail-Adresse entfällt.
  - Der Zustand liegt pro Gerät im `localStorage` (`useSidebarCollapsed()` aus `lib/sidebar.ts`, Schlüssel `hochbeet-sidebar`); Standard ist ausgeklappt.
  - Auf dem Telefon bleibt die Leiste unten unverändert. `sidebar.spec.ts` prüft Einklappen, Navigation, Neuladen, das breitere Beet im Editor und axe.
- **App-Icons (T-79):**
  - Die Icons zeigen das Logo: den weißen Spross (lucide `Sprout`) auf einem abgerundeten Quadrat in der Primärfarbe.
  - Quelle ist `apps/web/public/favicon.svg`. Daraus rendert `pnpm --filter e2e icons` mit Chromium `favicon.ico` (32 px) und `apple-touch-icon.png` (180 px, eckig, weil iOS die Ecken selbst rundet).
  - `index.html` verlinkt alle drei Dateien.
  - Vite kopiert `public/` in den Build, der Deploy legt die Dateien neben `index.html` (no-cache). Pfade mit Dateiendung gehen nicht durch den SPA-Rewrite.
  - `app-icons.spec.ts` prüft Links und Auslieferung.
- **Linkvorschau (T-82):**
  - `index.html` trägt `description`, Open-Graph-Tags (`og:type`, `og:site_name`, `og:title`, `og:description`, `og:url`, `og:image` mit Typ, Größe und Alt-Text, `og:locale` `de_DE` mit `en_GB` als Alternative) und `twitter:card` (`summary_large_image`). Die Tags stehen statisch und auf Deutsch wie `lang="de"`, weil Crawler wie der von LinkedIn kein JavaScript ausführen.
  - `og:url` und `og:image` brauchen absolute URLs. Sie stehen fest mit der Domain von `prod` in `index.html`: Es gibt nur diese Stage, der Build bleibt damit stageunabhängig (die übrige Konfiguration kommt erst zur Laufzeit über `config.json`, die Crawler nicht lesen), und Dev-Server und Playwright brauchen keine Build-Variable. Der Smoke-Test prüft nach jedem Deploy, dass beide URLs zur deployten Domain passen; kommt eine Stage mit anderer Domain dazu, schlägt er dort fehl, und die Domain muss beim Vite-Build eingesetzt werden.
  - Das Vorschaubild `public/og-image.png` (1200 × 630, unter 300 KB) zeigt Logo, Name und Claim neben einem Sommerbeet im Editor. `pnpm --filter e2e og-image` erzeugt es neu (eigene Playwright-Konfiguration `playwright.og-image.config.ts`, Gastmodus mit Mock-API, Schrift Inter aus der App); exakt wie in der CI mit `pnpm --filter e2e test:docker -c playwright.og-image.config.ts`.
  - Auslieferung wie bei den App-Icons: Vite kopiert die Datei in den Build, Pfade mit Dateiendung gehen nicht durch den SPA-Rewrite; Infra bleibt unverändert.
  - `link-preview.spec.ts` prüft die Tags ohne JavaScript sowie Status, Typ, Größe und Abmessungen des Bilds. Nach einer Änderung von Bild oder Texten die Vorschau nach dem Deploy mit dem LinkedIn Post Inspector prüfen; er aktualisiert auch den Cache von LinkedIn.

## Schlichte Oberfläche

Grundsätze für neue und geänderte Seiten (aufgeräumt nach den „deslop-ui“-Regeln):

- **Wenig Text:** Seiten haben unter dem Titel keinen Untertitel, Karten keine Beschreibung, die nur wiederholt, was die Bedienelemente zeigen. Erklärungen bleiben dort, wo man sonst nicht handeln kann (Löschen, Datenschutz, Passwortregeln). Eingabefelder haben ein Label und darunter nur eine Fehlermeldung oder eine nötige Regel. Jede Angabe steht einmal pro Seite.
- **Keine Trennzeichen:** Angaben werden nicht mit „·“ oder „|“ verkettet. Mehrere Angaben stehen als Aufzählung mit Komma („Kreuzblütler, Starkzehrer“, „18 lebend, 12 verplant, 6 frei“), eine Erläuterung in Klammern („KW 41 (5. – 11. Oktober 2026)“), sonst als eigene Zeile.
- **Wenig Rahmen:** keine verschachtelten Rahmen (Listen in Panels trennen mit `divide-y`), Werte auf der Sortenseite ohne Rahmen. Farbe nur mit Bedeutung: Warnungen, Anpassungen, gute und schlechte Nachbarn.
- **Badges nur für Ausnahmen:** etwa „Überfällig“, „Angepasst“, „Eigene Sorte“; der Normalfall (Phase einer Charge, keine Warnungen) steht als schlichter Text oder gar nicht.
- **Nur Zahlen, mit denen man etwas tut:** keine Zähler als Zierde. Die Trefferzahl im Katalog hören nur Screenreader (`aria-live`).
- **Leere Bereiche:** Ein großer Leerzustand mit Icon nur, wenn der User selbst etwas anlegen kann (Beete, Anzucht); sonst eine Zeile Text (Warteschlange im Admin-Bereich).

## Mehrsprachigkeit

Umsetzung (Stand T-71, Epic #153): Grundlage plus Rahmen, Anmeldung, Profil, 404- und 403-Seite (T-66), Beetübersicht und Beet-Editor mit der Oberfläche des Assistenten (T-67), Anzucht, Katalog, Profil-Karten, Admin-Bereich, Gast-Import und Icon-Galerie (T-68). Damit ist die ganze Oberfläche zweisprachig. Seit T-69 schreibt auch die Regel-Engine Befunde, Wochenlabels und Fenstertexte in der Sprache des Users, seit T-70 kommen Validierungs- und Fehlermeldungen aus `packages/contracts` und den Services in beiden Sprachen, seit T-71 heißen die Sorten des Startkatalogs auf Englisch englisch (`plantName()`/`familyName()`, siehe [Katalog](catalog.md#sortennamen-in-zwei-sprachen)).
Noch deutsch bleiben die Antworten des Assistenten (T-72) und eigene Sorten, die so heißen, wie der User sie eingegeben hat.

- **Setup:** `src/lib/i18n.ts` initialisiert i18next synchron mit den gebündelten Texten, sodass schon der erste Render übersetzt ist. Deutsch ist Fallback und Quelle.
  - Die Texte liegen als TS-Objekte unter `src/locales/{de,en}/<bereich>.ts`, ein Namespace je Bereich: `common`, `layout`, `auth`, `profile`, `beds`, `editor`, `sowings` (Anzucht, Anzuchtplan, Aufgaben der Woche), `catalog` (Liste, Detailseite, Aussaatkalender, Formulare, Veröffentlichung, Icon-Galerie), `admin` und `guestImport`.
  - Codes aus den Contracts (Kategorie, Bedarf, Phase, Methode, Standzeit) haben keine Label-Tabellen mehr im Code; die Texte stehen unter dem Code als Schlüssel (`catalog:feeder.STARK`, `sowings:stage.SOWN`). Die Reihenfolge für Filter und Auswahllisten geben Listen wie `CATEGORIES`, `FEEDERS` (`lib/catalog.ts`), `STAGES` und `SOWING_FILTERS` (`lib/sowings.ts`), `SOWING_METHODS` (`lib/sowing.ts`) und `LIFECYCLE_TYPES` (`lib/plant-form.ts`) vor.
  - Texte mit Link mitten im Satz über `<Trans>` mit `components={{ catalog: <Link … /> }}` und `<catalog>…</catalog>` im Text (leerer Zustand der Anzucht, Anmeldehinweis der Veröffentlichung). Als Tag-Namen keine leeren HTML-Elemente wie `link`, `img` oder `br`: Der Parser schließt sie sofort, und der Text landet neben dem Link.
  - Jede englische Datei hat den Typ ihrer deutschen (`typeof de`). Ein fehlender oder zusätzlicher Schlüssel ist damit ein Typfehler.
  - Über `CustomTypeOptions` sind auch die Schlüssel in `t()` typisiert.
  - `src/locales/locales.test.ts` prüft zusätzlich, dass beide Sprachen dieselben Schlüssel haben und kein Text leer ist.
  - Pluralformen über i18next (`_one`/`_other`), Werte über `{{name}}`. React maskiert selbst, deshalb `escapeValue: false`.
- **Sprache:** `useLanguage()` (analog zu `useTheme()`) liefert `language` und `setLanguage()`. Die Wahl liegt nur im Browser (`localStorage`, Schlüssel `hochbeet-language`, Zugriffe in try/catch). Das Backend speichert keine Sprache.
  - Startwert über `detectLanguage()` in `src/lib/language.ts`: zuerst die gespeicherte Sprache. Sonst die erste Browsersprache aus `navigator.languages`, die die App kann (`de*` → Deutsch, `en*` → Englisch). Spricht der Browser keine davon, Englisch; ohne jede Browsersprache Deutsch.
  - Bei jedem Wechsel setzt `i18n.ts` `<html lang>`, `document.title` und die Standardmeldungen von Zod (`setZodLocale()` in `src/lib/zod-locale.ts`, `z.locales.de()` bzw. `z.locales.en()`).
- **Sprachwahl:** Karte „Sprache“ im Profil (`LanguageButtons`). Auf den Anmeldeseiten, also auch für Gäste, ein kleiner Umschalter neben dem Farbschema (`LanguageToggle`). Er nennt die jeweils andere Sprache in ihr selbst („English“ bzw. „Deutsch“, mit passendem `lang`). Bei mehr als zwei Sprachen wird daraus ein Menü.
- **Englisch = en-GB:** Datumsformate über `useDateLocale()` (date-fns `de` bzw. `enGB`, Woche ab Montag). Die Komponenten stellen in ihren Tasks darauf um.
- **Texte außerhalb von Komponenten:** Zod-Schemas mit eigenen Meldungen (`lib/auth/schemas.ts`), `authErrorMessage()` und `apiErrorMessage()` formulieren über `i18n.t()` erst beim Prüfen bzw. Aufrufen. So bleiben die Schemas Modulkonstanten und folgen trotzdem der aktuellen Sprache.
  - Reine Funktionen, die Texte liefern, bekommen die Sprache als Parameter (`language: Language`) und holen sich `i18n.getFixedT(language, '<bereich>')` bzw. `dateLocale(language)`. So bleiben sie ohne React in beiden Sprachen testbar, z. B. `formatPeriod()`, `formatDate()`, `checkEnd()` und `monthMarks()` in `src/lib/editor/`, `checkRenewals()`, `stockText()`, `originText()` und `linkedPlantingsText()` (`lib/sowings.ts`), `taskTitle()`/`taskDetail()` (`lib/weekly-tasks.ts`), `lifecycleText()`, `parseAdjustForm()`, `parsePlantForm()`, `parseSowingForm()`, `sowingLines()`, `sowingCalendar()`, `monthTicks()`, `frostText()`, `monthDayText()`/`monthNames()` und `describeGuestData()`. Komponenten reichen `useLanguage().language` durch.
  - Aufzählungen („A, B und C“ bzw. „A, B and C“) über `Intl.ListFormat` mit `intlLocale(language)` aus `src/lib/language.ts` (`de-DE` bzw. `en-GB`).
  - Datumsformate: wo möglich die Muster der Locale (`PPP` für „1. März 2026“ bzw. „1 March 2026“). Eigene Muster stehen als Text in den Locales (z. B. `editor:details.datePattern`).
- **Texte aus `@hochbeet/garden-rules`** (T-69): Die Regel-Engine kennt kein i18next; das Frontend gibt ihr die Sprache mit (`Language` und `RulesLocale` sind beide `'de' | 'en'`).
  - Befunde: `seasonFindings(…, { language, lastFrost, sowings })` (`lib/editor/warnings.ts`) reicht `locale` an `evaluateBed()` weiter, die Anzucht-Seite an `evaluateSowings()`. `FindingsList` und `SowingCard` zeigen `message` unverändert.
  - Wochen: `formatWeek(date, language)` (Beetübersicht, Wochenregler, Panel, Palette, Auspflanzen, Anzucht, Anzuchtplan, Aufgaben der Woche, `weekText()`), `weekHint(week, { locale })` (Aussaatkalender, Hinweis unter den KW-Feldern) und `windowText(window, year, language)` (`sowingLines()`).
- **API:** `createApiClient()` und `createApiStream()` senden die Sprache als `Accept-Language` (`currentLanguage()`). Die Services antworten damit in dieser Sprache (T-70, siehe [Backend](backend.md#sprache-der-fehlermeldungen)); `apiErrorMessage()` zeigt ihren `message` unverändert.
- **Meldungen der Contract-Schemas** (T-70): Die Schemas speichern Schlüssel (`messageKey()`), keine Texte.
  - Formulare mit `zodResolver` bekommen den Resolver über `withContractMessages(zodResolver(schema), language)` aus `src/lib/form-errors.ts` (Beet-Dialog).
  - Eigene Prüfungen mit `safeParseIn(schema, value, language)` und `localizeMessage(issue.message, language)` (`SowingFormDialog`, `parseSowingForm()`).
  - Die lokale API (`src/lib/local-api/`) und der Mock verhalten sich wie die Services: `error(key, status, issues?)` nimmt einen `ErrorKey`, `handle()` schreibt die Texte in der Sprache aus `Accept-Language` (`localizeResponse()`), `parseJson()` prüft mit den Zod-Meldungen dieser Sprache. Feste Texte, die der Agent auf Deutsch schreibt, gehen über `errorText()` und bleiben unverändert.
- **URLs** bleiben deutsch (`/beete`, `/anmelden`, …).
- **Lint-Regel:** `i18next/no-literal-string` (eslint-plugin-i18next, Modus `jsx-text-only`) aus `@hochbeet/eslint-config/i18n`, nur in `apps/web`. Feste Texte zwischen JSX-Tags sind ein Fehler; ausgenommen sind Tests und `src/routes/dev`. Attribute wie `aria-label` oder `placeholder` prüft die Regel nicht, dort gilt die Konvention. Das Plugin übersieht JSX in Pfeilfunktionen, die einer Konstanten zugewiesen sind (`const A = () => <p>…</p>`); Komponenten stehen deshalb als `function`.
- **Tests:**
  - Vitest läuft auf Deutsch (`src/test/setup.ts` setzt die Sprache vor und nach jedem Test zurück).
  - Die Playwright-Fixture hat die Option `language` (Standard `de`), die die Sprache vor dem ersten Laden in den `localStorage` schreibt. `null` lässt die App der Browsersprache (`locale`) folgen.
  - Einträge in `e2e/tests/pages.ts` mit `language: 'en'` laufen in axe-Prüfung und PR-Screenshots auf Englisch.

## Bedienung nach Gerät

| Aktion | Desktop | Smartphone |
| --- | --- | --- |
| Pflanze hinzufügen | Aus der Seitenleiste ins Beet ziehen | Sorte im Bottom-Sheet wählen, aufs Raster tippen, bestätigen |
| Verschieben | Ziehen | Long-Press (ca. 200 ms), dann ziehen |
| Reihe aufziehen | Startpunkt ziehen, Länge per Griff | Startpunkt tippen, Länge per Griff |
| Zoom/Pan | Mausrad und Ziehen des Hintergrunds | Pinch und Wischen |
| Details bearbeiten | Seitenpanel | Bottom-Sheet |

Auf dem Smartphone ist Zoom Pflicht: Ein 120 cm breites Beet ergibt auf 375 px nur etwa 15 px pro Rasterzelle. Touch-Ziele sind mindestens 44 px groß.

## Konfiguration zur Laufzeit

Die SPA lädt beim Start eine `config.json` mit UserPool-ID, Client-ID und Region und übergibt sie an `Amplify.configure`. Die Datei schreibt CDK beim Deploy in den Bucket. API-Aufrufe gehen relativ an `/api/...` auf derselben Domain.

```json
{ "region": "eu-central-1", "userPoolId": "eu-central-1_…", "userPoolClientId": "…" }
```

## Anmeldung

- **Auth-Adapter:** Die App spricht Cognito nur über das Interface `AuthAdapter` (`apps/web/src/lib/auth/`) an. In prod steckt Amplify dahinter (`aws-amplify/auth`, SRP, ohne Hosted UI). Der Dev-Server liefert `config.json` aus `apps/web/config.dev.json` mit `"authMode": "mock"`; dann übernimmt ein lokaler Mock mit Testusern (`test@example.com`, `admin@example.com`, Passwort `Gemuese1!`, Bestätigungscode `123456`). Der Mock wird nur in diesem Fall nachgeladen und läuft in prod nie.
- **Lokale API (`apps/web/src/lib/local-api/`):** Garden-Service (Beete, Pflanzungen, Anzucht-Chargen, Einstellungen) und der User-Teil des Catalog-Service (Katalogliste, eigene Sorten, Anpassungen) laufen auch komplett im Browser. Das ist Produktionscode und Grundlage für den Gastmodus (Epic #84).
  - `localRoutes({ repo, globals })` beantwortet die Routen mit denselben Contract-Schemas, Statuscodes und deutschen Fehlermeldungen wie die Services. `repo` liest und schreibt die Daten genau eines Users, `globals` liefert den globalen Katalog, auf dem Anpassungen und eigene Sorten aufbauen. IDs sind ULIDs aus dem Client.
  - Ein kleiner eigener Router (`router.ts`) ordnet Methode und Pfad zu, statt MSW zu nutzen: Produktionscode hängt so nicht an einer Mock-Bibliothek, und der Mock-Chunk ist von rund 330 kB auf 11 kB geschrumpft. Unbekannte Routen geben 404, ein voller Browser-Speicher (`QuotaExceededError`) 507 mit deutscher Meldung.
  - `createLocalFetch({ globals })` ist das `fetch` für Gäste und speichert unter dem Schlüssel `hochbeet-guest` im `localStorage`, als Umschlag `{ version, garden }`. Beim Lesen wird älterer Inhalt über Migrationsschritte (`migrations` in `store.ts`) auf die aktuelle Version gebracht und eintragsweise per zod geprüft: Ungültige Beete, Pflanzungen, Chargen, Anpassungen oder Sorten fallen einzeln weg, ebenso Pflanzungen ohne Beet; eine `sowingId` auf eine gelöschte Charge bleibt wie im Garden-Service stehen. Versionen: 2 bringt `origin` an Pflanzungen (T-51), 3 die Anzucht-Chargen (`sowings`, alte Daten starten mit einer leeren Liste, T-56), 4 die Ansicht (T-73: Gastdaten mit Beeten bekommen `settings.view: 'EXPERT'`, ein leerer Gastspeicher bleibt ohne Einstellungen und startet einfach wie ein neuer Gast). Unlesbarer Inhalt (kaputtes JSON, unbekannte oder neuere Version) wandert einmal nach `hochbeet-guest-backup`, und die App startet leer statt abzustürzen.
  - Veröffentlichen beantwortet die lokale API für Gäste mit 403; Admin-Routen gibt es dort nicht.
  - Das Modul wird nur per `import()` geladen und landet nicht im Haupt-Bundle.
  - `publicCatalog(baseFetch)` lädt den globalen Katalog einmal pro Sitzung über die öffentliche Route (`GET /api/catalog/public/plants`). Ist sie nicht erreichbar, antwortet die lokale API mit 503 und einer deutschen Meldung und versucht es beim nächsten Request erneut.
- **Gastmodus** (Epic #84, T-38): Besucher planen ohne Konto, ihre Daten bleiben im Browser.
  - Start über „Ohne Konto ausprobieren“ auf Anmelde- und Registrierungsseite. `useAuth()` liefert dann `guest: true` und keinen `user`; das Flag `hochbeet-guest-mode` im `localStorage` hält den Modus über Reloads. Eine Anmeldung beendet ihn immer; ein angemeldeter User ist nie zugleich Gast.
  - `ApiProvider` gibt Gästen einen API-Client ohne Token, dessen `fetch` die lokale API beim ersten Aufruf nachlädt (`createLocalFetch()` auf `hochbeet-guest`). Nur der öffentliche Katalog geht an den Server; Garden-Service und User-Routen des Catalog-Service sehen von Gästen keinen einzigen Request. UI und Query-Hooks sind für Gäste und User dieselben.
  - Jede Identität (User, Gast, abgemeldet) bekommt einen eigenen Query-Cache, damit nach einem Wechsel keine zwischengespeicherten Daten der vorherigen sichtbar sind.
  - Router: Gäste dürfen in den App-Bereich (`/beete`, Editor, Katalog, eigene Sorten). `/profil` und `/admin` schicken sie wie Abgemeldete zur Anmeldung; in der Navigation fehlen beide (`accountOnly` in `nav-items.ts`). Ihre Ansicht wechseln Gäste deshalb nur im Editor. „Für alle vorschlagen“ ersetzt ein Hinweis zur Anmeldung.
  - Ein Hinweis über jeder Seite (`GuestBanner`) sagt, dass die Beete nur in diesem Browser liegen, und verlinkt Registrierung und Anmeldung. „Gastmodus beenden“ fragt, ob die Daten für später bleiben oder gelöscht werden.
  - Meldet sich ein Gast an oder registriert sich, bleiben seine lokalen Daten erhalten, bis er sie übernimmt oder verwirft (siehe [Übernahme aus dem Gastmodus](./garden.md#übernahme-aus-dem-gastmodus)).
- **Mock-API:** Mit `"apiMode": "mock"` in `config.dev.json` beantwortet `createMockFetch()` (`apps/web/src/mocks/`) alle Aufrufe unter `/api/*` direkt im Browser, ohne Service-Worker. Wie der Auth-Mock wird sie nur in diesem Fall nachgeladen.
  - Sie nimmt pro Request den User aus dem Mock-Token und nutzt für ihn die lokale API (`localRoutes()` mit `MockStore.repository(userId)`). Dazu kommen die Routen, die es nur für angemeldete User gibt und die über User hinweg arbeiten: Veröffentlichung und Admin (`mockRoutes()` in `handlers.ts`).
  - Daten liegen pro Testuser im `localStorage` (`hochbeet-mock-api`), der globale Katalog liegt gemeinsam für alle Testuser daneben (`hochbeet-mock-catalog`, Startkatalog, bis Admins ihn ändern). Der Mock-Token `mock-id-token.<email>|admins` trägt die Gruppen wie `cognito:groups`; ohne Token antwortet sie mit 401, außer für den öffentlichen Katalog (`publicRoutes()`).
  - Playwright startet jeden Test mit leerem Speicher und kann Daten per `addInitScript` vorbelegen.
- **Ansicht (T-73):** `useView()` aus `lib/view.ts` liest die Ansicht aus `useGardenSettings()` (`undefined`, solange sie laden) und speichert einen Wechsel optimistisch: Der Cache ändert sich sofort und springt bei einem Fehler zurück. Gespeichert wird mit dem geladenen letzten Frost, deshalb warten die Umschalter, bis die Einstellungen da sind. Umschalter in `components/ViewChoice.tsx`: `ViewSwitch` (kompakt im Editor-Kopf ab `md`, der Satz als `title`) und `ViewOptions` (beide Ansichten mit Satz, im Profil und auf dem Telefon im Menü „Mehr“ des Editors, einem Bottom-Sheet). Die Gruppe der Zoom-Knöpfe heißt deshalb „Ausschnitt“ statt „Ansicht“.
- **API-Zugriff:** `ApiProvider` stellt `useApi()` bereit. Die Query-Hooks liegen in `apps/web/src/lib/garden.ts` (`useBeds`, `useBedWithPlantings`, `usePlants`, `useSaveBed`, `useDeleteBed`, `useSavePlanting`, `useDeletePlanting`, `useSowings`, `useSaveSowing`, `useDeleteSowing`, `useAllPlantings`, `useAdjustPlant`, `useSaveOwnPlant`, `useRequestPublication`, `usePublicationQueue`, `useDecidePublication`, `useSaveGlobalPlant`). Nach Änderungen wird die Beetliste neu geladen. Weil die verplante Menge einer Charge aus den Pflanzungen kommt, laden Änderungen an Pflanzungen und das Löschen eines Beets auch die Chargen neu.
- **Profil (`/profil`):** Karten „Konto“, „Darstellung“, „Sprache“, „Ansicht“, „Garten“, für Assistenz-Tester „Beet-Assistent“ und zuletzt „Konto löschen“. „Ansicht“ (`components/profile/ViewCard.tsx`) zeigt die beiden Ansichten mit je einem Satz (`ViewOptions`). „Garten“ (`components/profile/GardenSettingsCard.tsx`, T-53) stellt den letzten Frost mit zwei Auswahllisten (Tag, Monat) ohne Jahr ein; der Tag bleibt im Monat (31. März → 30. April). „Speichern“ und „Auf 15. Mai zurücksetzen“ (nur sichtbar, wenn ein anderer Tag gespeichert ist) schreiben über `useSaveGardenSettings()`, gelesen wird mit `useGardenSettings()` (`lib/garden.ts`); Texte und Monatslogik in `lib/garden-settings.ts`.
- **Konto löschen (T-84):** `DeleteAccountCard` (`components/profile/`) öffnet einen Dialog (`alertdialog`), der erst nach Eintippen der eigenen E-Mail-Adresse löscht (ohne Groß-/Kleinschreibung und Leerzeichen am Rand). `useDeleteAccount()` aus `lib/account.ts` ruft `deleteAccountData()` auf: `DELETE /api/garden/account`, `DELETE /api/catalog/account` (Garden zuerst, damit nach einem abgebrochenen Versuch keine Pflanzung auf eine gelöschte eigene Sorte zeigt) und für Mitglieder der Assistent-Gruppen `{ account: 'delete' }` an den Assistenten, in dieser Reihenfolge und mit Abbruch beim ersten Fehler. Erst danach löscht `deleteAccount()` aus `useAuth()` den Cognito-User mit seinem eigenen Token (Amplify `deleteUser`, im Mock das Konto) und meldet ab; der Query-Cache wird geleert, die App geht auf `/anmelden?hinweis=geloescht`. So bleiben nie Daten ohne Konto: Schlägt ein Schritt fehl, zeigt der Dialog die Meldung, das Konto bleibt, und ein neuer Versuch beginnt wieder vorn (alle Schritte sind idempotent). Während des Löschens lässt sich der Dialog nicht schließen. Gäste sehen die Karte nicht. In Playwright scheitert ein Mock-Request einmal mit 500, wenn er in `MOCK_FAILURES_KEY` (`src/mocks/store.ts`) steht.
- **Beetübersicht (`/beete`):**
  - Kartenraster mit maßstäblicher Mini-Vorschau. Sie zeigt die Standflächen der Pflanzungen, die in der laufenden Woche im Beet stehen, in der Farbe der Sorte. Unter dem Namen stehen nur die Maße und, falls vorhanden, die Warnungen der Saison; die Woche nennt die Karte „Aufgaben“ darüber.
  - Dialog „Beet anlegen“ bzw. „Beet bearbeiten“ mit Name, Breite, Tiefe und Reihenrichtung. Die Reihenrichtung ist als Skizze erklärt und folgt dem Standard (parallel zur kürzeren Kante), bis der User selbst wählt.
  - Löschen fragt nach und weist darauf hin, dass die Pflanzungen mitgelöscht werden.
  - Ohne Beete erscheint ein leerer Zustand mit der Einladung zum ersten Beet.
- **Anzucht (`/anzucht`, T-57):** `routes/SowingsPage.tsx` mit `components/sowings/` (`SowingCard`, `SowingFormDialog`, `DeleteSowingDialog`); Logik in `lib/sowings.ts`, Daten über `useSowings()` und `usePlants()`. Auch für Gäste, Navigationspunkt „Anzucht“ zwischen „Beete“ und „Katalog“; in der einfachen Ansicht fehlt er (`expertOnly` in `nav-items.ts`, solange die Einstellungen laden, bleibt er stehen), die Route bleibt für bestehende Links erreichbar.
  - Chargen gruppiert nach Jahr (neuestes zuerst), im Jahr nach Aussaatwoche; Filter „Aktiv“ (Phase ≠ `DONE`, Standard), „Abgeschlossen“, „Alle“.
  - Jede Karte zeigt Icon, Sorte, Aussaatwoche (`formatWeek()`), Phase, Standort, geplantes Auspflanzen, Notiz und den Bestand: vor der Keimung „24 gesät“ bzw. „24 geplant“ (mit „, 12 verplant“, sobald Pflanzungen verknüpft sind), danach „18 lebend, 12 verplant, 6 frei“. Die Phase steht als schlichter Text oben rechts, nicht als Badge. Verplant ist `plannedCount()` mit der effektiven Sorte; ist die Sorte unbekannt, steht „–“, und frei darf negativ werden, wenn mehr verplant ist, als lebt.
  - Schnellaktionen unten auf der Karte (auf dem Telefon mit dem Daumen erreichbar, 44 px hoch): „Weiter: <Phase>“ bis „Abhärten“, beim Schritt auf „Gekeimt“ wird der Bestand mit der gesäten Menge vorbelegt („18 von 24 gekeimt“); Stepper für den Bestand ab der Keimung; „Abschließen“ (Bestand 0, Phase `DONE`); Bearbeiten; Löschen mit Rückfrage, die verknüpfte Pflanzungen und ihre Beete nennt. Jede Aktion speichert sofort.
  - Dialog „Neue Anzucht“: Sorte per Suche (Sorten mit Vorkultur zuerst, `plantsForSowing()`), Aussaatwoche als Datum, das auf den Montag fällt, gesäte Menge, Standort, Notiz. Das geplante Auspflanzen folgt Sorte und Woche (`defaultTransplantDate()`: Aussaat plus `propagationWeeks.max`, bei frostempfindlichen Sorten frühestens der Montag nach dem letzten Frost des Users), bis der User es selbst setzt. Neue Chargen ab der laufenden Woche sind gesät, spätere geplant; der Bestand beginnt bei 0. Bearbeiten ändert zusätzlich Phase und Bestand.
  - Befunde an der Charge (`evaluateSowings()` mit dem letzten Frost des Users, T-59) stehen als Liste „Hinweise zur Anzucht“ auf der Karte: Warnungen rot, Hinweise dezent. Im Editor übergibt `seasonFindings()` die Chargen an `evaluateBed()`; Befunde an Pflanzungen aus der Anzucht erscheinen dort in der Warnliste und über `data-status`.
  - Auf allen Breiten Karten (ab `lg` zwei Spalten) statt einer Tabelle: Eine Charge hat zu viele Aktionen für eine Tabellenzeile.
  - Ohne Chargen ein leerer Zustand mit Erklärung und Link zum Katalog (dort zeigt jede Sorte ihren Aussaatkalender).
- **Anzuchtplan (T-60):** Dialog `SowingPlanDialog` (`components/sowings/`), geöffnet über „Anzuchtplan“ auf `/anzucht` und in der Beetübersicht; Logik in `lib/sowing-plan.ts`. Die Pflanzungen aller Beete lädt `useAllPlantings()` (`lib/garden.ts`) je Beet über denselben Cache wie Editor und Beetkarten; ein eigener Endpunkt ist nicht nötig.
  - `buildSowingPlan(beds, plantings, plants, sowings, { today, reserve })` nimmt Pflanzungen mit Herkunft `TRANSPLANT`, ohne Charge (oder mit gelöschter), mit Start ab der laufenden Woche, nicht in der ersten Woche entfernt, und einer Sorte mit `method` `PRESOW` oder `BOTH`.
  - Aussaatwoche (`sowWeekFor()`): Pflanzwoche minus `propagationWeeks.max`; liegt sie außerhalb von `presowWeeks`, rückt sie Woche für Woche später, höchstens bis Pflanzwoche minus `propagationWeeks.min`, bis sie ins Fenster passt (sonst bleibt die längste Dauer). Vergangene Wochen fallen weg. Ist jede mögliche Woche vorbei, ist die Zeile „Zu spät zum Vorziehen – Jungpflanzen kaufen?“, steht auf der laufenden Woche und ist zunächst abgewählt.
  - Eine Zeile je Sorte und Aussaatwoche (sortiert nach Woche, dann Name): benötigt = Summe von `plantCount()`, mit Reserve = aufgerundet `benötigt × 1,3`, mindestens eins mehr (`withReserve()`, höchstens 9999), pro Zeile änderbar; dazu früheste Pflanzwoche und Beete.
  - „Chargen anlegen“ (`saveSowingPlan()`): je gewählter Zeile `POST /api/garden/sowings` mit Phase `PLANNED`, Bestand 0, gesät = Menge mit Reserve und `plannedTransplantDate` = früheste Pflanzwoche (fehlt, wenn sie die Aussaatwoche ist), dann `PUT` jeder Pflanzung der Zeile mit `sowingId`. Danach werden Beete und Chargen neu geladen; verknüpfte Pflanzungen fallen aus dem Plan. Bei Fehlern bleibt der Dialog offen, die betroffenen Zeilen zeigen `apiErrorMessage()`; bereits angelegte Chargen merkt sich der Dialog je Zeile, sodass ein neuer Versuch nur noch verknüpft und nichts doppelt anlegt.
  - Tabelle mit drei schmalen Spalten neben der Auswahl (Sorte und Aussaat, benötigt, mit Reserve), damit sie auch auf dem Telefon ohne Querscrollen passt; das Sorten-Icon erscheint erst ab `sm`.
- **Aufgaben der Woche (T-61):** Karte `WeeklyTasksCard` (`components/sowings/`) oben auf `/anzucht` und kompakt in der Beetübersicht (nur mit Beeten), Logik in `lib/weekly-tasks.ts`. Aufgaben werden nie gespeichert, sondern bei jedem Rendern aus Chargen, Beeten und Pflanzungen (`useAllPlantings()`) berechnet.
  - `weeklyTasks(week, { beds, plantings, sowings, plants, lastFrost })` liefert für den Montag `week`:
    - **Aussäen:** Charge `PLANNED` mit `sowDate` ≤ Woche.
    - **Pikieren:** Charge `GERMINATED`, Sorte mit `prickOutWeeks`, `sowDate` + `prickOutWeeks` ≤ Woche. Sorten ohne `prickOutWeeks` werden nicht pikiert und bekommen keine Aufgabe.
    - **Abhärten:** Charge `SOWN`, `GERMINATED` oder `PRICKED` (geplante bekommen erst „Aussäen“), ab zwei Wochen vor dem Auspflanzen. Auspflanzen = früheste verknüpfte Pflanzung, sonst `plannedTransplantDate`, sonst `defaultTransplantDate()` (längste Anzuchtdauer, bei frostempfindlichen Sorten nach dem letzten Frost des Users; dafür `lastFrost`).
    - **Auspflanzen / Direkt säen / Pflanzen setzen:** je Beet die Pflanzungen mit Start in der Woche (nicht in der ersten Woche entfernt), getrennt nach verknüpfter Charge, `DIRECT_SOW` und `TRANSPLANT` ohne (oder mit gelöschter) Charge („Jungpflanzen besorgen“), mit Stückzahlen über `plantCount()`.
  - Überfällig: Aussäen und Pikieren nach ihrer Woche, Abhärten ab der Woche des Auspflanzens. Überfällige Aufgaben bleiben, bis sie abgehakt sind, und stehen zuerst; dann die Anzucht nach Woche und Name, dann die Beete in der Reihenfolge der Beetliste.
  - Umschalter „Diese Woche“/„Nächste Woche“: die nächste Woche zeigt nur, was dort neu hinzukommt (`newTasks()`, Aufgaben mit `since` = Woche), damit nichts doppelt erscheint.
  - Abhaken (Checkbox, benannt nur mit dem Titel; „Überfällig“ und Details als Beschreibung) speichert die Charge über `useSaveSowing()` mit `taskDone()`: Aussäen → `SOWN`, Pikieren → `PRICKED`, Abhärten → `HARDENING` (überspringt es die Keimung, startet der Bestand wie dort beim gesäten Wert). Beet-Aufgaben verlinken auf `/beete/$bedId?woche=<Montag>`; der Editor startet dann in dieser Woche (`parseBedEditorSearch()` in `lib/editor/search.ts`).
  - Kompakt (Beetübersicht): ohne Details, Beet-Aufgaben zuerst, höchstens vier, der Rest über „n weitere Aufgaben in der Anzucht“.
- **Seiten:** `/anmelden`, `/registrieren` (mit Bestätigungscode) und `/passwort-vergessen`, mit react-hook-form, Zod und Fehlermeldungen in der Sprache der App. Die Passwortregeln spiegeln die Policy des User Pools. Fehler bei der Anmeldung verraten nicht, ob ein Konto existiert.
- **Geschützte Routen:** Alles außer den drei Auth-Seiten, den rechtlichen Seiten und der Entwicklerseite `/dev/icons` verlangt eine Anmeldung. Ohne Login leitet der Router auf `/anmelden?redirect=<Pfad>` um und kehrt danach dorthin zurück; Weiterleitungen gehen nur auf Pfade der App. Der Admin-Bereich und sein Navigationseintrag erscheinen nur für die Gruppe `admins` (Claim `cognito:groups` im ID-Token); alle anderen sehen unter `/admin` eine 403-Seite. Das ist reine Bedienführung; geschützt werden die Admin-Daten im Catalog-Service.
- **Datenschutz und Impressum (T-83):** `/datenschutz` und `/impressum` hängen mit eigenem `LegalLayout` (`src/routes/legal/`) direkt an der Root-Route und sind abgemeldet, im Gastmodus und angemeldet erreichbar. Texte im Namespace `legal`, Absätze als Listen mit den Tags `<github>`, `<mail>`, `<authority>` und `<strong>`, die `splitTags()` aus `src/lib/legal.ts` in React-Elemente zerlegt (kein HTML; `Trans` scheitert an typisierten Schlüsseln für Listen). Betreiberdaten, Repository und Stand stehen dort als Konstanten. `LegalLinks` verlinkt beide Seiten und GitHub in der Seitenleiste (eingeklappt als Icons), am Seitenende auf dem Telefon, auf den Anmeldeseiten und auf den rechtlichen Seiten selbst; die Registrierung verweist auf die Datenschutzerklärung. Die Erklärung beschreibt, was der Code tut: Wer Datenverarbeitung ändert (neue Dienste, Logs, Speicherdauer, Browser-Speicher), passt sie im selben PR an und setzt `PRIVACY_UPDATED`.
- **API-Client:** `createApiClient()` in `apps/web/src/lib/api.ts` sendet das ID-Token als `Authorization: Bearer …` und die Sprache als `Accept-Language` an `/api/...`.
