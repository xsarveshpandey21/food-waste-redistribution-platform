import { useNavigate } from 'react-router-dom';
import { Bell, ChevronDown, LayoutDashboard, LogOut, UserCircle } from 'lucide-react';
import { useAuth } from '@/features/auth/AuthContext';
import { ROLE_HOME, ROLE_LABELS } from '@/lib/constants';
import { Avatar, DropdownMenu } from '@/components/ui';

export function UserMenu() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  if (!user) return null;

  return (
    <DropdownMenu
      triggerLabel={`Account menu for ${user.name}`}
      trigger={
        <>
          <Avatar name={user.name} size="sm" />
          <span className="hidden text-left sm:block">
            <span className="block max-w-[10rem] truncate text-sm font-medium">{user.name}</span>
            <span className="block text-xs text-fg-muted">{ROLE_LABELS[user.role]}</span>
          </span>
          <ChevronDown aria-hidden="true" className="hidden h-4 w-4 text-fg-muted sm:block" />
        </>
      }
      items={[
        { label: 'Dashboard', icon: LayoutDashboard, onSelect: () => navigate(ROLE_HOME[user.role]) },
        { label: 'Profile', icon: UserCircle, onSelect: () => navigate('/profile') },
        { label: 'Notifications', icon: Bell, onSelect: () => navigate('/notifications') },
        { separator: true },
        { label: 'Sign out', icon: LogOut, onSelect: logout, danger: true },
      ]}
    />
  );
}
