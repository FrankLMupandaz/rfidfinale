from datetime import datetime, timezone as dt_timezone  # FIX: use stdlib timezone, not django's removed one
from zoneinfo import ZoneInfo

from django.conf import settings
from django.db.models import Sum, Avg
from django.db.models.functions import ExtractHour, ExtractMinute
from django.utils import timezone

from rest_framework import viewsets, status
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from .authentication import DeviceApiKeyAuthentication
from .models import Department, Employee, RFIDCard, Device, Shift, AttendanceEvent, OvertimeApproval
from .serializers import (
    DepartmentSerializer, EmployeeSerializer, RFIDCardSerializer,
    DeviceSerializer, DeviceCreateSerializer, ShiftSerializer,
    AttendanceEventSerializer, OvertimeApprovalSerializer,
)
from .utils import (
    get_applicable_shift,
    compute_late_minutes,
    compute_overtime_minutes,
    late_deduction_amount,
    overtime_pay_amount,
)

def parse_date(s):
    if not s:
        return None
    try:
        return datetime.strptime(s, "%Y-%m-%d").date()
    except ValueError:
        return None

# FIX: Use stdlib `datetime.timezone.utc` (imported above as dt_timezone) instead of
# `django.utils.timezone.utc`. Django 4.1 deprecated `timezone.utc` and Django 5.0
# removed it entirely. When this function was called on a Django 5.x deployment,
# `timezone.utc` raised an AttributeError, which was swallowed by the broad
# `except Exception` in the ingest view and silently returned the misleading error:
#   {"detail": "device_timestamp must be epoch seconds"}
# — making it look like the ESP32 was sending bad data when the problem was server-side.
def utc_from_epoch_seconds(epoch):
    return datetime.fromtimestamp(int(epoch), tz=dt_timezone.utc)

class HealthView(APIView):
    permission_classes = [AllowAny]
    def get(self, request):
        return Response({"status": "ok"})

class DepartmentViewSet(viewsets.ModelViewSet):
    queryset = Department.objects.all().order_by("name")
    serializer_class = DepartmentSerializer
    search_fields = ["name"]

class EmployeeViewSet(viewsets.ModelViewSet):
    queryset = Employee.objects.select_related("department").all().order_by("employee_code")
    serializer_class = EmployeeSerializer
    filterset_fields = ["department", "status"]
    search_fields = ["employee_code", "full_name"]

class RFIDCardViewSet(viewsets.ModelViewSet):
    queryset = RFIDCard.objects.select_related("employee", "employee__department").all().order_by("uid")
    serializer_class = RFIDCardSerializer
    filterset_fields = ["active", "employee"]
    search_fields = ["uid", "employee__full_name", "employee__employee_code"]

class DeviceViewSet(viewsets.ModelViewSet):
    queryset = Device.objects.all().order_by("id")
    serializer_class = DeviceSerializer
    filterset_fields = ["active"]
    search_fields = ["name", "location"]

    def get_serializer_class(self):
        if self.action == "create":
            return DeviceCreateSerializer
        return DeviceSerializer

class ShiftViewSet(viewsets.ModelViewSet):
    queryset = Shift.objects.select_related("applies_to_department", "applies_to_employee").all().order_by("id")
    serializer_class = ShiftSerializer
    filterset_fields = ["applies_to_department", "applies_to_employee"]

class AttendanceEventViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = AttendanceEvent.objects.select_related("employee", "employee__department", "device").all()
    serializer_class = AttendanceEventSerializer
    ordering_fields = ["device_timestamp", "server_timestamp", "late_minutes", "overtime_minutes"]
    search_fields = ["event_id", "uid", "employee__full_name", "employee__employee_code", "device__name"]

    def get_queryset(self):
        qs = super().get_queryset()
        department_id = self.request.query_params.get("department_id")
        employee_id = self.request.query_params.get("employee_id")
        date_from = parse_date(self.request.query_params.get("date_from"))
        date_to = parse_date(self.request.query_params.get("date_to"))

        if department_id:
            qs = qs.filter(employee__department_id=department_id)
        if employee_id:
            qs = qs.filter(employee_id=employee_id)
        if date_from:
            qs = qs.filter(device_timestamp__date__gte=date_from)
        if date_to:
            qs = qs.filter(device_timestamp__date__lte=date_to)
        return qs

