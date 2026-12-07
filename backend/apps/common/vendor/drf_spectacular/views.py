import json
import yaml
from django.http import HttpResponse
from rest_framework.views import APIView
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

OPENAPI_SCHEMA_TEMPLATE = {
    "openapi": "3.0.3",
    "info": {
        "title": "RepairRadar API",
        "version": "1.0.0",
        "description": "Production-ready REST APIs for RepairRadar: NLP-powered industrial maintenance triage and ticketing platform."
    },
    "servers": [
        {"url": "/api/v1", "description": "Current Environment API v1"}
    ],
    "components": {
        "securitySchemes": {
            "jwtAuth": {
                "type": "http",
                "scheme": "bearer",
                "bearerFormat": "JWT"
            }
        }
    },
    "security": [{"jwtAuth": []}],
    "paths": {
        "/auth/register/": {"post": {"summary": "Public registration for Supervisors", "tags": ["Authentication"]}},
        "/auth/login/": {"post": {"summary": "Authenticate with email and password", "tags": ["Authentication"]}},
        "/auth/token/refresh/": {"post": {"summary": "Refresh access JWT token", "tags": ["Authentication"]}},
        "/auth/logout/": {"post": {"summary": "Blacklist refresh token", "tags": ["Authentication"]}},
        "/auth/me/": {
            "get": {"summary": "Get current user profile and role", "tags": ["Authentication"]},
            "patch": {"summary": "Update user profile fields", "tags": ["Authentication"]}
        },
        "/auth/password/change/": {"post": {"summary": "Change password", "tags": ["Authentication"]}},
        "/auth/password/reset/": {"post": {"summary": "Request password reset", "tags": ["Authentication"]}},
        "/auth/password/reset/confirm/": {"post": {"summary": "Confirm password reset", "tags": ["Authentication"]}},
        "/machines/": {
            "get": {"summary": "List machines", "tags": ["Machines"]},
            "post": {"summary": "Create machine", "tags": ["Machines"]}
        },
        "/machines/{id}/": {
            "get": {"summary": "Retrieve machine", "tags": ["Machines"]},
            "patch": {"summary": "Update machine", "tags": ["Machines"]},
            "delete": {"summary": "Delete machine", "tags": ["Machines"]}
        },
        "/technicians/": {
            "get": {"summary": "List technician profiles", "tags": ["Technicians"]},
            "post": {"summary": "Create technician user and profile (Admin only)", "tags": ["Technicians"]}
        },
        "/technicians/{id}/": {
            "get": {"summary": "Retrieve technician profile", "tags": ["Technicians"]},
            "patch": {"summary": "Update technician profile", "tags": ["Technicians"]},
            "delete": {"summary": "Delete technician", "tags": ["Technicians"]}
        },
        "/technicians/{id}/workload/": {"get": {"summary": "Get technician active workload and assigned tickets", "tags": ["Technicians"]}},
        "/fault-reports/": {
            "get": {"summary": "List fault reports", "tags": ["Fault Reports"]},
            "post": {"summary": "Submit a free-text fault report with evidence images", "tags": ["Fault Reports"]}
        },
        "/fault-reports/{id}/": {
            "get": {"summary": "Retrieve fault report details", "tags": ["Fault Reports"]},
            "patch": {"summary": "Update / review fault report fields", "tags": ["Fault Reports"]},
            "delete": {"summary": "Discard fault report", "tags": ["Fault Reports"]}
        },
        "/fault-reports/{id}/analyze/": {"post": {"summary": "Run hybrid NLP pipeline on report", "tags": ["Fault Reports"]}},
        "/fault-reports/{id}/convert-to-ticket/": {"post": {"summary": "Convert reviewed fault report into maintenance ticket", "tags": ["Fault Reports"]}},
        "/tickets/": {
            "get": {"summary": "List tickets (role-aware: technicians view assigned only)", "tags": ["Tickets"]},
            "post": {"summary": "Directly create ticket", "tags": ["Tickets"]}
        },
        "/tickets/{id}/": {
            "get": {"summary": "Retrieve ticket details", "tags": ["Tickets"]},
            "patch": {"summary": "Update ticket", "tags": ["Tickets"]}
        },
        "/tickets/{id}/assign/": {"post": {"summary": "Assign technician to ticket", "tags": ["Tickets"]}},
        "/tickets/{id}/reassign/": {"post": {"summary": "Reassign technician to ticket", "tags": ["Tickets"]}},
        "/tickets/{id}/status/": {"patch": {"summary": "Transition ticket status with state machine checks", "tags": ["Tickets"]}},
        "/tickets/{id}/notes/": {"post": {"summary": "Add note / ticket event", "tags": ["Tickets"]}},
        "/tickets/{id}/events/": {"get": {"summary": "List audit history events for ticket", "tags": ["Tickets"]}},
        "/tickets/{id}/similar/": {"get": {"summary": "Find similar historical tickets using semantic embeddings", "tags": ["Tickets"]}},
        "/tickets/{id}/technician-matches/": {"get": {"summary": "Get ranked technician recommendations", "tags": ["Tickets"]}},
        "/knowledge-base/": {
            "get": {"summary": "List knowledge base items and checklists", "tags": ["Knowledge Base"]},
            "post": {"summary": "Create knowledge base item", "tags": ["Knowledge Base"]}
        },
        "/knowledge-base/{id}/": {
            "get": {"summary": "Retrieve knowledge base item", "tags": ["Knowledge Base"]},
            "patch": {"summary": "Update knowledge base item", "tags": ["Knowledge Base"]},
            "delete": {"summary": "Delete knowledge base item", "tags": ["Knowledge Base"]}
        },
        "/dashboard/summary/": {"get": {"summary": "Get high-level dashboard metrics", "tags": ["Dashboard & Analytics"]}},
        "/analytics/overview/": {"get": {"summary": "Comprehensive ticket and operational analytics", "tags": ["Dashboard & Analytics"]}},
        "/analytics/nlp-performance/": {"get": {"summary": "NLP extraction accuracy and latency metrics", "tags": ["Dashboard & Analytics"]}},
        "/analytics/export/": {"get": {"summary": "Export analytics report in JSON/CSV format", "tags": ["Dashboard & Analytics"]}}
    }
}


