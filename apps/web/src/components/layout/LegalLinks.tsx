import { Link } from '@tanstack/react-router';
import { Code, FileText, Lock, type LucideIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { REPOSITORY_URL } from '@/lib/legal';
import { cn } from '@/lib/utils';

interface LegalLink {
  label: 'privacy' | 'imprint' | 'openSource';
  icon: LucideIcon;
  to?: '/datenschutz' | '/impressum';
  href?: string;
}

const LINKS: readonly LegalLink[] = [
  { label: 'privacy', icon: Lock, to: '/datenschutz' },
  { label: 'imprint', icon: FileText, to: '/impressum' },
  { label: 'openSource', icon: Code, href: REPOSITORY_URL },
];

/**
 * Links to the privacy policy, the imprint and the source code (T-83). `row`: small text links
 * (sidebar, page footers); `icons`: icons only for the collapsed sidebar, named for screen
 * readers and as tooltip.
 */
export function LegalLinks({
  variant = 'row',
  className,
}: {
  variant?: 'row' | 'icons';
  className?: string;
}) {
  const { t } = useTranslation('legal');
  const icons = variant === 'icons';
  const linkClass = cn(
    'text-muted-foreground hover:text-foreground rounded-sm',
    icons ? 'hover:bg-accent grid size-10 place-items-center' : 'text-xs',
  );
  return (
    <nav aria-label={t('links.label')} className={className}>
      <ul
        className={cn('flex', icons ? 'flex-col items-center gap-1' : 'flex-wrap gap-x-3 gap-y-1')}
      >
        {LINKS.map(({ label, icon: Icon, to, href }) => {
          const name = t(`links.${label}`);
          const content = icons ? (
            <>
              <Icon className="size-4" aria-hidden />
              <span className="sr-only">{name}</span>
            </>
          ) : (
            name
          );
          const title = icons ? name : undefined;
          return (
            <li key={label}>
              {to ? (
                <Link to={to} className={linkClass} title={title}>
                  {content}
                </Link>
              ) : (
                <a href={href} target="_blank" rel="noreferrer" className={linkClass} title={title}>
                  {content}
                </a>
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
