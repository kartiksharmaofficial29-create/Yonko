from django.urls import path
from .views import (
    AnalyticsOverviewView,
    NLPPerformanceView,
    AnalyticsExportView,
    SupervisorActivityView,
)

app_name = 'analytics'

urlpatterns = [
    path('overview/', AnalyticsOverviewView.as_view(), name='overview'),
    path('nlp-performance/', NLPPerformanceView.as_view(), name='nlp_performance'),
    path('export/', AnalyticsExportView.as_view(), name='export'),
    path('supervisor-activity/', SupervisorActivityView.as_view(), name='supervisor_activity'),
]
