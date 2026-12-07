import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { getErrorMessage } from '@/lib/utils';
import {
  adminApi,
  complaintApi,
  deliveryApi,
  donationApi,
  notificationApi,
  requestApi,
  userApi,
} from '@/services';

// Query keys in one place so invalidation stays consistent
export const qk = {
  donations: (p) => ['donations', 'list', p],
  myDonations: (p) => ['donations', 'mine', p],
  donation: (id) => ['donations', 'detail', id],
  donationImage: (id) => ['donations', 'image', id],
  myRequests: (p) => ['requests', 'mine', p],
  incoming: (p) => ['requests', 'incoming', p],
  request: (id) => ['requests', 'detail', id],
  available: (p) => ['deliveries', 'available', p],
  myTasks: (p) => ['deliveries', 'mine', p],
  delivery: (id) => ['deliveries', 'detail', id],
  notifications: (p) => ['notifications', p],
  complaints: (p) => ['complaints', p],
  nearby: (p) => ['users', 'nearby', p],
  admin: (what, p) => ['admin', what, p],
};

// Everything that can change when any workflow step happens
const WORKFLOW_KEYS = [['donations'], ['requests'], ['deliveries'], ['notifications'], ['admin']];

/**
 * Wraps useMutation with: success toast, invalidation of workflow data, and on 409
 * (e.g. "already reserved") an error toast plus a refetch so the screen shows the truth.
 */
export function useWorkflowMutation(mutationFn, { success, onSuccess, invalidate = WORKFLOW_KEYS, ...rest } = {}) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn,
    ...rest,
    onSuccess: (data, vars, ctx) => {
      if (success) toast.success(typeof success === 'function' ? success(data, vars) : success);
      onSuccess?.(data, vars, ctx);
    },
    onError: (err, vars, ctx) => {
      rest.onError?.(err, vars, ctx);
      // 422 field errors are shown on the form by the caller
      if (err?.response?.status !== 422 || !err.response.data?.errors) toast.error(getErrorMessage(err));
    },
    onSettled: () => invalidate.forEach((queryKey) => qc.invalidateQueries({ queryKey })),
  });
}

// ---------- Donations ----------
export const useDonations = (params, options = {}) =>
  useQuery({ queryKey: qk.donations(params), queryFn: () => donationApi.list(params), placeholderData: keepPreviousData, ...options });
export const useMyDonations = (params) =>
  useQuery({ queryKey: qk.myDonations(params), queryFn: () => donationApi.mine(params), placeholderData: keepPreviousData });
export const useDonation = (id) => useQuery({ queryKey: qk.donation(id), queryFn: () => donationApi.get(id), enabled: !!id });
export const useDonationImage = (id, enabled) =>
  useQuery({ queryKey: qk.donationImage(id), queryFn: () => donationApi.image(id), enabled: Boolean(id && enabled), staleTime: Infinity });

export const useCreateDonation = (opts) => useWorkflowMutation(donationApi.create, opts);
export const useUpdateDonation = (id, opts) => useWorkflowMutation((body) => donationApi.update(id, body), opts);

// Optimistic cancel: the row flips to "cancelled" immediately and rolls back on error
export function useCancelDonation(opts = {}) {
  const qc = useQueryClient();
  return useWorkflowMutation(({ id, reason }) => donationApi.cancel(id, reason), {
    success: 'Listing cancelled',
    ...opts,
    onMutate: async ({ id }) => {
      await qc.cancelQueries({ queryKey: ['donations', 'mine'] });
      const snapshots = qc.getQueriesData({ queryKey: ['donations', 'mine'] });
      qc.setQueriesData({ queryKey: ['donations', 'mine'] }, (old) =>
        old ? { ...old, items: old.items.map((d) => (d._id === id ? { ...d, status: 'cancelled' } : d)) } : old,
      );
      return { snapshots };
    },
    onError: (_e, _v, ctx) => ctx?.snapshots?.forEach(([key, data]) => qc.setQueryData(key, data)),
  });
}

// ---------- Requests ----------
export const useMyRequests = (params) =>
  useQuery({ queryKey: qk.myRequests(params), queryFn: () => requestApi.mine(params), placeholderData: keepPreviousData });
export const useIncomingRequests = (params) =>
  useQuery({ queryKey: qk.incoming(params), queryFn: () => requestApi.incoming(params), placeholderData: keepPreviousData });
export const useRequest = (id) => useQuery({ queryKey: qk.request(id), queryFn: () => requestApi.get(id), enabled: !!id });

export const useCreateRequest = (donationId, opts) =>
  useWorkflowMutation((body) => requestApi.create(donationId, body), { success: 'Request sent to the donor', ...opts });
