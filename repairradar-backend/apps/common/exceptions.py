from datetime import datetime, timezone
from rest_framework.views import exception_handler
from rest_framework.response import Response
from rest_framework import status
import logging

logger = logging.getLogger(__name__)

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

        # Extract message
        data = response.data
        if isinstance(data, dict):
            message = data.get('detail') or data.get('message') or 'An error occurred during request processing.'
        elif isinstance(data, list):
            message = data[0] if data else 'Validation error'
        else:
            message = str(data)

        custom_data = {
            'success': False,
            'error': {
                'code': error_code,
                'status_code': response.status_code,
                'message': str(message),
                'details': response.data,
                'timestamp': datetime.now(timezone.utc).isoformat(),
            }
        }
        response.data = custom_data
    else:
        # Unhandled 500 server error - log it and return clean non-sensitive message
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
