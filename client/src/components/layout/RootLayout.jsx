import { Outlet, ScrollRestoration } from 'react-router-dom';
import { AuthProvider } from '@/features/auth/AuthProvider';
import { OfflineBanner } from './OfflineBanner';

// Top-level route element: auth needs router context, so it lives inside the router.
export function RootLayout() {
  return (
    <AuthProvider>
      <a href="#main" className="skip-link">
        Skip to main content
      </a>
      <OfflineBanner />
      <Outlet />
      <ScrollRestoration />
    </AuthProvider>
  );
}
