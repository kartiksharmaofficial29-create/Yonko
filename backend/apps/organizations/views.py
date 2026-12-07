from rest_framework import status
from rest_framework.views import APIView
from rest_framework.response import Response
from apps.common.permissions import IsAdminOrReadOnly
from .serializers import OrganizationSerializer


class ActiveOrganizationView(APIView):
    """
    Returns or updates the authenticated user's company Organization details.
    """
    permission_classes = (IsAdminOrReadOnly,)

    def get(self, request, *args, **kwargs):
        org = getattr(request.user, 'organization', None)
        if not org:
            return Response(
                {'success': False, 'message': 'No company workspace associated with this account.'},
                status=status.HTTP_404_NOT_FOUND,
            )
        serializer = OrganizationSerializer(org)
        return Response({'success': True, 'data': serializer.data}, status=status.HTTP_200_OK)

    def patch(self, request, *args, **kwargs):
        org = getattr(request.user, 'organization', None)
        if not org:
            return Response(
                {'success': False, 'message': 'No company workspace associated with this account.'},
                status=status.HTTP_404_NOT_FOUND,
            )
        serializer = OrganizationSerializer(org, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(
            {'success': True, 'message': 'Company workspace updated.', 'data': serializer.data},
            status=status.HTTP_200_OK,
        )
