/**
 * Privacy policy and imprint (T-83). Paragraphs may hold the tags `<github>`, `<mail>` and
 * `<authority>` (links) and `<strong>`; `{{email}}` is the operator's address.
 */
export const legal = {
  back: 'Zurück zur App',
  updated: 'Stand: {{date}}',
  links: {
    label: 'Rechtliches',
    privacy: 'Datenschutz',
    imprint: 'Impressum',
    openSource: 'Open Source auf GitHub',
  },
  privacy: {
    title: 'Datenschutzerklärung',
    intro:
      'Hier steht, welche Daten der Hochbeet-Planer verarbeitet, wo sie liegen und wie lange. Die Beschreibung folgt dem, was der Code tatsächlich tut.',
    sections: {
      controller: {
        title: 'Verantwortlich',
        body: ['Verantwortlich für die Verarbeitung personenbezogener Daten in dieser App ist:'],
      },
      summary: {
        title: 'Kurz gesagt',
        body: [
          'Der Hochbeet-Planer ist ein privates, nicht kommerzielles Projekt. Er zeigt keine Werbung, nutzt keine Analyse- oder Tracking-Dienste und setzt keine Cookies.',
          'Du kannst die App ohne Konto im Gastmodus nutzen. Dann bleiben deine Beete nur in deinem Browser.',
          'Mit Konto liegen deine Daten bei Amazon Web Services in Frankfurt am Main. Sie werden weder verkauft noch an Dritte für deren Zwecke weitergegeben.',
          'Der Quelltext ist offen: Was hier steht, kannst du auf <github>GitHub</github> nachprüfen.',
        ],
      },
      hosting: {
        title: 'Hosting bei Amazon Web Services',
        body: [
          'Die App läuft bei Amazon Web Services EMEA SARL, 38 Avenue John F. Kennedy, L-1855 Luxemburg („AWS“), die Daten in meinem Auftrag verarbeitet (Art. 28 DSGVO). Gespeichert wird in der Region Frankfurt am Main (eu-central-1). Die Seiten liefert das Content Delivery Network Amazon CloudFront über Server in deiner Nähe aus, die auch außerhalb der EU liegen können.',
          'AWS gehört zur Amazon.com, Inc. in den USA; ein Zugriff von US-Behörden lässt sich deshalb nicht ganz ausschließen. Amazon ist nach dem EU-U.S. Data Privacy Framework zertifiziert, zusätzlich gelten die Standardvertragsklauseln der EU-Kommission aus dem Datenverarbeitungszusatz von AWS.',
          'Rechtsgrundlage ist mein berechtigtes Interesse an einem sicheren und zuverlässigen Betrieb (Art. 6 Abs. 1 lit. f DSGVO) und, wenn du ein Konto hast, die Erfüllung des Nutzungsverhältnisses (Art. 6 Abs. 1 lit. b DSGVO).',
        ],
      },
      visit: {
        title: 'Beim Aufruf der App',
        body: [
          'Dein Browser übermittelt beim Aufruf technisch notwendige Daten wie IP-Adresse, Zeitpunkt, aufgerufene Adresse und Browser-Kennung. AWS verarbeitet sie, um die Seiten auszuliefern. Die App selbst schreibt dazu keine Zugriffsprotokolle und speichert keine IP-Adressen.',
          'Schriften und alle übrigen Dateien kommen vom eigenen Server; es werden keine Inhalte von Drittanbietern nachgeladen.',
        ],
      },
      guest: {
        title: 'Gastmodus',
        body: [
          'Im Gastmodus liegen deine Beete, Pflanzungen, Anzucht und eigenen Sorten nur im lokalen Speicher deines Browsers und werden nicht an den Server übertragen. Vom Server lädt die App nur den Pflanzenkatalog, ohne Daten über dich.',
          'Löschst du die Website-Daten deines Browsers, sind auch diese Daten weg. Legst du später ein Konto an, kannst du sie dorthin übernehmen.',
        ],
      },
      account: {
        title: 'Konto',
        body: [
          'Für ein Konto brauchst du nur eine E-Mail-Adresse und ein Passwort. Die Anmeldung läuft über Amazon Cognito (AWS, Frankfurt); dein Browser spricht dafür direkt mit Cognito. Das Passwort wird weder im Klartext übertragen noch so gespeichert. Zur Bestätigung schickt dir Cognito einen Code per E-Mail.',
          'Die Adresse muss nicht deinen Namen verraten, und du darfst auch eine Wegwerf-Adresse nutzen. Beachte nur: Den Bestätigungscode musst du einmal empfangen können, und „Passwort vergessen“ funktioniert nur, solange die Adresse noch Mails bekommt.',
          'Anmeldungen und Registrierungen hält AWS mit IP-Adresse und Konto-ID im Ereignisverlauf von AWS CloudTrail fest. Dieser Verlauf lässt sich nicht abschalten und wird nach 90 Tagen automatisch gelöscht. Ich sehe ihn mir nur bei Fehlern oder Missbrauch an.',
          'Rechtsgrundlage ist die Erfüllung des Nutzungsverhältnisses (Art. 6 Abs. 1 lit. b DSGVO), für den Ereignisverlauf mein berechtigtes Interesse an der Sicherheit des Dienstes (Art. 6 Abs. 1 lit. f DSGVO).',
        ],
      },
      garden: {
        title: 'Deine Gartendaten',
        body: [
          'Mit Konto speichert die App deine Beete, Pflanzungen, Anzucht-Chargen, eigenen Sorten, Anpassungen am Katalog und Garten-Einstellungen (zum Beispiel den letzten Frost und die Ansicht) verschlüsselt in einer Datenbank (Amazon DynamoDB, Frankfurt), verknüpft mit deiner Konto-ID. In der App sieht sie niemand außer dir.',
          'Gegen Datenverlust hält die Datenbank Sicherungen der letzten 35 Tage; gelöschte Daten verschwinden spätestens danach auch dort.',
          'Rechtsgrundlage ist die Erfüllung des Nutzungsverhältnisses (Art. 6 Abs. 1 lit. b DSGVO).',
        ],
      },
      publication: {
        title: 'Eigene Sorten veröffentlichen',
        body: [
          'Schlägst du eine eigene Sorte für den gemeinsamen Katalog vor, sehen die Administratoren die Angaben zur Sorte, nicht aber deine E-Mail-Adresse. Nehmen sie den Vorschlag an, wird die Sorte Teil des Katalogs, den alle sehen; von wem sie stammt, ist dort nicht zu sehen.',
        ],
      },
      assistant: {
        title: 'Beet-Assistent',
        body: [
          'Den Beet-Assistenten können bisher nur freigeschaltete Konten nutzen. Stellst du ihm eine Frage, gehen sie, der bisherige Verlauf der Unterhaltung, deine Vorlieben und die nötigen Daten deines Gartens an das Sprachmodell Claude Haiku, das AWS über Amazon Bedrock in Rechenzentren in der EU betreibt. Der Hersteller Anthropic erhält dabei keine Daten, und AWS nutzt sie nicht zum Training von Modellen.',
          'Eine Schutzfunktion (Amazon Bedrock Guardrails) prüft Fragen und Antworten auf Inhalte, die nicht zum Garten passen.',
          'Unterhaltungen speichert Amazon Bedrock AgentCore Memory 7 Tage, damit der Assistent den Zusammenhang kennt. Vorlieben, die er sich daraus merkt (zum Beispiel „Ich gärtnere ohne Torf“), bleiben, bis du sie im Profil löschst.',
          'Für das Tageskontingent zählt die App deine Fragen; der Zähler verfällt von selbst. Ablauf, Dauer und Ressourcenverbrauch der Anfragen werden für Fehlersuche und Kostenkontrolle ohne Fragen und Antworten 30 Tage protokolliert.',
          'Rechtsgrundlage ist die Erfüllung des Nutzungsverhältnisses (Art. 6 Abs. 1 lit. b DSGVO).',
        ],
      },
      logs: {
        title: 'Protokolle',
        body: [
          'Die Server protokollieren Zugriffe auf die Schnittstellen der App mit Zeitpunkt, Adresse, Statuscode, Dauer und deiner Konto-ID, aber ohne IP-Adresse, dazu Fehlermeldungen. Diese Protokolle (Amazon CloudWatch) werden nach 30 Tagen gelöscht und dienen nur der Fehlersuche und dem Schutz vor Missbrauch (Art. 6 Abs. 1 lit. f DSGVO).',
        ],
      },
      storage: {
        title: 'Speicher im Browser',
        body: [
          'Die App legt im lokalen Speicher deines Browsers nur ab, was sie zum Funktionieren braucht: deine Anmeldung, im Gastmodus deine Gartendaten und deine Einstellungen zu Sprache, Farbschema und Seitenleiste. Dafür ist keine Einwilligung nötig (§ 25 Abs. 2 Nr. 2 TDDDG). Du kannst diese Daten jederzeit in deinem Browser löschen.',
        ],
      },
      deletion: {
        title: 'Speicherdauer und Löschung',
        body: [
          'Konto und Gartendaten bleiben gespeichert, solange du dein Konto hast. Willst du es löschen, schreib an <mail>{{email}}</mail>. Ich lösche dann Konto und alle Daten innerhalb eines Monats; aus den Sicherungen verschwinden sie spätestens 35 Tage danach.',
        ],
      },
      rights: {
        title: 'Deine Rechte',
        body: [
          'Du hast das Recht auf Auskunft (Art. 15 DSGVO), Berichtigung (Art. 16), Löschung (Art. 17), Einschränkung der Verarbeitung (Art. 18), Datenübertragbarkeit (Art. 20) und Widerspruch gegen Verarbeitungen aus berechtigtem Interesse (Art. 21). Schreib dafür einfach an <mail>{{email}}</mail>.',
          'Außerdem kannst du dich bei einer Datenschutz-Aufsichtsbehörde beschweren, etwa bei der für mich zuständigen: <authority>Bayerisches Landesamt für Datenschutzaufsicht</authority>, Promenade 18, 91522 Ansbach.',
          'Es gibt keine automatisierten Entscheidungen und keine Profilbildung im Sinne von Art. 22 DSGVO.',
        ],
      },
      openSource: {
        title: 'Open Source',
        body: [
          'Der Hochbeet-Planer ist Open Source unter der MIT-Lizenz. Den vollständigen Quelltext, auch von Server und Infrastruktur, findest du auf <github>GitHub</github>. Dort kannst du nachprüfen, welche Daten die App verarbeitet, und Fehler oder Fragen als Issue melden.',
        ],
      },
    },
  },
  imprint: {
    title: 'Impressum',
    provider: 'Angaben gemäß § 5 DDG',
    country: 'Deutschland',
    email: 'E-Mail: <mail>{{email}}</mail>',
    sections: {
      responsible: {
        title: 'Verantwortlich für den Inhalt',
        body: ['Verantwortlich nach § 18 Abs. 2 MStV: {{name}}, Anschrift wie oben.'],
      },
      project: {
        title: 'Über dieses Projekt',
        body: [
          'Der Hochbeet-Planer ist ein privates, nicht kommerzielles Projekt. Der Quelltext steht unter der MIT-Lizenz auf <github>GitHub</github>, ebenso die Daten des Pflanzenkatalogs.',
        ],
      },
      content: {
        title: 'Haftung für Inhalte',
        body: [
          'Pflanzabstände, Nachbarschaften, Termine und Hinweise sind mit Sorgfalt zusammengestellt, aber ohne Gewähr für Richtigkeit und Vollständigkeit. Antworten des Beet-Assistenten erzeugt ein Sprachmodell; sie können Fehler enthalten. Wird mir ein Rechtsverstoß bekannt, entferne ich den Inhalt umgehend.',
        ],
      },
      links: {
        title: 'Haftung für Links',
        body: [
          'Die App verlinkt auf Seiten anderer Anbieter, auf deren Inhalte ich keinen Einfluss habe. Für sie ist der jeweilige Anbieter verantwortlich. Wird mir ein Rechtsverstoß bekannt, entferne ich den Link umgehend.',
        ],
      },
    },
  },
};