class SpectacularAPIView(APIView):
    permission_classes = (AllowAny,)

    def get(self, request, *args, **kwargs):
        format_param = request.query_params.get('format', 'yaml')
        if format_param == 'json' or request.headers.get('Accept') == 'application/json':
            return Response(OPENAPI_SCHEMA_TEMPLATE)
        yaml_content = yaml.dump(OPENAPI_SCHEMA_TEMPLATE, sort_keys=False)
        return HttpResponse(yaml_content, content_type='application/vnd.oai.openapi')


class SpectacularSwaggerView(APIView):
    permission_classes = (AllowAny,)
    url_name = 'schema'

    def get(self, request, *args, **kwargs):
        html = """<!DOCTYPE html>
<html>
<head>
  <title>RepairRadar API - Swagger UI</title>
  <meta charset="utf-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <link rel="stylesheet" type="text/css" href="https://cdn.jsdelivr.net/npm/swagger-ui-dist@5/swagger-ui.css">
  <style>
    body { margin: 0; background: #fafafa; font-family: sans-serif; }
    .topbar { background-color: #1e293b !important; }
  </style>
</head>
<body>
  <div id="swagger-ui"></div>
  <script src="https://cdn.jsdelivr.net/npm/swagger-ui-dist@5/swagger-ui-bundle.js"></script>
  <script>
    window.onload = function() {
      SwaggerUIBundle({
        url: "/api/schema/?format=json",
        dom_id: '#swagger-ui',
        presets: [SwaggerUIBundle.presets.apis],
        layout: "BaseLayout",
        deepLinking: true
      });
    };
  </script>
</body>
</html>"""
        return HttpResponse(html, content_type='text/html')


class SpectacularRedocView(APIView):
    permission_classes = (AllowAny,)
    url_name = 'schema'

    def get(self, request, *args, **kwargs):
        html = """<!DOCTYPE html>
<html>
<head>
  <title>RepairRadar API - ReDoc</title>
  <meta charset="utf-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <link href="https://fonts.googleapis.com/css?family=Montserrat:300,400,700|Roboto:300,400,700" rel="stylesheet">
  <style>body { margin: 0; padding: 0; }</style>
</head>
<body>
  <redoc spec-url="/api/schema/?format=json"></redoc>
  <script src="https://cdn.jsdelivr.net/npm/redoc@next/bundles/redoc.standalone.js"></script>
</body>
</html>"""
        return HttpResponse(html, content_type='text/html')
