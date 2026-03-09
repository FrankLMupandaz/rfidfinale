from django.db import models
from django.contrib.auth.hashers import make_password, check_password
from django.contrib.auth import get_user_model

User = get_user_model()

class Department(models.Model):
    name = models.CharField(max_length=120, unique=True)

    def __str__(self) -> str:
        return self.name

class Employee(models.Model):
    STATUS_ACTIVE = "ACTIVE"
    STATUS_INACTIVE = "INACTIVE"
    STATUS_CHOICES = [
        (STATUS_ACTIVE, "Active"),
        (STATUS_INACTIVE, "Inactive"),
    ]

    employee_code = models.CharField(max_length=64, unique=True)
    full_name = models.CharField(max_length=160)
    department = models.ForeignKey(Department, on_delete=models.PROTECT, related_name="employees")
    status = models.CharField(max_length=16, choices=STATUS_CHOICES, default=STATUS_ACTIVE)

    def __str__(self) -> str:
        return f"{self.employee_code} - {self.full_name}"

class RFIDCard(models.Model):
    uid = models.CharField(max_length=64, unique=True)
    employee = models.ForeignKey(Employee, null=True, blank=True, on_delete=models.SET_NULL, related_name="cards")
    active = models.BooleanField(default=True)

    def save(self, *args, **kwargs):
        self.uid = (self.uid or "").replace(" ", "").upper()
        super().save(*args, **kwargs)

    def __str__(self) -> str:
        return self.uid

class Device(models.Model):
    name = models.CharField(max_length=120)
    location = models.CharField(max_length=120, blank=True, default="")
    api_key_hash = models.CharField(max_length=256)
    active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def set_api_key(self, raw_key: str) -> None:
        self.api_key_hash = make_password(raw_key)

    def check_api_key(self, raw_key: str) -> bool:
        return check_password(raw_key, self.api_key_hash)

    def __str__(self) -> str:
        return f"{self.name} ({self.location})"

class Shift(models.Model):
    applies_to_department = models.ForeignKey(Department, null=True, blank=True, on_delete=models.CASCADE, related_name="shifts")
    applies_to_employee = models.ForeignKey(Employee, null=True, blank=True, on_delete=models.CASCADE, related_name="shifts")
    start_time = models.TimeField()
    end_time = models.TimeField()
    grace_minutes = models.PositiveIntegerField(default=5)

    def __str__(self) -> str:
        if self.applies_to_employee_id:
            scope = f"Employee {self.applies_to_employee_id}"
        elif self.applies_to_department_id:
            scope = f"Department {self.applies_to_department_id}"
        else:
            scope = "Default"
        return f"{scope}: {self.start_time}-{self.end_time} (+{self.grace_minutes}m)"

class AttendanceEvent(models.Model):
    TYPE_SCAN_IN = "SCAN_INFERRED_IN"
    TYPE_SCAN_OUT = "SCAN_INFERRED_OUT"
    TYPE_DENIED = "DENIED"
    TYPE_CHOICES = [
        (TYPE_SCAN_IN, "Scan inferred IN"),
        (TYPE_SCAN_OUT, "Scan inferred OUT"),
        (TYPE_DENIED, "Denied"),
    ]

    OT_NA = "N_A"
    OT_PENDING = "PENDING"
    OT_APPROVED = "APPROVED"
    OT_REJECTED = "REJECTED"
    OT_CHOICES = [
        (OT_NA, "N/A"),
        (OT_PENDING, "Pending"),
        (OT_APPROVED, "Approved"),
        (OT_REJECTED, "Rejected"),
    ]

    event_id = models.CharField(max_length=128, unique=True)
    device = models.ForeignKey(Device, on_delete=models.PROTECT, related_name="events")
    uid = models.CharField(max_length=64)
    employee = models.ForeignKey(Employee, null=True, blank=True, on_delete=models.SET_NULL, related_name="attendance_events")
    event_type = models.CharField(max_length=24, choices=TYPE_CHOICES)
    reader_location = models.CharField(max_length=120, blank=True, default="")

    device_timestamp = models.DateTimeField()
    server_timestamp = models.DateTimeField(auto_now_add=True)

    late_minutes = models.IntegerField(default=0)
    overtime_minutes = models.IntegerField(default=0)
    overtime_status = models.CharField(max_length=16, choices=OT_CHOICES, default=OT_NA)

    class Meta:
        indexes = [
            models.Index(fields=["employee", "device_timestamp"]),
            models.Index(fields=["uid", "device_timestamp"]),
            models.Index(fields=["overtime_status"]),
        ]
        ordering = ["-device_timestamp"]

    def save(self, *args, **kwargs):
        self.uid = (self.uid or "").replace(" ", "").upper()
        super().save(*args, **kwargs)

class OvertimeApproval(models.Model):
    STATUS_PENDING = AttendanceEvent.OT_PENDING
    STATUS_APPROVED = AttendanceEvent.OT_APPROVED
    STATUS_REJECTED = AttendanceEvent.OT_REJECTED
    STATUS_CHOICES = [
        (STATUS_PENDING, "Pending"),
        (STATUS_APPROVED, "Approved"),
        (STATUS_REJECTED, "Rejected"),
    ]

    attendance_event = models.OneToOneField(AttendanceEvent, on_delete=models.CASCADE, related_name="overtime_approval")
    status = models.CharField(max_length=16, choices=STATUS_CHOICES, default=STATUS_PENDING)
    approved_by = models.ForeignKey(User, null=True, blank=True, on_delete=models.SET_NULL, related_name="overtime_approvals")
    approved_at = models.DateTimeField(null=True, blank=True)
    note = models.TextField(blank=True, default="")