class OvertimeApprovalViewSet(viewsets.ModelViewSet):
    queryset = OvertimeApproval.objects.select_related("attendance_event", "attendance_event__employee").all().order_by("-id")
    serializer_class = OvertimeApprovalSerializer
    filterset_fields = ["status"]

    def perform_update(self, serializer):
        obj = serializer.save()
        ev = obj.attendance_event
        ev.overtime_status = obj.status
        ev.save(update_fields=["overtime_status"])

        if obj.status in [AttendanceEvent.OT_APPROVED, AttendanceEvent.OT_REJECTED]:
            obj.approved_by = self.request.user
            obj.approved_at = timezone.now()
            obj.save(update_fields=["approved_by", "approved_at"])

class DeviceIngestView(APIView):
    authentication_classes = [DeviceApiKeyAuthentication]
    permission_classes = [AllowAny]

    def post(self, request):
        device = request.auth
        if device is None:
            return Response({"detail": "Device authentication required."}, status=status.HTTP_401_UNAUTHORIZED)

        event_id = request.data.get("event_id")
        uid = (request.data.get("uid") or "").replace(" ", "").upper()
        device_ts = request.data.get("device_timestamp")
        reader_location = request.data.get("reader_location", "")

        if not event_id or not uid or device_ts is None:
            return Response({"detail": "Missing event_id, uid, or device_timestamp"}, status=status.HTTP_400_BAD_REQUEST)

        # FIX: verbose error so the actual exception type and message are returned
        # in the response body instead of the generic "must be epoch seconds" message.
        # This makes diagnosing future problems much easier — the real error will show
        # up both in the ESP32 Serial Monitor and in the Render deployment logs.
        try:
            device_dt = utc_from_epoch_seconds(int(device_ts))
        except Exception as e:
            print("device_timestamp parse error:", repr(e))
            return Response(
                {"detail": f"device_timestamp parse failed: {type(e).__name__}: {e}"},
                status=status.HTTP_400_BAD_REQUEST,
            )

        existing = AttendanceEvent.objects.select_related("employee").filter(event_id=event_id).first()
        if existing:
            return Response({
                "event_id": existing.event_id,
                "uid": existing.uid,
                "employee_name": existing.employee.full_name if existing.employee else None,
                "event_type": existing.event_type,
                "late_minutes": existing.late_minutes,
                "overtime_minutes": existing.overtime_minutes,
                "overtime_status": existing.overtime_status,
                "late_deduction_amount": late_deduction_amount(existing.late_minutes),
                "overtime_pay_amount": overtime_pay_amount(existing.overtime_minutes),
            })

        card = RFIDCard.objects.select_related("employee", "employee__department").filter(uid=uid, active=True).first()
        employee = None
        if card and card.employee and card.employee.status == Employee.STATUS_ACTIVE:
            employee = card.employee

        if not employee:
            ev = AttendanceEvent.objects.create(
                event_id=event_id,
                device=device,
                uid=uid,
                employee=None,
                event_type=AttendanceEvent.TYPE_DENIED,
                reader_location=reader_location or "",
                device_timestamp=device_dt,
                late_minutes=0,
                overtime_minutes=0,
                overtime_status=AttendanceEvent.OT_NA,
            )
            return Response({
                "event_id": ev.event_id,
                "uid": ev.uid,
                "employee_name": None,
                "event_type": ev.event_type,
                "late_minutes": 0,
                "overtime_minutes": 0,
                "overtime_status": ev.overtime_status,
                "late_deduction_amount": 0.0,
                "overtime_pay_amount": 0.0,
            }, status=status.HTTP_200_OK)

        tz = ZoneInfo(getattr(settings, "TIME_ZONE", "UTC") or "UTC")
        target_date = device_dt.astimezone(tz).date()

        last = AttendanceEvent.objects.filter(
            employee=employee,
            device_timestamp__date=target_date
        ).exclude(event_type=AttendanceEvent.TYPE_DENIED).order_by("-device_timestamp").first()

        inferred = AttendanceEvent.TYPE_SCAN_OUT if (last and last.event_type == AttendanceEvent.TYPE_SCAN_IN) else AttendanceEvent.TYPE_SCAN_IN

        rule = get_applicable_shift(employee)
        late_minutes = 0
        overtime_minutes = 0
        overtime_status = AttendanceEvent.OT_NA

        if inferred == AttendanceEvent.TYPE_SCAN_IN:
            late_minutes = compute_late_minutes(device_dt, rule)
        else:
            overtime_minutes = compute_overtime_minutes(device_dt, rule)
            if overtime_minutes > 0:
                overtime_status = AttendanceEvent.OT_PENDING

        ev = AttendanceEvent.objects.create(
            event_id=event_id,
            device=device,
            uid=uid,
            employee=employee,
            event_type=inferred,
            reader_location=reader_location or "",
            device_timestamp=device_dt,
            late_minutes=late_minutes,
            overtime_minutes=overtime_minutes,
            overtime_status=overtime_status,
        )

        if overtime_status == AttendanceEvent.OT_PENDING:
            OvertimeApproval.objects.create(attendance_event=ev, status=OvertimeApproval.STATUS_PENDING)

        return Response({
            "event_id": ev.event_id,
            "uid": ev.uid,
            "employee_name": employee.full_name,
            "event_type": ev.event_type,
            "late_minutes": ev.late_minutes,
            "overtime_minutes": ev.overtime_minutes,
            "overtime_status": ev.overtime_status,
            "late_deduction_amount": late_deduction_amount(ev.late_minutes),
            "overtime_pay_amount": overtime_pay_amount(ev.overtime_minutes),
        }, status=status.HTTP_201_CREATED)

