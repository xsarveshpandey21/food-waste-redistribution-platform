import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { KeyRound, MessageSquareWarning, Save, Send } from 'lucide-react';
import toast from 'react-hot-toast';
import { useMutation } from '@tanstack/react-query';
import { useAuth } from '@/features/auth/AuthContext';
import { useComplaints, useCreateComplaint } from '@/hooks/queries';
import { userApi } from '@/services';
import { ROLE_LABELS } from '@/lib/constants';
import { applyServerErrors } from '@/lib/forms';
import { complaintSchema, passwordChangeSchema, profileSchema } from '@/lib/schemas';
import { formatDate, getErrorMessage } from '@/lib/utils';
import { Badge, Button, Card, CardBody, CardHeader, EmptyState, ErrorState, FormField, Input, Pagination, SkeletonBlock, StatusBadge, Textarea } from '@/components/ui';
import { LocationPicker } from '@/components/map';
import { PageHeader } from '@/components/common';

// ======================= Complaints =======================
export function ComplaintsPage() {
  const [page, setPage] = useState(1);
  const list = useComplaints({ page, limit: 10 });
  const create = useCreateComplaint();
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(complaintSchema), defaultValues: { subject: '', description: '', donationId: '', againstUser: '' } });

  const onSubmit = async (values) => {
    try {
      await create.mutateAsync({
        subject: values.subject,
        description: values.description,
        donationId: /^[a-f\d]{24}$/i.test(values.donationId) ? values.donationId : undefined,
        againstUser: /^[a-f\d]{24}$/i.test(values.againstUser) ? values.againstUser : undefined,
      });
      reset();
    } catch (err) {
      applyServerErrors(err, setError);
    }
  };

  return (
    <>
      <PageHeader title="Report an issue" description="Tell the administrators about a problem with a listing, pickup or user." />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="New complaint" />
          <CardBody>
            <form noValidate onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <FormField label="Subject" error={errors.subject?.message} required>
                <Input {...register('subject')} />
              </FormField>
              <FormField label="What happened?" error={errors.description?.message} required>
                <Textarea rows={5} {...register('description')} />
              </FormField>
              <FormField label="Related listing ID (optional)" error={errors.donationId?.message} hint="Copy it from the listing's page address (the long code after /donations/)">
                <Input {...register('donationId')} />
              </FormField>
              <FormField label="Related user ID (optional)" error={errors.againstUser?.message}>
                <Input {...register('againstUser')} />
              </FormField>
              <Button type="submit" loading={isSubmitting}>
                <Send aria-hidden="true" className="h-4 w-4" />
                Submit complaint
              </Button>
            </form>
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="My complaints" />
          <CardBody>
            {list.isLoading ? (
              <SkeletonBlock />
            ) : list.isError ? (
              <ErrorState error={list.error} onRetry={list.refetch} />
            ) : list.data.items.length ? (
              <>
                <ul className="divide-y divide-border">
                  {list.data.items.map((c) => (
                    <li key={c._id} className="py-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="font-medium">{c.subject}</p>
                        <StatusBadge status={c.status} />
                      </div>
                      <p className="mt-1 text-sm text-fg-muted">{c.description}</p>
                      {c.adminNote && <p className="mt-1 text-sm">Admin note: {c.adminNote}</p>}
                      <p className="mt-1 text-xs text-fg-muted">{formatDate(c.createdAt)}</p>
                    </li>
                  ))}
                </ul>
                <Pagination className="mt-4" page={page} limit={10} total={list.data.total} onPageChange={setPage} />
              </>
            ) : (
              <EmptyState icon={MessageSquareWarning} title="No complaints" description="Complaints you raise appear here with their status." />
            )}
          </CardBody>
        </Card>
      </div>
    </>
  );
}

