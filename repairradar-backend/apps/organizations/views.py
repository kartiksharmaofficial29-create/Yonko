from rest_framework import status
from rest_framework.views import APIView
from rest_framework.response import Response
from apps.common.permissions import IsAdminOrReadOnly
from apps.common.utils import get_active_organization
from .serializers import OrganizationSerializer

class ActiveOrganizationView(APIView):
    """
    Returns or updates the singleton Organization details.
    """
    permission_classes = (IsAdminOrReadOnly,)

    def get(self, request, *args, **kwargs):
        org = get_active_organization()
        serializer = OrganizationSerializer(org)
        return Response({'success': True, 'data': serializer.data}, status=status.HTTP_200_OK)

    def patch(self, request, *args, **kwargs):
        org = get_active_organization()
        serializer = OrganizationSerializer(org, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response({'success': True, 'message': 'Organization updated.', 'data': serializer.data}, status=status.HTTP_200_OK)
