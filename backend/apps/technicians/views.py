from django.db.models import Q
from django.utils import timezone
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework import filters, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response
from apps.common.permissions import IsAdmin, IsSupervisorOrAdmin, IsTechnician
from .models import AvailabilityStatus, Skill, TechnicianProfile
from .serializers import (
    CreateTechnicianSerializer,
    SkillSerializer,
    TechnicianProfileSerializer,
    TechnicianSelfAvailabilitySerializer,
    TechnicianSkillsUpdateSerializer,
)


def _record_availability_change(profile, actor, previous_status: str, new_status: str, status_note: str = ''):
    """Logs technician availability status changes to the organization's immutable ActivityLog."""
    try:
        from apps.analytics.services import AnalyticsService, NotificationService

        label_map = dict(AvailabilityStatus.choices)
        prev_label = label_map.get(previous_status, previous_status)
        new_label = label_map.get(new_status, new_status)
        is_self = actor and getattr(actor, 'id', None) == profile.user_id

        if is_self:
            desc = (
                f"Technician {profile.user.full_name} updated availability status "
                f"from {prev_label} to {new_label}."
            )
        else:
            actor_label = getattr(actor, 'full_name', None) or 'Admin'
            desc = (
                f"{actor_label} updated technician {profile.user.full_name}'s availability status "
                f"from {prev_label} to {new_label}."
            )
        if status_note:
            desc += f" Reason: {status_note}"

        AnalyticsService.record_activity(
            organization=profile.user.organization,
            actor=actor,
            action='technician_status_changed',
            description=desc,
            target_type='technician',
            target_id=str(profile.id),
            metadata={
                'technician_id': profile.id,
                'technician_name': profile.user.full_name,
                'employee_code': profile.employee_code,
                'previous_availability': previous_status,
                'new_availability': new_status,
                'status_note': status_note,
            },
        )
        NotificationService.notify_technician_availability(
            profile=profile,
            actor=actor,
            previous_status=previous_status,
            new_status=new_status,
            status_note=status_note,
        )
    except Exception:
        pass