// ======================= Profile =======================
function PasswordForm() {
  const change = useMutation({ mutationFn: userApi.changePassword });
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(passwordChangeSchema), defaultValues: { currentPassword: '', newPassword: '', confirmPassword: '' } });
  const onSubmit = async ({ currentPassword, newPassword }) => {
    try {
      await change.mutateAsync({ currentPassword, newPassword });
      toast.success('Password changed');
      reset();
    } catch (err) {
      if (!applyServerErrors(err, setError)) toast.error(getErrorMessage(err));
    }
  };
  return (
    <form noValidate onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <FormField label="Current password" error={errors.currentPassword?.message} required>
        <Input type="password" autoComplete="current-password" {...register('currentPassword')} />
      </FormField>
      <FormField label="New password" error={errors.newPassword?.message} hint="8+ characters, upper and lower case, a number" required>
        <Input type="password" autoComplete="new-password" {...register('newPassword')} />
      </FormField>
      <FormField label="Confirm new password" error={errors.confirmPassword?.message} required>
        <Input type="password" autoComplete="new-password" {...register('confirmPassword')} />
      </FormField>
      <Button type="submit" variant="secondary" loading={isSubmitting}>
        <KeyRound aria-hidden="true" className="h-4 w-4" />
        Change password
      </Button>
    </form>
  );
}

const ROLE_NOTES = {
  donor: 'Your location is the default pickup point for new listings and is used to show NGOs near you.',
  recipient: 'Food listings are matched by distance from this location. Keep your organization name accurate: donors see it when you request food.',
  volunteer: 'Available pickups are sorted by distance from this location.',
  admin: 'Administrators can see full details of every user and listing.',
};

export function ProfilePage() {
  const { user, updateUser } = useAuth();
  const save = useMutation({ mutationFn: userApi.updateProfile });
  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting, isDirty },
  } = useForm({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      name: user.name,
      phone: user.phone || '',
      organizationName: user.organizationName || '',
      address: { line1: user.address?.line1 || '', city: user.address?.city || '', state: user.address?.state || '', pincode: user.address?.pincode || '' },
      location: user.location?.coordinates ? { lat: user.location.coordinates[1], lng: user.location.coordinates[0] } : null,
    },
  });

  const onSubmit = async ({ location, ...v }) => {
    if (user.role === 'recipient' && !v.organizationName) {
      setError('organizationName', { message: 'Organization name is required for NGOs' });
      return;
    }
    try {
      const data = await save.mutateAsync({ ...v, ...(location ? { lat: location.lat, lng: location.lng } : {}) });
      updateUser(data.user);
      toast.success('Profile saved');
    } catch (err) {
      if (!applyServerErrors(err, setError)) toast.error(getErrorMessage(err));
    }
  };

  return (
    <>
      <PageHeader title="Profile" description={user.email} actions={<Badge variant="outline" tone="success">{ROLE_LABELS[user.role]}</Badge>} />
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Your details" />
          <CardBody>
            <form noValidate onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <FormField label="Name" error={errors.name?.message} required>
                  <Input autoComplete="name" {...register('name')} />
                </FormField>
                <FormField label="Mobile number" error={errors.phone?.message} required>
                  <Input type="tel" inputMode="numeric" autoComplete="tel-national" {...register('phone')} />
                </FormField>
              </div>
              {user.role !== 'volunteer' && user.role !== 'admin' && (
                <FormField label="Organization name" error={errors.organizationName?.message} required={user.role === 'recipient'}>
                  <Input autoComplete="organization" {...register('organizationName')} />
                </FormField>
              )}
              <FormField label="Address line" error={errors.address?.line1?.message}>
                <Input autoComplete="address-line1" {...register('address.line1')} />
              </FormField>
              <div className="grid gap-4 sm:grid-cols-3">
                <FormField label="City" error={errors.address?.city?.message}>
                  <Input {...register('address.city')} />
                </FormField>
                <FormField label="State" error={errors.address?.state?.message}>
                  <Input {...register('address.state')} />
                </FormField>
                <FormField label="Pincode" error={errors.address?.pincode?.message}>
                  <Input inputMode="numeric" {...register('address.pincode')} />
                </FormField>
              </div>
              <div>
                <p className="mb-2 text-sm font-medium">Location</p>
                <p className="mb-3 text-sm text-fg-muted">{ROLE_NOTES[user.role]}</p>
                <Controller control={control} name="location" render={({ field }) => <LocationPicker value={field.value} onChange={(c) => field.onChange(c)} />} />
              </div>
              <Button type="submit" loading={isSubmitting} disabled={!isDirty}>
                <Save aria-hidden="true" className="h-4 w-4" />
                Save profile
              </Button>
            </form>
          </CardBody>
        </Card>
        <Card className="h-fit">
          <CardHeader title="Change password" />
          <CardBody>
            <PasswordForm />
          </CardBody>
        </Card>
      </div>
    </>
  );
}
