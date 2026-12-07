import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle, Eye, EyeOff, KeyRound } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from './AuthContext';
import { env } from '@/lib/env';
import { ROLE_HOME, ROLE_LABELS } from '@/lib/constants';
import { loginSchema } from '@/lib/schemas';
import { getErrorMessage } from '@/lib/utils';
import { Button, Card, FormField, Input } from '@/components/ui';

const DEMO = [
  ['donor', 'donor@demo.test'],
  ['recipient', 'ngo@demo.test'],
  ['volunteer', 'volunteer@demo.test'],
  ['admin', 'admin@demo.test'],
];

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [show, setShow] = useState(false);
  const [serverError, setServerError] = useState('');
  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(loginSchema), defaultValues: { email: '', password: '' } });

  const onSubmit = async (values) => {
    setServerError('');
    try {
      const user = await login(values);
      toast.success(`Welcome back, ${user.name.split(' ')[0]}!`);
      // Return to the page they were sent away from, but only if this role may open it
      const from = location.state?.from || '';
      const allowed = from.startsWith(ROLE_HOME[user.role]) || /^\/(profile|notifications|complaints)/.test(from);
      navigate(allowed ? from : ROLE_HOME[user.role], { replace: true });
    } catch (err) {
      setServerError(getErrorMessage(err));
    }
  };

  return (
    <Card className="p-6 sm:p-8">
      <h1 className="text-2xl">Sign in</h1>
      <p className="mt-1 text-sm text-fg-muted">
        New here? <Link to="/register">Create an account</Link>
      </p>

      {serverError && (
        <div role="alert" className="mt-4 flex items-start gap-2 rounded border border-danger/50 bg-danger-soft px-3 py-2 text-sm">
          <AlertCircle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-danger" />
          {serverError}
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-6 space-y-4">
        <FormField label="Email" error={errors.email?.message} required>
          <Input type="email" autoComplete="email" {...register('email')} />
        </FormField>
        <FormField label="Password" error={errors.password?.message} required>
          <div className="relative">
            <Input type={show ? 'text' : 'password'} autoComplete="current-password" className="pr-12" {...register('password')} />
            <button
              type="button"
              onClick={() => setShow((s) => !s)}
              aria-label={show ? 'Hide password' : 'Show password'}
              aria-pressed={show}
              className="absolute right-0 top-0 flex h-full min-w-touch items-center justify-center text-fg-muted hover:text-fg"
            >
              {show ? <EyeOff aria-hidden="true" className="h-5 w-5" /> : <Eye aria-hidden="true" className="h-5 w-5" />}
            </button>
          </div>
        </FormField>
        <Button type="submit" className="w-full" loading={isSubmitting}>
          Sign in
        </Button>
      </form>

      {env.useMock && (
        <aside aria-labelledby="demo-heading" className="mt-6 rounded-lg border border-dashed border-border bg-muted/60 p-4">
          <h2 id="demo-heading" className="flex items-center gap-2 text-sm font-semibold">
            <KeyRound aria-hidden="true" className="h-4 w-4" />
            Demo accounts (mock mode)
          </h2>
          <p className="mt-1 text-xs text-fg-muted">Password for all: Demo@1234. Click to fill.</p>
          <ul className="mt-2 grid gap-2 sm:grid-cols-2">
            {DEMO.map(([role, email]) => (
              <li key={role}>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  className="w-full justify-start"
                  onClick={() => {
                    setValue('email', email, { shouldValidate: true });
                    setValue('password', 'Demo@1234', { shouldValidate: true });
                  }}
                >
                  {ROLE_LABELS[role]}: {email}
                </Button>
              </li>
            ))}
          </ul>
        </aside>
      )}
    </Card>
  );
}
