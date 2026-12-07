from datetime import datetime, timezone
import logging
from django.core.exceptions import ValidationError as DjangoValidationError
from rest_framework import status
from rest_framework.exceptions import ValidationError as DRFValidationError
from rest_framework.response import Response
from rest_framework.views import exception_handler

logger = logging.getLogger(__name__)


def build_error_response(
    message: str,
    *,
    code: str = 'error',
    status_code: int = status.HTTP_400_BAD_REQUEST,
    details=None,
    hint: str | None = None,
) -> Response:
    """Build a canonical, user-safe API error response payload."""
    error_body = {
        'code': code,
        'status_code': status_code,
        'message': message,
        'timestamp': datetime.now(timezone.utc).isoformat(),
    }
    if hint:
        error_body['hint'] = hint
    if details is not None:
        error_body['details'] = details
    return Response({'success': False, 'error': error_body}, status=status_code)


def _extract_error_message(data):
    """Extract the most specific human-readable error message from DRF error payloads."""
    if isinstance(data, dict):
        for key in ('detail', 'message'):
            val = data.get(key)
            if val:
                extracted = _extract_error_message(val)
                if extracted:
                    return extracted

        non_field = data.get('non_field_errors')
        if non_field:
            extracted = _extract_error_message(non_field)
            if extracted:
                return extracted

        for key, val in data.items():
            if key in ('detail', 'message', 'non_field_errors', 'code', 'success', 'status_code'):
                continue
            extracted = _extract_error_message(val)
            if extracted:
                return extracted
        return None

    if isinstance(data, list):
        messages = [msg for item in data if (msg := _extract_error_message(item))]
        return ' '.join(messages) if messages else None

    if data is None:
        return None

    text = str(data).strip()
    return text or None


def custom_exception_handler(exc, context):
    """
    Standardized API exception handler.
    Always returns:
    {
        "success": false,
        "error": {
            "code": "validation_error" | "not_found" | "permission_denied" | ...,
            "message": "Human readable message",
            "details": {...} or [...],
            "timestamp": "ISO-8601"
        }
    }
    """
    if isinstance(exc, DjangoValidationError):
        detail = exc.message_dict if hasattr(exc, 'message_dict') else exc.messages
        exc = DRFValidationError(detail=detail)
    response = exception_handler(exc, context)

    if response is not None:
        error_code = 'error'
        if response.status_code == 400:
            error_code = 'validation_error'
        elif response.status_code == 401:
            error_code = 'authentication_failed'
        elif response.status_code == 403:
            error_code = 'permission_denied'
        elif response.status_code == 404:
            error_code = 'not_found'
        elif response.status_code == 405:
            error_code = 'method_not_allowed'
        elif response.status_code == 429:
            error_code = 'rate_limited'

        message = _extract_error_message(response.data) or 'An error occurred during request processing.'

        custom_data = {
            'success': False,
            'error': {
                'code': error_code,
                'status_code': response.status_code,
                'message': message,
                'details': response.data,
                'timestamp': datetime.now(timezone.utc).isoformat(),
            }
        }
        response.data = custom_data
    else:
        logger.exception("Unhandled server exception: %s", exc)
        custom_data = {
            'success': False,
            'error': {
                'code': 'internal_server_error',
                'status_code': 500,
                'message': 'An internal server error occurred. Please contact the system administrator.',
                'timestamp': datetime.now(timezone.utc).isoformat(),
            }
        }
        return Response(custom_data, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

    return response
