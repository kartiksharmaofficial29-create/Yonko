class Filter:
    def __init__(self, field_name=None, lookup_expr='exact', method=None, distinct=False, **kwargs):
        self.field_name = field_name
        self.lookup_expr = lookup_expr
        self.method = method
        self.distinct = distinct
        self.extra = kwargs

    def filter(self, qs, value):
        if value in (None, '', [], (), {}):
            return qs
        lookup = f"{self.field_name}__{self.lookup_expr}" if self.lookup_expr != 'exact' else self.field_name
        return qs.filter(**{lookup: value})


class CharFilter(Filter):
    pass


class ChoiceFilter(Filter):
    def __init__(self, choices=None, **kwargs):
        super().__init__(**kwargs)
        self.choices = choices


class DateTimeFilter(Filter):
    pass


class DateFilter(Filter):
    pass


class NumberFilter(Filter):
    pass


class BooleanFilter(Filter):
    def filter(self, qs, value):
        if value in (None, ''):
            return qs
        if isinstance(value, str):
            val = value.lower() in ('true', '1', 'yes', 't')
        else:
            val = bool(value)
        lookup = f"{self.field_name}__{self.lookup_expr}" if self.lookup_expr != 'exact' else self.field_name
        return qs.filter(**{lookup: val})


class UUIDFilter(Filter):
    pass
