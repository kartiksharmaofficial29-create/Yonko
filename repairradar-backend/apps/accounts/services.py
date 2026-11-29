from django.conf import settings
from django.contrib.auth import get_user_model
from django.contrib.auth.tokens import default_token_generator
from django.core.mail import send_mail
from django.utils.encoding import force_bytes, force_str
from django.utils.http import urlsafe_base64_encode, urlsafe_base64_decode
from apps.common.utils import get_active_organization
from .models import UserRole

User = get_user_model()

def send_password_reset_email(email: str, base_url: str = None) -> bool:
    """
    Sends password reset email with secure token.
    Never raises an error if email does not exist (prevents user enumeration).
    """
    email_clean = email.lower().strip()
    try:
        user = User.objects.get(email=email_clean, is_active=True)
    except User.DoesNotExist:
        return True

    token = default_token_generator.make_token(user)
    uid = urlsafe_base64_encode(force_bytes(user.pk))
    
    frontend_url = base_url or getattr(settings, 'FRONTEND_URL', 'http://localhost:5173')
    reset_link = f"{frontend_url}/reset-password?uid={uid}&token={token}"

    subject = "RepairRadar - Password Reset Request"
    message = f"""Hello {user.full_name},

You recently requested to reset your password for your RepairRadar account.
Please use the following link to reset your password:

{reset_link}

If you did not request this, please ignore this email.

Best regards,
RepairRadar Maintenance Platform
"""
    send_mail(
        subject,
        message,
        getattr(settings, 'DEFAULT_FROM_EMAIL', 'repairradar@example.com'),
        [user.email],
        fail_silently=True,
    )
    return True

def reset_password(uid_b64: str, token: str, new_password: str) -> bool:
    """
    Validates token and updates user password.
    """
    try:
        uid = force_str(urlsafe_base64_decode(uid_b64))
        user = User.objects.get(pk=uid, is_active=True)
    except (TypeError, ValueError, OverflowError, User.DoesNotExist):
        return False

    if not default_token_generator.check_token(user, token):
        return False

    user.set_password(new_password)
    user.save()
    return True
