export const API_ENDPOINTS = {
  auth: {
    register: '/api/v1/auth/register/',
    login: '/api/v1/auth/login/',
    googleLogin: '/api/v1/auth/google/',
    logout: '/api/v1/auth/logout/',
    refresh: '/api/v1/auth/token/refresh/',
    me: '/api/v1/auth/me/',
    changePassword: '/api/v1/auth/password/change/',
    forgotPassword: '/api/v1/auth/password/reset/',
    resetPassword: '/api/v1/auth/password/reset/confirm/',
  },
  machines: {
    list: '/api/v1/machines/',
    detail: (id: string | number) => `/api/v1/machines/${id}/`,
  },
  technicians: {
    list: '/api/v1/technicians/',
    detail: (id: string | number) => `/api/v1/technicians/${id}/`,
    workload: (id: string | number) => `/api/v1/technicians/${id}/workload/`,
    skills: '/api/v1/technicians/skills/',
  },
  faultReports: {
    list: '/api/v1/fault-reports/',
    detail: (id: string | number) => `/api/v1/fault-reports/${id}/`,
    analyze: (id: string | number) => `/api/v1/fault-reports/${id}/analyze/`,
    convertToTicket: (id: string | number) => `/api/v1/fault-reports/${id}/convert-to-ticket/`,
  },
  tickets: {
    list: '/api/v1/tickets/',
    detail: (id: string | number) => `/api/v1/tickets/${id}/`,
    assign: (id: string | number) => `/api/v1/tickets/${id}/assign/`,
    reassign: (id: string | number) => `/api/v1/tickets/${id}/reassign/`,
    status: (id: string | number) => `/api/v1/tickets/${id}/status/`,
    close: (id: string | number) => `/api/v1/tickets/${id}/close/`,
    notes: (id: string | number) => `/api/v1/tickets/${id}/notes/`,
    events: (id: string | number) => `/api/v1/tickets/${id}/events/`,
    similar: (id: string | number) => `/api/v1/tickets/${id}/similar/`,
    matches: (id: string | number) => `/api/v1/tickets/${id}/technician-matches/`,
  },
  knowledgeBase: {
    list: '/api/v1/knowledge-base/',
    detail: (id: string | number) => `/api/v1/knowledge-base/${id}/`,
  },
  dashboard: {
    summary: '/api/v1/dashboard/summary/',
  },
  analytics: {
    overview: '/api/v1/analytics/overview/',
    nlpPerformance: '/api/v1/analytics/nlp-performance/',
    export: '/api/v1/analytics/export/',
    supervisorActivity: '/api/v1/analytics/supervisor-activity/',
  },
} as const;
