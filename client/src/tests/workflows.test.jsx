import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useLocation } from 'react-router-dom';
import { vi } from 'vitest';
import LoginPage from '@/features/auth/LoginPage';
import { BrowsePage, RecipientDonationDetailPage } from '@/features/recipient/RecipientPages';
import { NotificationBell } from '@/features/notifications/Notifications';
import { donationSchema } from '@/lib/schemas';
import { setAccessToken } from '@/lib/axios';
import { db } from '@/mocks/db';
import { fakeAuth, renderRoutes, signedInAs } from './utils';

// Leaflet needs a real browser; the map components are not under test here.
vi.mock('@/components/map', () => ({
  DonationsMap: () => <div data-testid="map" />,
  PointsMap: () => <div data-testid="map" />,
  RouteMap: () => <div data-testid="map" />,
  LocationPicker: () => <div data-testid="map" />,
}));

const ngo = () => db.users.find((u) => u.email === 'ngo@demo.test');
const asNgo = () => {
  const user = ngo();
  setAccessToken(`mock.${user._id}`);
  return signedInAs('recipient', { user });
};
afterEach(() => setAccessToken(null));

function Probe() {
  const location = useLocation();
  return <p data-testid="location">{location.pathname + location.search}</p>;
}

describe('Login', () => {
  const routes = (path = '/login') => [
    { path, element: <LoginPage /> },
    { path: '*', element: <Probe /> },
  ];

  it('shows validation errors and does not call login with empty fields', async () => {
    const login = vi.fn();
    renderRoutes(routes(), { initialEntries: ['/login'], auth: fakeAuth({ login }) });
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByText('Password is required')).toBeInTheDocument();
    expect(screen.getByLabelText(/Email/)).toHaveAttribute('aria-invalid', 'true');
    expect(login).not.toHaveBeenCalled();
  });

  it.each([
    ['donor', '/donor'],
    ['recipient', '/recipient'],
    ['volunteer', '/volunteer'],
    ['admin', '/admin'],
  ])('redirects a %s to %s after login', async (role, home) => {
    const login = vi.fn().mockResolvedValue({ name: 'Test User', role });
    renderRoutes(routes(), { initialEntries: ['/login'], auth: fakeAuth({ login }) });
    await userEvent.type(screen.getByLabelText(/Email/), 'someone@demo.test');
    await userEvent.type(screen.getByLabelText(/^Password/), 'Demo@1234');
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByTestId('location')).toHaveTextContent(new RegExp(`^${home}$`));
    expect(login).toHaveBeenCalledWith({ email: 'someone@demo.test', password: 'Demo@1234' });
  });

  it('does not return a user to a page their role cannot open', async () => {
    const login = vi.fn().mockResolvedValue({ name: 'Test User', role: 'donor' });
    renderRoutes(routes(), { initialEntries: [{ pathname: '/login', state: { from: '/admin/users' } }], auth: fakeAuth({ login }) });
    await userEvent.type(screen.getByLabelText(/Email/), 'donor@demo.test');
    await userEvent.type(screen.getByLabelText(/^Password/), 'Demo@1234');
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByTestId('location')).toHaveTextContent(/^\/donor$/);
  });
});

describe('Donation form validation (schema used by the form)', () => {
  const valid = {
    foodName: 'Veg biryani',
    category: 'cooked',
    quantity: '40',
    unit: 'plates',
    description: '',
    availableFrom: '2030-01-01T10:00',
    availableUntil: '2030-01-01T14:00',
    preparedAt: '',
    pickupAddress: '12 Hazratganj, Lucknow',
    pickupArea: 'Hazratganj',
    pickupInstructions: '',
    imageUrl: '',
    location: { lat: 26.85, lng: 80.94 },
  };
  const errorsFor = (data) => {
    const r = donationSchema.safeParse(data);
    return r.success ? {} : Object.fromEntries(r.error.issues.map((i) => [i.path.join('.'), i.message]));
  };

  it('accepts a complete listing', () => {
    expect(errorsFor(valid)).toEqual({});
  });
  it('requires a name, category and positive quantity', () => {
    const e = errorsFor({ ...valid, foodName: '', category: '', quantity: '0' });
    expect(e.foodName).toBe('Enter the food name');
    expect(e.category).toBeDefined();
    expect(e.quantity).toBe('Quantity must be greater than 0');
  });
  it('rejects a use-by time before "available from"', () => {
    expect(errorsFor({ ...valid, availableUntil: '2030-01-01T09:00' }).availableUntil).toBe('Must be after "available from"');
  });
});

describe('Browse filters', () => {
  it('writes category filters to the URL and reads them back', async () => {
    renderRoutes(
      [{ path: '/recipient/browse', element: <><BrowsePage /><Probe /></> }],
      { initialEntries: ['/recipient/browse?radius=25'], auth: asNgo() },
    );
    expect(await screen.findByText(/listings? found/)).toBeInTheDocument();
    await userEvent.click(screen.getByLabelText('Bakery'));
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('category=bakery'));
    expect(screen.getByTestId('location')).toHaveTextContent('radius=25');
    expect(screen.getByLabelText('Bakery')).toBeChecked();
    await waitFor(() => expect(screen.getByText('Breakfast buffet pastries')).toBeInTheDocument());
    expect(screen.queryByText('Veg biryani')).not.toBeInTheDocument();
  });
});

describe('Request form', () => {
  it('caps the requested quantity at what is available', async () => {
    const pastries = db.donations.find((d) => d.foodName === 'Breakfast buffet pastries');
    renderRoutes([{ path: '/recipient/donations/:id', element: <RecipientDonationDetailPage /> }], {
      initialEntries: [`/recipient/donations/${pastries._id}`],
      auth: asNgo(),
    });
    const form = await screen.findByRole('form', { name: 'Request this food' });
    const qty = within(form).getByLabelText(/Quantity/);
    await userEvent.clear(qty);
    await userEvent.type(qty, String(pastries.quantity + 1));
    await userEvent.click(within(form).getByRole('button', { name: 'Send request' }));
    expect(await within(form).findByText(`At most ${pastries.quantity} available`)).toBeInTheDocument();
    expect(screen.getByText(/Exact pickup address is shared after approval/)).toBeInTheDocument();
  });
});

describe('Notification bell', () => {
  it('shows the unread count from the API', async () => {
    const user = ngo();
    const unread = db.notifications.filter((n) => n.userId === user._id && !n.read).length;
    renderRoutes([{ path: '/', element: <NotificationBell /> }], { auth: asNgo() });
    const badge = await screen.findByTestId('unread-badge');
    expect(badge).toHaveTextContent(String(unread));
    expect(screen.getByRole('button', { name: `Notifications, ${unread} unread` })).toBeInTheDocument();
  });
});
