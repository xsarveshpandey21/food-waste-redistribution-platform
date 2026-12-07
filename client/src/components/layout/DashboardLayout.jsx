import { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { useAuth } from '@/features/auth/AuthContext';
import { ROLE_HOME, ROLE_LABELS } from '@/lib/constants';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui';
import { Footer } from './Footer';
import { Logo } from './Logo';
import { NAV_BY_ROLE, SHARED_NAV } from './navConfig';
import { ThemeToggle } from './ThemeToggle';
import { UserMenu } from './UserMenu';

const itemClass = ({ isActive }) =>
  cn(
    'flex min-h-touch items-center gap-3 rounded px-3 text-sm font-medium no-underline hover:no-underline',
    isActive ? 'bg-accent-soft text-fg' : 'text-fg-muted hover:bg-muted hover:text-fg',
  );

function SideNav({ role }) {
  const links = NAV_BY_ROLE[role] || [];
  return (
    <nav aria-label="Dashboard" className="flex flex-col gap-6 px-3 py-4">
      <div>
        <p className="px-3 pb-2 text-xs font-semibold uppercase tracking-wide text-fg-muted">{ROLE_LABELS[role]}</p>
        <ul className="space-y-1">
          {links.map(({ to, label, icon: Icon, end }) => (
            <li key={to}>
              <NavLink to={to} end={end} className={itemClass}>
                {({ isActive }) => (
                  <>
                    <Icon aria-hidden="true" className={cn('h-5 w-5', isActive && 'text-accent')} />
                    {label}
                  </>
                )}
              </NavLink>
            </li>
          ))}
        </ul>
      </div>
      <div>
        <p className="px-3 pb-2 text-xs font-semibold uppercase tracking-wide text-fg-muted">Account</p>
        <ul className="space-y-1">
          {SHARED_NAV.map(({ to, label, icon: Icon }) => (
            <li key={to}>
              <NavLink to={to} className={itemClass}>
                <Icon aria-hidden="true" className="h-5 w-5" />
                {label}
              </NavLink>
            </li>
          ))}
        </ul>
      </div>
    </nav>
  );
}

/**
 * Signed-in shell: fixed sidebar on desktop, slide-in drawer on mobile, top bar with
 * notification bell (passed in as `topbarExtras`) and the profile menu.
 */
export function DashboardLayout({ topbarExtras = null }) {
  const { role } = useAuth();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const location = useLocation();
  const drawerRef = useRef(null);
  const menuButtonRef = useRef(null);

  // Close the drawer on navigation
  useEffect(() => setDrawerOpen(false), [location.pathname]);

  // Drawer: ESC closes, focus moves in and back out
  useEffect(() => {
    if (!drawerOpen) return undefined;
    const trigger = menuButtonRef.current;
    drawerRef.current?.querySelector('a, button')?.focus();
    const onKey = (e) => e.key === 'Escape' && setDrawerOpen(false);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      trigger?.focus();
    };
  }, [drawerOpen]);

  return (
    <div className="flex min-h-screen">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col overflow-y-auto border-r border-border bg-surface lg:flex">
        <div className="flex h-16 items-center border-b border-border px-5">
          <Logo to={ROLE_HOME[role] || '/'} />
        </div>
        <SideNav role={role} />
      </aside>

      {/* Mobile drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-black/50" aria-hidden="true" onClick={() => setDrawerOpen(false)} />
          <div
            ref={drawerRef}
            id="dashboard-drawer"
            role="dialog"
            aria-modal="true"
            aria-label="Navigation"
            className="absolute inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col overflow-y-auto bg-surface shadow-lg"
          >
            <div className="flex h-16 items-center justify-between border-b border-border px-4">
              <Logo to={ROLE_HOME[role] || '/'} />
              <Button variant="ghost" size="icon" aria-label="Close navigation" onClick={() => setDrawerOpen(false)}>
                <X aria-hidden="true" className="h-5 w-5" />
              </Button>
            </div>
            <SideNav role={role} />
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-2 border-b border-border bg-surface/95 px-3 backdrop-blur sm:px-6">
          <div className="flex items-center gap-2">
            <Button
              ref={menuButtonRef}
              variant="ghost"
              size="icon"
              className="lg:hidden"
              aria-label="Open navigation"
              aria-expanded={drawerOpen}
              aria-controls="dashboard-drawer"
              onClick={() => setDrawerOpen(true)}
            >
              <Menu aria-hidden="true" className="h-5 w-5" />
            </Button>
            <Logo to={ROLE_HOME[role] || '/'} className="lg:hidden" />
          </div>
          <div className="flex items-center gap-1">
            {topbarExtras}
            <ThemeToggle />
            <UserMenu />
          </div>
        </header>
        <main id="main" tabIndex={-1} className="flex-1 px-4 py-6 focus:outline-none sm:px-6 lg:px-8">
          <div className="mx-auto max-w-6xl">
            <Outlet />
          </div>
        </main>
        <Footer compact />
      </div>
    </div>
  );
}
