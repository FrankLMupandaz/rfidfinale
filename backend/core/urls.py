from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import (
    HealthView,
    DepartmentViewSet, EmployeeViewSet, RFIDCardViewSet, DeviceViewSet, ShiftViewSet,
    AttendanceEventViewSet, OvertimeApprovalViewSet,
    DeviceIngestView,
    LatenessReportView, ClockTimesReportView, OvertimeReportView,
    DashboardSummaryView,
)

router = DefaultRouter()
router.register(r"departments", DepartmentViewSet)
router.register(r"employees", EmployeeViewSet)
router.register(r"cards", RFIDCardViewSet)
router.register(r"devices", DeviceViewSet)
router.register(r"shifts", ShiftViewSet)
router.register(r"events", AttendanceEventViewSet, basename="events")
router.register(r"overtime-approvals", OvertimeApprovalViewSet)

urlpatterns = [
    path("health/", HealthView.as_view()),
    path("", include(router.urls)),
    path("device/events/ingest/", DeviceIngestView.as_view()),
    path("reports/lateness/", LatenessReportView.as_view()),
    path("reports/clock-times/", ClockTimesReportView.as_view()),
    path("reports/overtime/", OvertimeReportView.as_view()),
    path("dashboard/summary/", DashboardSummaryView.as_view()),
]
