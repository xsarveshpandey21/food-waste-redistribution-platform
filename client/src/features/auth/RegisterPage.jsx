import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeft, ArrowRight, Building2, Truck, Utensils } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from './AuthContext';
import { ROLE_HOME } from '@/lib/constants';
import { applyServerErrors } from '@/lib/forms';
import { passwordStrength, registerSchema } from '@/lib/schemas';
import { cn, getErrorMessage } from '@/lib/utils';
import { Button, Card, FormField, Input } from '@/components/ui';
import { LocationPicker } from '@/components/map';

const ROLES = [
  { value: 'donor', title: 'Donor', icon: Utensils, text: 'Restaurant, hotel, hostel, event or household with surplus food' },
  { value: 'recipient', title: 'NGO / Recipient', icon: Building2, text: 'Organisation that feeds people and can receive food' },
  { value: 'volunteer', title: 'Volunteer', icon: Truck, text: 'Pick up food and deliver it to NGOs nearby' },
];

const STEPS = ['Account', 'Profile', 'Location'];
const STEP_FIELDS = [
  ['role', 'name', 'email', 'password', 'confirmPassword'],
  ['phone', 'organizationName', 'address.line1', 'address.city', 'address.state', 'address.pincode'],
  ['location'],
];
const STRENGTH = ['Very weak', 'Weak', 'Fair', 'Good', 'Strong'];

function StrengthMeter({ password }) {
  const score = passwordStrength(password);
  if (!password) return null;
  return (
    <div className="mt-1" aria-live="polite">
      <div className="flex gap-1" aria-hidden="true">
        {[0, 1, 2, 3].map((i) => (
          <span key={i} className={cn('h-1.5 flex-1 rounded-full', i < score ? 'bg-accent' : 'bg-muted')} />
        ))}
      </div>
      <p className="mt-1 text-xs text-fg-muted">Password strength: {STRENGTH[score]}</p>
    </div>
  );
}

