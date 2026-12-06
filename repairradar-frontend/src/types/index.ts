export type UserRole = 'supervisor' | 'technician' | 'admin';

export type MaintenanceCategory =
  | 'mechanical'
  | 'electrical'
  | 'hydraulic'
  | 'pneumatic'
  | 'unknown';

export type TicketPriority = 'low' | 'medium' | 'high' | 'urgent' | 'critical';

export type TicketStatus =
  | 'open'
  | 'assigned'
  | 'in_progress'
  | 'on_hold'
  | 'resolved'
  | 'closed'
  | 'cancelled'
  | 'under_review'
  | 'reported';

export type MachineStatus =
  | 'operational'
  | 'under_maintenance'
  | 'maintenance'
  | 'offline'
  | 'decommissioned';

export type MachineCriticality = 'low' | 'medium' | 'high' | 'critical';

export type TechnicianAvailability =
  | 'available'
  | 'on_job'
  | 'leave'
  | 'inactive'
  | 'busy'
  | 'off_duty'
  | 'unavailable';

export interface Organization {
  id: number;
  name: string;
  slug: string;
  company_code?: string;
  industry?: string;
  location?: string;
  contact_email?: string;
  created_at?: string;
  updated_at?: string;
}

export interface User {
  id: string | number;
  full_name: string;
  email: string;
  role: UserRole;
  organization?: number;
  organization_name?: string;
  organization_slug?: string;
  phone_number?: string | null;
  technician_profile_id?: string | number | null;
  technician_availability?: TechnicianAvailability | null;
  technician_status_note?: string;
  technician_status_updated_at?: string | null;
  avatar_url?: string | null;
  is_active?: boolean;
  date_joined?: string;
}

export interface AuthTokens {
  access: string;
  refresh?: string;
}

export interface Machine {
  id: string | number;
  code?: string;
  name: string;
  machine_type: string;
  type?: string;
  location?: string;
  department?: string;
  manufacturer?: string;
  model_number?: string;
  serial_number?: string;
  status: MachineStatus;
  criticality: MachineCriticality;
  notes?: string;
  description?: string;
  is_active?: boolean;
  open_ticket_count?: number;
  created_at?: string;
  updated_at?: string;
}

export interface Skill {
  id: number;
  name: string;
  slug?: string;
  category?: string;
  organization?: number | null;
  is_custom?: boolean;
}

