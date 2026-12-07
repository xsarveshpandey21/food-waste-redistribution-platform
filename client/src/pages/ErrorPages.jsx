import { Link, useLocation } from 'react-router-dom';
import { Compass, ShieldX } from 'lucide-react';
import { useAuth } from '@/features/auth/AuthContext';
import { ROLE_HOME, ROLE_LABELS } from '@/lib/constants';
import { Button } from '@/components/ui';

function ErrorLayout({ icon: Icon, code, title, children, actions }) {
  return (
    <div className="container-page flex min-h-[60vh] flex-col items-center justify-center py-16 text-center">
      <Icon aria-hidden="true" className="mb-4 h-12 w-12 text-fg-muted" />
      <p className="text-sm font-semibold uppercase tracking-wide text-fg-muted">Error {code}</p>
      <h1 className="mt-2 text-3xl">{title}</h1>
      <div className="mt-3 max-w-md text-fg-muted">{children}</div>
      <div className="mt-8 flex flex-wrap justify-center gap-3">{actions}</div>
    </div>
  );
}

export function NotFoundPage() {
  const { isAuthenticated, role } = useAuth();
  const { pathname } = useLocation();
  return (
    <ErrorLayout
      icon={Compass}
      code={404}
      title="Page not found"
      actions={
        <>
          <Button as={Link} to={isAuthenticated ? ROLE_HOME[role] : '/'}>
            {isAuthenticated ? 'Go to your dashboard' : 'Go to home'}
          </Button>
          <Button as={Link} to="/how-it-works" variant="secondary">
            How it works
          </Button>
        </>
      }
    >
      <p>
        Nothing lives at <code className="rounded bg-muted px-1.5 py-0.5 text-sm text-fg">{pathname}</code>. The link
        may be old, or the page may have moved.
      </p>
    </ErrorLayout>
  );
}

export function ForbiddenPage() {
  const { isAuthenticated, role } = useAuth();
  return (
    <ErrorLayout
      icon={ShieldX}
      code={403}
      title="You do not have access to this page"
      actions={
        isAuthenticated ? (
          <Button as={Link} to={ROLE_HOME[role]}>
            Go to your dashboard
          </Button>
        ) : (
          <Button as={Link} to="/login">
            Sign in
          </Button>
        )
      }
    >
      <p>
        {isAuthenticated
          ? `This area is for a different role. You are signed in as ${ROLE_LABELS[role]}.`
          : 'Sign in with an account that has access to this area.'}
      </p>
    </ErrorLayout>
  );
}
