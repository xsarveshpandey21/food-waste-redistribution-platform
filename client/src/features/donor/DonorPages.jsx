import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Ban, CheckCircle2, Clock, Eye, Inbox, Package, Pencil, PlusCircle, Scale, Search } from 'lucide-react';
import { useAuth } from '@/features/auth/AuthContext';
import { useDebounce } from '@/hooks/common';
import {
  useCancelDonation,
  useDonation,
  useIncomingRequests,
  useMyDonations,
  useNearbyRecipients,
  useNotifications,
} from '@/hooks/queries';
import { categoryLabel, RADIUS_OPTIONS } from '@/lib/constants';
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
  Input,
  Pagination,
  Select,
  SkeletonBlock,
  StatusBadge,
  StatusTimeline,
  Table,
  Tabs,
  TabPanel,
  Textarea,
} from '@/components/ui';
import { PointsMap } from '@/components/map';
import { toLatLngSafe } from '@/lib/geo';
import {
    Countdown,
  DetailRow,
  DonationImage,
  PageHeader,
  QuantityBar,
  RecentActivity,
  StatCard,
} from '@/components/common';
import { DonorRequestCard } from './RequestCard';

// ======================= Dashboard =======================
export function DonorDashboard() {
  const { user } = useAuth();
  const all = useMyDonations({ limit: 100, sort: 'newest' });
  const pending = useIncomingRequests({ status: 'pending', limit: 1 });
  const activity = useNotifications({ limit: 6 });
  const items = useMemo(() => all.data?.items || [], [all.data]);

  const stats = useMemo(() => {
    const active = items.filter((d) => ['available', 'reserved', 'collected'].includes(d.status)).length;
    const completed = items.filter((d) => d.status === 'completed');
    const qty = completed.reduce((s, d) => s + (d.initialQuantity || d.quantity), 0);
    return { active, completed: completed.length, qty };
  }, [items]);
  const expiring = items
    .filter((d) => d.status === 'available')
    .sort((a, b) => new Date(a.availableUntil) - new Date(b.availableUntil))
    .slice(0, 5);

  return (
    <>
      <PageHeader
        title={`Hello, ${user.organizationName || user.name}`}
        description="Your listings, requests and recent activity."
        actions={
          <Button as={Link} to="/donor/donations/new">
            <PlusCircle aria-hidden="true" className="h-4 w-4" />
            Create donation
          </Button>
        }
      />
      {all.isError && <ErrorState error={all.error} onRetry={all.refetch} />}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Active listings" value={stats.active} icon={Package} loading={all.isLoading} />
        <StatCard label="Pending requests" value={pending.data?.total} icon={Inbox} loading={pending.isLoading} />
        <StatCard label="Completed donations" value={stats.completed} icon={CheckCircle2} loading={all.isLoading} />
        <StatCard label="Quantity donated" value={stats.qty} icon={Scale} hint="Total units in completed donations" loading={all.isLoading} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Expiring soon" actions={<Link to="/donor/donations">All listings</Link>} />
          <CardBody>
            {all.isLoading ? (
              <SkeletonBlock />
            ) : expiring.length ? (
              <ul className="divide-y divide-border">
                {expiring.map((d) => (
                  <li key={d._id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                    <div>
                      <Link to={`/donor/donations/${d._id}`} className="font-medium">
                        {d.foodName}
                      </Link>
                      <p className="text-sm text-fg-muted">
                        {d.quantity} {d.unit} · {d.pendingRequests} pending request{d.pendingRequests === 1 ? '' : 's'}
                      </p>
                    </div>
                    <Countdown until={d.availableUntil} />
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState icon={Clock} title="Nothing expiring" description="You have no available listings right now." action={<Button as={Link} to="/donor/donations/new" variant="secondary">Create donation</Button>} />
            )}
          </CardBody>
        </Card>
        <RecentActivity query={activity} />
      </div>
    </>
  );
}

// ======================= My donations =======================
const DONATION_TABS = [
  { value: 'all', label: 'All' },
  { value: 'available', label: 'Available' },
  { value: 'reserved', label: 'Reserved' },
  { value: 'collected', label: 'Collected' },
  { value: 'completed', label: 'Completed' },
  { value: 'draft', label: 'Drafts' },
  { value: 'cancelled', label: 'Cancelled' },
  { value: 'expired', label: 'Expired' },
];

export function MyDonationsPage() {
  const [params, setParams] = useSearchParams();
  const status = params.get('status') || 'all';
  const page = Number(params.get('page')) || 1;
  const sort = params.get('sort') || 'newest';
  const [q, setQ] = useState(params.get('q') || '');
  const debouncedQ = useDebounce(q, 300);
  const query = useMyDonations({ status, page, limit: 10, sort, q: debouncedQ });
  const cancel = useCancelDonation({ onSuccess: () => setToCancel(null) });
  const [toCancel, setToCancel] = useState(null);
  const navigate = useNavigate();

  const set = (patch) => {
    const next = new URLSearchParams(params);
    Object.entries(patch).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    if (!('page' in patch)) next.delete('page');
    setParams(next, { replace: true });
  };

  const columns = [
    {
      key: 'foodName',
      header: 'Food',
      primary: true,
      render: (d) => (
        <div>
          <Link to={`/donor/donations/${d._id}`} className="font-medium">
            {d.foodName}
          </Link>
          <p className="text-xs text-fg-muted">{categoryLabel(d.category)}</p>
        </div>
      ),
    },
    { key: 'status', header: 'Status', render: (d) => <StatusBadge status={d.status} /> },
    { key: 'quantity', header: 'Quantity left', className: 'min-w-[160px]', render: (d) => <QuantityBar quantity={d.quantity} initial={d.initialQuantity} unit={d.unit} /> },
    { key: 'availableUntil', header: 'Use-by', render: (d) => (d.status === 'available' ? <Countdown until={d.availableUntil} /> : formatDateTime(d.availableUntil)) },
    { key: 'pendingRequests', header: 'Requests', render: (d) => (d.pendingRequests ? <strong>{d.pendingRequests} pending</strong> : '—') },
    {
      key: 'actions',
      header: 'Actions',
      render: (d) => (
        <div className="flex flex-wrap gap-1">
          <Button size="sm" variant="ghost" onClick={() => navigate(`/donor/donations/${d._id}`)} aria-label={`View ${d.foodName}`}>
            <Eye aria-hidden="true" className="h-4 w-4" />
            View
          </Button>
          {['draft', 'available'].includes(d.status) && (
            <Button size="sm" variant="ghost" onClick={() => navigate(`/donor/donations/${d._id}/edit`)} aria-label={`Edit ${d.foodName}`}>
              <Pencil aria-hidden="true" className="h-4 w-4" />
              Edit
            </Button>
          )}
          {['draft', 'available', 'reserved'].includes(d.status) && (
            <Button size="sm" variant="ghost" className="text-danger" onClick={() => setToCancel(d)} aria-label={`Cancel ${d.foodName}`}>
              <Ban aria-hidden="true" className="h-4 w-4" />
              Cancel
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="My donations"
        actions={
          <Button as={Link} to="/donor/donations/new">
            <PlusCircle aria-hidden="true" className="h-4 w-4" />
            New donation
          </Button>
        }
      />
      <Tabs id="donation-tabs" label="Filter by status" tabs={DONATION_TABS} value={status} onChange={(v) => set({ status: v === 'all' ? '' : v })} />
      <TabPanel tabsId="donation-tabs" value={status} className="mt-4 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-fg-muted" />
            <Input type="search" aria-label="Search by food name" placeholder="Search by food name" className="pl-9" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <Select
            aria-label="Sort"
            value={sort}
            onChange={(e) => set({ sort: e.target.value })}
            options={[
              { value: 'newest', label: 'Newest first' },
              { value: 'oldest', label: 'Oldest first' },
              { value: 'expiring', label: 'Expiring soonest' },
              { value: 'quantity', label: 'Largest quantity' },
            ]}
          />
        </div>
        {query.isError ? (
          <ErrorState error={query.error} onRetry={query.refetch} />
        ) : (
          <Table
            caption="My donations"
            columns={columns}
            rows={query.data?.items || []}
            loading={query.isLoading}
            empty={
              <EmptyState
                icon={Package}
                title={debouncedQ ? 'No listings match your search' : 'No listings here yet'}
                description="Create a donation to share surplus food with NGOs nearby."
                action={<Button as={Link} to="/donor/donations/new">Create donation</Button>}
              />
            }
          />
        )}
        {query.data && <Pagination page={page} limit={10} total={query.data.total} onPageChange={(p) => set({ page: String(p) })} />}
      </TabPanel>
      <CancelDonationDialog donation={toCancel} onClose={() => setToCancel(null)} mutation={cancel} />
    </>
  );
}

function CancelDonationDialog({ donation, onClose, mutation }) {
  const [reason, setReason] = useState('');
  return (
    <ConfirmDialog
      open={!!donation}
      onClose={onClose}
      onConfirm={() => mutation.mutate({ id: donation._id, reason })}
      loading={mutation.isPending}
      destructive
      title={`Cancel "${donation?.foodName}"?`}
      description="NGOs will no longer see it, and any open requests on it will be closed and notified."
      confirmLabel="Cancel listing"
      cancelLabel="Keep listing"
    >
      <FormField label="Reason (optional)">
        <Textarea rows={2} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} />
      </FormField>
    </ConfirmDialog>
  );
}

// ======================= Donation detail (donor) =======================
export function DonorDonationDetailPage() {
  const { id } = useParams();
  const query = useDonation(id);
  const requests = useIncomingRequests({ donationId: id, limit: 50 });
  const cancel = useCancelDonation({ onSuccess: () => setCancelOpen(false) });
  const [cancelOpen, setCancelOpen] = useState(false);

  if (query.isLoading) return <SkeletonBlock lines={10} />;
  if (query.isError) return <ErrorState error={query.error} onRetry={query.refetch} />;
  const d = query.data;
  const reqItems = requests.data?.items || [];
  const pos = toLatLngSafe(d.pickupLocation);

  return (
    <>
      <PageHeader
        title={d.foodName}
        back={{ to: '/donor/donations', label: 'My donations' }}
        actions={
          <>
            {['draft', 'available'].includes(d.status) && (
              <Button as={Link} to={`/donor/donations/${d._id}/edit`} variant="secondary">
                <Pencil aria-hidden="true" className="h-4 w-4" />
                Edit
              </Button>
            )}
            {['draft', 'available', 'reserved'].includes(d.status) && (
              <Button variant="danger" onClick={() => setCancelOpen(true)}>
                <Ban aria-hidden="true" className="h-4 w-4" />
                Cancel listing
              </Button>
            )}
          </>
        }
      />
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <DonationImage donation={d} className="h-56 w-full rounded-t-lg" />
            <CardBody className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={d.status} />
                {d.status === 'available' && <Countdown until={d.availableUntil} />}
              </div>
              <QuantityBar quantity={d.quantity} initial={d.initialQuantity} unit={d.unit} />
              <dl className="space-y-2">
                <DetailRow label="Category">{categoryLabel(d.category)}</DetailRow>
                <DetailRow label="Description">{d.description || '—'}</DetailRow>
                <DetailRow label="Prepared at">{formatDateTime(d.preparedAt)}</DetailRow>
                <DetailRow label="Available">
                  {formatDateTime(d.availableFrom)} → {formatDateTime(d.availableUntil)}
                </DetailRow>
                <DetailRow label="Pickup address">{d.pickupAddress}</DetailRow>
                <DetailRow label="Public area">{d.pickupArea || '—'}</DetailRow>
                <DetailRow label="Instructions">{d.pickupInstructions || '—'}</DetailRow>
              </dl>
              {pos && <PointsMap className="h-56" label="Pickup location" points={[{ id: 'p', position: pos, icon: 'pickup', label: 'Pickup point', popup: d.pickupAddress }]} />}
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Requests" description="Approve one request; the others are declined automatically." />
            <CardBody>
              {requests.isLoading ? (
                <SkeletonBlock />
              ) : requests.isError ? (
                <ErrorState error={requests.error} onRetry={requests.refetch} />
              ) : reqItems.length ? (
                <ul className="space-y-3">
                  {reqItems.map((r) => (
                    <DonorRequestCard key={r._id} request={r} unit={d.unit} />
                  ))}
                </ul>
              ) : (
                <EmptyState icon={Inbox} title="No requests yet" description={d.status === 'draft' ? 'Publish the listing so NGOs can find it.' : 'NGOs nearby will see this listing and can request it.'} />
              )}
            </CardBody>
          </Card>
        </div>
        <Card className="h-fit">
          <CardHeader title="Status timeline" />
          <CardBody>
            <StatusTimeline history={d.statusHistory} />
          </CardBody>
        </Card>
      </div>
      <CancelDonationDialog donation={cancelOpen ? d : null} onClose={() => setCancelOpen(false)} mutation={cancel} />
    </>
  );
}

// ======================= Requests inbox =======================
const REQ_TABS = [
  { value: 'pending', label: 'Pending' },
  { value: 'accepted', label: 'Accepted' },
  { value: 'in_progress', label: 'In progress' },
  { value: 'completed', label: 'Completed' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'all', label: 'All' },
];

export function RequestsInboxPage() {
  const [params, setParams] = useSearchParams();
  const status = params.get('status') || 'pending';
  const page = Number(params.get('page')) || 1;
  const query = useIncomingRequests({ status, page, limit: 10 });

  return (
    <>
      <PageHeader title="Requests inbox" description="Requests from NGOs for your listings." />
      <Tabs id="req-tabs" label="Filter requests" tabs={REQ_TABS} value={status} onChange={(v) => setParams({ status: v }, { replace: true })} />
      <TabPanel tabsId="req-tabs" value={status} className="mt-4">
        {query.isLoading ? (
          <SkeletonBlock lines={6} />
        ) : query.isError ? (
          <ErrorState error={query.error} onRetry={query.refetch} />
        ) : query.data.items.length ? (
          <>
            <ul className="space-y-3">
              {query.data.items.map((r) => (
                <DonorRequestCard key={r._id} request={r} showDonation />
              ))}
            </ul>
            <Pagination className="mt-4" page={page} limit={10} total={query.data.total} onPageChange={(p) => setParams({ status, page: String(p) })} />
          </>
        ) : (
          <EmptyState icon={Inbox} title={`No ${status === 'all' ? '' : status.replace('_', ' ')} requests`} description="When NGOs request your food, you will see it here." />
        )}
      </TabPanel>
    </>
  );
}

// ======================= Nearby NGOs =======================
export function NearbyNgosPage() {
  const { user } = useAuth();
  const [radius, setRadius] = useState(10);
  const query = useNearbyRecipients({ radius });
  const me = toLatLngSafe(user.location);
  const items = query.data?.items || [];

  return (
    <>
      <PageHeader title="Nearby NGOs" description="Organisations near you that can receive food. Locations are approximate." />
      <div className="mb-4 max-w-xs">
        <FormField label="Distance">
          <Select value={radius} onChange={(e) => setRadius(Number(e.target.value))} options={RADIUS_OPTIONS.map((r) => ({ value: r, label: `Within ${r} km` }))} />
        </FormField>
      </div>
      {!me ? (
        <EmptyState title="Set your location first" description="Add your location in your profile to see NGOs near you." action={<Button as={Link} to="/profile">Go to profile</Button>} />
      ) : query.isError ? (
        <ErrorState error={query.error} onRetry={query.refetch} />
      ) : (
        <div className="grid gap-6 lg:grid-cols-5">
          <div className="lg:col-span-3">
            <PointsMap
              className="h-[420px]"
              label="NGOs near you"
              center={me}
              circleKm={radius}
              points={[
                { id: 'me', position: me, icon: 'me', label: 'You', popup: 'Your location' },
                ...items.map((n) => ({ id: n._id, position: toLatLngSafe(n.location), icon: 'ngo', label: n.organizationName, popup: `${n.organizationName} · ${formatDistance(n.distanceKm)}` })),
              ]}
            />
          </div>
          <div className="lg:col-span-2">
            {query.isLoading ? (
              <SkeletonBlock lines={6} />
            ) : items.length ? (
              <ul className="space-y-3">
                {items.map((n) => (
                  <li key={n._id} className="rounded-lg border border-border bg-surface p-4">
                    <p className="font-semibold">{n.organizationName || n.name}</p>
                    <p className="text-sm text-fg-muted">
                      {n.city} · {formatDistance(n.distanceKm)} away
                    </p>
                    <p className="mt-1 text-sm">{formatNumber(n.completedPickups)} completed pickups</p>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState title="No NGOs in this radius" description="Try a larger distance." />
            )}
          </div>
        </div>
      )}
    </>
  );
}