class LatenessReportView(APIView):
    def get(self, request):
        department_id = request.query_params.get("department_id")
        employee_id = request.query_params.get("employee_id")
        date_from = parse_date(request.query_params.get("date_from"))
        date_to = parse_date(request.query_params.get("date_to"))

        qs = AttendanceEvent.objects.exclude(event_type=AttendanceEvent.TYPE_DENIED).filter(late_minutes__gt=0)
        if department_id:
            qs = qs.filter(employee__department_id=department_id)
        if employee_id:
            qs = qs.filter(employee_id=employee_id)
        if date_from:
            qs = qs.filter(device_timestamp__date__gte=date_from)
        if date_to:
            qs = qs.filter(device_timestamp__date__lte=date_to)

        rows = []
        for row in qs.values(
            "employee_id",
            "employee__full_name",
            "employee__department__name",
        ).annotate(total_late_minutes=Sum("late_minutes")).order_by("-total_late_minutes"):
            rows.append({
                **row,
                "late_deduction_amount": late_deduction_amount(row["total_late_minutes"]),
            })
        return Response(rows)

class ClockTimesReportView(APIView):
    def get(self, request):
        department_id = request.query_params.get("department_id")
        employee_id = request.query_params.get("employee_id")
        date_from = parse_date(request.query_params.get("date_from"))
        date_to = parse_date(request.query_params.get("date_to"))

        base = AttendanceEvent.objects.exclude(event_type=AttendanceEvent.TYPE_DENIED).filter(employee__isnull=False)
        if department_id:
            base = base.filter(employee__department_id=department_id)
        if employee_id:
            base = base.filter(employee_id=employee_id)
        if date_from:
            base = base.filter(device_timestamp__date__gte=date_from)
        if date_to:
            base = base.filter(device_timestamp__date__lte=date_to)

        minutes_since_midnight = (ExtractHour("device_timestamp") * 60) + ExtractMinute("device_timestamp")

        ins = base.filter(event_type=AttendanceEvent.TYPE_SCAN_IN).values(
            "employee_id", "employee__full_name", "employee__department__name"
        ).annotate(avg_in_min=Avg(minutes_since_midnight)).order_by("employee__full_name")

        outs = base.filter(event_type=AttendanceEvent.TYPE_SCAN_OUT).values("employee_id").annotate(avg_out_min=Avg(minutes_since_midnight))
        out_map = {r["employee_id"]: r["avg_out_min"] for r in outs}

        results = []
        for r in ins:
            results.append({
                "employee_id": r["employee_id"],
                "employee_name": r["employee__full_name"],
                "department_name": r["employee__department__name"],
                "avg_clock_in_min": int(r["avg_in_min"]) if r["avg_in_min"] is not None else None,
                "avg_clock_out_min": int(out_map.get(r["employee_id"])) if out_map.get(r["employee_id"]) is not None else None,
            })
        return Response(results)

