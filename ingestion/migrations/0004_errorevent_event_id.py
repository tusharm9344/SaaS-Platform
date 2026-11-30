from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("ingestion", "0003_errorevent_service_and_more"),
    ]

    operations = [
        migrations.AddField(
            model_name="errorevent",
            name="event_id",
            field=models.UUIDField(
                blank=True,
                db_index=True,
                null=True,
            ),
        ),
        migrations.AddConstraint(
            model_name="errorevent",
            constraint=models.UniqueConstraint(
                fields=("application", "event_id"),
                name="unique_application_event_id",
            ),
        ),
    ]
