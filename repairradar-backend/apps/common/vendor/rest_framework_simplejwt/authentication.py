from django.contrib.auth import get_user_model
from rest_framework import authentication
from .exceptions import InvalidToken, AuthenticationFailed
from .settings import api_settings
from .tokens import AccessToken

class JWTAuthentication(authentication.BaseAuthentication):
    def authenticate(self, request):
        header = self.get_header(request)
        if header is None:
            return None

        raw_token = self.get_raw_token(header)
        if raw_token is None:
            return None

        validated_token = self.get_validated_token(raw_token)
        return self.get_user(validated_token), validated_token

    def get_header(self, request):
        header = request.META.get(api_settings.AUTH_HEADER_NAME)
        if isinstance(header, str):
            header = header.encode('iso-8859-1')
        return header

    def get_raw_token(self, header):
        parts = header.split()
        if len(parts) == 0:
            return None
        if parts[0].decode('iso-8859-1') not in api_settings.AUTH_HEADER_TYPES:
            return None
        if len(parts) != 2:
            raise AuthenticationFailed('Authorization header must contain two space-delimited values')
        return parts[1].decode('iso-8859-1')

    def get_validated_token(self, raw_token):
        return AccessToken(raw_token)

    def get_user(self, validated_token):
        user_id = validated_token.get(api_settings.USER_ID_CLAIM)
        if user_id is None:
            raise InvalidToken('Token contained no recognizable user identification')

        User = get_user_model()
        try:
            user = User.objects.get(**{api_settings.USER_ID_FIELD: user_id})
        except User.DoesNotExist:
            raise AuthenticationFailed('User not found', code='user_not_found')

        if not user.is_active:
            raise AuthenticationFailed('User is inactive', code='user_inactive')

        return user

    def authenticate_header(self, request):
        return f'{api_settings.AUTH_HEADER_TYPES[0]} realm="api"'
