import type { legal as de } from '../de/legal';

export const legal: typeof de = {
  back: 'Back to the app',
  updated: 'Last updated: {{date}}',
  links: {
    label: 'Legal',
    privacy: 'Privacy',
    imprint: 'Legal notice',
    openSource: 'Open source on GitHub',
  },
  privacy: {
    title: 'Privacy policy',
    intro:
      'This page explains which data the Hochbeet-Planer processes, where it is kept and for how long. It describes what the code actually does.',
    sections: {
      controller: {
        title: 'Controller',
        body: ['The controller responsible for processing personal data in this app is:'],
      },
      summary: {
        title: 'In short',
        body: [
          'The Hochbeet-Planer is a private, non-commercial project. It shows no adverts, uses no analytics or tracking services and sets no cookies.',
          'You can use the app without an account in guest mode. Your beds then stay in your browser only.',
          'With an account, your data is stored with Amazon Web Services in Frankfurt am Main. It is neither sold nor passed on to third parties for their own purposes.',
          'The source code is open: you can check everything stated here on <github>GitHub</github>.',
        ],
      },
      hosting: {
        title: 'Hosting with Amazon Web Services',
        body: [
          'The app runs on Amazon Web Services EMEA SARL, 38 Avenue John F. Kennedy, L-1855 Luxembourg ("AWS"), which processes data on my behalf (Art. 28 GDPR). Data is stored in the Frankfurt am Main region (eu-central-1). Pages are delivered by the Amazon CloudFront content delivery network from servers near you, which may be outside the EU.',
          'AWS belongs to Amazon.com, Inc. in the USA, so access by US authorities cannot be ruled out entirely. Amazon is certified under the EU-U.S. Data Privacy Framework; in addition, the European Commission’s standard contractual clauses in the AWS data processing addendum apply.',
          'The legal basis is my legitimate interest in running the service securely and reliably (Art. 6(1)(f) GDPR) and, if you have an account, the performance of our user agreement (Art. 6(1)(b) GDPR).',
        ],
      },
      visit: {
        title: 'When you open the app',
        body: [
          'When you open the app, your browser sends technically necessary data such as your IP address, the time, the requested address and the browser identifier. AWS processes it to deliver the pages. The app itself keeps no access logs for this and stores no IP addresses.',
          'Fonts and all other files come from the app’s own server; no content is loaded from third parties.',
        ],
      },
      guest: {
        title: 'Guest mode',
        body: [
          'In guest mode, your beds, plantings, seedlings and own varieties stay in your browser’s local storage and are not sent to the server. The app only loads the plant catalogue from the server, without any data about you.',
          'If you clear your browser’s site data, this data is gone too. If you create an account later, you can move it into your account.',
        ],
      },
      account: {
        title: 'Account',
        body: [
          'An account only needs an email address and a password. Sign-in runs on Amazon Cognito (AWS, Frankfurt); your browser talks to Cognito directly. Your password is never sent or stored in plain text. Cognito emails you a code to confirm your address.',
          'The address does not have to reveal your name, and a disposable address is fine. Just bear in mind: you need to receive the confirmation code once, and "Forgot password" only works while the address still receives mail.',
          'AWS records sign-ins and sign-ups with IP address and account ID in the AWS CloudTrail event history. This history cannot be switched off and is deleted automatically after 90 days. I only look at it in case of errors or abuse.',
          'The legal basis is the performance of our user agreement (Art. 6(1)(b) GDPR) and, for the event history, my legitimate interest in keeping the service secure (Art. 6(1)(f) GDPR).',
        ],
      },
      garden: {
        title: 'Your garden data',
        body: [
          'With an account, the app stores your beds, plantings, seedling batches, own varieties, catalogue adjustments and garden settings (such as the last frost and the view) encrypted in a database (Amazon DynamoDB, Frankfurt), linked to your account ID. Nobody but you sees them in the app.',
          'To protect against data loss, the database keeps backups of the last 35 days; deleted data disappears from them after that at the latest.',
          'The legal basis is the performance of our user agreement (Art. 6(1)(b) GDPR).',
        ],
      },
      publication: {
        title: 'Publishing your own varieties',
        body: [
          'If you suggest one of your varieties for the shared catalogue, the administrators see the details of the variety, but not your email address. If they accept it, the variety becomes part of the catalogue everyone sees; it does not show who it came from.',
        ],
      },
      assistant: {
        title: 'Bed assistant',
        body: [
          'So far, only enabled accounts can use the bed assistant. When you ask it something, your question, the conversation so far, your preferences and the garden data it needs go to the Claude Haiku language model, which AWS runs through Amazon Bedrock in data centres in the EU. The model’s maker, Anthropic, receives no data, and AWS does not use it to train models.',
          'A safeguard (Amazon Bedrock Guardrails) checks questions and answers for content unrelated to gardening.',
          'Amazon Bedrock AgentCore Memory keeps conversations for 7 days so the assistant knows the context. Preferences it remembers from them (for example "I garden without peat") stay until you delete them in your profile.',
          'The app counts your questions for the daily allowance; the counter expires on its own. The course, duration and resource use of requests are logged for 30 days for troubleshooting and cost control, without questions or answers.',
          'The legal basis is the performance of our user agreement (Art. 6(1)(b) GDPR).',
        ],
      },
      logs: {
        title: 'Logs',
        body: [
          'The servers log requests to the app’s interfaces with time, address, status code, duration and your account ID, but without IP address, plus error messages. These logs (Amazon CloudWatch) are deleted after 30 days and only serve troubleshooting and protection against abuse (Art. 6(1)(f) GDPR).',
        ],
      },
      storage: {
        title: 'Storage in your browser',
        body: [
          'The app only keeps what it needs to work in your browser’s local storage: your sign-in, your garden data in guest mode, and your settings for language, colour scheme and sidebar. This needs no consent (Section 25(2)(2) TDDDG). You can delete this data in your browser at any time.',
        ],
      },
      deletion: {
        title: 'Retention and deletion',
        body: [
          'Your account and garden data are kept as long as you have an account. To delete it, write to <mail>{{email}}</mail>. I will then delete your account and all data within one month; they disappear from the backups no later than 35 days after that.',
        ],
      },
      rights: {
        title: 'Your rights',
        body: [
          'You have the right of access (Art. 15 GDPR), rectification (Art. 16), erasure (Art. 17), restriction of processing (Art. 18), data portability (Art. 20) and to object to processing based on legitimate interests (Art. 21). Just write to <mail>{{email}}</mail>.',
          'You can also lodge a complaint with a data protection authority, for example the one responsible for me: <authority>Bayerisches Landesamt für Datenschutzaufsicht</authority>, Promenade 18, 91522 Ansbach, Germany.',
          'There is no automated decision-making or profiling within the meaning of Art. 22 GDPR.',
        ],
      },
      openSource: {
        title: 'Open Source',
        body: [
          'The Hochbeet-Planer is open source under the MIT licence. You will find the complete source code, including server and infrastructure, on <github>GitHub</github>. There you can check which data the app processes and report bugs or questions as an issue.',
        ],
      },
    },
  },
  imprint: {
    title: 'Legal notice',
    provider: 'Information pursuant to Section 5 DDG',
    country: 'Germany',
    email: 'Email: <mail>{{email}}</mail>',
    sections: {
      responsible: {
        title: 'Responsible for content',
        body: ['Responsible pursuant to Section 18(2) MStV: {{name}}, address as above.'],
      },
      project: {
        title: 'About this project',
        body: [
          'The Hochbeet-Planer is a private, non-commercial project. Its source code is available under the MIT licence on <github>GitHub</github>, as is the data of the plant catalogue.',
        ],
      },
      content: {
        title: 'Liability for content',
        body: [
          'Spacings, neighbours, dates and hints are compiled with care, but without guarantee of accuracy or completeness. Answers from the bed assistant are generated by a language model and may contain mistakes. If I become aware of an infringement, I will remove the content immediately.',
        ],
      },
      links: {
        title: 'Liability for links',
        body: [
          'The app links to other providers’ websites, whose content I have no influence over. Their respective providers are responsible for them. If I become aware of an infringement, I will remove the link immediately.',
        ],
      },
    },
  },
};