export default function RegisterPage() {
  const { register: registerUser } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const initialRole = ['donor', 'recipient', 'volunteer'].includes(params.get('role')) ? params.get('role') : '';
  const [step, setStep] = useState(0);

  const {
    register,
    control,
    handleSubmit,
    trigger,
    watch,
    setValue,
    setError,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(registerSchema),
    mode: 'onTouched',
    defaultValues: {
      role: initialRole,
      name: '',
      email: '',
      password: '',
      confirmPassword: '',
      phone: '',
      organizationName: '',
      address: { line1: '', city: 'Lucknow', state: 'Uttar Pradesh', pincode: '' },
      location: null,
    },
  });
  const role = watch('role');
  const password = watch('password');

  const next = async () => {
    if (await trigger(STEP_FIELDS[step])) setStep((s) => s + 1);
  };

  const onSubmit = async ({ confirmPassword: _c, location, ...values }) => {
    try {
      const user = await registerUser({
        ...values,
        organizationName: values.organizationName || undefined,
        lat: location.lat,
        lng: location.lng,
      });
      toast.success('Account created. Welcome to FoodShare!');
      navigate(ROLE_HOME[user.role], { replace: true });
    } catch (err) {
      if (applyServerErrors(err, setError)) {
        const first = err.response.data.errors[0].field.replace('body.', '');
        setStep(Math.max(0, STEP_FIELDS.findIndex((f) => f.some((x) => first.startsWith(x.split('.')[0])))));
      } else if (err?.response?.status === 409) {
        setError('email', { message: getErrorMessage(err) });
        setStep(0);
      } else {
        toast.error(getErrorMessage(err));
      }
    }
  };

  return (
    <Card className="p-6 sm:p-8">
      <h1 className="text-2xl">Create your account</h1>
      <p className="mt-1 text-sm text-fg-muted">
        Already registered? <Link to="/login">Sign in</Link>
      </p>

      <ol className="mt-6 flex gap-2" aria-label="Registration steps">
        {STEPS.map((s, i) => (
          <li key={s} className="flex-1">
            <div className={cn('h-1.5 rounded-full', i <= step ? 'bg-accent' : 'bg-muted')} aria-hidden="true" />
            <p className={cn('mt-1 text-xs', i === step ? 'font-semibold text-fg' : 'text-fg-muted')}>
              {i + 1}. {s}
              {i === step && <span className="sr-only"> (current step)</span>}
            </p>
          </li>
        ))}
      </ol>

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-6 space-y-4">
        {step === 0 && (
          <>
            <fieldset>
              <legend className="mb-2 text-sm font-medium">I want to join as</legend>
              <div className="grid gap-3 sm:grid-cols-3">
                {ROLES.map((r) => (
                  <label
                    key={r.value}
                    className={cn(
                      'flex cursor-pointer flex-col gap-1 rounded-lg border-2 p-4 transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-focus',
                      role === r.value ? 'border-accent bg-accent-soft' : 'border-border hover:border-fg-muted',
                    )}
                  >
                    <input type="radio" value={r.value} className="sr-only" {...register('role')} />
                    <r.icon aria-hidden="true" className="h-6 w-6 text-accent" />
                    <span className="font-semibold">{r.title}</span>
                    <span className="text-xs text-fg-muted">{r.text}</span>
                  </label>
                ))}
              </div>
              {errors.role && <p role="alert" className="mt-1 text-xs font-medium text-danger">{errors.role.message}</p>}
            </fieldset>
            <FormField label={role === 'recipient' ? 'Contact person name' : 'Full name'} error={errors.name?.message} required>
              <Input autoComplete="name" {...register('name')} />
            </FormField>
            <FormField label="Email" error={errors.email?.message} required>
              <Input type="email" autoComplete="email" {...register('email')} />
            </FormField>
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="Password" error={errors.password?.message} hint="8+ characters with upper and lower case and a number" required>
                <Input type="password" autoComplete="new-password" {...register('password')} />
              </FormField>
              <FormField label="Confirm password" error={errors.confirmPassword?.message} required>
                <Input type="password" autoComplete="new-password" {...register('confirmPassword')} />
              </FormField>
            </div>
            <StrengthMeter password={password} />
          </>
        )}

        {step === 1 && (
          <>
            {(role === 'recipient' || role === 'donor') && (
              <FormField
                label={role === 'recipient' ? 'Organization name' : 'Business / organization name (optional)'}
                error={errors.organizationName?.message}
                required={role === 'recipient'}
              >
                <Input autoComplete="organization" {...register('organizationName')} />
              </FormField>
            )}
            <FormField label="Mobile number" error={errors.phone?.message} hint="10-digit Indian mobile number" required>
              <Input type="tel" inputMode="numeric" autoComplete="tel-national" placeholder="9876543210" {...register('phone')} />
            </FormField>
            <FormField label="Address line" error={errors.address?.line1?.message}>
              <Input autoComplete="address-line1" {...register('address.line1')} />
            </FormField>
            <div className="grid gap-4 sm:grid-cols-3">
              <FormField label="City" error={errors.address?.city?.message} required>
                <Input autoComplete="address-level2" {...register('address.city')} />
              </FormField>
              <FormField label="State" error={errors.address?.state?.message}>
                <Input autoComplete="address-level1" {...register('address.state')} />
              </FormField>
              <FormField label="Pincode" error={errors.address?.pincode?.message}>
                <Input inputMode="numeric" autoComplete="postal-code" {...register('address.pincode')} />
              </FormField>
            </div>
          </>
        )}

        {step === 2 && (
          <div>
            <p className="mb-3 text-sm text-fg-muted">
              {role === 'volunteer'
                ? 'Where are you usually based? Pickups are sorted by distance from here.'
                : role === 'recipient'
                  ? 'Where is your organisation? Food is matched by distance from here.'
                  : 'Where are you located? NGOs near you are shown on your dashboard.'}{' '}
              Only an approximate area is shown to other users.
            </p>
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
                      if (!getValues('address.line1')) setValue('address.line1', place.displayName.split(',').slice(0, 2).join(','));
                      if (place.city) setValue('address.city', place.city);
                      if (place.state) setValue('address.state', place.state);
                      if (/^\d{6}$/.test(place.pincode)) setValue('address.pincode', place.pincode);
                    }
                  }}
                />
              )}
            />
          </div>
        )}

        <div className="flex justify-between gap-3 pt-2">
          {step > 0 ? (
            <Button type="button" variant="secondary" onClick={() => setStep((s) => s - 1)}>
              <ArrowLeft aria-hidden="true" className="h-4 w-4" />
              Back
            </Button>
          ) : (
            <span />
          )}
          {step < STEPS.length - 1 ? (
            <Button type="button" onClick={next}>
              Continue
              <ArrowRight aria-hidden="true" className="h-4 w-4" />
            </Button>
          ) : (
            <Button type="submit" loading={isSubmitting}>
              Create account
            </Button>
          )}
        </div>
      </form>
    </Card>
  );
}
