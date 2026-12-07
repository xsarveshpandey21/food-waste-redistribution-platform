import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowRight, CheckCircle2, HandHeart, List, Map as MapIcon, Navigation, Package, Truck, XCircle } from 'lucide-react';
import { useAuth } from '@/features/auth/AuthContext';
import { useAcceptTask, useAvailablePickups, useDelivery, useMyTasks, useNotifications, useUpdateDeliveryStatus } from '@/hooks/queries';
import { toLatLngSafe } from '@/lib/geo';
import { formatDateTime, formatDistance, formatNumber } from '@/lib/utils';
import {
  Button,
  Card,
  CardBody,
  CardHeader,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  FormField,
  Pagination,
  SkeletonBlock,
  StatusBadge,
  StatusTimeline,
  Stepper,
  Tabs,
  TabPanel,
  Textarea,
} from '@/components/ui';
import { PointsMap, RouteMap } from '@/components/map';
import { ContactCard, Countdown, PageHeader, RecentActivity, StatCard } from '@/components/common';

const STEPS = [
  { value: 'assigned', label: 'Assigned' },
  { value: 'picked_up', label: 'Picked up' },
  { value: 'delivered', label: 'Delivered' },
];

// ======================= Dashboard =======================
export function VolunteerDashboard() {
  const { user } = useAuth();
  const available = useAvailablePickups({ limit: 3 });
  const tasks = useMyTasks({ status: 'all', limit: 100 });
  const activity = useNotifications({ limit: 6 });
  const items = tasks.data?.items || [];
  const active = items.filter((t) => ['assigned', 'picked_up'].includes(t.status));
  const delivered = items.filter((t) => t.status === 'delivered').length;

  return (
    <>
      <PageHeader
        title={`Hello, ${user.name.split(' ')[0]}`}
        description="Pick up surplus food and deliver it to NGOs nearby."
        actions={
          <Button as={Link} to="/volunteer/available">
            <HandHeart aria-hidden="true" className="h-4 w-4" />
            Find pickups
          </Button>
        }
      />
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Open pickups" value={available.data?.total} icon={HandHeart} loading={available.isLoading} />
        <StatCard label="My active tasks" value={active.length} icon={Truck} loading={tasks.isLoading} />
        <StatCard label="Deliveries completed" value={delivered} icon={CheckCircle2} loading={tasks.isLoading} />
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="My active tasks" actions={<Link to="/volunteer/tasks">All tasks</Link>} />
          <CardBody>
            {tasks.isLoading ? (
              <SkeletonBlock />
            ) : tasks.isError ? (
              <ErrorState error={tasks.error} onRetry={tasks.refetch} />
            ) : active.length ? (
              <ul className="divide-y divide-border">
                {active.map((t) => (
                  <li key={t._id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                    <div>
                      <Link to={`/volunteer/tasks/${t._id}`} className="font-medium">
                        {t.donation?.foodName}
                      </Link>
                      <p className="text-sm text-fg-muted">
                        {t.donation?.donor?.organizationName} → {t.recipient?.organizationName}
                      </p>
                    </div>
                    <StatusBadge status={t.status} />
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState icon={Truck} title="No active tasks" description="Accept a pickup to get started." action={<Button as={Link} to="/volunteer/available" variant="secondary">Find pickups</Button>} />
            )}
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Nearest open pickups" actions={<Link to="/volunteer/available">See all</Link>} />
          <CardBody>
            {available.isLoading ? (
              <SkeletonBlock />
            ) : available.data?.items?.length ? (
              <ul className="divide-y divide-border">
                {available.data.items.map((p) => (
                  <li key={p.requestId} className="py-3">
                    <p className="font-medium">{p.donation.foodName}</p>
                    <p className="text-sm text-fg-muted">
                      {p.donation.pickupAddress} → {p.recipient.organizationName} · {formatDistance(p.distanceToPickupKm)} away
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState title="No open pickups" description="New tasks appear when donors approve requests." />
            )}
          </CardBody>
        </Card>
      </div>
      <div className="mt-6">
        <RecentActivity query={activity} />
      </div>
    </>
  );
}

// ======================= Available pickups =======================
function PickupCard({ p, onAccept }) {
  return (
    <Card as="article" className="p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-lg">{p.donation.foodName}</h3>
          <p className="text-sm text-fg-muted">
            {formatNumber(p.requestedQuantity)} {p.donation.unit}
          </p>
        </div>
        <Countdown until={p.donation.availableUntil} />
      </div>
      <ol className="mt-3 space-y-2 text-sm">
        <li className="flex items-start gap-2">
          <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-accent text-xs font-bold text-accent-fg">P</span>
          <span>
            <strong>Pickup:</strong> {p.donation.donor?.organizationName || p.donation.donor?.name}, {p.donation.pickupAddress} (approx.)
          </span>
        </li>
        <li className="flex items-start gap-2">
          <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded bg-fg text-xs font-bold text-bg">D</span>
          <span>
            <strong>Drop-off:</strong> {p.recipient.organizationName || p.recipient.name}
            {p.recipient.city ? `, ${p.recipient.city}` : ''}
          </span>
        </li>
      </ol>
      <p className="mt-3 flex flex-wrap gap-x-4 text-sm">
        <span>
          <Navigation aria-hidden="true" className="mr-1 inline h-4 w-4" />
          {p.distanceToPickupKm != null ? `${formatDistance(p.distanceToPickupKm)} to pickup` : 'Distance unknown'}
        </span>
        {p.routeKm != null && <span>Route: {formatDistance(p.routeKm)}</span>}
      </p>
      <RouteMap className="mt-3 h-44" pickup={p.donation.pickupLocation} drop={p.recipient.location} approximate pickupLabel="Pickup (approx.)" dropLabel={p.recipient.organizationName || 'Drop-off'} />
      <Button className="mt-3 w-full" onClick={() => onAccept(p)}>
        Accept task
        <ArrowRight aria-hidden="true" className="h-4 w-4" />
      </Button>
    </Card>
  );
}

export function AvailablePickupsPage() {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const view = params.get('view') === 'map' ? 'map' : 'list';
  const page = Number(params.get('page')) || 1;
  const query = useAvailablePickups({ page, limit: 10 });
  const navigate = useNavigate();
  const [toAccept, setToAccept] = useState(null);
  const accept = useAcceptTask({
    onSuccess: (delivery) => {
      setToAccept(null);
      navigate(`/volunteer/tasks/${delivery._id}`);
    },
  });
  const me = toLatLngSafe(user.location);
  const items = query.data?.items || [];

  return (
    <>
      <PageHeader title="Available pickups" description="Approved donations waiting for a volunteer, nearest to you first." />
      <div className="mb-4 flex justify-end">
        <div className="flex rounded border border-border" role="group" aria-label="View">
          <Button size="sm" variant={view === 'list' ? 'primary' : 'ghost'} aria-pressed={view === 'list'} onClick={() => setParams({})}>
            <List aria-hidden="true" className="h-4 w-4" />
            List
          </Button>
          <Button size="sm" variant={view === 'map' ? 'primary' : 'ghost'} aria-pressed={view === 'map'} onClick={() => setParams({ view: 'map' })}>
            <MapIcon aria-hidden="true" className="h-4 w-4" />
            Map
          </Button>
        </div>
      </div>
      {query.isLoading ? (
        <SkeletonBlock lines={8} />
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={query.refetch} />
      ) : !items.length ? (
        <EmptyState icon={HandHeart} title="No pickups waiting" description="When a donor approves a request, the delivery task appears here. You will also get a notification." />
      ) : view === 'map' ? (
        <PointsMap
          className="h-[480px]"
          label="Pickup points"
          center={me}
          points={[
            ...(me ? [{ id: 'me', position: me, icon: 'me', label: 'You', popup: 'Your location' }] : []),
            ...items.map((p) => ({
              id: p.requestId,
              position: toLatLngSafe(p.donation.pickupLocation),
              icon: 'food',
              label: p.donation.foodName,
              popup: `${p.donation.foodName} → ${p.recipient.organizationName} (${formatDistance(p.distanceToPickupKm)})`,
            })),
          ]}
        />
      ) : (
        <>
          <ul className="grid gap-4 md:grid-cols-2">
            {items.map((p) => (
              <li key={p.requestId}>
                <PickupCard p={p} onAccept={setToAccept} />
              </li>
            ))}
          </ul>
          <Pagination className="mt-4" page={page} limit={10} total={query.data.total} onPageChange={(n) => setParams({ page: String(n) })} />
        </>
      )}
      <ConfirmDialog
        open={!!toAccept}
        onClose={() => setToAccept(null)}
        onConfirm={() => accept.mutate(toAccept.requestId)}
        loading={accept.isPending}
        title={`Accept "${toAccept?.donation.foodName}"?`}
        description="You commit to picking it up from the donor and delivering it to the NGO. You will see exact addresses and phone numbers next."
        confirmLabel="Accept task"
      />
    </>
  );
}

// ======================= My tasks =======================
function TaskActions({ task }) {
  const [action, setAction] = useState(null);
  const [remarks, setRemarks] = useState('');
  const update = useUpdateDeliveryStatus({
    onSuccess: () => {
      setAction(null);
      setRemarks('');
    },
  });
  const labels = {
    picked_up: ['Mark as picked up', 'Confirm you have collected the food from the donor.'],
    delivered: ['Mark as delivered', 'Confirm you handed the food to the NGO. They will be asked to confirm receipt.'],
    cancelled: ['Withdraw from task', 'The task goes back to the open pool for other volunteers. Only possible before pickup.'],
  };
  return (
    <div className="flex flex-wrap gap-2">
      {task.status === 'assigned' && (
        <>
          <Button size="sm" onClick={() => setAction('picked_up')}>
            <Package aria-hidden="true" className="h-4 w-4" />
            Mark picked up
          </Button>
          <Button size="sm" variant="ghost" className="text-danger" onClick={() => setAction('cancelled')}>
            <XCircle aria-hidden="true" className="h-4 w-4" />
            Withdraw
          </Button>
        </>
      )}
      {task.status === 'picked_up' && (
        <Button size="sm" onClick={() => setAction('delivered')}>
          <CheckCircle2 aria-hidden="true" className="h-4 w-4" />
          Mark delivered
        </Button>
      )}
      <ConfirmDialog
        open={!!action}
        onClose={() => setAction(null)}
        onConfirm={() => update.mutate({ id: task._id, status: action, remarks: remarks || undefined })}
        loading={update.isPending}
        destructive={action === 'cancelled'}
        title={action ? labels[action][0] : ''}
        description={action ? labels[action][1] : ''}
        confirmLabel={action ? labels[action][0] : ''}
      >
        <FormField label="Remarks (optional)">
          <Textarea rows={2} maxLength={500} value={remarks} onChange={(e) => setRemarks(e.target.value)} placeholder="e.g. Collected 40 plates, handed to Mr. Sharma" />
        </FormField>
      </ConfirmDialog>
    </div>
  );
}

const TASK_TABS = [
  { value: 'active', label: 'Active' },
  { value: 'delivered', label: 'Delivered' },
  { value: 'cancelled', label: 'Withdrawn' },
  { value: 'all', label: 'All' },
];

export function MyTasksPage() {
  const [params, setParams] = useSearchParams();
  const status = params.get('status') || 'active';
  const page = Number(params.get('page')) || 1;
  const query = useMyTasks({ status, page, limit: 10 });

  return (
    <>
      <PageHeader title="My tasks" description="Update the status at each step so the donor and NGO can follow along." />
      <Tabs id="task-tabs" label="Filter tasks" tabs={TASK_TABS} value={status} onChange={(v) => setParams({ status: v }, { replace: true })} />
      <TabPanel tabsId="task-tabs" value={status} className="mt-4">
        {query.isLoading ? (
          <SkeletonBlock lines={8} />
        ) : query.isError ? (
          <ErrorState error={query.error} onRetry={query.refetch} />
        ) : query.data.items.length ? (
          <>
            <ul className="space-y-4">
              {query.data.items.map((t) => (
                <li key={t._id}>
                  <Card as="article" className="space-y-4 p-4 sm:p-5">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <h3 className="text-lg">
                          <Link to={`/volunteer/tasks/${t._id}`}>{t.donation?.foodName}</Link>
                        </h3>
                        <p className="text-sm text-fg-muted">
                          {formatNumber(t.request?.requestedQuantity)} {t.donation?.unit} · accepted {formatDateTime(t.createdAt)}
                        </p>
                      </div>
                      <StatusBadge status={t.status} />
                    </div>
                    {t.status !== 'cancelled' && <Stepper steps={STEPS} current={t.status} />}
                    <div className="grid gap-3 sm:grid-cols-2">
                      <ContactCard title="Pick up from" person={t.donation?.donor} note={t.donation?.pickupAddress} />
                      <ContactCard title="Deliver to" person={t.recipient} />
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <TaskActions task={t} />
                      <Button as={Link} to={`/volunteer/tasks/${t._id}`} size="sm" variant="ghost">
                        Details & map
                      </Button>
                    </div>
                  </Card>
                </li>
              ))}
            </ul>
            <Pagination className="mt-4" page={page} limit={10} total={query.data.total} onPageChange={(p) => setParams({ status, page: String(p) })} />
          </>
        ) : (
          <EmptyState icon={Truck} title="No tasks here" description="Accept an available pickup to start." action={<Button as={Link} to="/volunteer/available">Find pickups</Button>} />
        )}
      </TabPanel>
    </>
  );
}

export function TaskDetailPage() {
  const { id } = useParams();
  const query = useDelivery(id);
  if (query.isLoading) return <SkeletonBlock lines={10} />;
  if (query.isError) return <ErrorState error={query.error} onRetry={query.refetch} />;
  const t = query.data;
  return (
    <>
      <PageHeader title={t.donation?.foodName || 'Task'} back={{ to: '/volunteer/tasks', label: 'My tasks' }} />
      <div className="grid gap-6 lg:grid-cols-5">
        <div className="space-y-6 lg:col-span-3">
          <Card className="space-y-4 p-4 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <StatusBadge status={t.status} />
              <p className="text-sm text-fg-muted">
                {formatNumber(t.request?.requestedQuantity)} {t.donation?.unit}
              </p>
            </div>
            {t.status !== 'cancelled' && <Stepper steps={STEPS} current={t.status} />}
            <div className="grid gap-3 sm:grid-cols-2">
              <ContactCard title="Pick up from" person={t.donation?.donor} note={`${t.donation?.pickupAddress}${t.donation?.pickupInstructions ? ` — ${t.donation.pickupInstructions}` : ''}`} />
              <ContactCard title="Deliver to" person={t.recipient} />
            </div>
            {t.request?.message && <p className="rounded bg-muted p-3 text-sm">NGO note: &ldquo;{t.request.message}&rdquo;</p>}
            {t.remarks && <p className="text-sm">Your remarks: {t.remarks}</p>}
            {t.status === 'delivered' && (
              <p className="text-sm">{t.request?.recipientConfirmed ? 'The NGO confirmed receipt. Thank you!' : 'Waiting for the NGO to confirm receipt.'}</p>
            )}
            <TaskActions task={t} />
          </Card>
          <Card>
            <CardHeader title="Delivery timeline" />
            <CardBody>
              <StatusTimeline history={t.statusHistory} />
            </CardBody>
          </Card>
        </div>
        <Card className="h-fit lg:col-span-2">
          <CardHeader title="Route" description={t.routeKm != null ? `Straight-line distance ${formatDistance(t.routeKm)}` : undefined} />
          <CardBody>
            <RouteMap className="h-80" pickup={t.donation?.pickupLocation} drop={t.recipient?.location} pickupLabel={t.donation?.donor?.organizationName || 'Pickup'} dropLabel={t.recipient?.organizationName || 'Drop-off'} />
          </CardBody>
        </Card>
      </div>
    </>
  );
}
