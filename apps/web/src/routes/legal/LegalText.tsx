import { useTranslation } from 'react-i18next';
import type { legal } from '@/locales/de/legal';
import {
  LEGAL_VALUES,
  type LegalTag,
  OPERATOR,
  REPOSITORY_URL,
  splitTags,
  SUPERVISORY_AUTHORITY_URL,
} from '@/lib/legal';

type PrivacySection = keyof typeof legal.privacy.sections;
type ImprintSection = keyof typeof legal.imprint.sections;

/** A section of the privacy policy or the imprint: title and paragraphs. */
export type LegalSectionKey =
  `privacy.sections.${PrivacySection}` | `imprint.sections.${ImprintSection}`;

const linkClass = 'text-primary font-medium underline underline-offset-4';

const EXTERNAL: Partial<Record<LegalTag, string>> = {
  github: REPOSITORY_URL,
  authority: SUPERVISORY_AUTHORITY_URL,
};

function TagPart({ tag, text }: { tag: LegalTag; text: string }) {
  if (tag === 'strong') return <strong>{text}</strong>;
  if (tag === 'mail') {
    return (
      <a href={`mailto:${OPERATOR.email}`} className={linkClass}>
        {text}
      </a>
    );
  }
  return (
    <a href={EXTERNAL[tag]} target="_blank" rel="noreferrer" className={linkClass}>
      {text}
    </a>
  );
}

/** A translated legal text with its links (tags from `LEGAL_TAGS`). */
export function LegalText({ text }: { text: string }) {
  return splitTags(text).map((part, index) =>
    typeof part === 'string' ? part : <TagPart key={index} {...part} />,
  );
}

/** A titled section; `children` follow the paragraphs (e.g. an address). */
export function LegalSection({
  id,
  children,
}: {
  id: LegalSectionKey;
  children?: React.ReactNode;
}) {
  const { t } = useTranslation('legal');
  const paragraphs = t(`${id}.body`, { returnObjects: true, ...LEGAL_VALUES });
  const headingId = id.replaceAll('.', '-');
  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-3">
      <h2 id={headingId} className="text-lg font-semibold tracking-tight">
        {t(`${id}.title`)}
      </h2>
      {paragraphs.map((paragraph) => (
        <p key={paragraph} className="leading-relaxed">
          <LegalText text={paragraph} />
        </p>
      ))}
      {children}
    </section>
  );
}

/** Name and postal address of the operator. */
export function OperatorAddress() {
  const { t } = useTranslation('legal');
  return (
    <address className="leading-relaxed not-italic">
      {OPERATOR.name}
      <br />
      {OPERATOR.street}
      <br />
      {`${OPERATOR.postalCode} ${OPERATOR.city}`}
      <br />
      {t('imprint.country')}
    </address>
  );
}
