from rest_framework.routers import DefaultRouter
from .views import KnowledgeBaseViewSet

app_name = 'knowledge_base'

router = DefaultRouter()
router.register('', KnowledgeBaseViewSet, basename='knowledge-base')

urlpatterns = router.urls
