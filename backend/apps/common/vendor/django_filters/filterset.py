from .filters import Filter, CharFilter

class FilterSetMetaclass(type):
    def __new__(cls, name, bases, attrs):
        declared_filters = {}
        for k, v in list(attrs.items()):
            if isinstance(v, Filter):
                if v.field_name is None:
                    v.field_name = k
                declared_filters[k] = v
        attrs['base_filters'] = declared_filters
        return super().__new__(cls, name, bases, attrs)


class FilterSet(metaclass=FilterSetMetaclass):
    def __init__(self, data=None, queryset=None, *, request=None, prefix=None):
        self.data = data or {}
        self.queryset = queryset
        self.request = request
        self.filters = dict(self.base_filters)
        
        # Parse Meta fields if declared
        meta = getattr(self, 'Meta', None)
        if meta and hasattr(meta, 'fields'):
            fields = meta.fields
            if isinstance(fields, dict):
                for f_name, lookups in fields.items():
                    for lookup in lookups:
                        key = f"{f_name}__{lookup}" if lookup != 'exact' else f_name
                        if key not in self.filters:
                            self.filters[key] = Filter(field_name=f_name, lookup_expr=lookup)
            elif isinstance(fields, (list, tuple)):
                for f_name in fields:
                    if f_name not in self.filters:
                        self.filters[f_name] = Filter(field_name=f_name, lookup_expr='exact')

    @property
    def qs(self):
        qs = self.queryset
        if qs is None:
            return qs

        for name, filter_obj in self.filters.items():
            val = self.data.get(name)
            if val is not None and val != '':
                if filter_obj.method:
                    method = getattr(self, filter_obj.method, None)
                    if callable(method):
                        qs = method(qs, name, val)
                else:
                    qs = filter_obj.filter(qs, val)
        return qs
