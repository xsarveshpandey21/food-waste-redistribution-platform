import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { PublicLayout } from '@/components/layout/PublicLayout';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import LandingPage from '@/pages/LandingPage';
import AboutPage from '@/pages/AboutPage';
import HowItWorksPage from '@/pages/HowItWorksPage';
import { ForbiddenPage, NotFoundPage } from '@/pages/ErrorPages';
import { http, HttpResponse } from 'msw';
import { FOOD_SAFETY_DISCLAIMER } from '@/lib/constants';
import { env } from '@/lib/env';
import { server } from './server';
import { renderRoutes, signedInAs } from './utils';

const routes = [
  {
    element: <PublicLayout />,
    children: [
      { index: true, element: <LandingPage /> },
      { path: 'about', element: <AboutPage /> },
      { path: 'how-it-works', element: <HowItWorksPage /> },
      { path: '403', element: <ForbiddenPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
];

describe('public pages', () => {
  it('landing page has hero CTAs, how-it-works, FAQ and the food-safety disclaimer', () => {
    renderRoutes(routes);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/surplus food/i);
    expect(screen.getByRole('link', { name: /donate food/i })).toHaveAttribute('href', '/register?role=donor');
    expect(screen.getByRole('link', { name: /find food nearby/i })).toHaveAttribute('href', '/register?role=recipient');
    expect(screen.getByRole('heading', { name: 'How it works' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /frequently asked/i })).toBeInTheDocument();
    expect(screen.getByRole('contentinfo')).toHaveTextContent(FOOD_SAFETY_DISCLAIMER);  });

  it('shows live impact counters from GET /public/stats', async () => {
    server.use(
      http.get(`${env.apiUrl}/public/stats`, () =>
        HttpResponse.json({
          success: true,
          data: { mealsRedistributed: 1520, activeDonations: 12, partnerNgos: 7 },
          message: 'OK',
        }),
      ),
    );
    renderRoutes(routes);
    expect(await screen.findByText('1,520')).toBeInTheDocument();
    expect(screen.getByText('12')).toBeInTheDocument();
  });

  it('falls back gracefully when live stats cannot load', async () => {
    server.use(http.get(`${env.apiUrl}/public/stats`, () => HttpResponse.error()));
    renderRoutes(routes);
    expect(await screen.findByText(/live figures are unavailable/i)).toBeInTheDocument();
  });

  it.each([
    ['/about', /about foodshare/i],
    ['/how-it-works', /how it works/i],
    ['/403', /do not have access/i],
    ['/no/such/page', /page not found/i],
  ])('%s renders its heading', (path, heading) => {
    renderRoutes(routes, { initialEntries: [path] });
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(heading);
  });

  it('dashboard CTAs adapt to a signed-in donor', () => {
    renderRoutes(routes, { auth: signedInAs('donor') });
    expect(screen.getByRole('link', { name: /donate food/i })).toHaveAttribute('href', '/donor/donations/new');
  });
});

describe('DashboardLayout', () => {
  const dashRoutes = [
    { path: '/donor', element: <DashboardLayout />, children: [{ index: true, element: <p>donor home</p> }] },
  ];

  it('shows the role navigation and the current page as active', () => {
    renderRoutes(dashRoutes, { initialEntries: ['/donor'], auth: signedInAs('donor') });
    const nav = screen.getAllByRole('navigation', { name: 'Dashboard' })[0];
    expect(within(nav).getByRole('link', { name: /my donations/i })).toBeInTheDocument();
    expect(within(nav).getByRole('link', { name: /dashboard/i })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByText('donor home')).toBeInTheDocument();
  });

  it('opens and closes the mobile drawer from the keyboard', async () => {
    const user = userEvent.setup();
    renderRoutes(dashRoutes, { initialEntries: ['/donor'], auth: signedInAs('admin') });
    await user.click(screen.getByRole('button', { name: 'Open navigation' }));
    const drawer = screen.getByRole('dialog', { name: 'Navigation' });
    expect(within(drawer).getByRole('link', { name: /complaints/i })).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog', { name: 'Navigation' })).not.toBeInTheDocument();
  });
});
