import type {
  MaintenanceCategory,
  MachineCriticality,
  MachineStatus,
  TicketPriority,
  TicketStatus,
  UserRole,
} from '@/types';

export const TICKET_WORKFLOW_ORDER: TicketStatus[] = [
  'open',
  'assigned',
  'in_progress',
  'on_hold',
  'resolved',
  'closed',
];

export const TICKET_STATUS_META: Record<
  TicketStatus,
  {
    label: string;
    code: string;
    tone: 'neutral' | 'amber' | 'green' | 'red';
  }
> = {
  open: { label: 'Open', code: 'STS-01', tone: 'neutral' },
  reported: { label: 'Reported', code: 'STS-01', tone: 'neutral' },
  under_review: { label: 'Under Review', code: 'STS-02', tone: 'amber' },
  assigned: { label: 'Assigned', code: 'STS-03', tone: 'amber' },
  in_progress: { label: 'In Progress', code: 'STS-04', tone: 'amber' },
  on_hold: { label: 'On Hold', code: 'STS-05', tone: 'red' },
  resolved: { label: 'Resolved', code: 'STS-06', tone: 'green' },
  closed: { label: 'Closed', code: 'STS-07', tone: 'neutral' },
  cancelled: { label: 'Cancelled', code: 'STS-08', tone: 'red' },
};

export const TICKET_PRIORITY_META: Record<
  TicketPriority,
  { label: string; code: string; tone: 'neutral' | 'amber' | 'red' }
> = {
  low: { label: 'Low', code: 'P4', tone: 'neutral' },
  medium: { label: 'Medium', code: 'P3', tone: 'neutral' },
  high: { label: 'High', code: 'P2', tone: 'amber' },
  urgent: { label: 'Urgent', code: 'P1', tone: 'red' },
  critical: { label: 'Critical', code: 'P1', tone: 'red' },
};

export const CATEGORY_META: Record<
  MaintenanceCategory,
  { label: string; code: string }
> = {
  mechanical: { label: 'Mechanical', code: 'MECH' },
  electrical: { label: 'Electrical', code: 'ELEC' },
  hydraulic: { label: 'Hydraulic', code: 'HYDR' },
  pneumatic: { label: 'Pneumatic', code: 'PNEU' },
  unknown: { label: 'Unknown', code: 'UNKN' },
};

export const MACHINE_STATUS_META: Record<
  MachineStatus,
  { label: string; tone: 'green' | 'amber' | 'red' | 'neutral' }
> = {
  operational: { label: 'Operational', tone: 'green' },
  under_maintenance: { label: 'In Maintenance', tone: 'amber' },
  maintenance: { label: 'In Maintenance', tone: 'amber' },
  offline: { label: 'Offline', tone: 'red' },
  decommissioned: { label: 'Decommissioned', tone: 'neutral' },
};

export const MACHINE_CRITICALITY_META: Record<
  MachineCriticality,
  { label: string; tone: 'neutral' | 'amber' | 'red' }
> = {
  low: { label: 'Tier 3 · Low', tone: 'neutral' },
  medium: { label: 'Tier 2 · Standard', tone: 'neutral' },
  high: { label: 'Tier 1 · High', tone: 'amber' },
  critical: { label: 'Tier 0 · Critical', tone: 'red' },
};

export const AVAILABILITY_META: Record<
  string,
  { label: string; tone: 'green' | 'amber' | 'neutral' | 'red' }
> = {
  available: { label: 'Available', tone: 'green' },
  on_job: { label: 'On Job', tone: 'amber' },
  busy: { label: 'Busy', tone: 'amber' },
  leave: { label: 'On Leave', tone: 'neutral' },
  off_duty: { label: 'Off Duty', tone: 'neutral' },
  inactive: { label: 'Inactive', tone: 'red' },
  unavailable: { label: 'Unavailable', tone: 'red' },
};

const VALID_TRANSITIONS_BY_ROLE: Record<
  UserRole,
  Partial<Record<TicketStatus, TicketStatus[]>>
> = {
  supervisor: {
    open: ['assigned', 'under_review', 'closed', 'cancelled'],
    reported: ['assigned', 'under_review', 'closed', 'cancelled'],
    under_review: ['assigned', 'closed', 'cancelled'],
    assigned: ['in_progress', 'on_hold', 'closed', 'cancelled'],
    in_progress: ['on_hold', 'resolved', 'closed', 'cancelled'],
    on_hold: ['in_progress', 'closed', 'cancelled'],
    resolved: ['closed'],
    closed: [],
    cancelled: [],
  },
  admin: {
    open: ['assigned', 'under_review', 'closed', 'cancelled'],
    reported: ['assigned', 'under_review', 'closed', 'cancelled'],
    under_review: ['assigned', 'closed', 'cancelled'],
    assigned: ['in_progress', 'on_hold', 'closed', 'cancelled'],
    in_progress: ['on_hold', 'resolved', 'closed', 'cancelled'],
    on_hold: ['in_progress', 'closed', 'cancelled'],
    resolved: ['closed'],
    closed: [],
    cancelled: [],
  },
  technician: {
    open: [],
    reported: [],
    under_review: [],
    assigned: ['in_progress', 'on_hold'],
    in_progress: ['on_hold', 'resolved'],
    on_hold: ['in_progress'],
    resolved: [],
    closed: [],
    cancelled: [],
  },
};

export function getAllowedTransitions(
  currentStatus: TicketStatus,
  role?: UserRole | null
): TicketStatus[] {
  if (!role) return [];
  return VALID_TRANSITIONS_BY_ROLE[role]?.[currentStatus] ?? [];
}

export function canAssignTechnician(role?: UserRole | null): boolean {
  return role === 'supervisor' || role === 'admin';
}

export function canCreateFaultReport(role?: UserRole | null): boolean {
  return role === 'supervisor' || role === 'admin';
}

export function canAccessAnalytics(role?: UserRole | null): boolean {
  return role === 'supervisor' || role === 'admin';
}

export function canManageMachines(role?: UserRole | null): boolean {
  return role === 'supervisor' || role === 'admin';
}

export function canManageTechnicians(role?: UserRole | null): boolean {
  return role === 'admin';
}

export function canManageKnowledgeBase(role?: UserRole | null): boolean {
  return role === 'supervisor' || role === 'admin';
}
