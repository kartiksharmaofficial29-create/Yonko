from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import TechnicianViewSet, SkillViewSet

app_name = 'technicians'

router = DefaultRouter()
router.register('skills', SkillViewSet, basename='skill')
router.register('', TechnicianViewSet, basename='technician')

urlpatterns = [
    path('', include(router.urls)),
]
