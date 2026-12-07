import { screen } from '@testing-library/react';
import { useLocation } from 'react-router-dom';
import { ProtectedRoute, RoleRoute } from '@/features/auth/guards';
import { fakeAuth, renderRoutes, signedInAs } from './utils';

function LoginProbe() {
  const location = useLocation();
  return <p>login page, from: {location.state?.from}</p>;
}

const routes = [
  { path: '/login', element: <LoginProbe /> },
  { path: '/403', element: <p>forbidden page</p> },
  {
    path: '/admin',
    element: <RoleRoute allowedRoles={['admin']} />,
    children: [{ index: true, element: <p>admin area</p> }],
  },
  {
    path: '/profile',
    element: <ProtectedRoute />,
    children: [{ index: true, element: <p>profile area</p> }],
  },
];

describe('RoleRoute', () => {
  it('renders the page for an allowed role', () => {
    renderRoutes(routes, { initialEntries: ['/admin'], auth: signedInAs('admin') });
    expect(screen.getByText('admin area')).toBeInTheDocument();
  });

  it('sends a signed-in user with the wrong role to /403', () => {
    renderRoutes(routes, { initialEntries: ['/admin'], auth: signedInAs('donor') });
    expect(screen.getByText('forbidden page')).toBeInTheDocument();
    expect(screen.queryByText('admin area')).not.toBeInTheDocument();
  });

  it('sends a signed-out visitor to /login and remembers the target', () => {
    renderRoutes(routes, { initialEntries: ['/admin?tab=x'], auth: fakeAuth() });
    expect(screen.getByText('login page, from: /admin?tab=x')).toBeInTheDocument();
  });

  it('shows a loader while the session is being restored', () => {
    renderRoutes(routes, { initialEntries: ['/admin'], auth: fakeAuth({ isLoading: true }) });
    expect(screen.getByRole('status')).toHaveTextContent(/restoring your session/i);
    expect(screen.queryByText('login page', { exact: false })).not.toBeInTheDocument();
  });
});

describe('ProtectedRoute', () => {
  it('allows any signed-in role', () => {
    renderRoutes(routes, { initialEntries: ['/profile'], auth: signedInAs('volunteer') });
    expect(screen.getByText('profile area')).toBeInTheDocument();
  });

  it('redirects signed-out visitors to /login', () => {
    renderRoutes(routes, { initialEntries: ['/profile'] });
    expect(screen.getByText('login page, from: /profile')).toBeInTheDocument();
  });
});
