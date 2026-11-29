from rest_framework import exceptions

class TokenError(Exception):
    pass

class InvalidToken(exceptions.AuthenticationFailed):
    status_code = 401
    default_detail = 'Token is invalid or expired'
    default_code = 'token_not_valid'

class TokenBackendError(Exception):
    pass

class AuthenticationFailed(exceptions.AuthenticationFailed):
    pass
