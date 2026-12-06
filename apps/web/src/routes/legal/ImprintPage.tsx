import { useTranslation } from 'react-i18next';
import { LEGAL_VALUES } from '@/lib/legal';
import { LegalSection, LegalText, OperatorAddress } from './LegalText';

/** Imprint (T-83): provider pursuant to § 5 DDG and responsibility for content. */
export function ImprintPage() {
  const { t } = useTranslation('legal');
  return (
    <article className="flex flex-col gap-8">
      <h1 className="text-3xl font-semibold tracking-tight">{t('imprint.title')}</h1>
      <section aria-labelledby="imprint-provider" className="flex flex-col gap-3">
        <h2 id="imprint-provider" className="text-lg font-semibold tracking-tight">
          {t('imprint.provider')}
        </h2>
        <OperatorAddress />
        <p>
          <LegalText text={t('imprint.email', LEGAL_VALUES)} />
        </p>
      </section>
      <LegalSection id="imprint.sections.responsible" />
      <LegalSection id="imprint.sections.project" />
      <LegalSection id="imprint.sections.content" />
      <LegalSection id="imprint.sections.links" />
    </article>
  );
}
