import { useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertTriangle, CheckCircle2, ClipboardList, Crosshair, Hourglass, List, Map as MapIcon, MapPin, Search, Send, Truck } from 'lucide-react';
import { useAuth } from '@/features/auth/AuthContext';
import { useGeolocation } from '@/hooks/common';
import { useCreateRequest, useDonation, useDonations, useMyRequests, useNotifications, useRequest } from '@/hooks/queries';
import { CATEGORIES, categoryLabel, DEFAULT_CENTER, RADIUS_OPTIONS } from '@/lib/constants';
import { applyServerErrors } from '@/lib/forms';
import { toLatLngSafe } from '@/lib/geo';
import { requestSchema } from '@/lib/schemas';
import { formatDateTime, formatDistance, formatNumber } from '@/lib/utils';
import {
  Button,
  Card,
  CardBody,
  CardHeader,
  Checkbox,
  EmptyState,
  ErrorState,
  FormField,
  Input,
  Modal,
  Pagination,
  Select,
  SkeletonBlock,
  SkeletonCard,
  StatusBadge,
  StatusTimeline,
  Tabs,
  TabPanel,
  Textarea,
} from '@/components/ui';
import { DonationsMap, LocationPicker, PointsMap, RouteMap } from '@/components/map';
import { Countdown, DetailRow, DonationCard, DonationImage, PageHeader, RecentActivity, StatCard } from '@/components/common';
import { RecipientRequestPanel } from './RequestPanel';

