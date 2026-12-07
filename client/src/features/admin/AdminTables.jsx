import { useState } from 'react';
import { Ban, Download, Search, ShieldCheck, Trash2 } from 'lucide-react';
import { useAuth } from '@/features/auth/AuthContext';
import { useDebounce } from '@/hooks/common';
import { useAdminList, useUpdateComplaint, useWorkflowMutation } from '@/hooks/queries';
import { adminApi, donationApi } from '@/services';
import { downloadCsv } from '@/lib/forms';
import { categoryLabel, ROLE_LABELS } from '@/lib/constants';
import { formatDate, formatDateTime } from '@/lib/utils';
import { Badge, Button, ConfirmDialog, EmptyState, ErrorState, FormField, Input, Modal, Pagination, Select, StatusBadge, Table, Textarea } from '@/components/ui';
import { PageHeader } from '@/components/common';

/** Server-paginated, sortable, searchable admin table with a status filter and CSV export. */
function AdminTable({ what, title, description, columns, statusOptions, extraFilters, csv, searchPlaceholder, filename }) {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('');
  const [extra, setExtra] = useState({});
  const [q, setQ] = useState('');
  const [sort, setSort] = useState(null);
  const debouncedQ = useDebounce(q, 300);
  const params = { page, limit: 15, status: status || undefined, q: debouncedQ || undefined, sort: sort ? `${sort.dir === 'desc' ? '-' : ''}${sort.key}` : undefined, ...extra };
  const query = useAdminList(what, params);
  const rows = query.data?.items || [];

  return (
    <>
      <PageHeader
        title={title}
        description={description}
        actions={
          <Button variant="secondary" disabled={!rows.length} onClick={() => downloadCsv(`${filename}-page${page}.csv`, rows, csv)}>
            <Download aria-hidden="true" className="h-4 w-4" />
            Export CSV
          </Button>
        }
      />
      <div className="mb-4 flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-fg-muted" />
          <Input
            type="search"
            aria-label={searchPlaceholder}
            placeholder={searchPlaceholder}
            className="pl-9"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
          />
        </div>
        {statusOptions && (
          <Select
            aria-label="Filter by status"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
            options={[{ value: '', label: 'All statuses' }, ...statusOptions.map((s) => ({ value: s, label: s.replace('_', ' ') }))]}
          />
        )}
        {extraFilters?.(extra, (patch) => {
          setExtra((e) => ({ ...e, ...patch }));
          setPage(1);
        })}
      </div>
      {query.isError ? (
        <ErrorState error={query.error} onRetry={query.refetch} />
      ) : (
        <Table
          caption={title}
          columns={columns}
          rows={rows}
          loading={query.isLoading}
          sort={sort}
          onSortChange={(s) => {
            setSort(s);
            setPage(1);
          }}
          empty={<EmptyState title="Nothing found" description="Try a different search or filter." />}
        />
      )}
      {query.data && <Pagination className="mt-4" page={page} limit={15} total={query.data.total} onPageChange={setPage} />}
    </>
  );
}

