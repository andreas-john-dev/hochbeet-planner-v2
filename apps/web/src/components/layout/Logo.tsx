import { Sprout } from 'lucide-react';
import { useTranslation } from 'react-i18next';

/** The app's mark and name; `compact` (collapsed sidebar) keeps the name for screen readers only. */
export function Logo({ compact = false }: { compact?: boolean }) {
  const { t } = useTranslation();
  return (
    <span className="flex items-center gap-2.5 font-semibold tracking-tight">
      <span className="bg-primary text-primary-foreground grid size-8 place-items-center rounded-lg">
        <Sprout className="size-[18px]" aria-hidden />
      </span>
      <span className={compact ? 'sr-only' : undefined}>{t('appName')}</span>
    </span>
  );
}
