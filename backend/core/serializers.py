from rest_framework import serializers
from .models import Department, Employee, RFIDCard, Device, Shift, AttendanceEvent, OvertimeApproval
from .utils import late_deduction_amount, overtime_pay_amount

class DepartmentSerializer(serializers.ModelSerializer):
    class Meta:
        model = Department
        fields = ["id", "name"]

class EmployeeSerializer(serializers.ModelSerializer):
    department_name = serializers.CharField(source="department.name", read_only=True)

    class Meta:
        model = Employee
        fields = ["id", "employee_code", "full_name", "department", "department_name", "status"]

class RFIDCardSerializer(serializers.ModelSerializer):
    employee_name = serializers.CharField(source="employee.full_name", read_only=True)

    class Meta:
        model = RFIDCard
        fields = ["id", "uid", "employee", "employee_name", "active"]

class DeviceSerializer(serializers.ModelSerializer):
    class Meta:
        model = Device
        fields = ["id", "name", "location", "active", "created_at"]
        read_only_fields = ["created_at"]

class DeviceCreateSerializer(serializers.ModelSerializer):
    api_key = serializers.CharField(write_only=True, min_length=16)
    api_key_once = serializers.CharField(read_only=True)

    class Meta:
        model = Device
        fields = ["id", "name", "location", "active", "api_key", "api_key_once", "created_at"]
        read_only_fields = ["id", "api_key_once", "created_at"]

    def create(self, validated_data):
        raw_key = validated_data.pop("api_key")
        device = Device(**validated_data)
        device.set_api_key(raw_key)
        device.save()
        device.api_key_once = raw_key
        return device

    def to_representation(self, instance):
        rep = super().to_representation(instance)
        rep["api_key_once"] = getattr(instance, "api_key_once", None)
        rep.pop("api_key", None)
        return rep

class ShiftSerializer(serializers.ModelSerializer):
    class Meta:
        model = Shift
        fields = ["id", "applies_to_department", "applies_to_employee", "start_time", "end_time", "grace_minutes"]

class AttendanceEventSerializer(serializers.ModelSerializer):
    employee_name = serializers.CharField(source="employee.full_name", read_only=True)
    department_name = serializers.CharField(source="employee.department.name", read_only=True)
    device_name = serializers.CharField(source="device.name", read_only=True)
    late_deduction_amount = serializers.SerializerMethodField()
    overtime_pay_amount = serializers.SerializerMethodField()

    class Meta:
        model = AttendanceEvent
        fields = [
            "id", "event_id", "device", "device_name", "uid",
            "employee", "employee_name", "department_name",
            "event_type", "reader_location",
            "device_timestamp", "server_timestamp",
            "late_minutes", "overtime_minutes", "overtime_status",
            "late_deduction_amount", "overtime_pay_amount",
        ]

    def get_late_deduction_amount(self, obj):
        return late_deduction_amount(obj.late_minutes)

    def get_overtime_pay_amount(self, obj):
        return overtime_pay_amount(obj.overtime_minutes)

class OvertimeApprovalSerializer(serializers.ModelSerializer):
    employee_name = serializers.CharField(source="attendance_event.employee.full_name", read_only=True)
    event_id = serializers.CharField(source="attendance_event.event_id", read_only=True)
    overtime_minutes = serializers.IntegerField(source="attendance_event.overtime_minutes", read_only=True)
    overtime_pay_amount = serializers.SerializerMethodField()
    device_timestamp = serializers.DateTimeField(source="attendance_event.device_timestamp", read_only=True)

    class Meta:
        model = OvertimeApproval
        fields = [
            "id", "attendance_event", "event_id", "employee_name", "status", "approved_by", "approved_at", "note",
            "overtime_minutes", "overtime_pay_amount", "device_timestamp",
        ]
        read_only_fields = ["approved_by", "approved_at"]

    def get_overtime_pay_amount(self, obj):
        return overtime_pay_amount(obj.attendance_event.overtime_minutes)
