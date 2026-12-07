import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { useAuth } from '@/features/auth/AuthContext';
import { ROLE_HOME } from '@/lib/constants';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui';
import { Footer } from './Footer';
import { Logo } from './Logo';
import { ThemeToggle } from './ThemeToggle';
import { UserMenu } from './UserMenu';

const LINKS = [
  { to: '/how-it-works', label: 'How it works' },
  { to: '/about', label: 'About' },
];

const linkClass = ({ isActive }) =>
  cn(
    'inline-flex min-h-touch items-center rounded px-3 text-sm font-medium no-underline hover:bg-muted hover:no-underline',
    isActive ? 'text-fg' : 'text-fg-muted',
  );

export function PublicLayout() {
  const { isAuthenticated, role } = useAuth();
  const [open, setOpen] = useState(false);
  const location = useLocation();

  useEffect(() => setOpen(false), [location.pathname]);

  const authActions = isAuthenticated ? (
    <>
      <Button as={Link} to={ROLE_HOME[role]} variant="secondary" size="sm">
        Dashboard
      </Button>
      <UserMenu />
    </>
  ) : (
    <>
      <Button as={Link} to="/login" variant="ghost" size="sm">
        Sign in
      </Button>
      <Button as={Link} to="/register" size="sm">
        Get started
      </Button>
    </>
  );

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-30 border-b border-border bg-surface/95 backdrop-blur">
        <div className="container-page flex h-16 items-center justify-between gap-4">
          <Logo />
          <nav aria-label="Main" className="hidden md:block">
            <ul className="flex items-center gap-1">
              {LINKS.map((l) => (
                <li key={l.to}>
                  <NavLink to={l.to} className={linkClass}>
                    {l.label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>
          <div className="hidden items-center gap-2 md:flex">
            <ThemeToggle />
            {authActions}
          </div>
          <div className="flex items-center gap-1 md:hidden">
            <ThemeToggle />
            <Button
              variant="ghost"
              size="icon"
              aria-expanded={open}
              aria-controls="mobile-menu"
              aria-label={open ? 'Close menu' : 'Open menu'}
              onClick={() => setOpen((o) => !o)}
            >
              {open ? <X aria-hidden="true" className="h-5 w-5" /> : <Menu aria-hidden="true" className="h-5 w-5" />}
            </Button>
          </div>
        </div>
        {open && (
          <nav id="mobile-menu" aria-label="Mobile" className="border-t border-border md:hidden">
            <ul className="container-page flex flex-col py-2">
              {LINKS.map((l) => (
                <li key={l.to}>
                  <NavLink to={l.to} className={linkClass}>
                    {l.label}
                  </NavLink>
                </li>
              ))}
              <li className="mt-2 flex flex-wrap items-center gap-2 border-t border-border pt-3">{authActions}</li>
            </ul>
          </nav>
        )}
      </header>
      <main id="main" tabIndex={-1} className="flex-1 focus:outline-none">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}
