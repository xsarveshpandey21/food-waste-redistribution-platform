import { useState } from 'react';
import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { createQueryClient } from '@/lib/queryClient';
import { ThemeProvider } from '@/lib/theme';
import { Toaster } from '@/components/ui';
import { PageLoader } from '@/components/layout/PageLoader';
import { routes } from './routes';

const ROUTER_FUTURE = {
  v7_relativeSplatPath: true,
  v7_fetcherPersist: true,
  v7_normalizeFormMethod: true,
  v7_partialHydration: true,
  v7_skipActionErrorRevalidation: true,
};

const router = createBrowserRouter(routes, { basename: import.meta.env.BASE_URL, future: ROUTER_FUTURE });

export default function App() {
  const [queryClient] = useState(createQueryClient);
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <RouterProvider router={router} fallbackElement={<PageLoader />} future={{ v7_startTransition: true }} />
        <Toaster />
      </ThemeProvider>
    </QueryClientProvider>
  );
}
