from django.contrib.auth import get_user_model
from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.views import TokenRefreshView
from drf_spectacular.utils import extend_schema, OpenApiResponse

from .serializers import (
    RegisterSupervisorSerializer,
    LoginSerializer,
    UserProfileSerializer,
    UserProfileUpdateSerializer,
    ChangePasswordSerializer,
    PasswordResetRequestSerializer,
    PasswordResetConfirmSerializer,
    GoogleAuthSerializer,
    AdminCreateUserSerializer,
)
from .services import send_password_reset_email, reset_password

User = get_user_model()

class RegisterView(APIView):
    permission_classes = (AllowAny,)

    @extend_schema(
        summary="Public registration for Supervisors",
        description="Creates a new Supervisor account. Always creates a Supervisor role regardless of input payload.",
        request=RegisterSupervisorSerializer,
        responses={201: UserProfileSerializer}
    )
    def post(self, request, *args, **kwargs):
        serializer = RegisterSupervisorSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        
        # Issue JWT tokens upon successful registration
        refresh = RefreshToken.for_user(user)
        user_data = UserProfileSerializer(user).data

        try:
            from apps.analytics.services import AnalyticsService
            AnalyticsService.record_activity(
                organization=user.organization,
                actor=user,
                action='supervisor_registered',
                description=f"New supervisor account registered: {user.email} ({user.full_name}).",
                target_type='user',
                target_id=str(user.id),
                metadata={'email': user.email, 'full_name': user.full_name}
            )
        except Exception:
            pass

        return Response({
            'success': True,
            'message': 'Supervisor account created successfully.',
            'user': user_data,
            'tokens': {
                'refresh': str(refresh),
                'access': str(refresh.access_token),
            }
        }, status=status.HTTP_201_CREATED)


class LoginView(APIView):
    permission_classes = (AllowAny,)

    @extend_schema(
        summary="User Login",
        description="Authenticates with email and password, returning JWT access and refresh tokens.",
        request=LoginSerializer,
        responses={200: OpenApiResponse(description="Login successful")}
    )
    def post(self, request, *args, **kwargs):
        serializer = LoginSerializer(data=request.data, context={'request': request})
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        user = data['user']
        user_data = UserProfileSerializer(user).data
        return Response({
            'success': True,
            'message': 'Authentication successful.',
            'user': user_data,
            'tokens': data['tokens'],
        }, status=status.HTTP_200_OK)


class LogoutView(APIView):
    permission_classes = (IsAuthenticated,)

    @extend_schema(
        summary="User Logout",
        description="Blacklists the provided refresh token.",
        responses={200: OpenApiResponse(description="Successfully logged out")}
    )
    def post(self, request, *args, **kwargs):
        refresh_token = request.data.get('refresh')
        if refresh_token:
            try:
                token = RefreshToken(refresh_token)
                token.blacklist()
            except Exception:
                pass
        return Response({
            'success': True,
            'message': 'Successfully logged out.'
        }, status=status.HTTP_200_OK)


