from django.core.management.base import BaseCommand
from django.contrib.auth import get_user_model
from django.db import transaction
from datetime import time
import secrets

from core.models import Department, Employee, RFIDCard, Device, Shift

User = get_user_model()

class Command(BaseCommand):
    help = "Seed demo data (departments, employees, RFID cards, shifts, device, admin user)."

    @transaction.atomic
    def handle(self, *args, **options):
        dep1, _ = Department.objects.get_or_create(name="Operations")
        dep2, _ = Department.objects.get_or_create(name="Engineering")

        e1, _ = Employee.objects.get_or_create(
            employee_code="EMP-001",
            defaults={"full_name": "Frank Moyo", "department": dep1, "status": Employee.STATUS_ACTIVE},
        )
        e2, _ = Employee.objects.get_or_create(
            employee_code="EMP-002",
            defaults={"full_name": "Tinotenda M.", "department": dep2, "status": Employee.STATUS_ACTIVE},
        )
        e3, _ = Employee.objects.get_or_create(
            employee_code="EMP-003",
            defaults={"full_name": "Alex Sample", "department": dep1, "status": Employee.STATUS_ACTIVE},
        )

        RFIDCard.objects.get_or_create(uid="50139161", defaults={"employee": e1, "active": True})
        RFIDCard.objects.get_or_create(uid="16116A05", defaults={"employee": e2, "active": True})
        RFIDCard.objects.get_or_create(uid="A1B2C3D4", defaults={"employee": e3, "active": True})

        Shift.objects.get_or_create(
            applies_to_department=None,
            applies_to_employee=None,
            defaults={"start_time": time(8, 0), "end_time": time(17, 0), "grace_minutes": 5},
        )

        Shift.objects.get_or_create(
            applies_to_department=dep2,
            applies_to_employee=None,
            defaults={"start_time": time(8, 30), "end_time": time(17, 30), "grace_minutes": 5},
        )

        admin_user = User.objects.filter(username="admin").first()
        admin_password = None
        if not admin_user:
            admin_password = secrets.token_urlsafe(12)
            User.objects.create_superuser(username="admin", email="admin@example.com", password=admin_password)

        device = Device.objects.first()
        device_key = None
        if not device:
            device_key = secrets.token_urlsafe(24)
            device = Device(name="Front Door Reader", location="Front Door", active=True, api_key_hash="")
            device.set_api_key(device_key)
            device.save()

        self.stdout.write(self.style.SUCCESS("Demo data ready."))
        if admin_password:
            self.stdout.write(self.style.WARNING("Admin user created:"))
            self.stdout.write("  username: admin")
            self.stdout.write(f"  password: {admin_password}")
        else:
            self.stdout.write("Admin user already exists (username: admin).")

        if device_key:
            self.stdout.write(self.style.WARNING("Device created (API key shown once):"))
            self.stdout.write(f"  device_id: {device.id}")
            self.stdout.write(f"  api_key: {device_key}")
        else:
            self.stdout.write("Device already exists. Create a new device via API to receive an API key once.")
