import type {
  MaintenanceCategory,
  MachineCriticality,
  MachineStatus,
  Organization,
  TicketPriority,
  TicketStatus,
  User,
} from '@/types';

export interface ApiErrorPayload {
  detail?: string;
  message?: string;
  code?: string;
  success?: boolean;
  errors?: Record<string, string[] | string>;
  non_field_errors?: string[];
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  full_name: string;
  email: string;
  password: string;
  password_confirm?: string;
  confirm_password?: string;
  organization_name?: string;
  phone_number?: string;
  terms_accepted?: boolean;
}

export interface CompanyRegisterRequest {
  name: string;
  industry?: string;
  location?: string;
  contact_email?: string;
}

export interface CompanyRegisterResponse {
  organization: Organization;
  company_id?: string;
  onboarding_token: string;
  message?: string;
}

export interface AdminSignupRequest {
  onboarding_token: string;
  full_name: string;
  email: string;
  phone_number?: string;
  password: string;
  password_confirm: string;
}

export interface AdminCreateStaffRequest {
  full_name: string;
  email: string;
  phone_number?: string;
  role: 'supervisor' | 'technician';
  password: string;
  password_confirm: string;
}

export interface OrganizationUpdateRequest {
  name?: string;
  industry?: string;
  location?: string;
  contact_email?: string;
}

export interface LoginResponse {
  access: string;
  refresh?: string;
  user: User;
  tokens?: {
    access: string;
    refresh: string;
  };
}

export interface RefreshTokenResponse {
  access: string;
  refresh?: string;
}

export interface GoogleAuthRequest {
  credential?: string;
  id_token?: string;
  code?: string;
  redirect_uri?: string;
  mode?: 'login' | 'signup';
  onboarding_token?: string;
}

export interface GoogleAuthResponse {
  requires_name_completion: boolean;
  google_signup_token?: string;
  email?: string;
  organization?: Organization;
  access?: string;
  refresh?: string;
  user?: User;
}

export interface GoogleCompleteProfileRequest {
  google_signup_token: string;
  full_name: string;
  phone_number?: string;
}

export interface ChangePasswordRequest {
  old_password?: string;
  current_password?: string;
  new_password: string;
  new_password_confirm?: string;
  confirm_password?: string;
}

export interface ForgotPasswordRequest {
  email: string;
}

export interface ResetPasswordRequest {
  uid?: string;
  token: string;
  new_password: string;
  new_password_confirm?: string;
  confirm_password?: string;
}

export interface AnalyzeFaultReportRequest {
  machine_id?: string | number;
  description?: string;
  force_gemini?: boolean;
}

export interface ReviewFaultReportRequest {
  machine?: number;
  final_category?: MaintenanceCategory;
  final_priority?: TicketPriority;
  supervisor_notes?: string;
}

export interface TicketListParams {
  search?: string;
  status?: TicketStatus | 'all';
  category?: MaintenanceCategory | 'all';
  priority?: TicketPriority | 'all';
  machine?: string | number | 'all';
  assigned_technician?: string | number | 'all';
  technician_id?: string | number | 'all';
  date_from?: string;
  date_to?: string;
  ordering?: string;
  page?: number;
  page_size?: number;
}

export interface AssignTicketRequest {
  technician_id: string | number;
  note?: string;
}

export interface TransitionTicketRequest {
  status: TicketStatus;
  note?: string;
  resolution_note?: string;
  resolution_notes?: string;
}

export interface AddTicketNoteRequest {
  note: string;
  content?: string;
  note_type?: 'work' | 'internal' | 'resolution';
}

export interface MachinePayload {
  name: string;
  machine_type?: string;
  type?: string;
  model_number?: string;
  serial_number?: string;
  location?: string;
  department?: string;
  manufacturer?: string;
  criticality: MachineCriticality;
  status?: MachineStatus;
  notes?: string;
  description?: string;
  code?: string;
}

export interface TechnicianPayload {
  email: string;
  full_name: string;
  password?: string;
  phone_number?: string;
  employee_code?: string;
  skill_ids?: number[];
  skills?: string[];
  expertise_description?: string;
  machine_expertise?: string[];
  service_area?: string;
  years_of_experience?: number;
  availability?: 'available' | 'on_job' | 'leave' | 'inactive';
}

export interface KnowledgeBasePayload {
  title: string;
  category: MaintenanceCategory;
  machine_type?: string;
  content: string;
  summary?: string;
  diagnostic_steps?: string[];
  safety_checklist?: string[];
  reference_code?: string;
  is_active?: boolean;
}

export interface AnalyticsParams {
  days?: number;
  format?: 'json' | 'csv';
}
