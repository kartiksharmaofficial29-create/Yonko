from functools import wraps

class OpenApiParameter:
    QUERY = 'query'
    PATH = 'path'
    HEADER = 'header'
    COOKIE = 'cookie'

    def __init__(self, name, type=str, location='query', description='', required=False, enum=None):
        self.name = name
        self.type = type
        self.location = location
        self.description = description
        self.required = required
        self.enum = enum


class OpenApiResponse:
    def __init__(self, response=None, description='', examples=None):
        self.response = response
        self.description = description
        self.examples = examples or []


class OpenApiExample:
    def __init__(self, name, value, summary='', description=''):
        self.name = name
        self.value = value
        self.summary = summary
        self.description = description


def extend_schema(
    operation_id=None,
    summary=None,
    description=None,
    tags=None,
    parameters=None,
    responses=None,
    request=None,
    methods=None,
    auth=None,
    deprecated=False,
    **kwargs
):
    def decorator(func):
        if not hasattr(func, '_schema_info'):
            func._schema_info = {}
        func._schema_info.update({
            'operation_id': operation_id,
            'summary': summary,
            'description': description,
            'tags': tags,
            'parameters': parameters,
            'responses': responses,
            'request': request,
            'methods': methods,
            'auth': auth,
            'deprecated': deprecated,
            **kwargs,
        })
        return func
    return decorator


def inline_serializer(name, fields):
    from rest_framework import serializers
    return type(name, (serializers.Serializer,), fields)
