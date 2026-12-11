import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { KeyRound } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { InlineAlert } from '../../components/feedback/Feedback.jsx';
import { FormField } from '../../components/forms/FormField.jsx';
import { Button, Card, Input } from '../../components/ui/Primitives.jsx';
import { useChangePassword, useCurrentAdmin, useLogout } from '../../hooks/useAuth.js';

const schema = z.object({
  currentPassword: z.string().min(1, 'Current password is required.'),
  newPassword: z.string().min(15, 'New password must be at least 15 characters.').max(128, 'Password must be at most 128 characters.'),
  confirmPassword: z.string().min(1, 'Confirm your new password.'),
}).refine(v => v.newPassword !== v.currentPassword, {
  message: 'New password must differ from current password.',
  path: ['newPassword'],
}).refine(v => v.newPassword === v.confirmPassword, {
  message: 'Passwords do not match.',
  path: ['confirmPassword'],
});

export default function ChangePasswordPage() {
  const navigate = useNavigate();
  const { data } = useCurrentAdmin();
  const changeMutation = useChangePassword();
  const logoutMutation = useLogout();
  const forced = Boolean(data?.administrator?.mustChangePassword);

  const { register, handleSubmit, formState: { errors } } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { currentPassword: '', newPassword: '', confirmPassword: '' },
  });

  const onSubmit = async (values) => {
    try {
      await changeMutation.mutateAsync({
        currentPassword: values.currentPassword,
        newPassword: values.newPassword,
      });
      navigate('/login?passwordChanged=1', { replace: true });
    } catch {
      // Handled via changeMutation.error
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-canvas px-4 py-10">
      <div className="w-full max-w-md space-y-5">
        <div className="text-center">
          <div className="mx-auto mb-3 inline-flex h-12 w-12 items-center justify-center rounded-lg bg-navy text-gold">
            <KeyRound size={22} aria-hidden="true" />
          </div>
          <h1 className="font-display text-3xl font-semibold text-ink">
            {forced ? 'Password change required' : 'Change password'}
          </h1>
          <p className="mt-1 text-sm text-muted">
            {forced
              ? 'Update your initial password before accessing the CMS.'
              : 'Choose a strong password of at least 15 characters.'}
          </p>
        </div>

        <Card>
          <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
            {changeMutation.isError && (
              <InlineAlert tone="error" title="Unable to update password">
                {changeMutation.error?.message}
              </InlineAlert>
            )}

            <FormField id="cp-current" label="Current password" required error={errors.currentPassword?.message}>
              <Input id="cp-current" type="password" autoComplete="current-password" {...register('currentPassword')} />
            </FormField>

            <FormField
              id="cp-new"
              label="New password"
              required
              hint="Minimum 15 characters."
              error={errors.newPassword?.message}
            >
              <Input id="cp-new" type="password" autoComplete="new-password" {...register('newPassword')} />
            </FormField>

            <FormField id="cp-confirm" label="Confirm new password" required error={errors.confirmPassword?.message}>
              <Input id="cp-confirm" type="password" autoComplete="new-password" {...register('confirmPassword')} />
            </FormField>

            <div className="flex items-center justify-between gap-2 pt-2">
              {forced ? (
                <Button
                  variant="ghost"
                  onClick={async () => {
                    await logoutMutation.mutateAsync();
                    navigate('/login', { replace: true });
                  }}
                >
                  Sign out
                </Button>
              ) : (
                <Button variant="secondary" onClick={() => navigate(-1)}>Cancel</Button>
              )}
              <Button type="submit" disabled={changeMutation.isPending}>
                {changeMutation.isPending ? 'Updating…' : 'Update password'}
              </Button>
            </div>
          </form>
        </Card>
      </div>
    </div>
  );
}
