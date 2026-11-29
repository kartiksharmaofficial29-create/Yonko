from rest_framework.routers import DefaultRouter
from .views import FaultReportViewSet

app_name = 'reports'

router = DefaultRouter()
router.register('', FaultReportViewSet, basename='fault-report')

urlpatterns = router.urls
