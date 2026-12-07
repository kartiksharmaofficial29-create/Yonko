import base64
import hashlib
import hmac
import json
import time
import uuid
from datetime import datetime, timezone
from .exceptions import TokenError, InvalidToken
from .settings import api_settings

# In-memory blacklist for revoked tokens
_BLACKLISTED_JTIS = set()

def _b64encode(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).decode('utf-8').rstrip('=')

def _b64decode(data: str) -> bytes:
    padding = '=' * (4 - (len(data) % 4)) if (len(data) % 4) else ''
    return base64.urlsafe_b64decode(data + padding)

def encode_jwt(payload: dict, secret: str) -> str:
    header = {"alg": "HS256", "typ": "JWT"}
    header_json = json.dumps(header, separators=(',', ':')).encode('utf-8')
    payload_json = json.dumps(payload, separators=(',', ':')).encode('utf-8')
    
    encoded_header = _b64encode(header_json)
    encoded_payload = _b64encode(payload_json)
    
    signing_input = f"{encoded_header}.{encoded_payload}".encode('utf-8')
    signature = hmac.new(secret.encode('utf-8'), signing_input, hashlib.sha256).digest()
    encoded_signature = _b64encode(signature)
    
    return f"{encoded_header}.{encoded_payload}.{encoded_signature}"

def decode_jwt(token: str, secret: str) -> dict:
    parts = token.split('.')
    if len(parts) != 3:
        raise InvalidToken("Invalid token format")
    
    encoded_header, encoded_payload, encoded_signature = parts
    signing_input = f"{encoded_header}.{encoded_payload}".encode('utf-8')
    expected_sig = hmac.new(secret.encode('utf-8'), signing_input, hashlib.sha256).digest()
    
    try:
        actual_sig = _b64decode(encoded_signature)
    except Exception:
        raise InvalidToken("Invalid signature encoding")
        
    if not hmac.compare_digest(expected_sig, actual_sig):
        raise InvalidToken("Token signature verification failed")
        
    try:
        payload_bytes = _b64decode(encoded_payload)
        payload = json.loads(payload_bytes.decode('utf-8'))
    except Exception:
        raise InvalidToken("Invalid payload")
        
    exp = payload.get('exp')
    if exp is not None:
        if time.time() > exp:
            raise InvalidToken("Token has expired")
            
    jti = payload.get('jti')
    if jti and jti in _BLACKLISTED_JTIS:
        raise InvalidToken("Token has been revoked")
        
    return payload


class Token:
    token_type = None
    lifetime = None

    def __init__(self, token=None, verify=True):
        if token is not None:
            self.token = str(token)
            if verify:
                self.payload = decode_jwt(self.token, api_settings.SIGNING_KEY)
                token_type = self.payload.get(api_settings.TOKEN_TYPE_CLAIM)
                if self.token_type and token_type != self.token_type:
                    raise InvalidToken(f"Token type '{token_type}' does not match expected '{self.token_type}'")
            else:
                try:
                    parts = self.token.split('.')
                    payload_bytes = _b64decode(parts[1])
                    self.payload = json.loads(payload_bytes.decode('utf-8'))
                except Exception:
                    raise InvalidToken("Malformed token")
        else:
            now = int(time.time())
            exp = now + int(self.lifetime.total_seconds())
            self.payload = {
                api_settings.TOKEN_TYPE_CLAIM: self.token_type,
                'exp': exp,
                'iat': now,
                'jti': uuid.uuid4().hex,
            }

    def __repr__(self):
        return repr(self.payload)

    def __getitem__(self, key):
        return self.payload[key]

    def __setitem__(self, key, value):
        self.payload[key] = value

    def __delitem__(self, key):
        del self.payload[key]

    def __contains__(self, key):
        return key in self.payload

    def get(self, key, default=None):
        return self.payload.get(key, default)

    def __str__(self):
        return encode_jwt(self.payload, api_settings.SIGNING_KEY)

    @classmethod
    def for_user(cls, user):
        user_id = getattr(user, api_settings.USER_ID_FIELD)
        token = cls()
        token[api_settings.USER_ID_CLAIM] = str(user_id) if isinstance(user_id, uuid.UUID) else user_id
        return token

    def blacklist(self):
        jti = self.payload.get('jti')
        if jti:
            _BLACKLISTED_JTIS.add(jti)


class AccessToken(Token):
    token_type = 'access'
    lifetime = api_settings.ACCESS_TOKEN_LIFETIME


class RefreshToken(Token):
    token_type = 'refresh'
    lifetime = api_settings.REFRESH_TOKEN_LIFETIME

    @property
    def access_token(self):
        access = AccessToken()
        access[api_settings.USER_ID_CLAIM] = self.payload[api_settings.USER_ID_CLAIM]
        return access


class UntypedToken(Token):
    token_type = None

    def __init__(self, token=None, verify=True):
        super().__init__(token, verify=verify)
