from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("investigations", "0004_investigation_last_event_at"),
    ]

    operations = [
        migrations.AddField(
            model_name="investigation",
            name="started_at",
            field=models.DateTimeField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name="investigation",
            name="lease_expires_at",
            field=models.DateTimeField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name="investigation",
            name="lease_owner",
            field=models.CharField(blank=True, max_length=64),
        ),
    ]
