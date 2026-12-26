from django.db import migrations


def create_default_capacity(apps, schema_editor):
    registration_capacity = apps.get_model("accounts", "RegistrationCapacity")
    registration_capacity.objects.get_or_create(pk=1, defaults={"capacity": 300})


def remove_default_capacity(apps, schema_editor):
    registration_capacity = apps.get_model("accounts", "RegistrationCapacity")
    registration_capacity.objects.filter(pk=1).delete()


class Migration(migrations.Migration):
    dependencies = [
        ("accounts", "0001_initial"),
    ]

    operations = [
        migrations.RunPython(create_default_capacity, remove_default_capacity),
    ]
