"""
RepairRadar URL Configuration
"""
from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.urls import include, path, re_path
from drf_spectacular.views import (
    SpectacularAPIView,
    SpectacularRedocView,
    SpectacularSwaggerView,
)
from apps.common.views import health_check, protected_media_serve

urlpatterns = [
    path('', health_check, name='root-health-check'),
    path('health/', health_check, name='health-check'),
    path('admin/', admin.site.urls),

    # API v1 Versioned Endpoints
    path('api/v1/auth/', include('apps.accounts.urls', namespace='accounts')),
    path('api/v1/organizations/', include('apps.organizations.urls', namespace='organizations')),
    path('api/v1/machines/', include('apps.machines.urls', namespace='machines')),
    path('api/v1/technicians/', include('apps.technicians.urls', namespace='technicians')),
    path('api/v1/fault-reports/', include('apps.reports.urls', namespace='reports')),
    path('api/v1/tickets/', include('apps.tickets.urls', namespace='tickets')),
    path('api/v1/knowledge-base/', include('apps.knowledge_base.urls', namespace='knowledge_base')),
    path('api/v1/dashboard/', include('apps.analytics.urls_dashboard', namespace='dashboard')),
    path('api/v1/analytics/', include('apps.analytics.urls', namespace='analytics')),
]

if settings.DEBUG or getattr(settings, 'ENABLE_API_DOCS', False):
    urlpatterns += [
        path('api/schema/', SpectacularAPIView.as_view(), name='schema'),
        path('api/docs/', SpectacularSwaggerView.as_view(url_name='schema'), name='swagger-ui'),
        path('api/redoc/', SpectacularRedocView.as_view(url_name='schema'), name='redoc'),
    ]

if settings.DEBUG:
    urlpatterns += [
        re_path(r'^media/(?P<path>.*)$', protected_media_serve, name='protected_media'),
    ]
    urlpatterns += static(settings.STATIC_URL, document_root=settings.STATIC_ROOT)
