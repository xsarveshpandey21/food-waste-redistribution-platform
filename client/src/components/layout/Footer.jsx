import { Link } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { FOOD_SAFETY_DISCLAIMER } from '@/lib/constants';
import { Logo } from './Logo';

export function Footer({ compact = false }) {
  const year = new Date().getFullYear();
  return (
    <footer className="mt-auto border-t border-border bg-surface">
      <div className="container-page py-6">
        {!compact && (
          <div className="mb-6 flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
            <div className="max-w-sm">
              <Logo />
              <p className="mt-2 text-sm text-fg-muted">
                A geo-aware network that moves surplus food from donors to people who need it.
              </p>
            </div>
            <nav aria-label="Footer">
              <ul className="grid grid-cols-2 gap-x-8 gap-y-1 text-sm">
                <li><Link to="/about" className="inline-flex min-h-touch items-center">About</Link></li>
                <li><Link to="/how-it-works" className="inline-flex min-h-touch items-center">How it works</Link></li>
                <li><Link to="/register?role=donor" className="inline-flex min-h-touch items-center">Join as a donor</Link></li>
                <li><Link to="/register?role=recipient" className="inline-flex min-h-touch items-center">Join as an NGO</Link></li>
                <li><Link to="/register?role=volunteer" className="inline-flex min-h-touch items-center">Volunteer</Link></li>
              </ul>
            </nav>
          </div>
        )}
        <p className="flex gap-2 rounded border border-border bg-muted px-3 py-2 text-sm text-fg" role="note">
          <ShieldAlert aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            <strong className="font-semibold">Food safety disclaimer:</strong> {FOOD_SAFETY_DISCLAIMER}
          </span>
        </p>
        <p className="mt-4 text-xs text-fg-muted">© {year} FoodShare. Built to reduce food waste.</p>
      </div>
    </footer>
  );
}
