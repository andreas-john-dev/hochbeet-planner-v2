import { format, parseISO } from 'date-fns';
import { useTranslation } from 'react-i18next';
import type { legal } from '@/locales/de/legal';
import { useDateLocale } from '@/lib/i18n';
import { PRIVACY_UPDATED } from '@/lib/legal';
import { LegalSection, OperatorAddress } from './LegalText';

type Section = keyof typeof legal.privacy.sections;

const SECTIONS: readonly Section[] = [
  'summary',
  'hosting',
  'visit',
  'guest',
  'account',
  'garden',
  'publication',
  'assistant',
  'logs',
  'storage',
  'deletion',
  'rights',
  'openSource',
];

/** Privacy policy (T-83): what the app processes, where and for how long. */
export function PrivacyPage() {
  const { t } = useTranslation('legal');
  const locale = useDateLocale();
  return (
    <article className="flex flex-col gap-8">
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold tracking-tight">{t('privacy.title')}</h1>
        <p className="text-muted-foreground">{t('privacy.intro')}</p>
        <p className="text-muted-foreground text-sm">
          {t('updated', { date: format(parseISO(PRIVACY_UPDATED), 'PPP', { locale }) })}
        </p>
      </header>
      <LegalSection id="privacy.sections.controller">
        <OperatorAddress />
      </LegalSection>
      {SECTIONS.map((section) => (
        <LegalSection key={section} id={`privacy.sections.${section}`} />
      ))}
    </article>
  );
}
