import * as React from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle } from 'lucide-react';
import { toast } from 'sonner';
import { authService } from '@/api/services';
import { normalizeApiError } from '@/api/client';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { AuthLayout } from '@/features/auth/AuthLayout';
import { AppInput } from '@/components/ui/AppInput';
import { AppButton } from '@/components/ui/AppButton';

const resetSchema = z
  .object({
    token: z.string().trim().min(1, 'Reset token is required.'),
    new_password: z
      .string()
      .min(8, 'Password must be at least 8 characters.')
      .regex(/[A-Z]/, 'Include at least one uppercase letter.')
      .regex(/[a-z]/, 'Include at least one lowercase letter.')
      .regex(/[0-9]/, 'Include at least one number.'),
    confirm_password: z.string().min(1, 'Confirm your new password.'),
  })
  .refine((data) => data.new_password === data.confirm_password, {
    message: 'Passwords do not match.',
    path: ['confirm_password'],
  });

type ResetFormValues = z.infer<typeof resetSchema>;

export function ResetPasswordPage() {
  useDocumentTitle('Reset Password');
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [serverError, setServerError] = React.useState<string | null>(null);

  const uidParam = searchParams.get('uid') ?? undefined;
  const tokenParam = searchParams.get('token') ?? '';

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ResetFormValues>({
    resolver: zodResolver(resetSchema),
    defaultValues: {
      token: tokenParam,
      new_password: '',
      confirm_password: '',
    },
  });

  const onSubmit = async (values: ResetFormValues) => {
    setServerError(null);
    try {
      await authService.resetPassword({
        uid: uidParam,
        token: values.token,
        new_password: values.new_password,
        confirm_password: values.confirm_password,
      });
      toast.success('Password updated. Sign in with your new credentials.');
      navigate('/login', { replace: true });
    } catch (err) {
      const normalized = normalizeApiError(err);
      setServerError(normalized.message);
      if (normalized.fieldErrors?.token) {
        setError('token', { message: normalized.fieldErrors.token });
      }
      if (normalized.fieldErrors?.new_password) {
        setError('new_password', { message: normalized.fieldErrors.new_password });
      }
      const confirmErr =
        normalized.fieldErrors?.confirm_password || normalized.fieldErrors?.new_password_confirm;
      if (confirmErr) {
        setError('confirm_password', { message: confirmErr });
      }
    }
  };

  return (
    <AuthLayout
      eyebrow="CREDENTIALS UPDATE"
      title="Set new account password."
      subtitle="Provide your reset token and configure a new compliant password."
    >
      <div className="rounded-[10px] border border-[#E5E7E2] bg-white p-6 shadow-sm sm:p-8">
        {serverError && (
          <div
            role="alert"
            className="mb-5 flex items-start gap-2.5 rounded-[6px] border border-[#E5E7E2] border-l-[3px] border-l-[#9E3535] bg-[#FCF9F9] p-3.5 text-xs text-[#6B2626]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#9E3535]" aria-hidden="true" />
            <span>{serverError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
          <AppInput
            label="Reset Token"
            placeholder="Paste reset token"
            required
            error={errors.token?.message}
            {...register('token')}
          />

          <AppInput
            label="New Password"
            type="password"
            autoComplete="new-password"
            placeholder="Minimum 8 chars, mixed case + number"
            required
            error={errors.new_password?.message}
            {...register('new_password')}
          />

          <AppInput
            label="Confirm New Password"
            type="password"
            autoComplete="new-password"
            placeholder="Repeat new password"
            required
            error={errors.confirm_password?.message}
            {...register('confirm_password')}
          />

          <AppButton
            type="submit"
            variant="primary"
            size="lg"
            className="w-full"
            isLoading={isSubmitting}
            loadingText="Updating Password..."
          >
            Reset password
          </AppButton>
        </form>

        <div className="mt-6 border-t border-[#ECEEE9] pt-5 text-center text-xs text-[#646B66]">
          <Link to="/login" className="font-medium text-[#1C5D43] hover:underline">
            Return to log in
          </Link>
        </div>
      </div>
    </AuthLayout>
  );
}