class OvertimeReportView(APIView):
    def get(self, request):
        department_id = request.query_params.get("department_id")
        employee_id = request.query_params.get("employee_id")
        date_from = parse_date(request.query_params.get("date_from"))
        date_to = parse_date(request.query_params.get("date_to"))
        status_q = request.query_params.get("status")

        qs = AttendanceEvent.objects.exclude(event_type=AttendanceEvent.TYPE_DENIED).filter(overtime_minutes__gt=0)
        if department_id:
            qs = qs.filter(employee__department_id=department_id)
        if employee_id:
            qs = qs.filter(employee_id=employee_id)
        if date_from:
            qs = qs.filter(device_timestamp__date__gte=date_from)
        if date_to:
            qs = qs.filter(device_timestamp__date__lte=date_to)
        if status_q:
            qs = qs.filter(overtime_status=status_q)

        totals = []
        for row in qs.values("overtime_status").annotate(total_overtime_minutes=Sum("overtime_minutes")).order_by("overtime_status"):
            totals.append({
                **row,
                "overtime_pay_amount": overtime_pay_amount(row["total_overtime_minutes"]),
            })

        by_employee = []
        for row in qs.values("employee_id", "employee__full_name", "employee__department__name").annotate(
            total_overtime_minutes=Sum("overtime_minutes")
        ).order_by("-total_overtime_minutes"):
            by_employee.append({
                **row,
                "overtime_pay_amount": overtime_pay_amount(row["total_overtime_minutes"]),
            })

        return Response({"totals_by_status": totals, "totals_by_employee": by_employee})

class DashboardSummaryView(APIView):
    def get(self, request):
        d = parse_date(request.query_params.get("date")) or timezone.now().date()
        qs = AttendanceEvent.objects.select_related("employee", "employee__department").filter(device_timestamp__date=d)

        recent = qs.order_by("-device_timestamp")[:25]
        total_late_minutes = qs.exclude(event_type=AttendanceEvent.TYPE_DENIED).aggregate(v=Sum("late_minutes"))["v"] or 0
        total_overtime_minutes = qs.exclude(event_type=AttendanceEvent.TYPE_DENIED).aggregate(v=Sum("overtime_minutes"))["v"] or 0
        return Response({
            "date": str(d),
            "total_events": qs.count(),
            "denied_events": qs.filter(event_type=AttendanceEvent.TYPE_DENIED).count(),
            "late_events": qs.filter(late_minutes__gt=0).count(),
            "pending_overtime_events": qs.filter(overtime_status=AttendanceEvent.OT_PENDING).count(),
            "total_late_minutes": total_late_minutes,
            "total_overtime_minutes": total_overtime_minutes,
            "late_deduction_total": late_deduction_amount(total_late_minutes),
            "overtime_pay_total": overtime_pay_amount(total_overtime_minutes),
            "recent_events": AttendanceEventSerializer(recent, many=True).data,
        })