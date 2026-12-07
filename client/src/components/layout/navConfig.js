import {
  Bell,
  ClipboardList,
  HandHeart,
  Inbox,
  LayoutDashboard,
  ListChecks,
  MapPinned,
  MessageSquareWarning,
  Package,
  PlusCircle,
  Search,
  Truck,
  UserCircle,
  Users,
} from 'lucide-react';

// Sidebar links per role. `end` = exact match for the active state.
export const NAV_BY_ROLE = {
  donor: [
    { to: '/donor', label: 'Dashboard', icon: LayoutDashboard, end: true },
    { to: '/donor/donations/new', label: 'New donation', icon: PlusCircle },
    { to: '/donor/donations', label: 'My donations', icon: Package, end: true },
    { to: '/donor/requests', label: 'Requests inbox', icon: Inbox },
    { to: '/donor/nearby-ngos', label: 'Nearby NGOs', icon: MapPinned },
  ],
  recipient: [
    { to: '/recipient', label: 'Dashboard', icon: LayoutDashboard, end: true },
    { to: '/recipient/browse', label: 'Find food', icon: Search },
    { to: '/recipient/requests', label: 'My requests', icon: ClipboardList },
  ],
  volunteer: [
    { to: '/volunteer', label: 'Dashboard', icon: LayoutDashboard, end: true },
    { to: '/volunteer/available', label: 'Available pickups', icon: HandHeart },
    { to: '/volunteer/tasks', label: 'My tasks', icon: Truck },
  ],
  admin: [
    { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
    { to: '/admin/users', label: 'Users', icon: Users },
    { to: '/admin/donations', label: 'Donations', icon: Package },
    { to: '/admin/requests', label: 'Requests', icon: ClipboardList },
    { to: '/admin/deliveries', label: 'Deliveries', icon: Truck },
    { to: '/admin/complaints', label: 'Complaints', icon: MessageSquareWarning },
  ],
};

export const SHARED_NAV = [
  { to: '/notifications', label: 'Notifications', icon: Bell },
  { to: '/complaints/new', label: 'Report an issue', icon: ListChecks },
  { to: '/profile', label: 'Profile', icon: UserCircle },
];
