import { isRouteErrorResponse, Link, useRouteError } from 'react-router-dom';
import { AlertTriangle, RotateCw } from 'lucide-react';
import { Button } from '@/components/ui';

// errorElement for every route: a crash in one page never blanks the whole app.
export function RouteErrorBoundary() {
  const error = useRouteError();
  const isChunkError = /Failed to fetch dynamically imported module|Importing a module script failed/i.test(
    error?.message || '',
  );

  let title = 'Something went wrong on this page';
  let detail = 'An unexpected error occurred. You can try again or go back home.';
  if (isRouteErrorResponse(error)) {
    title = `${error.status} ${error.statusText}`;
    detail = error.data?.message || detail;
  } else if (isChunkError) {
    title = 'A new version is available';
    detail = 'Part of the app could not be loaded, probably because it was updated. Reload to continue.';
  }

  return (
    <main id="main" className="container-page flex min-h-[60vh] flex-col items-center justify-center py-16 text-center">
      <AlertTriangle aria-hidden="true" className="mb-4 h-10 w-10 text-danger" />
      <h1 className="text-2xl">{title}</h1>
      <p className="mt-2 max-w-md text-fg-muted">{detail}</p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Button onClick={() => window.location.reload()}>
          <RotateCw aria-hidden="true" className="h-4 w-4" />
          Reload page
        </Button>
        <Button as={Link} to="/" variant="secondary">
          Go to home
        </Button>
      </div>
    </main>
  );
}
