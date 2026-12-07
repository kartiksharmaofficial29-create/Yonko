import secrets
from django.db import migrations, models

_CODE_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'


def _gen_code():
    part1 = ''.join(secrets.choice(_CODE_ALPHABET) for _ in range(4))
    part2 = ''.join(secrets.choice(_CODE_ALPHABET) for _ in range(4))
    return f'CMP-{part1}-{part2}'


def backfill_company_codes(apps, schema_editor):
    Organization = apps.get_model('organizations', 'Organization')
    used = set(
        Organization.objects.exclude(company_code__isnull=True)
        .exclude(company_code='')
        .values_list('company_code', flat=True)
    )
    for org in Organization.objects.all().order_by('id'):
        if not org.company_code:
            candidate = _gen_code()
            while candidate in used:
                candidate = _gen_code()
            used.add(candidate)
            org.company_code = candidate
            org.save(update_fields=['company_code'])


class Migration(migrations.Migration):

    dependencies = [
        ('organizations', '0002_organization_details'),
    ]

    operations = [
        migrations.AddField(
            model_name='organization',
            name='company_code',
            field=models.CharField(
                blank=True,
                help_text='Unique verification Company ID assigned during registration',
                max_length=32,
                null=True,
            ),
        ),
        migrations.RunPython(backfill_company_codes, migrations.RunPython.noop),
        migrations.AlterField(
            model_name='organization',
            name='company_code',
            field=models.CharField(
                blank=True,
                default='',
                help_text='Unique verification Company ID assigned during registration',
                max_length=32,
                unique=True,
            ),
        ),
    ]
