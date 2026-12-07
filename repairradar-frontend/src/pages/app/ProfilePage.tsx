import { Link, useNavigate } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { KeyRound, LogOut, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { authService } from '@/api/services';
import { normalizeApiError } from '@/api/client';
import { useAuth } from '@/store/authStore';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { PageHeader } from '@/components/common/PageHeader';
import { AppCard } from '@/components/ui/AppCard';
import { AppButton } from '@/components/ui/AppButton';
import { AppInput } from '@/components/ui/AppInput';
import { AppBadge } from '@/components/ui/AppBadge';
import { Avatar } from '@/components/ui/Avatar';
import { TechnicianAvailabilityCard } from '@/components/technicians/TechnicianAvailabilityCard';
import { formatDateShort } from '@/lib/utils';

const profileSchema = z.object({
  full_name: z.string().trim().min(2, 'Enter full name.'),
  phone_number: z.string().trim().optional(),
});

const passwordSchema = z
  .object({
    current_password: z.string().min(1, 'Enter your current password.'),
    new_password: z
      .string()
      .min(8, 'New password must be at least 8 characters.')
      .regex(/[A-Z]/, 'Include at least one uppercase letter.')
      .regex(/[a-z]/, 'Include at least one lowercase letter.')
      .regex(/[0-9]/, 'Include at least one number.'),
    confirm_password: z.string().min(1, 'Confirm your new password.'),
  })
  .refine((d) => d.new_password === d.confirm_password, {
    message: 'Passwords do not match.',
    path: ['confirm_password'],
  });

type ProfileFormValues = z.infer<typeof profileSchema>;
type PasswordFormValues = z.infer<typeof passwordSchema>;

const ROLE_SCOPE_DETAILS: Record<string, string[]> = {
  supervisor: [
    'Create fault reports with up to three evidence images',
    'Trigger NLP triage, edit extracted fields, and confirm ticket creation',
    'Assign and reassign internal technicians using match scores and explanations',
    'Close resolved work orders and view operational analytics',
  ],
  technician: [
    'Inspect tickets assigned directly to your active queue',
    'Transition assigned tickets: Assigned → In Progress → Resolved',
    'Log diagnostic work notes and resolution verification notes',
    'Browse authorized maintenance knowledge-base references',
  ],
  admin: [
    'Manage your company workspace profile and operational settings',
    'Create and manage company Supervisor and Technician accounts',
    'Register, update, and deactivate company machine assets',
    'Monitor company operations, supervisor activity logs, and analytics',
  ],
};

export function ProfilePage() {
  useDocumentTitle('Profile & Settings');
  const { user, refreshUser, logout } = useAuth();
  const navigate = useNavigate();

  const profileForm = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    values: {
      full_name: user?.full_name ?? '',
      phone_number: user?.phone_number ?? '',
    },
  });

  const passwordForm = useForm<PasswordFormValues>({
    resolver: zodResolver(passwordSchema),
    defaultValues: {
      current_password: '',
      new_password: '',
      confirm_password: '',
    },
  });

  const updateProfileMutation = useMutation({
    mutationFn: (values: ProfileFormValues) => authService.updateProfile(values),
    onSuccess: async () => {
      await refreshUser();
      toast.success('Profile details updated.');
    },
    onError: (err) => toast.error(normalizeApiError(err).message),
  });

  const changePasswordMutation = useMutation({
    mutationFn: (values: PasswordFormValues) => authService.changePassword(values),
    onSuccess: () => {
      passwordForm.reset();
      toast.success('Password changed successfully.');
    },
    onError: (err) => toast.error(normalizeApiError(err).message),
  });

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  const scopeNotes = ROLE_SCOPE_DETAILS[user?.role ?? 'supervisor'] ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Profile & Settings"
        description="Manage your operator profile, review role authorization boundaries, and rotate account credentials."
        actions={
          <AppButton type="button" variant="danger" size="sm" onClick={handleLogout}>
            <LogOut className="h-4 w-4" aria-hidden="true" />
            Sign Out
          </AppButton>
        }
      />

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: User Identity & Role Scope */}
        <div className="space-y-6 lg:col-span-5">
          <AppCard className="space-y-5">
            <div className="flex items-center gap-4">
              <Avatar name={user?.full_name} size="lg" />
              <div className="min-w-0">
                <h2 className="truncate text-lg font-bold text-[#1A1A1A]">{user?.full_name}</h2>
                <p className="truncate font-mono text-xs text-[#737373]">{user?.email}</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <AppBadge tone="amber">{user?.role ?? 'user'}</AppBadge>
                  {user?.organization_name && (
                    <AppBadge tone="neutral">{user.organization_name}</AppBadge>
                  )}
                </div>
              </div>
            </div>

            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 border-t border-[var(--border-subtle)] pt-4 text-xs">
              <div>
                <dt className="font-mono text-[10px] uppercase text-[var(--text-muted)]">
                  Organization
                </dt>
                <dd className="mt-0.5 font-medium">{user?.organization_name || 'Apex Industrial Plant'}</dd>
              </div>
              <div>
                <dt className="font-mono text-[10px] uppercase text-[var(--text-muted)]">
                  Member Since
                </dt>
                <dd className="mt-0.5 font-mono">{formatDateShort(user?.date_joined)}</dd>
              </div>
            </dl>
          </AppCard>

          <AppCard className="space-y-3">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[#0071E3]" aria-hidden="true" />
              <h3 className="text-sm font-semibold text-[#1A1A1A]">
                Role Authorization Scope ({user?.role})
              </h3>
            </div>
            <ul className="space-y-2 text-xs text-[#737373]">
              {scopeNotes.map((line) => (
                <li key={line} className="flex items-start gap-2">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#0071E3]" aria-hidden="true" />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
            {user?.role === 'technician' && (
              <div className="border-t border-[var(--border-subtle)] pt-3">
                <AppButton asChild variant="outline" size="sm">
                  <Link to="/tickets">Open Assigned Work Orders</Link>
                </AppButton>
              </div>
            )}
          </AppCard>
        </div>

        {/* Right: Availability (Technician), Edit Profile & Password Change */}
        <div className="space-y-6 lg:col-span-7">
          {user?.role === 'technician' && <TechnicianAvailabilityCard />}

          <AppCard className="space-y-4">
            <h3 className="border-b border-[#F3F3F5] pb-3 text-sm font-semibold text-[#1A1A1A]">
              Account Details
            </h3>
            <form
              onSubmit={profileForm.handleSubmit((vals) => updateProfileMutation.mutate(vals))}
              className="space-y-4"
            >
              <AppInput
                label="Full Name"
                required
                error={profileForm.formState.errors.full_name?.message}
                {...profileForm.register('full_name')}
              />
              <AppInput
                label="Phone Number"
                placeholder="e.g. +1 (555) 234-5678"
                error={profileForm.formState.errors.phone_number?.message}
                {...profileForm.register('phone_number')}
              />
              <AppInput
                label="Email Address"
                value={user?.email ?? ''}
                disabled
                hint="Email address changes are managed by plant administrators."
              />
              <AppInput
                label="Organization / Factory"
                value={user?.organization_name || 'Apex Industrial Plant'}
                disabled
                hint="Single-plant deployment organization assignment is fixed."
              />
              <div className="flex justify-end">
                <AppButton
                  type="submit"
                  variant="primary"
                  isLoading={updateProfileMutation.isPending}
                >
                  Save Profile
                </AppButton>
              </div>
            </form>
          </AppCard>

          <AppCard className="space-y-4">
            <div className="flex items-center gap-2 border-b border-[#F3F3F5] pb-3">
              <KeyRound className="h-4 w-4 text-[#1D1D1F]" aria-hidden="true" />
              <h3 className="text-sm font-semibold text-[#1A1A1A]">Change Password</h3>
            </div>
            <form
              onSubmit={passwordForm.handleSubmit((vals) => changePasswordMutation.mutate(vals))}
              className="space-y-4"
            >
              <AppInput
                label="Current Password"
                type="password"
                autoComplete="current-password"
                required
                error={passwordForm.formState.errors.current_password?.message}
                {...passwordForm.register('current_password')}
              />
              <AppInput
                label="New Password"
                type="password"
                autoComplete="new-password"
                required
                error={passwordForm.formState.errors.new_password?.message}
                {...passwordForm.register('new_password')}
              />
              <AppInput
                label="Confirm New Password"
                type="password"
                autoComplete="new-password"
                required
                error={passwordForm.formState.errors.confirm_password?.message}
                {...passwordForm.register('confirm_password')}
              />
              <div className="flex justify-end">
                <AppButton
                  type="submit"
                  variant="primary"
                  isLoading={changePasswordMutation.isPending}
                >
                  Update Password
                </AppButton>
              </div>
            </form>
          </AppCard>
        </div>
      </div>
    </div>
  );
}
