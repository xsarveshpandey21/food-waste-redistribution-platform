import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Bell, CheckCheck } from 'lucide-react';
import { useMarkRead, useNotifications } from '@/hooks/queries';
import { cn, timeAgo } from '@/lib/utils';
import { Button, DropdownMenu, EmptyState, ErrorState, Pagination, SkeletonBlock, Tabs, TabPanel } from '@/components/ui';
import { PageHeader } from '@/components/common';

function NotificationItem({ n, onOpen }) {
  return (
    <button
      type="button"
      onClick={() => onOpen(n)}
      className={cn('flex w-full gap-3 px-4 py-3 text-left hover:bg-muted focus:bg-muted focus:outline-none', !n.read && 'bg-accent-soft/40')}
    >
      <span aria-hidden="true" className={cn('mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full', n.read ? 'border border-border' : 'bg-accent')} />
      <span className="min-w-0">
        <span className={cn('block text-sm', !n.read && 'font-semibold')}>
          {!n.read && <span className="sr-only">Unread: </span>}
          {n.title}
        </span>
        <span className="block text-sm text-fg-muted">{n.message}</span>
        <span className="block text-xs text-fg-muted">{timeAgo(n.createdAt)}</span>
      </span>
    </button>
  );
}

/** Topbar bell: unread badge (polled every 30 s) and the latest 5 in a dropdown. */
export function NotificationBell() {
  const query = useNotifications({ limit: 5 }, { refetchInterval: 30000, refetchIntervalInBackground: false });
  const markRead = useMarkRead();
  const navigate = useNavigate();
  const unread = query.data?.unreadCount || 0;

  return (
    <DropdownMenu
      triggerLabel={unread ? `Notifications, ${unread} unread` : 'Notifications'}
      panelClassName="w-[min(22rem,calc(100vw-2rem))] p-0"
      trigger={
        <span className="relative">
          <Bell aria-hidden="true" className="h-5 w-5" />
          {unread > 0 && (
            <span data-testid="unread-badge" className="absolute -right-2 -top-2 min-w-[1.25rem] rounded-full bg-danger px-1 text-center text-[11px] font-bold leading-5 text-danger-fg">
              {unread > 99 ? '99+' : unread}
            </span>
          )}
        </span>
      }
    >
      {({ close }) => (
        <div>
          <div className="flex items-center justify-between border-b border-border px-4 py-2">
            <p className="font-semibold">Notifications</p>
            {unread > 0 && (
              <Button size="sm" variant="ghost" onClick={() => markRead.mutate(undefined)}>
                Mark all read
              </Button>
            )}
          </div>
          <div className="max-h-96 overflow-y-auto" aria-live="polite">
            {query.isLoading ? (
              <SkeletonBlock className="p-4" />
            ) : query.data?.items?.length ? (
              query.data.items.map((n) => (
                <NotificationItem
                  key={n._id}
                  n={n}
                  onOpen={(item) => {
                    if (!item.read) markRead.mutate(item._id);
                    close();
                    if (item.link) navigate(item.link);
                  }}
                />
              ))
            ) : (
              <p className="px-4 py-6 text-center text-sm text-fg-muted">You are all caught up.</p>
            )}
          </div>
          <div className="border-t border-border px-4 py-2 text-center">
            <Link to="/notifications" onClick={close} className="inline-flex min-h-touch items-center text-sm">
              View all notifications
            </Link>
          </div>
        </div>
      )}
    </DropdownMenu>
  );
}

export function NotificationsPage() {
  const [filter, setFilter] = useState('all');
  const [page, setPage] = useState(1);
  const query = useNotifications({ unread: filter === 'unread' ? 'true' : undefined, page, limit: 15 });
  const markRead = useMarkRead();
  const navigate = useNavigate();

  return (
    <>
      <PageHeader
        title="Notifications"
        actions={
          <Button variant="secondary" onClick={() => markRead.mutate(undefined)} disabled={!query.data?.unreadCount}>
            <CheckCheck aria-hidden="true" className="h-4 w-4" />
            Mark all as read
          </Button>
        }
      />
      <Tabs
        id="notif-tabs"
        label="Filter notifications"
        tabs={[
          { value: 'all', label: 'All' },
          { value: 'unread', label: 'Unread', count: query.data?.unreadCount },
        ]}
        value={filter}
        onChange={(v) => {
          setFilter(v);
          setPage(1);
        }}
      />
      <TabPanel tabsId="notif-tabs" value={filter} className="mt-4">
        {query.isLoading ? (
          <SkeletonBlock lines={8} />
        ) : query.isError ? (
          <ErrorState error={query.error} onRetry={query.refetch} />
        ) : query.data.items.length ? (
          <>
            <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-surface">
              {query.data.items.map((n) => (
                <li key={n._id}>
                  <NotificationItem
                    n={n}
                    onOpen={(item) => {
                      if (!item.read) markRead.mutate(item._id);
                      if (item.link) navigate(item.link);
                    }}
                  />
                </li>
              ))}
            </ul>
            <Pagination className="mt-4" page={page} limit={15} total={query.data.total} onPageChange={setPage} />
          </>
        ) : (
          <EmptyState icon={Bell} title={filter === 'unread' ? 'No unread notifications' : 'No notifications yet'} description="Updates about listings, requests and deliveries appear here." />
        )}
      </TabPanel>
    </>
  );
}
