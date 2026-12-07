import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Bike, CheckCircle2, Footprints, MapPin, XCircle } from 'lucide-react';
import { useCancelRequest, useConfirmRequest, usePickupMode } from '@/hooks/queries';
import { formatDateTime, formatNumber } from '@/lib/utils';
import { Badge, Button, ConfirmDialog, Stepper, StatusBadge, StatusTimeline } from '@/components/ui';
import { ContactCard } from '@/components/common';

const FLOW = [
  { value: 'pending', label: 'Requested' },
  { value: 'accepted', label: 'Approved' },
  { value: 'in_progress', label: 'On the way' },
  { value: 'completed', label: 'Received' },
];

function pickupLabel(r) {
  if (r.pickupMode === 'self') return { text: 'Self-pickup', icon: Footprints };
  if (r.delivery) return { text: 'Volunteer delivery', icon: Bike };
  if (r.status === 'accepted') return { text: 'Choose pickup method', icon: MapPin };
  return null;
}

/** Everything a recipient can see and do with one request. */
export function RecipientRequestPanel({ request: r, compact = false }) {
  const [cancelOpen, setCancelOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const cancel = useCancelRequest({ onSuccess: () => setCancelOpen(false) });
  const confirm = useConfirmRequest({ success: 'Receipt confirmed. Redistribution complete!', onSuccess: () => setConfirmOpen(false) });
  const mode = usePickupMode();
  const d = r.donation || {};
  const accepted = ['accepted', 'in_progress', 'completed'].includes(r.status);
  const canConfirm = r.status === 'in_progress' && (r.pickupMode === 'self' || r.delivery?.status === 'delivered');
  const halted = ['rejected', 'cancelled'].includes(r.status);
  const pick = pickupLabel(r);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-lg">
            {compact ? <Link to={`/recipient/requests/${r._id}`}>{d.foodName || 'Donation'}</Link> : d.foodName}
          </h3>
          <p className="text-sm text-fg-muted">
            {formatNumber(r.requestedQuantity)} {d.unit} requested · {formatDateTime(r.createdAt)}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <StatusBadge status={r.status} />
          {pick && <Badge variant="outline" tone="neutral" icon={pick.icon}>{pick.text}</Badge>}
        </div>
      </div>

      {!halted && <Stepper steps={FLOW} current={r.status} />}
      {r.decisionReason && halted && <p className="text-sm text-fg-muted">Reason: {r.decisionReason}</p>}

      {accepted ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <ContactCard title="Donor (pickup)" person={d.donor} note={`Pickup address: ${d.pickupAddress}${d.pickupInstructions ? ` — ${d.pickupInstructions}` : ''}`} />
          {r.delivery?.volunteer && <ContactCard title={`Volunteer · ${r.delivery.status.replace('_', ' ')}`} person={r.delivery.volunteer} />}
        </div>
      ) : (
        !halted && (
          <p className="rounded border border-border bg-muted/60 px-3 py-2 text-sm">
            The exact pickup address and donor phone number are shared after the donor approves your request.
          </p>
        )
      )}

      {r.status === 'accepted' && (
        <div className="rounded-lg border border-accent/40 bg-accent-soft/50 p-4">
          <p className="font-medium">How will the food reach you?</p>
          <p className="mt-1 text-sm text-fg-muted">
            {r.pickupMode === 'volunteer' ? 'Waiting for a volunteer to accept the delivery. You can still collect it yourself.' : 'Collect it yourself, or leave it open for a volunteer to deliver.'}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button size="sm" loading={mode.isPending && mode.variables?.mode === 'self'} onClick={() => mode.mutate({ id: r._id, mode: 'self' })}>
              <Footprints aria-hidden="true" className="h-4 w-4" />
              I will collect it
            </Button>
            {r.pickupMode !== 'volunteer' && (
              <Button size="sm" variant="secondary" loading={mode.isPending && mode.variables?.mode === 'volunteer'} onClick={() => mode.mutate({ id: r._id, mode: 'volunteer' })}>
                <Bike aria-hidden="true" className="h-4 w-4" />
                Request a volunteer
              </Button>
            )}
          </div>
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {r.status === 'pending' && (
          <Button size="sm" variant="secondary" onClick={() => setCancelOpen(true)}>
            <XCircle aria-hidden="true" className="h-4 w-4" />
            Cancel request
          </Button>
        )}
        {canConfirm && (
          <Button size="sm" onClick={() => setConfirmOpen(true)}>
            <CheckCircle2 aria-hidden="true" className="h-4 w-4" />
            Confirm receipt
          </Button>
        )}
        {r.status === 'in_progress' && !canConfirm && (
          <p className="text-sm text-fg-muted">You can confirm receipt once the volunteer marks it delivered.</p>
        )}
        {compact && (
          <Button as={Link} to={`/recipient/requests/${r._id}`} size="sm" variant="ghost">
            Details & timeline
          </Button>
        )}
      </div>

      {!compact && (
        <div>
          <h4 className="mb-3 text-base">Request timeline</h4>
          <StatusTimeline history={r.statusHistory} />
          {r.delivery && (
            <>
              <h4 className="mb-3 mt-6 text-base">Delivery timeline</h4>
              <StatusTimeline history={r.delivery.statusHistory} />
            </>
          )}
        </div>
      )}

      <ConfirmDialog
        open={cancelOpen}
        onClose={() => setCancelOpen(false)}
        onConfirm={() => cancel.mutate(r._id)}
        loading={cancel.isPending}
        destructive
        title="Cancel this request?"
        description="The donor will be told you no longer need this food."
        confirmLabel="Cancel request"
        cancelLabel="Keep request"
      />
      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={() => confirm.mutate(r._id)}
        loading={confirm.isPending}
        title="Confirm you received the food?"
        description="This completes the redistribution for the donor, volunteer and you. Check the food before confirming."
        confirmLabel="Yes, received"
      />
    </div>
  );
}
