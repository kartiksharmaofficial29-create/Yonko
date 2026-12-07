from .rls import clear_postgres_tenant_context

API_DEFAULT_CSP = "default-src 'none'; frame-ancestors 'none'; base-uri 'none'"
DOCS_CSP = (
    "default-src 'self'; script-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net; "
    "style-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net; img-src 'self' data: https:; "
    "frame-ancestors 'none'; base-uri 'self'"
)


class SecurityHeadersAndTenantRLSMiddleware:
    """
    1. Resets PostgreSQL `app.organization_id` at request start & teardown so pooled
       connections never carry a prior tenant's context.
    2. Applies baseline defensive HTTP headers (CSP, Referrer-Policy, Permissions-Policy,
       X-Content-Type-Options) on backend HTTP responses even without a front proxy.
    """

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        clear_postgres_tenant_context()
        try:
            response = self.get_response(request)
        finally:
            clear_postgres_tenant_context()

        path = request.path or ''
        is_docs = path.startswith('/api/docs') or path.startswith('/api/redoc')
        response.setdefault(
            'Content-Security-Policy',
            DOCS_CSP if is_docs else API_DEFAULT_CSP,
        )
        response.setdefault('Referrer-Policy', 'strict-origin-when-cross-origin')
        response.setdefault('Permissions-Policy', 'camera=(), microphone=(), geolocation=()')
        response.setdefault('X-Content-Type-Options', 'nosniff')
        return response
