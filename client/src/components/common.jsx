import { Link } from 'react-router-dom';
import { Building2, Clock, ImageOff, Mail, MapPin, Phone, User } from 'lucide-react';
import { useCountdown } from '@/hooks/common';
import { useDonationImage } from '@/hooks/queries';
import { categoryLabel } from '@/lib/constants';
import { cn, formatDistance, formatNumber, timeAgo } from '@/lib/utils';
import { Badge, Card, CardBody, CardHeader, EmptyState, ErrorState, SkeletonBlock, SkeletonCard, StatusBadge } from '@/components/ui';

export function PageHeader({ title, description, actions, back }) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {back && (
          <Link to={back.to} className="mb-1 inline-flex min-h-touch items-center text-sm">
            ← {back.label}
          </Link>
        )}
        <h1 className="text-2xl sm:text-3xl">{title}</h1>
        {description && <p className="mt-1 text-fg-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function StatCard({ label, value, icon: Icon, hint, loading }) {
  return (
    <Card as="div" className="p-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-sm text-fg-muted">{label}</p>
          <p className="mt-1 text-3xl font-bold tabular-nums">{loading ? '…' : formatNumber(value)}</p>
          {hint && <p className="mt-1 text-xs text-fg-muted">{hint}</p>}
        </div>
        {Icon && (
          <span className="rounded-lg bg-accent-soft p-2">
            <Icon aria-hidden="true" className="h-5 w-5 text-accent" />
          </span>
        )}
      </div>
    </Card>
  );
}

export function Countdown({ until, className }) {
  const c = useCountdown(until);
  return (
    <Badge variant={c.expired ? 'dotted' : c.urgent ? 'outline' : 'soft'} tone={c.expired || c.urgent ? 'danger' : 'neutral'} icon={Clock} className={className}>
      <span className="sr-only">Time left: </span>
      {c.label}
    </Badge>
  );
}

export function QuantityBar({ quantity, initial, unit }) {
  const total = initial || quantity || 1;
  const pct = Math.max(0, Math.min(100, Math.round((quantity / total) * 100)));
  return (
    <div>
      <div className="flex justify-between text-xs text-fg-muted">
        <span>
          {formatNumber(quantity)} / {formatNumber(total)} {unit}
        </span>
        <span>{pct}%</span>
      </div>
      <div className="mt-1 h-2 rounded-full bg-muted" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label="Quantity remaining">
        <div className="h-2 rounded-full bg-accent" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

// Loading / error / empty wrapper for a query
export function QueryState({ query, empty, skeleton, isEmpty, children }) {
  if (query.isLoading) return skeleton || <div className="grid gap-4 sm:grid-cols-2"><SkeletonCard /><SkeletonCard /></div>;
  if (query.isError) return <ErrorState error={query.error} onRetry={query.refetch} />;
  if (isEmpty?.(query.data)) return empty;
  return children(query.data);
}

export function DonationImage({ donation, className }) {
  const needsFetch = !donation.imageUrl && donation.hasImage === true;
  const img = useDonationImage(donation._id, needsFetch);
  const src = donation.imageUrl || img.data?.imageUrl;
  if (!src) {
    return (
      <div className={cn('flex items-center justify-center bg-muted text-fg-muted', className)} aria-hidden="true">
        <ImageOff className="h-8 w-8" />
      </div>
    );
  }
  return <img src={src} alt={`Photo of ${donation.foodName}`} loading="lazy" className={cn('object-cover', className)} />;
}

export function DonationCard({ donation, to, footer }) {
  const d = donation;
  return (
    <Card as="article" className="flex flex-col overflow-hidden">
      <DonationImage donation={d} className="h-36 w-full" />
      <div className="flex flex-1 flex-col gap-2 p-4">
        <div className="flex items-start justify-between gap-2">
          <h3 className="text-lg leading-snug">
            <Link to={to} className="text-fg">
              {d.foodName}
            </Link>
          </h3>
          <StatusBadge status={d.status} />
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge variant="soft" tone="neutral">{categoryLabel(d.category)}</Badge>
          <Countdown until={d.availableUntil} />
        </div>
        <p className="text-sm">
          <strong className="text-base">{formatNumber(d.quantity)}</strong> {d.unit} available
        </p>
        <p className="flex items-center gap-1 text-sm text-fg-muted">
          <MapPin aria-hidden="true" className="h-4 w-4 shrink-0" />
          {d.pickupAddress}
          {d.distanceKm != null && <span className="font-medium text-fg"> · {formatDistance(d.distanceKm)}</span>}
        </p>
        {d.donor && (
          <p className="flex items-center gap-1 text-sm text-fg-muted">
            <Building2 aria-hidden="true" className="h-4 w-4 shrink-0" />
            {d.donor.organizationName || d.donor.name}
          </p>
        )}
        <div className="mt-auto pt-2">{footer}</div>
      </div>
    </Card>
  );
}

// Contact block for a person; shows only what the API returned
export function ContactCard({ title, person, note }) {
  if (!person) return null;
  return (
    <div className="rounded-lg border border-border bg-muted/50 p-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-fg-muted">{title}</p>
      <p className="mt-1 flex items-center gap-2 font-medium">
        <User aria-hidden="true" className="h-4 w-4" />
        {person.organizationName ? `${person.organizationName} (${person.name})` : person.name}
      </p>
      {person.phone ? (
        <p className="mt-1 flex items-center gap-2 text-sm">
          <Phone aria-hidden="true" className="h-4 w-4" />
          <a href={`tel:${person.phone}`}>{person.phone}</a>
        </p>
      ) : null}
      {person.email ? (
        <p className="mt-1 flex items-center gap-2 text-sm">
          <Mail aria-hidden="true" className="h-4 w-4" />
          <a href={`mailto:${person.email}`}>{person.email}</a>
        </p>
      ) : null}
      {person.address?.line1 ? (
        <p className="mt-1 flex items-center gap-2 text-sm">
          <MapPin aria-hidden="true" className="h-4 w-4" />
          {[person.address.line1, person.address.city].filter(Boolean).join(', ')}
        </p>
      ) : null}
      {note && <p className="mt-2 text-xs text-fg-muted">{note}</p>}
    </div>
  );
}

// Latest notifications as an activity feed (pass a useNotifications query)
export function RecentActivity({ query }) {
  return (
    <Card>
      <CardHeader title="Recent activity" actions={<Link to="/notifications">All notifications</Link>} />
      <CardBody>
        {query.isLoading ? (
          <SkeletonBlock />
        ) : query.isError ? (
          <ErrorState error={query.error} onRetry={query.refetch} />
        ) : query.data?.items?.length ? (
          <ul className="divide-y divide-border">
            {query.data.items.map((n) => (
              <li key={n._id} className="py-3">
                <p className="text-sm font-medium">{n.title}</p>
                <p className="text-sm text-fg-muted">{n.message}</p>
                <p className="mt-0.5 text-xs text-fg-muted">{timeAgo(n.createdAt)}</p>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState title="No activity yet" description="Updates about your requests and deliveries will appear here." />
        )}
      </CardBody>
    </Card>
  );
}

export function DetailRow({ label, children }) {
  return (
    <div className="flex flex-col gap-0.5 sm:flex-row sm:gap-4">
      <dt className="w-40 shrink-0 text-sm text-fg-muted">{label}</dt>
      <dd className="text-sm">{children}</dd>
    </div>
  );
}