// ======================= Users =======================
export function AdminUsersPage() {
  const { user: me } = useAuth();
  const [target, setTarget] = useState(null); // { user, action: 'block' | 'unblock' | 'delete' }
  const block = useWorkflowMutation(({ id, blocked }) => adminApi.block(id, blocked), {
    success: (_d, v) => (v.blocked ? 'User blocked' : 'User unblocked'),
    onSuccess: () => setTarget(null),
  });
  const del = useWorkflowMutation((id) => adminApi.deleteUser(id), { success: 'User deleted', onSuccess: () => setTarget(null) });

  const columns = [
    {
      key: 'name',
      header: 'Name',
      sortable: true,
      primary: true,
      render: (u) => (
        <div>
          <p className="font-medium">{u.organizationName || u.name}</p>
          {u.organizationName && <p className="text-xs text-fg-muted">{u.name}</p>}
        </div>
      ),
    },
    { key: 'email', header: 'Email', sortable: true },
    { key: 'role', header: 'Role', sortable: true, render: (u) => ROLE_LABELS[u.role] },
    { key: 'phone', header: 'Phone' },
    {
      key: 'isBlocked',
      header: 'Status',
      render: (u) => (u.isBlocked ? <Badge variant="dashed" tone="danger" icon={Ban}>Blocked</Badge> : <Badge variant="soft" tone="success" icon={ShieldCheck}>Active</Badge>),
    },
    { key: 'createdAt', header: 'Joined', sortable: true, render: (u) => formatDate(u.createdAt) },
    {
      key: 'actions',
      header: 'Actions',
      render: (u) =>
        u.role === 'admin' || u._id === me._id ? (
          <span className="text-xs text-fg-muted">—</span>
        ) : (
          <div className="flex flex-wrap gap-1">
            <Button size="sm" variant="secondary" onClick={() => setTarget({ user: u, action: u.isBlocked ? 'unblock' : 'block' })}>
              {u.isBlocked ? 'Unblock' : 'Block'}
            </Button>
            <Button size="sm" variant="ghost" className="text-danger" onClick={() => setTarget({ user: u, action: 'delete' })} aria-label={`Delete ${u.name}`}>
              <Trash2 aria-hidden="true" className="h-4 w-4" />
            </Button>
          </div>
        ),
    },
  ];

  const name = target?.user?.organizationName || target?.user?.name;
  return (
    <>
      <AdminTable
        what="users"
        title="Users"
        description="Block abusive accounts or remove users."
        filename="users"
        searchPlaceholder="Search name, email or organization"
        columns={columns}
        extraFilters={(extra, set) => (
          <>
            <Select aria-label="Filter by role" value={extra.role || ''} onChange={(e) => set({ role: e.target.value || undefined })} options={[{ value: '', label: 'All roles' }, ...['donor', 'recipient', 'volunteer', 'admin'].map((r) => ({ value: r, label: ROLE_LABELS[r] }))]} />
            <Select aria-label="Filter by account status" value={extra.blocked || ''} onChange={(e) => set({ blocked: e.target.value || undefined })} options={[{ value: '', label: 'Any status' }, { value: 'false', label: 'Active' }, { value: 'true', label: 'Blocked' }]} />
          </>
        )}
        csv={[
          { header: 'Name', value: (u) => u.name },
          { header: 'Organization', value: (u) => u.organizationName },
          { header: 'Email', value: (u) => u.email },
          { header: 'Role', value: (u) => u.role },
          { header: 'Phone', value: (u) => u.phone },
          { header: 'Blocked', value: (u) => (u.isBlocked ? 'yes' : 'no') },
          { header: 'Joined', value: (u) => formatDate(u.createdAt) },
        ]}
      />
      <ConfirmDialog
        open={!!target}
        onClose={() => setTarget(null)}
        destructive={target?.action !== 'unblock'}
        loading={block.isPending || del.isPending}
        title={target?.action === 'delete' ? `Delete ${name}?` : target?.action === 'block' ? `Block ${name}?` : `Unblock ${name}?`}
        description={
          target?.action === 'delete'
            ? 'Their open listings and pending requests are cancelled and the account is removed permanently.'
            : target?.action === 'block'
              ? 'They will be signed out and unable to log in until unblocked.'
              : 'They will be able to sign in again.'
        }
        confirmLabel={target?.action === 'delete' ? 'Delete user' : target?.action === 'block' ? 'Block user' : 'Unblock user'}
        onConfirm={() => (target.action === 'delete' ? del.mutate(target.user._id) : block.mutate({ id: target.user._id, blocked: target.action === 'block' }))}
      />
    </>
  );
}

