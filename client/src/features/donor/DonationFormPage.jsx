import { useEffect, useMemo, useRef, useState } from 'react';
import { useBlocker, useNavigate, useParams } from 'react-router-dom';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ImagePlus, Save, Send, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '@/features/auth/AuthContext';
import { useCreateDonation, useDonation, useUpdateDonation } from '@/hooks/queries';
import { CATEGORIES, UNITS } from '@/lib/constants';
import { applyServerErrors, toLocalInput } from '@/lib/forms';
import { donationSchema } from '@/lib/schemas';
import { Button, Card, CardBody, CardHeader, ConfirmDialog, ErrorState, FormField, Input, Select, SkeletonBlock, Textarea } from '@/components/ui';
import { LocationPicker } from '@/components/map';
import { PageHeader } from '@/components/common';

const MAX_IMAGE_BYTES = 1024 * 1024;
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

function readImage(file) {
  return new Promise((resolve, reject) => {
    if (!IMAGE_TYPES.includes(file.type)) return reject(new Error('Only JPEG, PNG or WebP images are allowed.'));
    if (file.size > MAX_IMAGE_BYTES) return reject(new Error('Image must be 1 MB or smaller.'));
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Could not read the image.'));
    reader.readAsDataURL(file);
  });
}

function defaults(user, d) {
  const now = new Date();
  if (!d) {
    return {
      foodName: '',
      category: '',
      quantity: '',
      unit: 'plates',
      description: '',
      imageUrl: '',
      preparedAt: '',
      availableFrom: toLocalInput(now),
      availableUntil: toLocalInput(new Date(now.getTime() + 4 * 3600 * 1000)),
      pickupAddress: [user?.address?.line1, user?.address?.city].filter(Boolean).join(', '),
      pickupArea: user?.address?.city || '',
      pickupInstructions: '',
      location: user?.location?.coordinates ? { lat: user.location.coordinates[1], lng: user.location.coordinates[0] } : null,
    };
  }
  return {
    foodName: d.foodName,
    category: d.category,
    quantity: d.quantity,
    unit: d.unit,
    description: d.description || '',
    imageUrl: d.imageUrl || '',
    preparedAt: toLocalInput(d.preparedAt),
    availableFrom: toLocalInput(d.availableFrom),
    availableUntil: toLocalInput(d.availableUntil),
    pickupAddress: d.pickupAddress,
    pickupArea: d.pickupArea || '',
    pickupInstructions: d.pickupInstructions || '',
    location: { lat: d.pickupLocation.coordinates[1], lng: d.pickupLocation.coordinates[0] },
  };
}