export interface Technician {
  id: string | number;
  user?: number;
  user_id?: string | number;
  name?: string;
  full_name: string;
  email: string;
  phone_number?: string;
  phone?: string;
  employee_code?: string;
  skills: Skill[] | string[];
  expertise_description?: string;
  machine_expertise?: string[];
  service_area?: string;
  primary_category?: MaintenanceCategory;
  availability: TechnicianAvailability;
  status_note?: string;
  status_updated_at?: string | null;
  years_of_experience?: number;
  active_tickets_count?: number;
  active_ticket_count?: number;
  is_active?: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface TechnicianMatch {
  technician_id: string | number;
  name?: string;
  full_name?: string;
  email?: string;
  skills?: string[];
  matched_skills?: string[];
  machine_expertise?: string[];
  matched_machine_expertise?: string[];
  years_of_experience?: number;
  availability: TechnicianAvailability | string;
  status_note?: string;
  status_updated_at?: string | null;
  eligible_for_semantic_match?: boolean;
  active_ticket_count?: number;
  current_active_tickets?: number;
  similar_tickets_handled?: number;
  match_score: number;
  rank: number;
  recommended?: boolean;
  reasons?: string[];
  explanation?: string[];
}

export interface FaultReportEvidence {
  id: string | number;
  image: string;
  original_filename?: string;
  uploaded_by?: number;
  uploaded_by_name?: string;
  uploaded_at?: string;
}

export interface NlpExtractionResult {
  machine_name?: string;
  machine_code?: string;
  component: string;
  symptoms: string[];
  production_impact: string;
  suggested_category: MaintenanceCategory;
  suggested_priority: TicketPriority;
  confidence?: number | null;
  extraction_confidence?: number | null;
  explanation?: string;
  missing_fields?: string[];
  warnings?: string[];
  recommended_checklist?: string[];
  requires_supervisor_review?: boolean;
  normalized_text?: string;
  spelling_corrections?: Array<{ from: string; to: string }>;
}

export interface FaultReport {
  id: string | number;
  organization?: number;
  machine: number | any;
  machine_name?: string;
  machine_type?: string;
  machine_location?: string;
  reported_by?: number | any;
  reported_by_name?: string;
  raw_text: string;
  description?: string;
  normalized_text?: string;
  status: 'draft' | 'analyzed' | 'under_review' | 'converted_to_ticket' | 'discarded';
  nlp_result?: any;
  nlp_analysis?: NlpExtractionResult | null;
  extraction_confidence?: number | null;
  final_category: MaintenanceCategory;
  final_priority: TicketPriority;
  supervisor_notes?: string;
  ticket_id?: string | number | null;
  converted_ticket_id?: string | number | null;
  images?: FaultReportEvidence[];
  evidence_images?: FaultReportEvidence[];
  ticket_number?: string | null;
  created_at: string;
  updated_at?: string;
}

export interface TicketActivity {
  id: string | number;
  ticket?: string | number;
  actor?: string | number;
  actor_name: string;
  actor_role?: UserRole;
  event_type?: string;
  action?: string;
  note?: string;
  from_status?: TicketStatus;
  to_status?: TicketStatus;
  metadata?: Record<string, any>;
  created_at: string;
}

export interface TicketNote {
  id: string | number;
  author_name: string;
  author_role?: UserRole;
  content: string;
  note_type?: 'work' | 'internal' | 'resolution';
  created_at: string;
}

export interface Ticket {
  id: string | number;
  ticket_number: string;
  title: string;
  description: string;
  fault_report?: string | number | any;
  fault_report_id?: string | number;
  original_report?: string;
  summary?: string;
  machine: string | number | any;
  machine_id?: string | number;
  machine_name?: string;
  machine_code?: string;
  machine_type?: string;
  machine_location?: string;
  machine_criticality?: MachineCriticality;
  component?: string;
  symptoms?: string[];
  production_impact?: string;
  category: MaintenanceCategory;
  priority: TicketPriority;
  status: TicketStatus;
  nlp_analysis?: NlpExtractionResult | null;
  supervisor_reviewed?: boolean;
  assigned_technician?: string | number | any;
  assigned_technician_id?: string | number | null;
  assigned_technician_name?: string | null;
  created_by?: string | number | any;
  created_by_name?: string;
  assigned_at?: string | null;
  started_at?: string | null;
  resolved_at?: string | null;
  closed_at?: string | null;
  resolution_note?: string;
  resolution_notes?: string;
  evidence_images?: FaultReportEvidence[];
  recommended_checklist?: string[];
  events?: TicketActivity[];
  timeline?: TicketActivity[];
  notes?: TicketNote[];
  created_at: string;
  updated_at: string;
}

export interface KnowledgeBaseEntry {
  id: string | number;
  title: string;
  category: MaintenanceCategory;
  machine_type?: string;
  component?: string;
  content?: string;
  summary?: string;
  checklist?: string[];
  diagnostic_steps?: string[];
  safety_checklist?: string[];
  is_active?: boolean;
  reference_code?: string;
  created_at?: string;
  updated_at?: string;
}

export interface PaginatedResponse<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

export interface DashboardSummary {
  total_tickets: number;
  open_tickets: number;
  assigned_tickets: number;
  in_progress_tickets: number;
  resolved_tickets: number;
  overdue_tickets: number;
  active_technicians_count: number;
  operational_machines_count: number;
  pending_reports_count: number;
  // UI helper mappings
  role?: UserRole;
  urgent_tickets_count?: number;
  priority_tickets?: Ticket[];
  recent_tickets?: Ticket[];
  awaiting_review_reports?: FaultReport[];
  technician_availability?: Technician[];
  recent_activity?: TicketActivity[];
  status_distribution?: Array<{ status: TicketStatus; count: number }>;
  category_distribution?: Array<{ category: MaintenanceCategory; count: number }>;
}

export interface AnalyticsOverview {
  time_window_days: number;
  total_tickets: number;
  tickets_by_status: Record<string, number>;
  tickets_by_category: Record<string, number>;
  tickets_by_priority: Record<string, number>;
  tickets_trend_daily: Array<{ date: string; count: number; resolved?: number }>;
  avg_resolution_time_hours: number;
  common_symptoms: Array<{ symptom?: string; name?: string; count: number }>;
  common_components: Array<{ component?: string; name?: string; count: number }>;
}

export interface NLPPerformanceData {
  total_analyses: number;
  successful_analyses: number;
  failed_analyses: number;
  success_rate_percent: number;
  avg_latency_ms: number;
  avg_confidence: number;
  gemini_enriched_count: number;
  gemini_utilization_percent: number;
  supervisor_review_rate_percent: number;
}

export interface ActivityLog {
  id: number;
  actor: number | null;
  actor_name: string;
  actor_role: UserRole | string;
  actor_email?: string | null;
  action: string;
  description: string;
  target_type?: string | null;
  target_id?: string | null;
  metadata?: Record<string, any>;
  created_at: string;
}

export interface ActivityLogParams {
  action?: string;
  actor_role?: string;
  search?: string;
  date_from?: string;
  date_to?: string;
  page?: number;
  page_size?: number;
}

export interface NotificationItem {
  id: number;
  actor?: number | null;
  actor_name: string;
  actor_role: string;
  title: string;
  message: string;
  category: 'ticket' | 'fault_report' | 'technician' | 'system' | string;
  link_url: string;
  is_read: boolean;
  created_at: string;
}

export interface NotificationListResponse {
  unread_count: number;
  results: NotificationItem[];
}

export interface OperationsReportBundle {
  organization_name: string;
  generated_at: string;
  time_window_days: number;
  summary: DashboardSummary;
  overview: AnalyticsOverview;
  tickets: Array<{
    ticket_number: string;
    title: string;
    machine: string;
    category: string;
    priority: string;
    status: string;
    assignee: string;
    created_at: string;
  }>;
  technicians: Array<{
    name: string;
    employee_code: string;
    availability: string;
    service_area: string;
    active_tickets: number;
    status_note: string;
  }>;
}

export interface TicketAuditReportBundle {
  organization_name: string;
  generated_at: string;
  generated_by: {
    name: string;
    role: string;
  };
  ticket: {
    id: number;
    ticket_number: string;
    title: string;
    description: string;
    category: string;
    priority: string;
    status: string;
    resolution_note: string;
    created_at: string | null;
    assigned_at: string | null;
    started_at: string | null;
    resolved_at: string | null;
    closed_at: string | null;
    created_by_name: string;
    created_by_role: string;
    assigned_technician_name: string | null;
    assigned_technician_code: string | null;
    assigned_technician_area: string | null;
    assigned_technician_skills: string[];
  };
  metrics: {
    response_time_hours: number | null;
    active_work_hours: number | null;
    total_turnaround_hours: number | null;
    event_count: number;
    activity_log_count: number;
  };
  machine: {
    id: number;
    name: string;
    machine_type: string;
    model_number: string;
    serial_number: string;
    location: string;
    criticality: string;
    status: string;
  } | null;
  fault_report: {
    id: number;
    raw_text: string;
    normalized_text: string;
    extraction_confidence: number;
    supervisor_notes: string;
    reported_by_name: string;
    created_at: string | null;
    evidence_images: Array<{
      id: number;
      original_filename: string;
      uploaded_at: string | null;
    }>;
    recommended_checklist: string[];
  } | null;
  events: Array<{
    id: number;
    timestamp: string | null;
    actor_name: string;
    actor_role: string;
    event_type: string;
    event_type_label: string;
    from_status: string | null;
    to_status: string | null;
    note: string;
    metadata?: Record<string, any>;
  }>;
  activity_logs: Array<{
    id: number;
    timestamp: string | null;
    actor_name: string;
    actor_role: string;
    action: string;
    description: string;
    target_type: string | null;
    target_id: string | null;
    metadata?: Record<string, any>;
  }>;
}
