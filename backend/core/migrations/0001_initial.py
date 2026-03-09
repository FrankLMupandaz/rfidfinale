from django.db import migrations, models
import django.db.models.deletion
from django.conf import settings

class Migration(migrations.Migration):
    initial = True
    dependencies = [migrations.swappable_dependency(settings.AUTH_USER_MODEL)]

    operations = [
        migrations.CreateModel(
            name="Department",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("name", models.CharField(max_length=120, unique=True)),
            ],
        ),
        migrations.CreateModel(
            name="Employee",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("employee_code", models.CharField(max_length=64, unique=True)),
                ("full_name", models.CharField(max_length=160)),
                ("status", models.CharField(choices=[("ACTIVE", "Active"), ("INACTIVE", "Inactive")], default="ACTIVE", max_length=16)),
                ("department", models.ForeignKey(on_delete=django.db.models.deletion.PROTECT, related_name="employees", to="core.department")),
            ],
        ),
        migrations.CreateModel(
            name="RFIDCard",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("uid", models.CharField(max_length=64, unique=True)),
                ("active", models.BooleanField(default=True)),
                ("employee", models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name="cards", to="core.employee")),
            ],
        ),
        migrations.CreateModel(
            name="Device",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("name", models.CharField(max_length=120)),
                ("location", models.CharField(blank=True, default="", max_length=120)),
                ("api_key_hash", models.CharField(max_length=256)),
                ("active", models.BooleanField(default=True)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
            ],
        ),
        migrations.CreateModel(
            name="Shift",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("start_time", models.TimeField()),
                ("end_time", models.TimeField()),
                ("grace_minutes", models.PositiveIntegerField(default=5)),
                ("applies_to_department", models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.CASCADE, related_name="shifts", to="core.department")),
                ("applies_to_employee", models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.CASCADE, related_name="shifts", to="core.employee")),
            ],
        ),
        migrations.CreateModel(
            name="AttendanceEvent",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("event_id", models.CharField(max_length=128, unique=True)),
                ("uid", models.CharField(max_length=64)),
                ("event_type", models.CharField(choices=[("SCAN_INFERRED_IN", "Scan inferred IN"), ("SCAN_INFERRED_OUT", "Scan inferred OUT"), ("DENIED", "Denied")], max_length=24)),
                ("reader_location", models.CharField(blank=True, default="", max_length=120)),
                ("device_timestamp", models.DateTimeField()),
                ("server_timestamp", models.DateTimeField(auto_now_add=True)),
                ("late_minutes", models.IntegerField(default=0)),
                ("overtime_minutes", models.IntegerField(default=0)),
                ("overtime_status", models.CharField(choices=[("N_A", "N/A"), ("PENDING", "Pending"), ("APPROVED", "Approved"), ("REJECTED", "Rejected")], default="N_A", max_length=16)),
                ("device", models.ForeignKey(on_delete=django.db.models.deletion.PROTECT, related_name="events", to="core.device")),
                ("employee", models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name="attendance_events", to="core.employee")),
            ],
            options={"ordering": ["-device_timestamp"]},
        ),
        migrations.CreateModel(
            name="OvertimeApproval",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("status", models.CharField(choices=[("PENDING", "Pending"), ("APPROVED", "Approved"), ("REJECTED", "Rejected")], default="PENDING", max_length=16)),
                ("approved_at", models.DateTimeField(blank=True, null=True)),
                ("note", models.TextField(blank=True, default="")),
                ("approved_by", models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name="overtime_approvals", to=settings.AUTH_USER_MODEL)),
                ("attendance_event", models.OneToOneField(on_delete=django.db.models.deletion.CASCADE, related_name="overtime_approval", to="core.attendanceevent")),
            ],
        ),
        migrations.AddIndex(model_name="attendanceevent", index=models.Index(fields=["employee", "device_timestamp"], name="core_att_emp_ts_idx")),
        migrations.AddIndex(model_name="attendanceevent", index=models.Index(fields=["uid", "device_timestamp"], name="core_att_uid_ts_idx")),
        migrations.AddIndex(model_name="attendanceevent", index=models.Index(fields=["overtime_status"], name="core_att_ot_idx")),
    ]
