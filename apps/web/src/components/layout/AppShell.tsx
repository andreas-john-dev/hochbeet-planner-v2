import { Link, Outlet, useMatches, useNavigate, useRouterState } from '@tanstack/react-router';
import { LogOut, PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { GuestImportDialog } from '@/components/GuestImportDialog';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/lib/auth/context';
import { isAdmin } from '@/lib/auth/types';
import { useSidebarCollapsed } from '@/lib/sidebar';
import { cn } from '@/lib/utils';
import { useView } from '@/lib/view';
import { GuestBanner } from './GuestBanner';
import { Logo } from './Logo';
import { LegalLinks } from './LegalLinks';
import { visibleNavItems } from './nav-items';
import { ThemeToggle } from './ThemeToggle';

/**
 * Sidebar on desktop (collapsible to an icon rail, T-80), top bar and bottom navigation on
 * phones; a banner in guest mode.
 */
export function AppShell() {
  const { t } = useTranslation('layout');
  const { user, guest } = useAuth();
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  // Pages such as the bed editor use the whole width (`staticData.wide`), the others stay narrow.
  const wide = useMatches({ select: (matches) => matches.some((m) => m.staticData.wide) });
  const { view } = useView();
  const items = visibleNavItems({ admin: isAdmin(user), guest, view });
  const { collapsed, toggle } = useSidebarCollapsed();
  const toggleLabel = t(collapsed ? 'sidebar.expand' : 'sidebar.collapse');
  const ToggleIcon = collapsed ? PanelLeftOpen : PanelLeftClose;

  return (
    <div
      className={cn(
        'min-h-dvh md:grid',
        collapsed ? 'md:grid-cols-[4rem_minmax(0,1fr)]' : 'md:grid-cols-[15rem_minmax(0,1fr)]',
      )}
    >
      <aside
        data-screenshot="sidebar"
        data-collapsed={collapsed || undefined}
        className={cn(
          'bg-sidebar sticky top-0 hidden h-dvh flex-col overflow-y-auto border-r md:flex',
          collapsed ? 'items-center px-2 py-4' : 'p-4',
        )}
      >
        <Link to="/beete" className={cn('rounded-md py-2', !collapsed && 'px-2')}>
          <Logo compact={collapsed} />
        </Link>
        <nav
          aria-label={t('nav.label')}
          className={cn('mt-8 flex flex-col gap-1', collapsed && 'items-center')}
        >
          {items.map(({ to, label, icon: Icon }) => (
            <Link
              key={to}
              to={to}
              // Collapsed, the name stays for screen readers and shows as tooltip.
              title={collapsed ? t(`nav.${label}`) : undefined}
              className={cn(
                'text-muted-foreground flex h-10 items-center rounded-md text-sm font-medium transition-colors',
                collapsed ? 'w-10 justify-center' : 'gap-3 px-3',
                'hover:bg-accent hover:text-accent-foreground',
                'data-[status=active]:bg-secondary data-[status=active]:text-secondary-foreground',
              )}
            >
              <Icon className="size-[18px]" aria-hidden />
              <span className={collapsed ? 'sr-only' : undefined}>{t(`nav.${label}`)}</span>
            </Link>
          ))}
        </nav>
        <div
          className={cn(
            'mt-auto flex flex-col gap-1 border-t pt-3',
            collapsed && 'items-center self-stretch',
          )}
        >
          {!collapsed && (
            <p className="text-muted-foreground truncate px-3 pb-1 text-xs" title={user?.email}>
              {guest ? t('guestMode') : user?.email}
            </p>
          )}
          <ThemeToggle showLabel={!collapsed} />
          {!guest && <SignOutButton variant={collapsed ? 'icon' : 'sidebar'} />}
          <Button
            variant="ghost"
            size={collapsed ? 'icon' : 'default'}
            className={collapsed ? undefined : 'w-full justify-start'}
            aria-expanded={!collapsed}
            aria-label={collapsed ? toggleLabel : undefined}
            title={collapsed ? toggleLabel : undefined}
            onClick={toggle}
          >
            <ToggleIcon aria-hidden />
            {!collapsed && toggleLabel}
          </Button>
          <LegalLinks
            variant={collapsed ? 'icons' : 'row'}
            className={collapsed ? undefined : 'px-3 pt-2'}
          />
        </div>
      </aside>

      <div className="flex min-w-0 flex-col">
        <header className="bg-background/90 sticky top-0 z-10 flex h-14 items-center justify-between border-b px-4 backdrop-blur md:hidden">
          <Link to="/beete">
            <Logo />
          </Link>
          <ThemeToggle />
        </header>

        <main
          className={cn(
            'mx-auto w-full flex-1 px-4 pt-6 pb-28 md:px-10 md:pt-10 md:pb-10',
            !wide && 'max-w-5xl',
          )}
        >
          {/* Keyed by path: each page enters softly (not with reduced motion). */}
          {guest && <GuestBanner />}
          {user && <GuestImportDialog key={user.userId} />}
          <div key={pathname} className="animate-enter">
            <Outlet />
          </div>
          {/* Phones: the sidebar's legal links at the end of each page, above the bottom bar. */}
          <LegalLinks className="mt-12 flex justify-center md:hidden" />
        </main>
      </div>

      <nav
        aria-label={t('nav.label')}
        data-screenshot="bottom-nav"
        className="bg-background/95 fixed inset-x-0 bottom-0 z-10 grid auto-cols-fr grid-flow-col border-t pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
      >
        {items.map(({ to, label, icon: Icon }) => (
          <Link
            key={to}
            to={to}
            className="text-muted-foreground data-[status=active]:text-primary flex min-h-16 flex-col items-center justify-center gap-1 text-xs font-medium"
          >
            <Icon className="size-[22px]" aria-hidden />
            {t(`nav.${label}`)}
          </Link>
        ))}
      </nav>
    </div>
  );
}

/** `icon`: only the icon (collapsed sidebar), named for screen readers and as tooltip. */
export function SignOutButton({ variant = 'sidebar' }: { variant?: 'sidebar' | 'card' | 'icon' }) {
  const { t } = useTranslation('layout');
  const { signOut } = useAuth();
  const navigate = useNavigate();
  const icon = variant === 'icon';
  return (
    <Button
      variant={variant === 'card' ? 'outline' : 'ghost'}
      size={icon ? 'icon' : 'default'}
      className={variant === 'sidebar' ? 'w-full justify-start' : icon ? undefined : 'w-fit'}
      aria-label={icon ? t('signOut') : undefined}
      title={icon ? t('signOut') : undefined}
      onClick={() => {
        void signOut().then(() => navigate({ to: '/anmelden' }));
      }}
    >
      <LogOut aria-hidden />
      {!icon && t('signOut')}
    </Button>
  );
}
