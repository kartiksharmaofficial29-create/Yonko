import time
import logging

logger = logging.getLogger(__name__)

class RequestPerformanceMiddleware:
    """
    Logs API request processing duration and response status.
    """
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        start_time = time.time()
        response = self.get_response(request)
        duration_ms = int((time.time() - start_time) * 1000)
        
        # Don't log static/media files
        if request.path.startswith('/api/'):
            logger.info(
                f"[API] {request.method} {request.path} -> {response.status_code} ({duration_ms}ms)"
            )
        return response