class UserProfileView(APIView):
    permission_classes = (IsAuthenticated,)

    @extend_schema(
        summary="Get Current User Profile",
        responses={200: UserProfileSerializer}
    )
    def get(self, request, *args, **kwargs):
        serializer = UserProfileSerializer(request.user)
        return Response({
            'success': True,
            'data': serializer.data
        }, status=status.HTTP_200_OK)

    @extend_schema(
        summary="Update Current User Profile",
        request=UserProfileUpdateSerializer,
        responses={200: UserProfileSerializer}
    )
    def patch(self, request, *args, **kwargs):
        serializer = UserProfileUpdateSerializer(request.user, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response({
            'success': True,
            'message': 'Profile updated successfully.',
            'data': UserProfileSerializer(request.user).data
        }, status=status.HTTP_200_OK)


class ChangePasswordView(APIView):
    permission_classes = (IsAuthenticated,)

    @extend_schema(
        summary="Change Password",
        request=ChangePasswordSerializer,
        responses={200: OpenApiResponse(description="Password changed successfully")}
    )
    def post(self, request, *args, **kwargs):
        serializer = ChangePasswordSerializer(data=request.data, context={'request': request})
        serializer.is_valid(raise_exception=True)
        user = request.user
        user.set_password(serializer.validated_data['new_password'])
        user.save()
        return Response({
            'success': True,
            'message': 'Password has been updated successfully.'
        }, status=status.HTTP_200_OK)


class PasswordResetRequestView(APIView):
    permission_classes = (AllowAny,)

    @extend_schema(
        summary="Request Password Reset",
        request=PasswordResetRequestSerializer,
        responses={200: OpenApiResponse(description="Reset email sent if email exists")}
    )
    def post(self, request, *args, **kwargs):
        serializer = PasswordResetRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        email = serializer.validated_data['email']
        send_password_reset_email(email)
        # Always return 200 without revealing if email exists
        return Response({
            'success': True,
            'message': 'If an account exists with this email, password reset instructions have been sent.'
        }, status=status.HTTP_200_OK)


class PasswordResetConfirmView(APIView):
    permission_classes = (AllowAny,)

    @extend_schema(
        summary="Confirm Password Reset",
        request=PasswordResetConfirmSerializer,
        responses={200: OpenApiResponse(description="Password reset successfully")}
    )
    def post(self, request, *args, **kwargs):
        serializer = PasswordResetConfirmSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        success = reset_password(
            serializer.validated_data['uid'],
            serializer.validated_data['token'],
            serializer.validated_data['new_password']
        )
        if not success:
            return Response({
                'success': False,
                'message': 'Password reset token is invalid or has expired.'
            }, status=status.HTTP_400_BAD_REQUEST)
        return Response({
            'success': True,
            'message': 'Password has been reset successfully. You may now log in.'
        }, status=status.HTTP_200_OK)


class GoogleAuthView(APIView):
    permission_classes = (AllowAny,)

    @extend_schema(
        summary="Google OAuth 2.0 Sign In (Optional Extension)",
        request=GoogleAuthSerializer,
        responses={200: OpenApiResponse(description="Google authentication successful")}
    )
    def post(self, request, *args, **kwargs):
        serializer = GoogleAuthSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        # Extension hook for Google Auth: verified ID token -> User linked -> SimpleJWT issued
        return Response({
            'success': False,
            'message': 'Google authentication backend is configured as an extension point. Please use standard email/password authentication.'
        }, status=status.HTTP_501_NOT_IMPLEMENTED)


class AdminUserManagementView(APIView):
    """
    Admin-only endpoint for provisioning new Admin or Supervisor accounts,
    and listing all users in the organization.
    """
    permission_classes = (IsAuthenticated,)

    def get_permissions(self):
        from apps.common.permissions import IsAdmin
        return [IsAdmin()]

    def get(self, request, *args, **kwargs):
        role_filter = request.query_params.get('role')
        queryset = User.objects.all().order_by('-date_joined')
        if role_filter and role_filter != 'all':
            queryset = queryset.filter(role=role_filter)
        serializer = UserProfileSerializer(queryset, many=True)
        return Response({'success': True, 'data': serializer.data}, status=status.HTTP_200_OK)

    def post(self, request, *args, **kwargs):
        serializer = AdminCreateUserSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()

        try:
            from apps.analytics.services import AnalyticsService
            AnalyticsService.record_activity(
                organization=user.organization,
                actor=request.user,
                action='user_provisioned',
                description=f"Admin {request.user.email} provisioned new {user.role} user: {user.email} ({user.full_name}).",
                target_type='user',
                target_id=str(user.id),
                metadata={'role': user.role, 'email': user.email}
            )
        except Exception:
            pass

        return Response({
            'success': True,
            'message': f'{user.role.capitalize()} account created successfully.',
            'data': UserProfileSerializer(user).data
        }, status=status.HTTP_201_CREATED)
