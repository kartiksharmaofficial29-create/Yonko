import * as React from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  CircleDot,
  Clock,
  PauseCircle,
  Wrench,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import type {
  MaintenanceCategory,
  MachineCriticality,
  MachineStatus,
  TechnicianAvailability,
  TicketPriority,
  TicketStatus,
} from '@/types';
import {
  AVAILABILITY_META,
  CATEGORY_META,
  MACHINE_CRITICALITY_META,
  MACHINE_STATUS_META,
  TICKET_PRIORITY_META,
  TICKET_STATUS_META,
} from '@/utils/workflow';

type BadgeTone = 'neutral' | 'amber' | 'green' | 'red';

const TONE_CLASSES: Record<BadgeTone, string> = {
  neutral: 'border-transparent bg-[#F5F5F7] text-[#525252]',
  amber: 'border-transparent bg-[#FFF5D6] text-[#9A6700]',
  green: 'border-transparent bg-[#E3F5EB] text-[#1D8855]',
  red: 'border-transparent bg-[#FCEAE4] text-[#D96B54]',
};

const DARK_SURFACE_TONE_CLASSES: Record<BadgeTone, string> = {
  neutral: 'border-[#2F3530] bg-[#1D221E] text-[#E5E7E2]',
  amber: 'border-[#4A402D] bg-[#242018] text-[#E2C78E]',
  green: 'border-[#34D399]/35 bg-[#1C5D43]/30 text-[#6EE7B7]',
  red: 'border-[#4A3030] bg-[#241818] text-[#E5A5A5]',
};

export interface AppBadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone;
  darkSurface?: boolean;
}

export function AppBadge({
  tone = 'neutral',
  darkSurface = false,
  className,
  children,
  ...props
}: AppBadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium tracking-tight',
        darkSurface ? DARK_SURFACE_TONE_CLASSES[tone] : TONE_CLASSES[tone],
        className
      )}
      {...props}
    >
      {children}
    </span>
  );
}

export function StatusBadge({
  status,
  darkSurface = false,
}: {
  status: TicketStatus;
  darkSurface?: boolean;
}) {
  const meta = TICKET_STATUS_META[status] ?? {
    label: status,
    code: 'STS',
    tone: 'neutral' as const,
  };

  const Icon =
    status === 'resolved' || status === 'closed'
      ? CheckCircle2
      : status === 'on_hold'
      ? PauseCircle
      : status === 'in_progress'
      ? Wrench
      : status === 'under_review'
      ? Clock
      : CircleDot;

  return (
    <AppBadge tone={meta.tone} darkSurface={darkSurface}>
      <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>{meta.label}</span>
    </AppBadge>
  );
}

export function PriorityBadge({
  priority,
  darkSurface = false,
}: {
  priority: TicketPriority;
  darkSurface?: boolean;
}) {
  const meta = TICKET_PRIORITY_META[priority] ?? {
    label: priority,
    code: 'P?',
    tone: 'neutral' as const,
  };

  const Icon =
    priority === 'critical' || priority === 'urgent'
      ? AlertOctagon
      : priority === 'high'
      ? AlertTriangle
      : null;

  return (
    <AppBadge tone={meta.tone} darkSurface={darkSurface}>
      {Icon && <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />}
      <span>{meta.label}</span>
    </AppBadge>
  );
}

export function CategoryBadge({
  category,
  darkSurface = false,
}: {
  category: MaintenanceCategory;
  darkSurface?: boolean;
}) {
  const meta = CATEGORY_META[category] ?? { label: category, code: 'CAT' };
  return (
    <AppBadge tone="neutral" darkSurface={darkSurface}>
      <span>{meta.label}</span>
    </AppBadge>
  );
}

export function MachineStatusBadge({ status }: { status: MachineStatus }) {
  const meta = MACHINE_STATUS_META[status] ?? { label: status, tone: 'neutral' as const };
  return <AppBadge tone={meta.tone}>{meta.label}</AppBadge>;
}

export function MachineCriticalityBadge({ criticality }: { criticality: MachineCriticality }) {
  const meta = MACHINE_CRITICALITY_META[criticality] ?? {
    label: criticality,
    tone: 'neutral' as const,
  };
  return <AppBadge tone={meta.tone}>{meta.label}</AppBadge>;
}

export function AvailabilityBadge({ availability }: { availability: TechnicianAvailability }) {
  const meta = AVAILABILITY_META[availability] ?? {
    label: availability,
    tone: 'neutral' as const,
  };
  return <AppBadge tone={meta.tone}>{meta.label}</AppBadge>;
}
