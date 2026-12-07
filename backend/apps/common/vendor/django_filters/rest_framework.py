from .filterset import FilterSet
from . import filters

class DjangoFilterBackend:
    def filter_queryset(self, request, queryset, view):
        filterset_class = getattr(view, 'filterset_class', None)
        filterset_fields = getattr(view, 'filterset_fields', None)

        if filterset_class:
            filterset = filterset_class(data=request.query_params, queryset=queryset, request=request)
            return filterset.qs

        if filterset_fields:
            for field in filterset_fields:
                val = request.query_params.get(field)
                if val is not None and val != '':
                    queryset = queryset.filter(**{field: val})
            return queryset

        return queryset