function DonationForm({ existing }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const isEdit = !!existing;
  const initial = useMemo(() => defaults(user, existing), [user, existing]);
  const [imageError, setImageError] = useState('');
  const saved = useRef(false);
  const submitMode = useRef('publish');

  const {
    register,
    control,
    handleSubmit,
    setValue,
    setError,
    watch,
    formState: { errors, isDirty, isSubmitting },
  } = useForm({ resolver: zodResolver(donationSchema), defaultValues: initial, mode: 'onTouched' });
  const imageUrl = watch('imageUrl');

  const create = useCreateDonation();
  const update = useUpdateDonation(existing?._id);

  // Unsaved-changes guard for in-app navigation and tab close
  const blocker = useBlocker(({ currentLocation, nextLocation }) => isDirty && !saved.current && currentLocation.pathname !== nextLocation.pathname);
  useEffect(() => {
    if (!isDirty) return undefined;
    const onBeforeUnload = (e) => {
      if (saved.current) return;
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [isDirty]);

  const onSubmit = async ({ location, preparedAt, availableFrom, availableUntil, ...v }) => {
    const publish = submitMode.current === 'publish';
    const body = {
      ...v,
      quantity: Number(v.quantity),
      preparedAt: preparedAt ? new Date(preparedAt).toISOString() : null,
      availableFrom: new Date(availableFrom).toISOString(),
      availableUntil: new Date(availableUntil).toISOString(),
      lat: location.lat,
      lng: location.lng,
      publish,
    };
    if (!body.imageUrl) delete body.imageUrl;
    try {
      const result = isEdit ? await update.mutateAsync(body) : await create.mutateAsync(body);
      saved.current = true;
      toast.success(publish ? (isEdit ? 'Listing updated' : 'Donation published! Nearby NGOs can now request it.') : 'Draft saved');
      navigate(`/donor/donations/${result._id}`, { replace: true });
    } catch (err) {
      applyServerErrors(err, setError, { 'body.lat': 'location', 'body.lng': 'location' });
    }
  };

  const onImage = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      setImageError('');
      setValue('imageUrl', await readImage(file), { shouldDirty: true });
    } catch (err) {
      setImageError(err.message);
    }
  };

  const canPublishEdit = !isEdit || ['draft', 'available'].includes(existing.status);

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      <Card>
        <CardHeader title="Food details" />
        <CardBody className="grid gap-4 sm:grid-cols-2">
          <FormField label="Food name" error={errors.foodName?.message} required className="sm:col-span-2">
            <Input placeholder="e.g. Veg biryani" {...register('foodName')} />
          </FormField>
          <FormField label="Category" error={errors.category?.message} required>
            <Select placeholder="Choose a category" options={CATEGORIES} {...register('category')} />
          </FormField>
          <div className="grid grid-cols-[1fr_8rem] gap-2">
            <FormField label="Quantity" error={errors.quantity?.message} required>
              <Input type="number" min="0" step="any" inputMode="decimal" {...register('quantity')} />
            </FormField>
            <FormField label="Unit" required>
              <Select options={UNITS.map((u) => ({ value: u, label: u }))} {...register('unit')} />
            </FormField>
          </div>
          <FormField label="Description" error={errors.description?.message} hint="Ingredients, packaging, allergens (nuts, dairy, gluten)…" className="sm:col-span-2">
            <Textarea rows={3} {...register('description')} />
          </FormField>
          <div className="sm:col-span-2">
            <p className="mb-1.5 text-sm font-medium">Photo (optional)</p>
            <div className="flex flex-wrap items-center gap-4">
              {imageUrl ? (
                <img src={imageUrl} alt="Preview of the uploaded food photo" className="h-28 w-40 rounded-lg border border-border object-cover" />
              ) : (
                <div className="flex h-28 w-40 items-center justify-center rounded-lg border border-dashed border-border text-fg-muted" aria-hidden="true">
                  <ImagePlus className="h-8 w-8" />
                </div>
              )}
              <div className="flex flex-col gap-2">
                <label className="inline-flex min-h-touch cursor-pointer items-center gap-2 rounded border border-border bg-surface px-4 text-sm font-medium hover:bg-muted has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-focus">
                  <ImagePlus aria-hidden="true" className="h-4 w-4" />
                  {imageUrl ? 'Change photo' : 'Upload photo'}
                  <input type="file" accept={IMAGE_TYPES.join(',')} className="sr-only" onChange={onImage} aria-describedby="img-hint" />
                </label>
                {imageUrl && (
                  <Button variant="ghost" size="sm" onClick={() => setValue('imageUrl', '', { shouldDirty: true })}>
                    <Trash2 aria-hidden="true" className="h-4 w-4" />
                    Remove
                  </Button>
                )}
                <p id="img-hint" className="text-xs text-fg-muted">JPEG, PNG or WebP, up to 1 MB.</p>
              </div>
            </div>
            {imageError && <p role="alert" className="mt-1 text-xs font-medium text-danger">{imageError}</p>}
          </div>
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="Timing" description="Listings expire automatically at the use-by time." />
        <CardBody className="grid gap-4 sm:grid-cols-3">
          <FormField label="Available from" error={errors.availableFrom?.message} required>
            <Input type="datetime-local" {...register('availableFrom')} />
          </FormField>
          <FormField label="Use-by (available until)" error={errors.availableUntil?.message} required>
            <Input type="datetime-local" {...register('availableUntil')} />
          </FormField>
          <FormField label="Prepared at (optional)" error={errors.preparedAt?.message}>
            <Input type="datetime-local" {...register('preparedAt')} />
          </FormField>
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="Pickup" description="The exact address is shared only after you approve a request." />
        <CardBody className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Pickup address" error={errors.pickupAddress?.message} required>
              <Input autoComplete="street-address" {...register('pickupAddress')} />
            </FormField>
            <FormField label="Area / locality (shown publicly)" error={errors.pickupArea?.message} hint="e.g. Hazratganj">
              <Input {...register('pickupArea')} />
            </FormField>
          </div>
          <FormField label="Pickup instructions" error={errors.pickupInstructions?.message}>
            <Textarea rows={2} placeholder="Gate number, whom to ask, containers to bring…" {...register('pickupInstructions')} />
          </FormField>
          <Controller
            control={control}
            name="location"
            render={({ field, fieldState }) => (
              <LocationPicker
                value={field.value}
                error={fieldState.error?.message}
                onChange={(coords, place) => {
                  field.onChange(coords);
                  if (place) {
                    setValue('pickupAddress', place.displayName.split(',').slice(0, 4).join(','), { shouldDirty: true });
                    if (place.area) setValue('pickupArea', place.area, { shouldDirty: true });
                  }
                }}
              />
            )}
          />
        </CardBody>
      </Card>

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        {(!isEdit || existing.status === 'draft') && (
          <Button type="submit" variant="secondary" loading={isSubmitting && submitMode.current === 'draft'} onClick={() => (submitMode.current = 'draft')}>
            <Save aria-hidden="true" className="h-4 w-4" />
            Save as draft
          </Button>
        )}
        {canPublishEdit && (
          <Button type="submit" loading={isSubmitting && submitMode.current === 'publish'} onClick={() => (submitMode.current = 'publish')}>
            <Send aria-hidden="true" className="h-4 w-4" />
            {isEdit && existing.status === 'available' ? 'Save changes' : 'Publish donation'}
          </Button>
        )}
      </div>

      <ConfirmDialog
        open={blocker.state === 'blocked'}
        title="Leave without saving?"
        description="You have unsaved changes to this listing. They will be lost."
        confirmLabel="Leave page"
        cancelLabel="Stay"
        destructive
        onClose={() => blocker.reset?.()}
        onConfirm={() => blocker.proceed?.()}
      />
    </form>
  );
}

export default function DonationFormPage() {
  const { id } = useParams();
  const query = useDonation(id);
  const isEdit = !!id;

  return (
    <>
      <PageHeader
        title={isEdit ? 'Edit donation' : 'Donate food'}
        description={isEdit ? 'Update the listing details.' : 'List surplus food so nearby NGOs can request it.'}
        back={{ to: '/donor/donations', label: 'My donations' }}
      />
      {isEdit && query.isLoading && <SkeletonBlock lines={8} />}
      {isEdit && query.isError && <ErrorState error={query.error} onRetry={query.refetch} />}
      {isEdit && query.data && !['draft', 'available'].includes(query.data.status) && (
        <ErrorState title="This listing can no longer be edited" error={{ message: `It is ${query.data.status}.` }} />
      )}
      {(!isEdit || (query.data && ['draft', 'available'].includes(query.data.status))) && <DonationForm existing={isEdit ? query.data : null} />}
    </>
  );
}
