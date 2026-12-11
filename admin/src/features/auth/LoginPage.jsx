import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeft, Eye, EyeOff, Lock } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { InlineAlert } from '../../components/feedback/Feedback.jsx';
import { FormField } from '../../components/forms/FormField.jsx';
import { Button, Card, Input } from '../../components/ui/Primitives.jsx';
import { useLogin } from '../../hooks/useAuth.js';
import { isMockMode, PUBLIC_SITE_URL } from '../../lib/env.js';
import { getSafeReturnPath } from './RouteGuards.jsx';

const loginSchema = z.object({
  email: z.string().trim().min(1, 'Email is required.').email('Enter a valid email address.'),
  password: z.string().min(1, 'Password is required.'),
});

const DEV_MOCK_ROLES = (import.meta.env.DEV && isMockMode)
  ? [
      { label: 'SUPER_ADMIN', email: 'superadmin@bbs.dev' },
      { label: 'ADMIN', email: 'admin@bbs.dev' },
      { label: 'EDITOR', email: 'editor@bbs.dev' },
      { label: 'VIEWER', email: 'viewer@bbs.dev' },
      { label: 'Password Required', email: 'pending-password@bbs.dev' },
      { label: 'Suspended', email: 'suspended@bbs.dev' },
    ]
  : [];

export default function LoginPage() {
  const [showPassword, setShowPassword] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const loginMutation = useLogin();
  const params = new URLSearchParams(location.search);
  const passwordChanged = params.get('passwordChanged') === '1';
  const returnTo = getSafeReturnPath(params.get('returnTo'));

  const { register, handleSubmit, setValue, formState: { errors } } = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = async (values) => {
    try {
      const result = await loginMutation.mutateAsync({
        email: values.email,
        password: values.password,
        device: navigator.userAgent?.slice(0, 120),
      });
      if (result?.administrator?.mustChangePassword) {
        navigate('/change-password', { replace: true });
      } else {
        navigate(returnTo, { replace: true });
      }
    } catch {
      // Handled via loginMutation.error
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-canvas px-4 py-10">
      <div className="w-full max-w-md space-y-5">
        <div className="text-center">
          <div className="mx-auto mb-3 inline-flex h-12 w-12 items-center justify-center rounded-lg bg-navy text-gold">
            <Lock size={22} aria-hidden="true" />
          </div>
          <h1 className="font-display text-3xl font-semibold text-ink">BBS Coding Club CMS</h1>
          <p className="mt-1 text-sm text-muted">Administrator sign-in</p>
        </div>

        {isMockMode && (
          <InlineAlert tone="warning" title="Development Mock Mode">
            Running with offline mock authentication. Mock identities cannot access the production backend.
          </InlineAlert>
        )}

        {passwordChanged && (
          <InlineAlert tone="success" title="Password updated">
            Sign in with your new password to start a fresh session.
          </InlineAlert>
        )}

        <Card>
          <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
            {loginMutation.isError && (
              <InlineAlert tone="error" title="Sign-in failed">
                {loginMutation.error?.message || 'Unable to sign in. Check your credentials and try again.'}
              </InlineAlert>
            )}

            <FormField id="login-email" label="Administrator email" required error={errors.email?.message}>
              <Input
                id="login-email"
                type="email"
                autoComplete="email"
                aria-invalid={Boolean(errors.email)}
                {...register('email')}
              />
            </FormField>

            <FormField id="login-password" label="Password" required error={errors.password?.message}>
              <div className="relative">
                <Input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  aria-invalid={Boolean(errors.password)}
                  className="pr-10"
                  {...register('password')}
                />
                <button
                  type="button"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  onClick={() => setShowPassword(v => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted hover:text-ink"
                >
                  {showPassword ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
                </button>
              </div>
            </FormField>

            <Button type="submit" className="w-full" disabled={loginMutation.isPending}>
              {loginMutation.isPending ? 'Signing in…' : 'Sign in'}
            </Button>
          </form>

          {isMockMode && DEV_MOCK_ROLES.length > 0 && (
            <div className="mt-5 border-t border-border pt-4">
              <p className="mb-2 text-xs font-medium text-muted">Development quick-fill roles (any non-&quot;invalid&quot; password):</p>
              <div className="flex flex-wrap gap-1.5">
                {DEV_MOCK_ROLES.map(item => (
                  <button
                    key={item.email}
                    type="button"
                    onClick={() => {
                      setValue('email', item.email, { shouldValidate: true });
                      setValue('password', 'dev-mock-password-15', { shouldValidate: true });
                    }}
                    className="rounded border border-border bg-raised px-2 py-1 text-xs text-ink hover:border-navy dark:hover:border-gold"
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </Card>

        <div className="text-center">
          <a href={PUBLIC_SITE_URL} className="inline-flex items-center gap-1.5 text-xs font-medium text-muted hover:text-ink hover:underline">
            <ArrowLeft size={14} aria-hidden="true" /> Back to public website
          </a>
        </div>
      </div>
    </div>
  );
}
