from django.contrib.auth import authenticate
from rest_framework import serializers
from .exceptions import InvalidToken, AuthenticationFailed
from .tokens import RefreshToken, UntypedToken

class TokenObtainPairSerializer(serializers.Serializer):
    email = serializers.EmailField(required=False)
    username = serializers.CharField(required=False)
    password = serializers.CharField(write_only=True)

    def validate(self, attrs):
        username = attrs.get('email') or attrs.get('username')
        password = attrs.get('password')

        if username and password:
            user = authenticate(request=self.context.get('request'), username=username, password=password)
            if not user:
                user = authenticate(request=self.context.get('request'), email=username, password=password)
            if not user:
                raise AuthenticationFailed('No active account found with the given credentials')
        else:
            raise serializers.ValidationError('Must include email/username and password')

        if not user.is_active:
            raise AuthenticationFailed('User is inactive')

        self.user = user
        refresh = RefreshToken.for_user(user)
        return {
            'refresh': str(refresh),
            'access': str(refresh.access_token),
        }


class TokenRefreshSerializer(serializers.Serializer):
    refresh = serializers.CharField()

    def validate(self, attrs):
        refresh = RefreshToken(attrs['refresh'])
        data = {'access': str(refresh.access_token)}
        return data


class TokenBlacklistSerializer(serializers.Serializer):
    refresh = serializers.CharField()

    def validate(self, attrs):
        refresh = RefreshToken(attrs['refresh'])
        refresh.blacklist()
        return {}


class TokenVerifySerializer(serializers.Serializer):
    token = serializers.CharField()

    def validate(self, attrs):
        UntypedToken(attrs['token'])
        return {}