// ======================= Donations =======================
export function AdminDonationsPage() {
  const [target, setTarget] = useState(null);
  const remove = useWorkflowMutation((id) => donationApi.remove(id), { success: 'Listing deleted', onSuccess: () => setTarget(null) });
  return (
    <>
      <AdminTable
        what="donations"
        title="Donations"
        description="Every listing on the platform. Delete listings that break the rules."
        filename="donations"
        searchPlaceholder="Search food name"
        statusOptions={['draft', 'available', 'reserved', 'collected', 'completed', 'cancelled', 'expired']}
        columns={[
          { key: 'foodName', header: 'Food', sortable: true, primary: true, render: (d) => <div><p className="font-medium">{d.foodName}</p><p className="text-xs text-fg-muted">{categoryLabel(d.category)}</p></div> },
          { key: 'donor', header: 'Donor', render: (d) => d.donor?.organizationName || d.donor?.name },
          { key: 'quantity', header: 'Qty', sortable: true, render: (d) => `${d.quantity} ${d.unit}` },
          { key: 'status', header: 'Status', sortable: true, render: (d) => <StatusBadge status={d.status} /> },
          { key: 'availableUntil', header: 'Use-by', sortable: true, render: (d) => formatDateTime(d.availableUntil) },
          { key: 'actions', header: 'Actions', render: (d) => <Button size="sm" variant="ghost" className="text-danger" onClick={() => setTarget(d)} aria-label={`Delete ${d.foodName}`}><Trash2 aria-hidden="true" className="h-4 w-4" />Delete</Button> },
        ]}
        csv={[
          { header: 'Food', value: (d) => d.foodName },
          { header: 'Category', value: (d) => d.category },
          { header: 'Donor', value: (d) => d.donor?.organizationName || d.donor?.name },
          { header: 'Quantity', value: (d) => d.quantity },
          { header: 'Unit', value: (d) => d.unit },
          { header: 'Status', value: (d) => d.status },
          { header: 'Use-by', value: (d) => formatDateTime(d.availableUntil) },
          { header: 'Pickup address', value: (d) => d.pickupAddress },
        ]}
      />
      <ConfirmDialog
        open={!!target}
        onClose={() => setTarget(null)}
        onConfirm={() => remove.mutate(target._id)}
        loading={remove.isPending}
        destructive
        title={`Delete "${target?.foodName}"?`}
        description="The listing, its requests and deliveries are removed permanently. The donor is notified."
        confirmLabel="Delete listing"
      />
    </>
  );
}

// ======================= Requests / deliveries =======================
export function AdminRequestsPage() {
  return (
    <AdminTable
      what="requests"
      title="Requests"
      filename="requests"
      searchPlaceholder="Search food or NGO"
      statusOptions={['pending', 'accepted', 'in_progress', 'completed', 'rejected', 'cancelled']}
      columns={[
        { key: 'food', header: 'Food', primary: true, render: (r) => r.donationId?.foodName || '(deleted)' },
        { key: 'ngo', header: 'NGO', render: (r) => r.recipientId?.organizationName || r.recipientId?.name },
        { key: 'donor', header: 'Donor', render: (r) => r.donorId?.organizationName || r.donorId?.name },
        { key: 'requestedQuantity', header: 'Qty', sortable: true, render: (r) => `${r.requestedQuantity} ${r.donationId?.unit || ''}` },
        { key: 'status', header: 'Status', sortable: true, render: (r) => <StatusBadge status={r.status} /> },
        { key: 'pickupMode', header: 'Pickup', render: (r) => r.pickupMode },
        { key: 'createdAt', header: 'Created', sortable: true, render: (r) => formatDateTime(r.createdAt) },
      ]}
      csv={[
        { header: 'Food', value: (r) => r.donationId?.foodName },
        { header: 'NGO', value: (r) => r.recipientId?.organizationName || r.recipientId?.name },
        { header: 'Donor', value: (r) => r.donorId?.organizationName || r.donorId?.name },
        { header: 'Quantity', value: (r) => r.requestedQuantity },
        { header: 'Status', value: (r) => r.status },
        { header: 'Pickup mode', value: (r) => r.pickupMode },
        { header: 'Created', value: (r) => formatDateTime(r.createdAt) },
      ]}
    />
  );
}

