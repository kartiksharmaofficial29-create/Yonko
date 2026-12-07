from django.urls import path
from .views import (
    AdminCompanyRegisterView,
    AdminLoginView,
    AdminLogoutView,
    AdminResumeOnboardingView,
    AdminSignupView,
    AdminTokenRefreshView,
    AdminUserDetailView,
    AdminUserManagementView,
    ChangePasswordView,
    FieldLoginView,
    FieldLogoutView,
    FieldTokenRefreshView,
    GoogleAuthView,
    GoogleCompleteProfileView,
    LoginView,
    LogoutView,
    PasswordResetConfirmView,
    PasswordResetRequestView,
    RegisterView,
    ScopedTokenRefreshView,
    UserProfileView,
)

app_name = 'accounts'

urlpatterns = [
    # Disabled public self-signup
    path('register/', RegisterView.as_view(), name='register'),

    # Admin App Onboarding & Auth (Company Admin only)
    path('admin/register-company/', AdminCompanyRegisterView.as_view(), name='admin_register_company'),
    path('admin/resume-onboarding/', AdminResumeOnboardingView.as_view(), name='admin_resume_onboarding'),
    path('admin/signup/', AdminSignupView.as_view(), name='admin_signup'),
    path('admin/login/', AdminLoginView.as_view(), name='admin_login'),
    path('admin/token/refresh/', AdminTokenRefreshView.as_view(), name='admin_token_refresh'),
    path('admin/logout/', AdminLogoutView.as_view(), name='admin_logout'),

    # Field App Auth (Supervisor & Technician login-only)
    path('field/login/', FieldLoginView.as_view(), name='field_login'),
    path('field/token/refresh/', FieldTokenRefreshView.as_view(), name='field_token_refresh'),
    path('field/logout/', FieldLogoutView.as_view(), name='field_logout'),

    # Scope-aware shared auth endpoints
    path('login/', LoginView.as_view(), name='login'),
    path('token/refresh/', ScopedTokenRefreshView.as_view(), name='token_refresh'),
    path('logout/', LogoutView.as_view(), name='logout'),
    path('me/', UserProfileView.as_view(), name='me'),
    path('password/change/', ChangePasswordView.as_view(), name='password_change'),
    path('password/reset/', PasswordResetRequestView.as_view(), name='password_reset'),
    path('password/reset/confirm/', PasswordResetConfirmView.as_view(), name='password_reset_confirm'),
    path('google/', GoogleAuthView.as_view(), name='google_auth'),
    path('google/complete-profile/', GoogleCompleteProfileView.as_view(), name='google_complete_profile'),

    # Company Admin staff management
    path('users/', AdminUserManagementView.as_view(), name='admin_users'),
    path('users/<int:user_id>/', AdminUserDetailView.as_view(), name='admin_user_detail'),
]
