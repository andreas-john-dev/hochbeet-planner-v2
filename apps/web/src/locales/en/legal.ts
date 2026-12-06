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
    intro: 'This page explains which data the Hochbeet-Planer processes, why and for how long.',
    contact:
      'Email: <mail>{{email}}</mail>. If you write to me, I only use your message to reply to you.',
    sections: {
      controller: {
        title: 'Controller',
        body: ['The controller responsible for processing personal data in this app is:'],
      },
      summary: {
        title: 'In short',
        body: [
          'The Hochbeet-Planer is a private, non-commercial project: no adverts, no tracking, no cookies.',
          'Without an account, in guest mode, your beds stay in your browser only.',
          'With an account, your data is stored with Amazon Web Services in Frankfurt am Main. It is neither sold nor passed on for anyone else’s purposes.',
          'The source code is open: you can check everything stated here on <github>GitHub</github>.',
        ],
      },
      hosting: {
        title: 'Hosting with Amazon Web Services',
        body: [
          'The app runs on Amazon Web Services EMEA SARL, Luxembourg ("AWS"), which processes data on my behalf (Art. 28 GDPR). Data is stored in Frankfurt am Main. Pages are delivered by Amazon CloudFront, including through servers outside the EU.',
          'When you open the app, AWS processes technically necessary data such as your IP address to deliver the pages. The page requests themselves are not logged.',
          'AWS belongs to Amazon.com, Inc. in the USA. Transfers there are covered by the EU-U.S. Data Privacy Framework and the European Commission’s standard contractual clauses.',
          'The legal basis is my legitimate interest in running the service securely (Art. 6(1)(f) GDPR) and, with an account, the performance of our user agreement (Art. 6(1)(b) GDPR).',
        ],
      },
      guest: {
        title: 'Guest mode',
        body: [
          'In guest mode, your data stays in your browser’s local storage and is not sent to the server. If you clear your browser’s site data, it is gone; if you create an account, you can move it there.',
        ],
      },
      account: {
        title: 'Account',
        body: [
          'An account needs an email address and a password. Sign-in runs on Amazon Cognito (AWS); you receive a code by email to confirm your address. Without these details there is no account, but guest mode remains available.',
          'A disposable address is fine. "Forgot password" then only works while it still receives mail.',
          'The legal basis is the performance of our user agreement (Art. 6(1)(b) GDPR).',
        ],
      },
      garden: {
        title: 'Your garden data',
        body: [
          'With an account, the app stores your beds, plantings, seedlings, own varieties and settings in a database at AWS in Frankfurt, linked to your account ID. If you suggest a variety for the shared catalogue, the administrators see its details, but not your email address. If they accept it, it becomes part of the public catalogue, without any reference to you.',
          'The legal basis is the performance of our user agreement (Art. 6(1)(b) GDPR).',
        ],
      },
      assistant: {
        title: 'Bed assistant',
        body: [
          'So far, only enabled accounts can use the bed assistant. Your question, the conversation so far, your preferences and the garden data it needs go to the Claude language model, which AWS runs with Amazon Bedrock in the EU. Its maker, Anthropic, receives no data, and AWS does not use it for training.',
          'Conversations are kept for 7 days, remembered preferences until you delete them in your profile.',
          'The legal basis is the performance of our user agreement (Art. 6(1)(b) GDPR).',
        ],
      },
      logs: {
        title: 'Logs',
        body: [
          'The app’s servers log requests to the app, such as saving a bed, with time, path, result and your account ID. IP addresses and the content of your questions are not included. These logs serve troubleshooting and protection against abuse and are deleted after 30 days.',
          'Signing in is different: Amazon Cognito records sign-up, sign-in and every renewal of the sign-in (about hourly while you use the app) in the security log of my AWS account (AWS CloudTrail), with IP address, browser identifier and account ID. This log is deleted automatically after 13 months at the latest.',
          'The legal basis is my legitimate interest in security and operation (Art. 6(1)(f) GDPR).',
        ],
      },
      storage: {
        title: 'Storage in your browser',
        body: [
          'The app sets no cookies. Your browser’s local storage only holds what the app needs to work: your sign-in, settings such as language and colour scheme and, in guest mode, your garden data. This needs no consent (Section 25(2)(2) TDDDG).',
        ],
      },
      deletion: {
        title: 'Retention and deletion',
        body: [
          'Your account and garden data are kept as long as you have an account. You can delete your account in your profile at any time; the app then immediately deletes your account, your garden data, own varieties and everything the bed assistant remembers. Varieties accepted into the shared catalogue stay there without any reference to you. The data disappears from the database backups after 35 days at most, and from the logs after the periods stated above.',
        ],
      },
      rights: {
        title: 'Your rights',
        body: [
          'You have the right of access, rectification, erasure, restriction of processing and data portability (Art. 15 to 18 and 20 GDPR). Just write to <mail>{{email}}</mail>. The app makes no automated decisions within the meaning of Art. 22 GDPR.',
          '<strong>Right to object:</strong> Hosting and logs are based on my legitimate interest. You can object to this at any time on grounds relating to your particular situation (Art. 21 GDPR); a message to <mail>{{email}}</mail> is enough.',
          'You can also lodge a complaint with a data protection authority, for example the one responsible for me: <authority>Bayerisches Landesamt für Datenschutzaufsicht</authority>, Promenade 18, 91522 Ansbach, Germany.',
        ],
      },
      openSource: {
        title: 'Open Source',
        body: [
          'The Hochbeet-Planer is open source under the MIT licence. You will find the complete source code, including server and infrastructure, on <github>GitHub</github>.',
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
      project: {
        title: 'About this project',
        body: [
          'The Hochbeet-Planer is a private, non-commercial project. Its source code is available under the MIT licence on <github>GitHub</github>.',
        ],
      },
      content: {
        title: 'About the content',
        body: [
          'Spacings, neighbours, dates and hints are compiled with care, but without guarantee. Answers from the bed assistant are generated by a language model and may contain mistakes.',
        ],
      },
    },
  },
};
