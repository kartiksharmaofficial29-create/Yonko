from rest_framework.permissions import BasePermission, SAFE_METHODS


def _has_org(user) -> bool:
    return bool(user and user.is_authenticated and getattr(user, 'organization_id', None))


def _same_org(user, obj) -> bool:
    user_org_id = getattr(user, 'organization_id', None)
    if not user_org_id:
        return False
    if hasattr(obj, 'organization_id'):
        return obj.organization_id == user_org_id
    if hasattr(obj, 'user') and hasattr(obj.user, 'organization_id'):
        return obj.user.organization_id == user_org_id
    return False


class IsSupervisor(BasePermission):
    """Allows access only to authenticated Supervisor users within a company."""
    def has_permission(self, request, view):
        return bool(_has_org(request.user) and request.user.role == 'supervisor')


class IsTechnician(BasePermission):
    """Allows access only to authenticated Technician users within a company."""
    def has_permission(self, request, view):
        return bool(_has_org(request.user) and request.user.role == 'technician')


class IsAdmin(BasePermission):
    """Allows access only to authenticated Company Admin users."""
    def has_permission(self, request, view):
        return bool(_has_org(request.user) and request.user.role == 'admin')


class IsSupervisorOrAdmin(BasePermission):
    """Allows access to Supervisors and Company Admins within their company."""
    def has_permission(self, request, view):
        return bool(
            _has_org(request.user) and
            request.user.role in ('supervisor', 'admin')
        )


class IsAdminOrReadOnly(BasePermission):
    """Allows read access to any authenticated company user, write access to Company Admin only."""
    def has_permission(self, request, view):
        if not _has_org(request.user):
            return False
        if request.method in SAFE_METHODS:
            return True
        return request.user.role == 'admin'


class IsAssignedTechnicianOrSupervisorOrAdmin(BasePermission):
    """
    Object-level permission check with strict tenant isolation:
    - Admins and Supervisors can access all tickets within their own company.
    - Technicians can access ONLY tickets within their company assigned directly to their TechnicianProfile.
    """
    def has_permission(self, request, view):
        return _has_org(request.user)

    def has_object_permission(self, request, view, obj):
        user = request.user
        if not _same_org(user, obj):
            return False

        if user.role in ('admin', 'supervisor'):
            return True

        if user.role == 'technician':
            # Check if obj is a Ticket
            if hasattr(obj, 'assigned_technician'):
                return bool(obj.assigned_technician and obj.assigned_technician.user_id == user.id)
            # Check if obj is a FaultReport
            if hasattr(obj, 'ticket') and obj.ticket:
                return bool(obj.ticket.assigned_technician and obj.ticket.assigned_technician.user_id == user.id)
            # Check if obj is a TechnicianProfile
            if hasattr(obj, 'user_id'):
                return obj.user_id == user.id

        return False
