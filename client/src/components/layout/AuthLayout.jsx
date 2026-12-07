import { Outlet } from 'react-router-dom';
import { CheckCircle2 } from 'lucide-react';
import { Footer } from './Footer';
import { Logo } from './Logo';
import { ThemeToggle } from './ThemeToggle';

const POINTS = [
  'List surplus food in under a minute',
  'NGOs find food near them on a live map',
  'Volunteers pick up and deliver it',
];

export function AuthLayout() {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="container-page flex h-16 items-center justify-between">
        <Logo />
        <ThemeToggle />
      </header>
      <main id="main" tabIndex={-1} className="container-page flex flex-1 items-start justify-center gap-12 py-6 focus:outline-none lg:items-center lg:py-12">
        <aside className="hidden max-w-sm lg:block" aria-label="Why join">
          <h2 className="text-3xl">Good food should feed people, not landfills.</h2>
          <ul className="mt-6 space-y-3">
            {POINTS.map((p) => (
              <li key={p} className="flex items-center gap-3 text-fg-muted">
                <CheckCircle2 aria-hidden="true" className="h-5 w-5 shrink-0 text-accent" />
                {p}
              </li>
            ))}
          </ul>
        </aside>
        <div className="w-full max-w-xl">
          <Outlet />
        </div>
      </main>
      <Footer compact />
    </div>
  );
}
