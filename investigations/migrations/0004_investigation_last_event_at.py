from django.db import migrations, models
from django.db.models import Max


def populate_completed_last_event_at(apps, schema_editor):
    Investigation = apps.get_model("investigations", "Investigation")
    ErrorEvent = apps.get_model("ingestion", "ErrorEvent")

    completed = Investigation.objects.filter(status="completed").select_related("incident")
    for investigation in completed.iterator():
        latest_event_at = (
            ErrorEvent.objects.filter(incident_id=investigation.incident_id)
            .aggregate(latest=Max("occurred_at"))["latest"]
        )
        if latest_event_at is not None:
            Investigation.objects.filter(pk=investigation.pk).update(
                last_event_at=latest_event_at
            )


class Migration(migrations.Migration):

    dependencies = [
        ("investigations", "0003_alter_investigation_evidence_and_more"),
    ]

    operations = [
        migrations.AddField(
            model_name="investigation",
            name="last_event_at",
            field=models.DateTimeField(blank=True, null=True),
        ),
        migrations.RunPython(
            populate_completed_last_event_at,
            migrations.RunPython.noop,
        ),
    ]
