from django.urls import path
from .views import ActiveOrganizationView

app_name = 'organizations'

urlpatterns = [
    path('active/', ActiveOrganizationView.as_view(), name='active_organization'),
]
