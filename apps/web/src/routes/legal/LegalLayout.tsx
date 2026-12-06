import { Link, Outlet } from '@tanstack/react-router';
import { ArrowLeft } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { LanguageToggle } from '@/components/layout/LanguageToggle';
import { LegalLinks } from '@/components/layout/LegalLinks';
import { Logo } from '@/components/layout/Logo';
import { ThemeToggle } from '@/components/layout/ThemeToggle';

/**
 * Plain reading layout for the privacy policy and the imprint: open to everyone, so neither
 * the app shell (needs an account or guest mode) nor the auth layout (signed out only).
 */
export function LegalLayout() {
  const { t } = useTranslation('legal');
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="flex h-14 items-center justify-between border-b px-4 md:px-8">
        <Link to="/">
          <Logo />
        </Link>
        <div className="flex items-center gap-1">
          <LanguageToggle />
          <ThemeToggle />
        </div>
      </header>
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 pt-8 pb-16 md:px-8 md:pt-12">
        <Link
          to="/"
          className="text-muted-foreground hover:text-foreground mb-6 inline-flex items-center gap-2 text-sm"
        >
          <ArrowLeft className="size-4" aria-hidden />
          {t('back')}
        </Link>
        <Outlet />
      </main>
      <footer className="flex justify-center border-t px-4 py-6">
        <LegalLinks />
      </footer>
    </div>
  );
}