// ======================= Dashboard =======================
export function RecipientDashboard() {
  const { user } = useAuth();
  const reqs = useMyRequests({ limit: 100 });
  const origin = toLatLngSafe(user.location);
  const nearby = useDonations({ lat: origin?.[0], lng: origin?.[1], radius: 10, limit: 3, sort: 'nearest' }, { enabled: !!origin });
  const activity = useNotifications({ limit: 6 });
  const items = reqs.data?.items || [];
  const count = (...s) => items.filter((r) => s.includes(r.status)).length;
  const active = items.filter((r) => ['accepted', 'in_progress'].includes(r.status));

  return (
    <>
      <PageHeader
        title={`Hello, ${user.organizationName || user.name}`}
        description="Find food near you and track your requests."
        actions={
          <Button as={Link} to="/recipient/browse">
            <Search aria-hidden="true" className="h-4 w-4" />
            Find food nearby
          </Button>
        }
      />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Available within 10 km" value={nearby.data?.total} icon={MapPin} loading={nearby.isLoading} />
        <StatCard label="Pending requests" value={count('pending')} icon={Hourglass} loading={reqs.isLoading} />
        <StatCard label="Approved / on the way" value={count('accepted', 'in_progress')} icon={Truck} loading={reqs.isLoading} />
        <StatCard label="Received" value={count('completed')} icon={CheckCircle2} loading={reqs.isLoading} />
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Active pickups" actions={<Link to="/recipient/requests">All requests</Link>} />
          <CardBody>
            {reqs.isLoading ? (
              <SkeletonBlock />
            ) : reqs.isError ? (
              <ErrorState error={reqs.error} onRetry={reqs.refetch} />
            ) : active.length ? (
              <ul className="divide-y divide-border">
                {active.map((r) => (
                  <li key={r._id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                    <div>
                      <Link to={`/recipient/requests/${r._id}`} className="font-medium">
                        {r.donation?.foodName}
                      </Link>
                      <p className="text-sm text-fg-muted">{r.donation?.donor?.organizationName}</p>
                    </div>
                    <StatusBadge status={r.delivery?.status || r.status} />
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState icon={ClipboardList} title="No active pickups" description="Approved requests appear here." />
            )}
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Nearest food right now" actions={<Link to="/recipient/browse">Browse all</Link>} />
          <CardBody>
            {!origin ? (
              <EmptyState title="Set your location" description="Add your location in your profile to see nearby food." />
            ) : nearby.isLoading ? (
              <SkeletonBlock />
            ) : nearby.data?.items?.length ? (
              <ul className="divide-y divide-border">
                {nearby.data.items.map((d) => (
                  <li key={d._id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                    <div>
                      <Link to={`/recipient/donations/${d._id}`} className="font-medium">
                        {d.foodName}
                      </Link>
                      <p className="text-sm text-fg-muted">
                        {d.quantity} {d.unit} · {formatDistance(d.distanceKm)}
                      </p>
                    </div>
                    <Countdown until={d.availableUntil} />
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState title="Nothing nearby right now" description="Try a larger radius on the browse page." />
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

// ======================= Browse =======================
const EXPIRING = [
  { value: '', label: 'Any time' },
  { value: '2', label: 'Within 2 hours' },
  { value: '6', label: 'Within 6 hours' },
  { value: '24', label: 'Within 24 hours' },
];

export function BrowsePage() {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const geo = useGeolocation();
  const [pickerOpen, setPickerOpen] = useState(false);
  const [manual, setManual] = useState(null);

  const profilePoint = toLatLngSafe(user.location);
  const lat = params.get('lat') ? Number(params.get('lat')) : profilePoint?.[0] ?? DEFAULT_CENTER.lat;
  const lng = params.get('lng') ? Number(params.get('lng')) : profilePoint?.[1] ?? DEFAULT_CENTER.lng;
  const radius = Number(params.get('radius')) || 10;
  const category = useMemo(() => (params.get('category') || '').split(',').filter(Boolean), [params]);
  const minQty = params.get('minQty') || '';
  const expiringWithin = params.get('expiring') || '';
  const sort = params.get('sort') || 'nearest';
  const view = params.get('view') === 'map' ? 'map' : 'list';
  const page = Number(params.get('page')) || 1;
  const limit = view === 'map' ? 50 : 12;

  const query = useDonations({ lat, lng, radius, category, minQty, expiringWithin, sort, page: view === 'map' ? 1 : page, limit });

  const set = (patch) => {
    const next = new URLSearchParams(params);
    Object.entries(patch).forEach(([k, v]) => (v === '' || v == null || (Array.isArray(v) && !v.length) ? next.delete(k) : next.set(k, Array.isArray(v) ? v.join(',') : String(v))));
    if (!('page' in patch)) next.delete('page');
    setParams(next, { replace: true });
  };
  const toggleCategory = (value) => set({ category: category.includes(value) ? category.filter((c) => c !== value) : [...category, value] });
  const useMyLocation = async () => {
    const c = await geo.locate();
    if (c) set({ lat: c.lat.toFixed(5), lng: c.lng.toFixed(5) });
  };
  const items = query.data?.items || [];

  return (
    <>
      <PageHeader title="Find food nearby" description="Listings near you, nearest first. Exact addresses are shared after approval." />

      <Card as="section" aria-label="Filters" className="mb-4 p-4">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <FormField label="Distance">
            <Select value={radius} onChange={(e) => set({ radius: e.target.value })} options={RADIUS_OPTIONS.map((r) => ({ value: r, label: `Within ${r} km` }))} />
          </FormField>
          <FormField label="Minimum quantity">
            <Input type="number" min="0" inputMode="numeric" value={minQty} onChange={(e) => set({ minQty: e.target.value })} placeholder="Any" />
          </FormField>
          <FormField label="Expiring">
            <Select value={expiringWithin} onChange={(e) => set({ expiring: e.target.value })} options={EXPIRING} />
          </FormField>
          <FormField label="Sort by">
            <Select
              value={sort}
              onChange={(e) => set({ sort: e.target.value })}
              options={[
                { value: 'nearest', label: 'Nearest first' },
                { value: 'expiring', label: 'Expiring soonest' },
                { value: 'newest', label: 'Newest' },
              ]}
            />
          </FormField>
        </div>
        <fieldset className="mt-4">
          <legend className="mb-1 text-sm font-medium">Categories</legend>
          <div className="flex flex-wrap gap-x-4">
            {CATEGORIES.map((c) => (
              <Checkbox key={c.value} label={c.label} checked={category.includes(c.value)} onChange={() => toggleCategory(c.value)} />
            ))}
          </div>
        </fieldset>
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border pt-4">
          <p className="mr-auto flex items-center gap-1 text-sm text-fg-muted">
            <MapPin aria-hidden="true" className="h-4 w-4" />
            Searching around {lat.toFixed(3)}, {lng.toFixed(3)}
            {!params.get('lat') && profilePoint ? ' (your profile location)' : ''}
          </p>
          <Button size="sm" variant="secondary" onClick={useMyLocation} loading={geo.loading}>
            {!geo.loading && <Crosshair aria-hidden="true" className="h-4 w-4" />}
            Use my location
          </Button>
          <Button size="sm" variant="secondary" onClick={() => setPickerOpen(true)}>
            <MapPin aria-hidden="true" className="h-4 w-4" />
            Set location manually
          </Button>
          <div className="flex rounded border border-border" role="group" aria-label="View">
            <Button size="sm" variant={view === 'list' ? 'primary' : 'ghost'} aria-pressed={view === 'list'} onClick={() => set({ view: '' })}>
              <List aria-hidden="true" className="h-4 w-4" />
              List
            </Button>
            <Button size="sm" variant={view === 'map' ? 'primary' : 'ghost'} aria-pressed={view === 'map'} onClick={() => set({ view: 'map' })}>
              <MapIcon aria-hidden="true" className="h-4 w-4" />
              Map
            </Button>
          </div>
        </div>
        {geo.error && (
          <p role="alert" className="mt-3 flex items-start gap-2 rounded border border-warning/50 bg-warning-soft px-3 py-2 text-sm">
            <AlertTriangle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
            {geo.error}
          </p>
        )}
      </Card>

      <p className="mb-3 text-sm text-fg-muted" aria-live="polite">
        {query.isFetching ? 'Searching…' : query.data ? `${query.data.total} listing${query.data.total === 1 ? '' : 's'} found` : ''}
      </p>

      {query.isError ? (
        <ErrorState error={query.error} onRetry={query.refetch} />
      ) : query.isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => (
            <SkeletonCard key={i} />
          ))}
        </div>
      ) : !items.length ? (
        <EmptyState icon={Search} title="No food found with these filters">
          <ul className="mt-3 list-inside list-disc text-left text-sm text-fg-muted">
            <li>Increase the distance (try 25 km)</li>
            <li>Clear category or minimum quantity filters</li>
            <li>Check again later: new listings appear through the day</li>
          </ul>
          <Button className="mt-4" variant="secondary" onClick={() => setParams({ radius: '25' })}>
            Reset filters
          </Button>
        </EmptyState>
      ) : view === 'map' ? (
        <DonationsMap donations={items} origin={{ lat, lng }} radiusKm={radius} linkTo={(d) => `/recipient/donations/${d._id}`} />
      ) : (
        <>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((d) => (
              <li key={d._id}>
                <DonationCard
                  donation={d}
                  to={`/recipient/donations/${d._id}`}
                  footer={
                    <Button as={Link} to={`/recipient/donations/${d._id}`} size="sm" variant="secondary" className="w-full">
                      View & request
                    </Button>
                  }
                />
              </li>
            ))}
          </ul>
          <Pagination className="mt-6" page={page} limit={limit} total={query.data.total} onPageChange={(p) => set({ page: p })} />
        </>
      )}

      <Modal
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        title="Set your search location"
        size="lg"
        footer={
          <>
            <Button variant="secondary" onClick={() => setPickerOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={!manual}
              onClick={() => {
                set({ lat: manual.lat.toFixed(5), lng: manual.lng.toFixed(5) });
                setPickerOpen(false);
              }}
            >
              Search here
            </Button>
          </>
        }
      >
        <LocationPicker value={manual || { lat, lng }} onChange={setManual} height="h-64" />
      </Modal>
    </>
  );
}

// ======================= Donation detail (recipient) =======================
function RequestForm({ donation }) {
  const schema = useMemo(() => requestSchema(donation.quantity), [donation.quantity]);
  const create = useCreateRequest(donation._id);
  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schema), defaultValues: { requestedQuantity: donation.quantity, message: '' } });

  const onSubmit = async (values) => {
    try {
      await create.mutateAsync({ requestedQuantity: Number(values.requestedQuantity), message: values.message });
      reset();
    } catch (err) {
      applyServerErrors(err, setError);
    }
  };

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit)} className="space-y-4" aria-label="Request this food">
      <FormField label={`Quantity (${donation.unit})`} error={errors.requestedQuantity?.message} hint={`Up to ${formatNumber(donation.quantity)} ${donation.unit} available`} required>
        <Input type="number" min="0" max={donation.quantity} step="any" inputMode="decimal" {...register('requestedQuantity')} />
      </FormField>
      <FormField label="Message to the donor (optional)" error={errors.message?.message}>
        <Textarea rows={3} placeholder="Who the food is for, when you can collect it…" maxLength={500} {...register('message')} />
      </FormField>
      <Button type="submit" className="w-full" loading={isSubmitting}>
        <Send aria-hidden="true" className="h-4 w-4" />
        Send request
      </Button>
    </form>
  );
}

export function RecipientDonationDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const query = useDonation(id);
  if (query.isLoading) return <SkeletonBlock lines={10} />;
  if (query.isError) return <ErrorState error={query.error} onRetry={query.refetch} />;
  const d = query.data;
  const pos = toLatLngSafe(d.pickupLocation);
  const expired = d.status === 'expired' || new Date(d.availableUntil) <= new Date();
  const own = d.donorId === user._id;
  const mine = d.myRequest;
  const blockedReason = own
    ? 'This is your own listing.'
    : expired
      ? 'This listing has expired and can no longer be requested.'
      : d.status !== 'available'
        ? `This listing is ${d.status} and is not accepting requests.`
        : null;

  return (
    <>
      <PageHeader title={d.foodName} back={{ to: '/recipient/browse', label: 'Back to results' }} />
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <DonationImage donation={d} className="h-64 w-full rounded-t-lg" />
            <CardBody className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={d.status} />
                {!expired && <Countdown until={d.availableUntil} />}
                {d.distanceKm != null && <span className="text-sm text-fg-muted">{formatDistance(d.distanceKm)} from you</span>}
              </div>
              <dl className="space-y-2">
                <DetailRow label="Quantity">
                  <strong>
                    {formatNumber(d.quantity)} {d.unit}
                  </strong>
                </DetailRow>
                <DetailRow label="Category">{categoryLabel(d.category)}</DetailRow>
                <DetailRow label="Donor">{d.donor?.organizationName || d.donor?.name}</DetailRow>
                <DetailRow label="Description">{d.description || '—'}</DetailRow>
                <DetailRow label="Prepared at">{formatDateTime(d.preparedAt)}</DetailRow>
                <DetailRow label="Available">
                  {formatDateTime(d.availableFrom)} → {formatDateTime(d.availableUntil)}
                </DetailRow>
                <DetailRow label="Pickup">{d.exactLocation ? d.pickupAddress : `${d.pickupAddress} (approximate area)`}</DetailRow>
                {d.exactLocation && d.pickupInstructions && <DetailRow label="Instructions">{d.pickupInstructions}</DetailRow>}
              </dl>
              {!d.exactLocation && (
                <p className="flex items-start gap-2 rounded border border-border bg-muted/60 px-3 py-2 text-sm">
                  <MapPin aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
                  Exact pickup address is shared after approval. The map shows the approximate area.
                </p>
              )}
              {pos && (
                <PointsMap
                  className="h-64"
                  label="Pickup area"
                  points={[{ id: 'p', position: pos, icon: d.exactLocation ? 'pickup' : 'approx', label: 'Pickup area', popup: d.pickupAddress }]}
                />
              )}
            </CardBody>
          </Card>
        </div>
        <div className="space-y-6">
          <Card>
            <CardHeader title={mine ? 'Your request' : 'Request this food'} />
            <CardBody>
              {mine ? (
                <div className="space-y-3">
                  <StatusBadge status={mine.status} />
                  <p className="text-sm">
                    You requested {formatNumber(mine.requestedQuantity)} {d.unit}.
                  </p>
                  <Button as={Link} to={`/recipient/requests/${mine._id}`} variant="secondary" className="w-full">
                    Track this request
                  </Button>
                </div>
              ) : blockedReason ? (
                <p role="status" className="flex items-start gap-2 text-sm">
                  <AlertTriangle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-danger" />
                  {blockedReason}
                </p>
              ) : (
                <RequestForm donation={d} />
              )}
            </CardBody>
          </Card>
          <Card>
            <CardHeader title="Status timeline" />
            <CardBody>
              <StatusTimeline history={d.statusHistory} />
            </CardBody>
          </Card>
        </div>
      </div>
    </>
  );
}

// ======================= My requests =======================
const TABS = [
  { value: 'all', label: 'All' },
  { value: 'pending', label: 'Pending' },
  { value: 'accepted', label: 'Approved' },
  { value: 'in_progress', label: 'In progress' },
  { value: 'completed', label: 'Completed' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'cancelled', label: 'Cancelled' },
];

export function MyRequestsPage() {
  const [params, setParams] = useSearchParams();
  const status = params.get('status') || 'all';
  const page = Number(params.get('page')) || 1;
  const query = useMyRequests({ status, page, limit: 10 });

  return (
    <>
      <PageHeader title="My requests" description="Track every request from approval to receipt." actions={<Button as={Link} to="/recipient/browse">Find food</Button>} />
      <Tabs id="my-req-tabs" label="Filter by status" tabs={TABS} value={status} onChange={(v) => setParams({ status: v }, { replace: true })} />
      <TabPanel tabsId="my-req-tabs" value={status} className="mt-4">
        {query.isLoading ? (
          <SkeletonBlock lines={8} />
        ) : query.isError ? (
          <ErrorState error={query.error} onRetry={query.refetch} />
        ) : query.data.items.length ? (
          <>
            <ul className="space-y-4">
              {query.data.items.map((r) => (
                <li key={r._id}>
                  <Card as="article" className="p-4 sm:p-5">
                    <RecipientRequestPanel request={r} compact />
                  </Card>
                </li>
              ))}
            </ul>
            <Pagination className="mt-4" page={page} limit={10} total={query.data.total} onPageChange={(p) => setParams({ status, page: String(p) })} />
          </>
        ) : (
          <EmptyState icon={ClipboardList} title="No requests here" description="Browse nearby food and request what you can use." action={<Button as={Link} to="/recipient/browse">Find food</Button>} />
        )}
      </TabPanel>
    </>
  );
}

export function RequestDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const query = useRequest(id);
  if (query.isLoading) return <SkeletonBlock lines={10} />;
  if (query.isError) return <ErrorState error={query.error} onRetry={query.refetch} />;
  const r = query.data;
  return (
    <>
      <PageHeader title="Request details" back={{ to: '/recipient/requests', label: 'My requests' }} />
      <div className="grid gap-6 lg:grid-cols-5">
        <Card className="p-4 sm:p-6 lg:col-span-3">
          <RecipientRequestPanel request={r} />
        </Card>
        <div className="space-y-4 lg:col-span-2">
          <Card>
            <CardHeader title="Route" description={r.donation?.exactLocation ? 'Pickup point to your location' : 'Approximate pickup area to your location'} />
            <CardBody>
              <RouteMap
                pickup={r.donation?.pickupLocation}
                drop={user.location}
                approximate={!r.donation?.exactLocation}
                pickupLabel={r.donation?.donor?.organizationName || 'Pickup'}
                dropLabel="You"
              />
              {r.distanceKm != null && <p className="mt-2 text-sm text-fg-muted">Straight-line distance: {formatDistance(r.distanceKm)}</p>}
            </CardBody>
          </Card>
          <Button as={Link} to={`/recipient/donations/${r.donationId}`} variant="secondary" className="w-full">
            View listing
          </Button>
        </div>
      </div>
    </>
  );
}