export function AdminDeliveriesPage() {
  return (
    <AdminTable
      what="deliveries"
      title="Deliveries"
      filename="deliveries"
      searchPlaceholder="Search volunteer or food"
      statusOptions={['assigned', 'picked_up', 'delivered', 'cancelled']}
      columns={[
        { key: 'food', header: 'Food', primary: true, render: (d) => d.requestId?.donationId?.foodName || '(deleted)' },
        { key: 'volunteer', header: 'Volunteer', render: (d) => d.volunteerId?.name },
        { key: 'ngo', header: 'NGO', render: (d) => d.requestId?.recipientId?.organizationName },
        { key: 'status', header: 'Status', sortable: true, render: (d) => <StatusBadge status={d.status} /> },
        { key: 'pickupTime', header: 'Picked up', sortable: true, render: (d) => formatDateTime(d.pickupTime) },
        { key: 'deliveryTime', header: 'Delivered', sortable: true, render: (d) => formatDateTime(d.deliveryTime) },
      ]}
      csv={[
        { header: 'Food', value: (d) => d.requestId?.donationId?.foodName },
        { header: 'Volunteer', value: (d) => d.volunteerId?.name },
        { header: 'NGO', value: (d) => d.requestId?.recipientId?.organizationName },
        { header: 'Status', value: (d) => d.status },
        { header: 'Picked up', value: (d) => formatDateTime(d.pickupTime) },
        { header: 'Delivered', value: (d) => formatDateTime(d.deliveryTime) },
        { header: 'Remarks', value: (d) => d.remarks },
      ]}
    />
  );
}

// ======================= Complaints =======================
export function AdminComplaintsPage() {
  const [target, setTarget] = useState(null);
  const [form, setForm] = useState({ status: 'resolved', adminNote: '' });
  const update = useUpdateComplaint({ onSuccess: () => setTarget(null) });
  const open = (c) => {
    setTarget(c);
    setForm({ status: c.status === 'open' ? 'reviewing' : c.status, adminNote: c.adminNote || '' });
  };

  return (
    <>
      <AdminTable
        what="complaints"
        title="Complaints"
        filename="complaints"
        searchPlaceholder="Search subject"
        statusOptions={['open', 'reviewing', 'resolved', 'dismissed']}
        columns={[
          { key: 'subject', header: 'Subject', primary: true, render: (c) => <div><p className="font-medium">{c.subject}</p><p className="line-clamp-2 text-xs text-fg-muted">{c.description}</p></div> },
          { key: 'raisedBy', header: 'Raised by', render: (c) => c.raisedBy?.organizationName || c.raisedBy?.name },
          { key: 'against', header: 'Against', render: (c) => c.againstUser?.organizationName || c.againstUser?.name || '—' },
          { key: 'status', header: 'Status', render: (c) => <StatusBadge status={c.status} /> },
          { key: 'createdAt', header: 'Raised', render: (c) => formatDate(c.createdAt) },
          { key: 'actions', header: 'Actions', render: (c) => <Button size="sm" variant="secondary" onClick={() => open(c)}>Review</Button> },
        ]}
        csv={[
          { header: 'Subject', value: (c) => c.subject },
          { header: 'Description', value: (c) => c.description },
          { header: 'Raised by', value: (c) => c.raisedBy?.email },
          { header: 'Against', value: (c) => c.againstUser?.email },
          { header: 'Status', value: (c) => c.status },
          { header: 'Admin note', value: (c) => c.adminNote },
          { header: 'Raised', value: (c) => formatDate(c.createdAt) },
        ]}
      />
      <Modal
        open={!!target}
        onClose={() => setTarget(null)}
        title={target?.subject || ''}
        description={target ? `Raised by ${target.raisedBy?.organizationName || target.raisedBy?.name} on ${formatDate(target.createdAt)}` : ''}
        footer={
          <>
            <Button variant="secondary" onClick={() => setTarget(null)}>
              Cancel
            </Button>
            <Button loading={update.isPending} onClick={() => update.mutate({ id: target._id, ...form })}>
              Save decision
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <p className="text-sm">{target?.description}</p>
          {target?.donationId && <p className="text-sm text-fg-muted">Listing: {target.donationId.foodName} ({target.donationId.status})</p>}
          <FormField label="Status">
            <Select value={form.status} onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))} options={['open', 'reviewing', 'resolved', 'dismissed'].map((s) => ({ value: s, label: s }))} />
          </FormField>
          <FormField label="Admin note (shared with the person who raised it)">
            <Textarea rows={3} maxLength={1000} value={form.adminNote} onChange={(e) => setForm((f) => ({ ...f, adminNote: e.target.value }))} />
          </FormField>
        </div>
      </Modal>
    </>
  );
}