export const useApproveRequest = (opts) =>
  useWorkflowMutation(({ id, reason }) => requestApi.approve(id, reason), { success: 'Request approved', ...opts });
export const useRejectRequest = (opts) =>
  useWorkflowMutation(({ id, reason }) => requestApi.reject(id, reason), { success: 'Request rejected', ...opts });
export const usePickupMode = (opts) =>
  useWorkflowMutation(({ id, mode }) => requestApi.pickupMode(id, mode), {
    success: (_d, v) => (v.mode === 'self' ? 'Self-pickup chosen. Collect the food from the donor.' : 'Waiting for a volunteer'),
    ...opts,
  });
export const useConfirmRequest = (opts) =>
  useWorkflowMutation((id) => requestApi.confirm(id), { success: 'Confirmed. Thank you!', ...opts });

// Optimistic cancel for a pending request
export function useCancelRequest(opts = {}) {
  const qc = useQueryClient();
  return useWorkflowMutation((id) => requestApi.cancel(id), {
    success: 'Request cancelled',
    ...opts,
    onMutate: async (id) => {
      await qc.cancelQueries({ queryKey: ['requests', 'mine'] });
      const snapshots = qc.getQueriesData({ queryKey: ['requests', 'mine'] });
      qc.setQueriesData({ queryKey: ['requests', 'mine'] }, (old) =>
        old ? { ...old, items: old.items.map((r) => (r._id === id ? { ...r, status: 'cancelled' } : r)) } : old,
      );
      return { snapshots };
    },
    onError: (_e, _v, ctx) => ctx?.snapshots?.forEach(([key, data]) => qc.setQueryData(key, data)),
  });
}

// ---------- Deliveries ----------
export const useAvailablePickups = (params) =>
  useQuery({ queryKey: qk.available(params), queryFn: () => deliveryApi.available(params), placeholderData: keepPreviousData });
export const useMyTasks = (params) =>
  useQuery({ queryKey: qk.myTasks(params), queryFn: () => deliveryApi.mine(params), placeholderData: keepPreviousData });
export const useDelivery = (id) => useQuery({ queryKey: qk.delivery(id), queryFn: () => deliveryApi.get(id), enabled: !!id });
export const useAcceptTask = (opts) =>
  useWorkflowMutation((requestId) => deliveryApi.accept(requestId), { success: 'Task accepted. Head to the pickup point.', ...opts });
export const useUpdateDeliveryStatus = (opts) =>
  useWorkflowMutation(({ id, ...body }) => deliveryApi.updateStatus(id, body), { success: 'Status updated', ...opts });

// ---------- Notifications ----------
export const useNotifications = (params, options = {}) =>
  useQuery({ queryKey: qk.notifications(params), queryFn: () => notificationApi.list(params), ...options });

// Optimistic mark-as-read for one or all notifications
export function useMarkRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id) => (id ? notificationApi.markRead(id) : notificationApi.markAllRead()),
    onMutate: async (id) => {
      await qc.cancelQueries({ queryKey: ['notifications'] });
      const snapshots = qc.getQueriesData({ queryKey: ['notifications'] });
      qc.setQueriesData({ queryKey: ['notifications'] }, (old) => {
        if (!old?.items) return old;
        const items = old.items.map((n) => (!id || n._id === id ? { ...n, read: true } : n));
        const changed = old.items.filter((n) => !n.read && (!id || n._id === id)).length;
        return { ...old, items, unreadCount: Math.max(0, (old.unreadCount || 0) - changed) };
      });
      return { snapshots };
    },
    onError: (err, _id, ctx) => {
      ctx?.snapshots?.forEach(([key, data]) => qc.setQueryData(key, data));
      toast.error(getErrorMessage(err));
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ['notifications'] }),
  });
}

// ---------- Complaints / users / admin ----------
export const useComplaints = (params) =>
  useQuery({ queryKey: qk.complaints(params), queryFn: () => complaintApi.list(params), placeholderData: keepPreviousData });
export const useCreateComplaint = (opts) =>
  useWorkflowMutation(complaintApi.create, { success: 'Complaint submitted', invalidate: [['complaints'], ['admin']], ...opts });
export const useUpdateComplaint = (opts) =>
  useWorkflowMutation(({ id, ...body }) => complaintApi.update(id, body), { success: 'Complaint updated', invalidate: [['complaints'], ['admin']], ...opts });

export const useNearbyRecipients = (params) =>
  useQuery({ queryKey: qk.nearby(params), queryFn: () => userApi.nearbyRecipients(params) });

export const useAdminStats = () => useQuery({ queryKey: qk.admin('stats'), queryFn: adminApi.stats });
export const useAdminList = (what, params) =>
  useQuery({ queryKey: qk.admin(what, params), queryFn: () => adminApi[what](params), placeholderData: keepPreviousData });
