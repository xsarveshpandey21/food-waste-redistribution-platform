import { useState } from 'react';
import { Check, MessageSquare, X } from 'lucide-react';
import { useApproveRequest, useConfirmRequest, useRejectRequest } from '@/hooks/queries';
import { formatDistance, formatNumber, timeAgo } from '@/lib/utils';
import { Button, ConfirmDialog, FormField, Modal, StatusBadge, Textarea } from '@/components/ui';
import { ContactCard } from '@/components/common';

/** One incoming request as the donor sees it, with approve / reject / handover actions. */
export function DonorRequestCard({ request: r, unit, showDonation }) {
  const [rejectOpen, setRejectOpen] = useState(false);
  const [approveOpen, setApproveOpen] = useState(false);
  const [reason, setReason] = useState('');
  const approve = useApproveRequest({ onSuccess: () => setApproveOpen(false) });
  const reject = useRejectRequest({
    onSuccess: () => {
      setRejectOpen(false);
      setReason('');
    },
  });
  const confirm = useConfirmRequest({ success: 'Handover confirmed' });
  const org = r.recipient?.organizationName || r.recipient?.name || 'Recipient';
  const accepted = ['accepted', 'in_progress', 'completed'].includes(r.status);

  return (
    <li className="rounded-lg border border-border bg-surface p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="font-semibold">{org}</p>
          {r.recipient?.organizationName && <p className="text-sm text-fg-muted">Contact: {r.recipient.name}</p>}
          {showDonation && r.donation && <p className="text-sm text-fg-muted">For: {r.donation.foodName}</p>}
        </div>
        <StatusBadge status={r.status} />
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
        <div>
          <dt className="text-fg-muted">Requested</dt>
          <dd className="font-medium">
            {formatNumber(r.requestedQuantity)} {unit || r.donation?.unit}
          </dd>
        </div>
        <div>
          <dt className="text-fg-muted">Distance</dt>
          <dd className="font-medium">{r.distanceKm != null ? formatDistance(r.distanceKm) : '—'}</dd>
        </div>
        <div>
          <dt className="text-fg-muted">Received</dt>
          <dd>{timeAgo(r.createdAt)}</dd>
        </div>
        <div>
          <dt className="text-fg-muted">Pickup</dt>
          <dd>{r.pickupMode === 'self' ? 'Self-pickup' : r.delivery ? 'Volunteer' : accepted ? 'Awaiting volunteer' : '—'}</dd>
        </div>
      </dl>
      {r.message && (
        <p className="mt-3 flex gap-2 rounded bg-muted p-3 text-sm">
          <MessageSquare aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
          <span>&ldquo;{r.message}&rdquo;</span>
        </p>
      )}
      {r.decisionReason && <p className="mt-2 text-sm text-fg-muted">Reason: {r.decisionReason}</p>}

      {accepted && (
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <ContactCard title="Recipient contact" person={r.recipient} />
          {r.delivery?.volunteer && (
            <ContactCard
              title={`Volunteer (${r.delivery.status.replace('_', ' ')})`}
              person={r.delivery.volunteer}
            />
          )}
        </div>
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        {r.status === 'pending' && (
          <>
            <Button size="sm" onClick={() => setApproveOpen(true)}>
              <Check aria-hidden="true" className="h-4 w-4" />
              Approve
            </Button>
            <Button size="sm" variant="secondary" onClick={() => setRejectOpen(true)}>
              <X aria-hidden="true" className="h-4 w-4" />
              Reject
            </Button>
          </>
        )}
        {r.status === 'in_progress' && !r.donorConfirmed && (r.pickupMode === 'self' || r.delivery?.status === 'picked_up' || r.delivery?.status === 'delivered') && (
          <Button size="sm" variant="secondary" loading={confirm.isPending} onClick={() => confirm.mutate(r._id)}>
            <Check aria-hidden="true" className="h-4 w-4" />
            Confirm handover
          </Button>
        )}
        {r.donorConfirmed && <p className="text-sm text-fg-muted">You confirmed the handover.</p>}
      </div>

      <ConfirmDialog
        open={approveOpen}
        onClose={() => setApproveOpen(false)}
        onConfirm={() => approve.mutate({ id: r._id })}
        loading={approve.isPending}
        title={`Approve ${org}?`}
        description="The listing becomes reserved for them, other pending requests are declined, and they will see your exact pickup address and phone number."
        confirmLabel="Approve request"
      />
      <Modal
        open={rejectOpen}
        onClose={() => setRejectOpen(false)}
        title={`Reject request from ${org}?`}
        footer={
          <>
            <Button variant="secondary" onClick={() => setRejectOpen(false)}>
              Cancel
            </Button>
            <Button variant="danger" loading={reject.isPending} onClick={() => reject.mutate({ id: r._id, reason })}>
              Reject request
            </Button>
          </>
        }
      >
        <FormField label="Reason (optional, shared with the recipient)">
          <Textarea rows={3} value={reason} maxLength={500} onChange={(e) => setReason(e.target.value)} />
        </FormField>
      </Modal>
    </li>
  );
}
