import { RootLayout } from '@/components/layout/RootLayout';
import { PublicLayout } from '@/components/layout/PublicLayout';
import { AuthLayout } from '@/components/layout/AuthLayout';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { RouteErrorBoundary } from '@/components/layout/RouteErrorBoundary';
import { GuestRoute, ProtectedRoute, RoleRoute } from '@/features/auth/guards';
import { NotificationBell } from '@/features/notifications/Notifications';

// Route-level code splitting: each page module is its own chunk, loaded on first visit.
const page = (load, name = 'default') => async () => ({ Component: (await load())[name] });
const donor = () => import('@/features/donor/DonorPages');
const recipient = () => import('@/features/recipient/RecipientPages');
const volunteer = () => import('@/features/volunteer/VolunteerPages');
const adminTables = () => import('@/features/admin/AdminTables');
const shared = () => import('@/features/shared/SharedPages');

const err = { errorElement: <RouteErrorBoundary /> };
const dashboard = <DashboardLayout topbarExtras={<NotificationBell />} />;

export const routes = [
  {
    element: <RootLayout />,
    ...err,
    children: [
      {
        element: <PublicLayout />,
        ...err,
        children: [
          { index: true, lazy: page(() => import('@/pages/LandingPage')) },
          { path: 'about', lazy: page(() => import('@/pages/AboutPage')) },
          { path: 'how-it-works', lazy: page(() => import('@/pages/HowItWorksPage')) },
          { path: '403', lazy: page(() => import('@/pages/ErrorPages'), 'ForbiddenPage') },
          { path: '*', lazy: page(() => import('@/pages/ErrorPages'), 'NotFoundPage') },
        ],
      },
      {
        element: (
          <GuestRoute>
            <AuthLayout />
          </GuestRoute>
        ),
        ...err,
        children: [
          { path: 'login', lazy: page(() => import('@/features/auth/LoginPage')) },
          { path: 'register', lazy: page(() => import('@/features/auth/RegisterPage')) },
        ],
      },
      {
        path: 'donor',
        element: <RoleRoute allowedRoles={['donor']}>{dashboard}</RoleRoute>,
        ...err,
        children: [
          { index: true, lazy: page(donor, 'DonorDashboard'), ...err },
          { path: 'donations', lazy: page(donor, 'MyDonationsPage'), ...err },
          { path: 'donations/new', lazy: page(() => import('@/features/donor/DonationFormPage')), ...err },
          { path: 'donations/:id/edit', lazy: page(() => import('@/features/donor/DonationFormPage')), ...err },
          { path: 'donations/:id', lazy: page(donor, 'DonorDonationDetailPage'), ...err },
          { path: 'requests', lazy: page(donor, 'RequestsInboxPage'), ...err },
          { path: 'nearby-ngos', lazy: page(donor, 'NearbyNgosPage'), ...err },
        ],
      },
      {
        path: 'recipient',
        element: <RoleRoute allowedRoles={['recipient']}>{dashboard}</RoleRoute>,
        ...err,
        children: [
          { index: true, lazy: page(recipient, 'RecipientDashboard'), ...err },
          { path: 'browse', lazy: page(recipient, 'BrowsePage'), ...err },
          { path: 'donations/:id', lazy: page(recipient, 'RecipientDonationDetailPage'), ...err },
          { path: 'requests', lazy: page(recipient, 'MyRequestsPage'), ...err },
          { path: 'requests/:id', lazy: page(recipient, 'RequestDetailPage'), ...err },
        ],
      },
      {
        path: 'volunteer',
        element: <RoleRoute allowedRoles={['volunteer']}>{dashboard}</RoleRoute>,
        ...err,
        children: [
          { index: true, lazy: page(volunteer, 'VolunteerDashboard'), ...err },
          { path: 'available', lazy: page(volunteer, 'AvailablePickupsPage'), ...err },
          { path: 'tasks', lazy: page(volunteer, 'MyTasksPage'), ...err },
          { path: 'tasks/:id', lazy: page(volunteer, 'TaskDetailPage'), ...err },
        ],
      },
      {
        path: 'admin',
        element: <RoleRoute allowedRoles={['admin']}>{dashboard}</RoleRoute>,
        ...err,
        children: [
          { index: true, lazy: page(() => import('@/features/admin/AdminDashboard')), ...err },
          { path: 'users', lazy: page(adminTables, 'AdminUsersPage'), ...err },
          { path: 'donations', lazy: page(adminTables, 'AdminDonationsPage'), ...err },
          { path: 'requests', lazy: page(adminTables, 'AdminRequestsPage'), ...err },
          { path: 'deliveries', lazy: page(adminTables, 'AdminDeliveriesPage'), ...err },
          { path: 'complaints', lazy: page(adminTables, 'AdminComplaintsPage'), ...err },
        ],
      },
      {
        element: <ProtectedRoute>{dashboard}</ProtectedRoute>,
        ...err,
        children: [
          { path: 'profile', lazy: page(shared, 'ProfilePage'), ...err },
          { path: 'notifications', lazy: page(() => import('@/features/notifications/Notifications'), 'NotificationsPage'), ...err },
          { path: 'complaints/new', lazy: page(shared, 'ComplaintsPage'), ...err },
        ],
      },
    ],
  },
];
