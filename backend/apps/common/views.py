import mimetypes
import os
from django.conf import settings
from django.http import FileResponse, Http404, JsonResponse
from django.utils._os import safe_join


def health_check(_request):
    """Lightweight liveness check endpoint for platform probes and root requests."""
    return JsonResponse({'status': 'ok', 'service': 'wapol-backend'})


def protected_media_serve(request, path: str):
    """
    Hardened local media server fallback (for development or non-Nginx environments).
    Prevents directory traversal and enforces `X-Content-Type-Options: nosniff` +
    `Content-Disposition: attachment` + sandbox CSP so uploads never execute inline.
    """
    try:
        full_path = safe_join(str(settings.MEDIA_ROOT), path)
    except Exception as exc:
        raise Http404("Invalid media path.") from exc

    if not os.path.isfile(full_path):
        raise Http404("Media file not found.")

    content_type, _ = mimetypes.guess_type(full_path)
    filename = os.path.basename(full_path)
    response = FileResponse(
        open(full_path, 'rb'),
        content_type=content_type or 'application/octet-stream',
    )
    response['X-Content-Type-Options'] = 'nosniff'
    response['Content-Disposition'] = f'attachment; filename="{filename}"'
    response['Content-Security-Policy'] = "default-src 'none'; sandbox"
    response['Cache-Control'] = 'private, max-age=3600'
    return response
