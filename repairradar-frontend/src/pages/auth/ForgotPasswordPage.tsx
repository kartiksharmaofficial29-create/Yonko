import * as React from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle2 } from 'lucide-react';
import { toast } from 'sonner';
import { authService } from '@/api/services';
import { normalizeApiError } from '@/api/client';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { AuthLayout } from '@/features/auth/AuthLayout';
import { AppInput } from '@/components/ui/AppInput';
import { AppButton } from '@/components/ui/AppButton';
import { ErrorAlert } from '@/components/ui/ErrorAlert';

const forgotSchema = z.object({
  email: z.string().trim().email('Enter a valid email address.'),
});

type ForgotFormValues = z.infer<typeof forgotSchema>;

export function ForgotPasswordPage() {
  useDocumentTitle('Reset Request');
  const [submittedMessage, setSubmittedMessage] = React.useState<string | null>(null);
  const [serverError, setServerError] = React.useState<{
    title?: string;
    message: string;
    hint?: string;
  } | null>(null);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ForgotFormValues>({
    resolver: zodResolver(forgotSchema),
    defaultValues: { email: '' },
  });

  const onSubmit = async (values: ForgotFormValues) => {
    setServerError(null);
    try {
      const response = await authService.forgotPassword(values);
      setSubmittedMessage(
        response.message ||
          (response as any).detail ||
          'If an active account matches that address, password reset instructions have been issued by the backend.'
      );
    } catch (err) {
      const normalized = normalizeApiError(err);
      setServerError({
        title: normalized.title,
        message: normalized.message,
        hint: normalized.hint,
      });
      toast.error(normalized.title || 'Reset request failed', {
        description: normalized.message,
      });
      if (normalized.fieldErrors?.email) {
        setError('email', { message: normalized.fieldErrors.email });
      }
    }
  };

  return (
    <AuthLayout
      eyebrow="ACCOUNT RECOVERY"
      title="Password recovery request."
      subtitle="Submit your registered work email to initiate a backend-verified password reset."
    >
      <div className="rounded-[10px] border border-[#E5E7E2] bg-white p-6 shadow-sm sm:p-8">
        {submittedMessage ? (
          <div className="space-y-5">
            <div className="flex items-start gap-3 rounded-[6px] border border-[#C5DDD1] bg-[#E9F3EE] p-4 text-sm text-[#111613]">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#1C5D43]" aria-hidden="true" />
              <div>
                <p className="font-semibold">Reset Request Submitted</p>
                <p className="mt-1 text-xs text-[#425249]">{submittedMessage}</p>
              </div>
            </div>
            <AppButton asChild variant="outline" className="w-full">
              <Link to="/login">Return to Sign In</Link>
            </AppButton>
          </div>
        ) : (
          <>
            {serverError && (
              <ErrorAlert
                title={serverError.title}
                message={serverError.message}
                hint={serverError.hint}
                className="mb-5"
              />
            )}

            <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
              <AppInput
                label="Registered Email"
                type="email"
                autoComplete="email"
                placeholder="user@plant.example"
                required
                error={errors.email?.message}
                {...register('email')}
              />

              <AppButton
                type="submit"
                variant="primary"
                size="lg"
                className="w-full"
                isLoading={isSubmitting}
                loadingText="Submitting Request..."
              >
                Send reset instructions
              </AppButton>
            </form>

            <div className="mt-6 border-t border-[#ECEEE9] pt-5 text-center text-xs text-[#646B66]">
              Remembered your credentials?{' '}
              <Link to="/login" className="font-medium text-[#1C5D43] hover:underline">
                Back to log in
              </Link>
            </div>
          </>
        )}
      </div>
    </AuthLayout>
  );
}
