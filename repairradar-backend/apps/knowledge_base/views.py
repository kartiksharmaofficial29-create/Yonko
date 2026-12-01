from rest_framework import viewsets, filters
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework.permissions import IsAuthenticated
from apps.common.permissions import IsSupervisorOrAdmin
from .models import KnowledgeBaseItem
from .serializers import KnowledgeBaseItemSerializer

class KnowledgeBaseViewSet(viewsets.ModelViewSet):
    """
    Knowledge Base API strictly scoped to the authenticated user's company.
    - All authenticated company users (including Technicians) can read standard checklists and guidelines.
    - Only Supervisors and Admins can create or modify knowledge items.
    """
    serializer_class = KnowledgeBaseItemSerializer
    filter_backends = (DjangoFilterBackend, filters.SearchFilter, filters.OrderingFilter)
    filterset_fields = ('category', 'is_active')
    search_fields = ('title', 'content')
    ordering_fields = ('title', 'category', 'created_at')

    def get_queryset(self):
        user = self.request.user
        if not user or not user.is_authenticated or not getattr(user, 'organization_id', None):
            return KnowledgeBaseItem.objects.none()
        return (
            KnowledgeBaseItem.objects.filter(organization_id=user.organization_id, is_active=True)
            .order_by('category', 'title')
        )

    def get_permissions(self):
        if self.action in ['list', 'retrieve']:
            return [IsAuthenticated()]
        return [IsSupervisorOrAdmin()]
