"""
Whitenoise compatibility layer for static files.
"""
from django.utils.deprecation import MiddlewareMixin
from django.contrib.staticfiles.handlers import StaticFilesHandler

class WhiteNoiseMiddleware(MiddlewareMixin):
    def process_response(self, request, response):
        return response
