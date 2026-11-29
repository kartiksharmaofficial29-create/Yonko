from rest_framework.permissions import BasePermission, SAFE_METHODS

class IsSupervisor(BasePermission):
    """Allows access only to authenticated Supervisor users."""
    def has_permission(self, request, view):
        return bool(request.user and request.user.is_authenticated and request.user.role == 'supervisor')


class IsTechnician(BasePermission):
    """Allows access only to authenticated Technician users."""
    def has_permission(self, request, view):
        return bool(request.user and request.user.is_authenticated and request.user.role == 'technician')


class IsAdmin(BasePermission):
    """Allows access only to authenticated Admin or Staff/Superuser users."""
    def has_permission(self, request, view):
        return bool(request.user and request.user.is_authenticated and (request.user.role == 'admin' or request.user.is_staff or request.user.is_superuser))


class IsSupervisorOrAdmin(BasePermission):
    """Allows access to Supervisors and Admins."""
    def has_permission(self, request, view):
        return bool(
            request.user and request.user.is_authenticated and 
            (request.user.role in ('supervisor', 'admin') or request.user.is_staff or request.user.is_superuser)
        )


class IsAdminOrReadOnly(BasePermission):
    """Allows read access to any authenticated user, write access to Admin only."""
    def has_permission(self, request, view):
        if not (request.user and request.user.is_authenticated):
            return False
        if request.method in SAFE_METHODS:
            return True
        return bool(request.user.role == 'admin' or request.user.is_staff or request.user.is_superuser)


class IsAssignedTechnicianOrSupervisorOrAdmin(BasePermission):
    """
    Object-level permission check:
    - Admins and Supervisors can access all tickets within the organization.
    - Technicians can access ONLY tickets assigned directly to their TechnicianProfile.
    """
    def has_permission(self, request, view):
        return bool(request.user and request.user.is_authenticated)

    def has_object_permission(self, request, view, obj):
        user = request.user
        if user.role == 'admin' or user.is_staff or user.is_superuser or user.role == 'supervisor':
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
