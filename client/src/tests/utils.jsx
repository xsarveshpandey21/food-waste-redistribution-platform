import { render } from '@testing-library/react';
import { MemoryRouter, useRoutes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthContext } from '@/features/auth/AuthContext';
import { ThemeProvider } from '@/lib/theme';

export const fakeAuth = (overrides = {}) => ({
  user: null,
  role: null,
  isAuthenticated: false,
  isLoading: false,
  login: async () => {},
  register: async () => {},
  logout: () => {},
  updateUser: () => {},
  ...overrides,
});

export const signedInAs = (role, extra = {}) =>
  fakeAuth({
    user: { _id: 'u1', name: `Test ${role}`, email: `${role}@test.dev`, role },
    role,
    isAuthenticated: true,
    ...extra,
  });

function RouteTree({ routes }) {
  return useRoutes(routes);
}

/**
 * Render route objects in a MemoryRouter with query client, theme and a fake auth value.
 * (MemoryRouter rather than a data router: the data router builds fetch Requests whose
 * AbortSignal jsdom and Node's undici disagree about.)
 */
export function renderRoutes(routes, { initialEntries = ['/'], auth = fakeAuth() } = {}) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const utils = render(
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <AuthContext.Provider value={auth}>
          <MemoryRouter
            initialEntries={initialEntries}
            future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
          >
            <RouteTree routes={routes} />
          </MemoryRouter>
        </AuthContext.Provider>
      </ThemeProvider>
    </QueryClientProvider>,
  );
  return { ...utils, queryClient };
}
