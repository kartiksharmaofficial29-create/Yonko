"""
PostgreSQL Row-Level Security (RLS) defense-in-depth helpers and policy generator.
Sets connection-scoped `app.organization_id` for PostgreSQL queries and builds
idempotent RLS policies keyed off `NULLIF(current_setting('app.organization_id', true), '')::bigint`
for a non-superuser application role (`NOBYPASSRLS`).
"""
import re
from typing import List, Optional
from django.db import connection

RLS_SETTING_NAME = 'app.organization_id'

# Operational tables with direct `organization_id` FK
RLS_DIRECT_TENANT_TABLES = (
    'machines',
    'fault_reports',
    'tickets',
    'knowledge_base_items',
    'activity_logs',
    'notifications',
)

# Operational tables isolated through parent tenant FKs
RLS_RELATED_TENANT_JOIN_PREDICATES = {
    'technician_profiles': (
        "EXISTS (SELECT 1 FROM users u "
        "WHERE u.id = technician_profiles.user_id "
        "AND u.organization_id = NULLIF(current_setting('app.organization_id', true), '')::bigint)"
    ),
    'evidence_images': (
        "EXISTS (SELECT 1 FROM fault_reports fr "
        "WHERE fr.id = evidence_images.fault_report_id "
        "AND fr.organization_id = NULLIF(current_setting('app.organization_id', true), '')::bigint)"
    ),
    'nlp_analysis_logs': (
        "EXISTS (SELECT 1 FROM fault_reports fr "
        "WHERE fr.id = nlp_analysis_logs.fault_report_id "
        "AND fr.organization_id = NULLIF(current_setting('app.organization_id', true), '')::bigint)"
    ),
    'ticket_events': (
        "EXISTS (SELECT 1 FROM tickets t "
        "WHERE t.id = ticket_events.ticket_id "
        "AND t.organization_id = NULLIF(current_setting('app.organization_id', true), '')::bigint)"
    ),
    'skills': (
        "(organization_id IS NULL OR "
        "organization_id = NULLIF(current_setting('app.organization_id', true), '')::bigint)"
    ),
}

_SAFE_ROLE_RE = re.compile(r'^[a-zA-Z_][a-zA-Z0-9_]{0,62}$')


def _is_postgresql() -> bool:
    return connection.vendor == 'postgresql'


def set_postgres_tenant_context(organization_id: Optional[int]) -> None:
    """
    Binds `app.organization_id` on the active PostgreSQL connection.
    Safe no-op on SQLite or when organization_id is None.
    """
    if not _is_postgresql():
        return
    value = str(int(organization_id)) if organization_id is not None else ''
    with connection.cursor() as cursor:
        cursor.execute("SELECT set_config(%s, %s, false)", [RLS_SETTING_NAME, value])


def clear_postgres_tenant_context() -> None:
    """Resets `app.organization_id` at request boundary so pooled connections never leak state."""
    if not _is_postgresql():
        return
    try:
        with connection.cursor() as cursor:
            cursor.execute("SELECT set_config(%s, '', false)", [RLS_SETTING_NAME])
    except Exception:
        pass


def validate_role_identifier(role_name: str) -> str:
    if not _SAFE_ROLE_RE.match(role_name or ''):
        raise ValueError(f"Invalid PostgreSQL role identifier: {role_name!r}")
    return role_name


def build_postgres_rls_statements(app_role: str = 'wapol_app') -> List[str]:
    """
    Generates idempotent PostgreSQL DDL statements that:
    1. Ensure a non-superuser, NOBYPASSRLS application role exists with CRUD grants.
    2. Enable RLS on all operational tenant tables (`fail-closed` when `app.organization_id` is empty).
    3. Create tenant isolation policies for both direct `organization_id` and parent-FK tables.
    """
    safe_role = validate_role_identifier(app_role)
    statements: List[str] = [
        (
            f"DO $$ BEGIN "
            f"IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = '{safe_role}') THEN "
            f"CREATE ROLE {safe_role} NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS; "
            f"ELSE "
            f"ALTER ROLE {safe_role} NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS; "
            f"END IF; "
            f"END $$;"
        ),
        f"GRANT USAGE ON SCHEMA public TO {safe_role};",
        f"GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO {safe_role};",
        f"GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO {safe_role};",
    ]

    direct_predicate = (
        f"organization_id = NULLIF(current_setting('{RLS_SETTING_NAME}', true), '')::bigint"
    )
    for table in RLS_DIRECT_TENANT_TABLES:
        statements.extend([
            f"ALTER TABLE {table} ENABLE ROW LEVEL SECURITY;",
            f"DROP POLICY IF EXISTS wapol_tenant_isolation ON {table};",
            (
                f"CREATE POLICY wapol_tenant_isolation ON {table} "
                f"FOR ALL TO {safe_role} "
                f"USING ({direct_predicate}) "
                f"WITH CHECK ({direct_predicate});"
            ),
        ])

    for table, predicate in RLS_RELATED_TENANT_JOIN_PREDICATES.items():
        statements.extend([
            f"ALTER TABLE {table} ENABLE ROW LEVEL SECURITY;",
            f"DROP POLICY IF EXISTS wapol_tenant_isolation ON {table};",
            (
                f"CREATE POLICY wapol_tenant_isolation ON {table} "
                f"FOR ALL TO {safe_role} "
                f"USING ({predicate}) "
                f"WITH CHECK ({predicate});"
            ),
        ])

    return statements
