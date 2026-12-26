import type { profile as de } from '../de/profile';

export const profile: typeof de = {
  title: 'Profile',
  account: {
    title: 'Account',
    signedInAs: 'Signed in as',
    admin: 'Admin',
  },
  appearance: {
    title: 'Appearance',
  },
  language: {
    title: 'Language',
  },
  garden: {
    title: 'Garden',
    description: 'Frost-sensitive plants only go outside after the last frost.',
    lastFrost: 'Last frost',
    day: 'Day',
    dayOption: '{{day}}',
    month: 'Month',
    saved: 'Saved: last frost on {{date}}.',
    reset: 'Reset to {{date}}',
  },
  assistant: {
    title: 'Bed assistant',
    description_one:
      'The assistant remembers preferences from your conversations, such as what you dislike, where you garden or how sunny your bed is. The conversations themselves are kept for {{count}} day.',
    description_other:
      'The assistant remembers preferences from your conversations, such as what you dislike, where you garden or how sunny your bed is. The conversations themselves are kept for {{count}} days.',
    memories: 'Remembered preferences',
    loading: 'Loading preferences',
    forgotten: 'The assistant has forgotten everything.',
    empty: 'No preferences remembered yet.',
    forget: 'Delete everything',
    confirmTitle: 'Delete everything the assistant knows?',
    confirmText:
      'This deletes all remembered preferences and the stored conversations. This cannot be undone.',
  },
  deleteAccount: {
    title: 'Delete account',
    description:
      'Deletes your account with all beds, seedlings, own varieties, settings and everything the bed assistant remembers. This cannot be undone.',
    open: 'Delete account',
    confirmTitle: 'Delete your account for good?',
    confirmText:
      'This deletes your account, all beds, seedlings, own varieties, settings and everything the bed assistant remembers. Varieties accepted into the shared catalogue stay there, without any reference to you.',
    emailLabel: 'Enter your email address to confirm',
    confirm: 'Delete for good',
    deleting: 'Deleting …',
  },
};
