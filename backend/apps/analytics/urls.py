from django.urls import path
from .views import (
    AnalyticsOverviewView,
    NLPPerformanceView,
    AnalyticsExportView,
    SupervisorActivityView,
    SupervisorActivityExportView,
    NotificationListView,
    NotificationMarkReadView,
)

app_name = 'analytics'

urlpatterns = [
    path('overview/', AnalyticsOverviewView.as_view(), name='overview'),
    path('nlp-performance/', NLPPerformanceView.as_view(), name='nlp_performance'),
    path('export/', AnalyticsExportView.as_view(), name='export'),
    path('supervisor-activity/', SupervisorActivityView.as_view(), name='supervisor_activity'),
    path('supervisor-activity/export/', SupervisorActivityExportView.as_view(), name='supervisor_activity_export'),
    path('notifications/', NotificationListView.as_view(), name='notifications'),
    path('notifications/read/', NotificationMarkReadView.as_view(), name='notifications_read'),
]
