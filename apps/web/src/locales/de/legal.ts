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
    intro: 'Hier steht, welche Daten der Hochbeet-Planer verarbeitet, wozu und wie lange.',
    contact:
      'E-Mail: <mail>{{email}}</mail>. Schreibst du mir, nutze ich deine Nachricht nur, um dir zu antworten.',
    sections: {
      controller: {
        title: 'Verantwortlich',
        body: ['Verantwortlich für die Verarbeitung personenbezogener Daten in dieser App ist:'],
      },
      summary: {
        title: 'Kurz gesagt',
        body: [
          'Der Hochbeet-Planer ist ein privates, nicht kommerzielles Projekt: keine Werbung, kein Tracking, keine Cookies.',
          'Ohne Konto, im Gastmodus, bleiben deine Beete nur in deinem Browser.',
          'Mit Konto liegen deine Daten bei Amazon Web Services in Frankfurt am Main. Sie werden weder verkauft noch für fremde Zwecke weitergegeben.',
          'Der Quelltext ist offen: Was hier steht, kannst du auf <github>GitHub</github> nachprüfen.',
        ],
      },
      hosting: {
        title: 'Hosting bei Amazon Web Services',
        body: [
          'Die App läuft bei Amazon Web Services EMEA SARL, Luxemburg („AWS“), die Daten in meinem Auftrag verarbeitet (Art. 28 DSGVO). Gespeichert wird in Frankfurt am Main. Die Seiten liefert Amazon CloudFront aus, auch über Server außerhalb der EU.',
          'Beim Aufruf verarbeitet AWS technisch nötige Daten wie deine IP-Adresse, um die Seiten auszuliefern. Die Seitenaufrufe selbst werden nicht protokolliert.',
          'AWS gehört zur Amazon.com, Inc. in den USA. Für Übermittlungen dorthin gelten das EU-U.S. Data Privacy Framework und die Standardvertragsklauseln der EU-Kommission.',
          'Rechtsgrundlage ist mein berechtigtes Interesse an einem sicheren Betrieb (Art. 6 Abs. 1 lit. f DSGVO), mit Konto die Erfüllung des Nutzungsverhältnisses (Art. 6 Abs. 1 lit. b DSGVO).',
        ],
      },
      guest: {
        title: 'Gastmodus',
        body: [
          'Im Gastmodus liegen deine Daten nur im lokalen Speicher deines Browsers und gehen nicht an den Server. Löschst du die Website-Daten deines Browsers, sind sie weg; legst du ein Konto an, kannst du sie übernehmen.',
        ],
      },
      account: {
        title: 'Konto',
        body: [
          'Für ein Konto brauchst du eine E-Mail-Adresse und ein Passwort. Die Anmeldung läuft über Amazon Cognito (AWS); zur Bestätigung bekommst du einen Code per E-Mail. Ohne diese Angaben gibt es kein Konto, der Gastmodus bleibt aber nutzbar.',
          'Eine Wegwerf-Adresse ist in Ordnung. „Passwort vergessen“ funktioniert dann nur, solange sie noch Mails empfängt.',
          'Rechtsgrundlage ist die Erfüllung des Nutzungsverhältnisses (Art. 6 Abs. 1 lit. b DSGVO).',
        ],
      },
      garden: {
        title: 'Deine Gartendaten',
        body: [
          'Mit Konto speichert die App deine Beete, Pflanzungen, Anzucht, eigenen Sorten und Einstellungen in einer Datenbank bei AWS in Frankfurt, verknüpft mit deiner Konto-ID. Schlägst du eine Sorte für den gemeinsamen Katalog vor, sehen die Administratoren ihre Angaben, nicht aber deine E-Mail-Adresse. Nehmen sie die Sorte an, ist sie Teil des öffentlichen Katalogs, ohne Hinweis auf dich.',
          'Rechtsgrundlage ist die Erfüllung des Nutzungsverhältnisses (Art. 6 Abs. 1 lit. b DSGVO).',
        ],
      },
      assistant: {
        title: 'Beet-Assistent',
        body: [
          'Den Beet-Assistenten können bisher nur freigeschaltete Konten nutzen. Deine Frage, der Verlauf der Unterhaltung, deine Vorlieben und die nötigen Gartendaten gehen an das Sprachmodell Claude, das AWS mit Amazon Bedrock in der EU betreibt. Der Hersteller Anthropic erhält keine Daten, und AWS nutzt sie nicht zum Training.',
          'Unterhaltungen werden 7 Tage gespeichert, gemerkte Vorlieben, bis du sie im Profil löschst.',
          'Rechtsgrundlage ist die Erfüllung des Nutzungsverhältnisses (Art. 6 Abs. 1 lit. b DSGVO).',
        ],
      },
      logs: {
        title: 'Protokolle',
        body: [
          'Die Server der App protokollieren Anfragen an die App, etwa das Speichern eines Beets, mit Zeitpunkt, Pfad, Ergebnis und deiner Konto-ID. IP-Adressen und der Inhalt deiner Fragen landen dort nicht. Diese Protokolle dienen der Fehlersuche und dem Schutz vor Missbrauch und werden nach 30 Tagen gelöscht.',
          'Anders bei der Anmeldung: Amazon Cognito hält Registrierung, Anmeldung und jede Verlängerung der Anmeldung (etwa stündlich, solange du die App nutzt) im Sicherheitsprotokoll meines AWS-Kontos (AWS CloudTrail) fest, und zwar mit IP-Adresse, Browser-Kennung und Konto-ID. Dieses Protokoll wird spätestens nach 13 Monaten automatisch gelöscht.',
          'Rechtsgrundlage ist mein berechtigtes Interesse an Sicherheit und Betrieb (Art. 6 Abs. 1 lit. f DSGVO).',
        ],
      },
      storage: {
        title: 'Speicher im Browser',
        body: [
          'Die App setzt keine Cookies. Im lokalen Speicher deines Browsers liegt nur, was sie zum Funktionieren braucht: deine Anmeldung, Einstellungen wie Sprache und Farbschema und im Gastmodus deine Gartendaten. Dafür ist keine Einwilligung nötig (§ 25 Abs. 2 Nr. 2 TDDDG).',
        ],
      },
      deletion: {
        title: 'Speicherdauer und Löschung',
        body: [
          'Konto und Gartendaten bleiben gespeichert, solange du dein Konto hast. Im Profil kannst du dein Konto jederzeit löschen; die App löscht dann sofort dein Konto, deine Gartendaten, eigenen Sorten und alles, was sich der Beet-Assistent gemerkt hat. Sorten, die in den gemeinsamen Katalog übernommen wurden, bleiben dort ohne Hinweis auf dich. Aus den Sicherungen der Datenbank verschwinden die Daten nach höchstens 35 Tagen, aus den Protokollen nach den oben genannten Fristen.',
        ],
      },
      rights: {
        title: 'Deine Rechte',
        body: [
          'Du hast das Recht auf Auskunft, Berichtigung, Löschung, Einschränkung der Verarbeitung und Datenübertragbarkeit (Art. 15 bis 18 und 20 DSGVO). Schreib dafür an <mail>{{email}}</mail>. Automatisierte Entscheidungen im Sinne von Art. 22 DSGVO trifft die App nicht.',
          '<strong>Widerspruch:</strong> Hosting und Protokolle stützen sich auf mein berechtigtes Interesse. Dem kannst du aus Gründen, die sich aus deiner besonderen Situation ergeben, jederzeit widersprechen (Art. 21 DSGVO); eine Nachricht an <mail>{{email}}</mail> genügt.',
          'Außerdem kannst du dich bei einer Datenschutz-Aufsichtsbehörde beschweren, etwa bei der für mich zuständigen: <authority>Bayerisches Landesamt für Datenschutzaufsicht</authority>, Promenade 18, 91522 Ansbach.',
        ],
      },
      openSource: {
        title: 'Open Source',
        body: [
          'Der Hochbeet-Planer ist Open Source unter der MIT-Lizenz. Den vollständigen Quelltext, auch von Server und Infrastruktur, findest du auf <github>GitHub</github>.',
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
      project: {
        title: 'Über dieses Projekt',
        body: [
          'Der Hochbeet-Planer ist ein privates, nicht kommerzielles Projekt. Der Quelltext steht unter der MIT-Lizenz auf <github>GitHub</github>.',
        ],
      },
      content: {
        title: 'Hinweis zu den Inhalten',
        body: [
          'Pflanzabstände, Nachbarschaften, Termine und Hinweise sind mit Sorgfalt zusammengestellt, aber ohne Gewähr. Antworten des Beet-Assistenten erzeugt ein Sprachmodell; sie können Fehler enthalten.',
        ],
      },
    },
  },
};