class TechnicianViewSet(viewsets.ModelViewSet):
    """
    Technician Management API strictly scoped to the authenticated user's company.
    - List/Retrieve: Supervisors and Admins in same company
    - Self availability (me/availability): Authenticated Technicians in Field App
    - Create/Update/Delete: Company Admins only (Technicians cannot self-register)
    """
    serializer_class = TechnicianProfileSerializer
    filter_backends = (DjangoFilterBackend, filters.SearchFilter, filters.OrderingFilter)
    filterset_fields = ('availability',)
    search_fields = ('user__full_name', 'user__email', 'employee_code', 'service_area', 'expertise_description')
    ordering_fields = ('user__full_name', 'availability', 'years_of_experience', 'updated_at')
    ordering = ('user__full_name',)

    def get_queryset(self):
        user = self.request.user
        if not user or not user.is_authenticated or not getattr(user, 'organization_id', None):
            return TechnicianProfile.objects.none()
        return (
            TechnicianProfile.objects.filter(user__organization_id=user.organization_id)
            .select_related('user', 'user__organization')
            .prefetch_related('skills')
            .order_by('user__full_name')
        )

    def get_permissions(self):
        if self.action == 'my_availability':
            return [IsTechnician()]
        if self.action in ['create', 'update', 'partial_update', 'destroy']:
            return [IsAdmin()]
        return [IsSupervisorOrAdmin()]

    def create(self, request, *args, **kwargs):
        serializer = CreateTechnicianSerializer(data=request.data, context={'request': request})
        serializer.is_valid(raise_exception=True)
        profile = serializer.save()
        return Response({
            'success': True,
            'message': 'Technician provisioned successfully.',
            'data': TechnicianProfileSerializer(profile, context={'request': request}).data
        }, status=status.HTTP_201_CREATED)

    @action(
        detail=True,
        methods=['patch'],
        url_path='skills',
        permission_classes=[IsSupervisorOrAdmin],
    )
    def update_skills(self, request, pk=None):
        """Allows Admins and Supervisors to update technician skill specializations within their company."""
        profile = self.get_object()
        serializer = TechnicianSkillsUpdateSerializer(data=request.data, context={'request': request})
        serializer.is_valid(raise_exception=True)

        skills = serializer.validated_data['skill_ids']
        profile.skills.set(skills)
        if 'expertise_description' in serializer.validated_data:
            profile.expertise_description = serializer.validated_data['expertise_description']
            profile.save(update_fields=['expertise_description', 'updated_at'])

        try:
            from apps.analytics.services import AnalyticsService
            AnalyticsService.record_activity(
                organization=profile.user.organization,
                actor=request.user,
                action='technician_skills_updated',
                description=f"{request.user.full_name} updated certified skills for {profile.user.full_name}.",
                target_type='technician',
                target_id=str(profile.id),
                metadata={'skills': [s.name for s in skills]},
            )
        except Exception:
            pass

        return Response({
            'success': True,
            'message': f'Skills updated for {profile.user.full_name}.',
            'data': TechnicianProfileSerializer(profile, context={'request': request}).data,
        }, status=status.HTTP_200_OK)

    def perform_update(self, serializer):
        instance = serializer.instance
        previous_status = instance.availability
        previous_note = instance.status_note or ''
        next_status = serializer.validated_data.get('availability', previous_status)
        next_note = serializer.validated_data.get('status_note', previous_note)

        if next_status != previous_status or next_note != previous_note:
            profile = serializer.save(status_updated_at=timezone.now())
            _record_availability_change(
                profile=profile,
                actor=self.request.user,
                previous_status=previous_status,
                new_status=profile.availability,
                status_note=profile.status_note or '',
            )
        else:
            serializer.save()

    @action(
        detail=False,
        methods=['get', 'patch'],
        url_path='me/availability',
        permission_classes=[IsTechnician],
    )
    def my_availability(self, request):
        profile, _ = TechnicianProfile.objects.select_related(
            'user', 'user__organization'
        ).get_or_create(
            user=request.user,
            defaults={
                'employee_code': f"TECH-{request.user.id:04d}",
                'availability': AvailabilityStatus.AVAILABLE,
                'service_area': 'Plant Floor',
            },
        )

        if request.method == 'GET':
            return Response({
                'success': True,
                'data': {
                    'technician_id': profile.id,
                    'name': profile.user.full_name,
                    'employee_code': profile.employee_code,
                    'availability': profile.availability,
                    'status_note': profile.status_note,
                    'status_updated_at': profile.status_updated_at,
                    'active_tickets_count': profile.active_tickets_count,
                },
            }, status=status.HTTP_200_OK)

        serializer = TechnicianSelfAvailabilitySerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        previous_status = profile.availability
        previous_note = profile.status_note or ''
        new_status = serializer.validated_data['availability']
        has_note_field = 'status_note' in request.data
        new_note = (
            serializer.validated_data.get('status_note', '').strip()
            if has_note_field
            else ('' if new_status == AvailabilityStatus.AVAILABLE else previous_note)
        )

        profile.availability = new_status
        profile.status_note = new_note
        profile.status_updated_at = timezone.now()
        profile.save(update_fields=['availability', 'status_note', 'status_updated_at', 'updated_at'])

        if new_status != previous_status or new_note != previous_note:
            _record_availability_change(
                profile=profile,
                actor=request.user,
                previous_status=previous_status,
                new_status=new_status,
                status_note=new_note,
            )

        label = dict(AvailabilityStatus.choices).get(new_status, new_status)
        return Response({
            'success': True,
            'message': f'Availability status updated to {label}.',
            'data': {
                'technician_id': profile.id,
                'name': profile.user.full_name,
                'employee_code': profile.employee_code,
                'availability': profile.availability,
                'status_note': profile.status_note,
                'status_updated_at': profile.status_updated_at,
                'active_tickets_count': profile.active_tickets_count,
            },
        }, status=status.HTTP_200_OK)

    @action(detail=True, methods=['get'], url_path='workload')
    def workload(self, request, pk=None):
        profile = self.get_object()
        active_tickets = profile.assigned_tickets.filter(
            status__in=['assigned', 'in_progress', 'on_hold']
        ).values('id', 'ticket_number', 'title', 'status', 'priority', 'created_at')

        return Response({
            'success': True,
            'data': {
                'technician_id': profile.id,
                'name': profile.user.full_name,
                'availability': profile.availability,
                'active_tickets_count': len(active_tickets),
                'active_tickets': list(active_tickets),
            }
        }, status=status.HTTP_200_OK)


class SkillViewSet(viewsets.ModelViewSet):
    """
    Company-aware Skill Directory:
    - Read: Global built-in skills (organization=NULL) + the authenticated company's custom manual skills.
    - Create: Admins & Supervisors can add custom manual skills scoped to their own organization.
    - Update/Delete: Allowed ONLY on custom skills owned by the user's organization (shared global skills and other orgs are strictly protected).
    """
    serializer_class = SkillSerializer
    permission_classes = (IsSupervisorOrAdmin,)
    pagination_class = None

    def get_queryset(self):
        user = self.request.user
        if not user or not user.is_authenticated or not getattr(user, 'organization_id', None):
            return Skill.objects.none()
        return Skill.objects.filter(
            Q(organization_id=user.organization_id) | Q(organization__isnull=True)
        ).order_by('name')

    def perform_create(self, serializer):
        serializer.save(organization=self.request.user.organization)

    def perform_update(self, serializer):
        instance = self.get_object()
        if instance.organization_id != self.request.user.organization_id:
            raise PermissionDenied("Shared system skills and skills from other organizations cannot be modified.")
        serializer.save()

    def perform_destroy(self, instance):
        if instance.organization_id != self.request.user.organization_id:
            raise PermissionDenied("Shared system skills and skills from other organizations cannot be deleted.")
        instance.delete()
