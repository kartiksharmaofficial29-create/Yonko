from django.core.management.base import BaseCommand, CommandError
from django.db import connection
from apps.common.rls import build_postgres_rls_statements


class Command(BaseCommand):
    help = (
        "Configures PostgreSQL Row-Level Security (RLS) policies on all multi-tenant "
        "operational tables keyed off app.organization_id for a non-superuser role."
    )

    def add_arguments(self, parser):
        parser.add_argument(
            '--app-role',
            default='wapol_app',
            help='Non-superuser PostgreSQL role to bind RESTRICTIVE tenant RLS policies to.',
        )
        parser.add_argument(
            '--dry-run',
            action='store_true',
            help='Print generated SQL statements without executing them.',
        )

    def handle(self, *args, **options):
        app_role = options['app_role']
        dry_run = options['dry_run']

        statements = build_postgres_rls_statements(app_role=app_role)
        if dry_run:
            for stmt in statements:
                self.stdout.write(stmt)
            return

        if connection.vendor != 'postgresql':
            raise CommandError(
                f"PostgreSQL RLS requires a PostgreSQL database (active vendor: {connection.vendor}). "
                "Use --dry-run to inspect DDL."
            )

        with connection.cursor() as cursor:
            for stmt in statements:
                cursor.execute(stmt)

        self.stdout.write(
            self.style.SUCCESS(
                f"Applied PostgreSQL Row-Level Security policies for non-superuser role '{app_role}'."
            )
        )
