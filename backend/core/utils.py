from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, time, timedelta
from zoneinfo import ZoneInfo
from django.conf import settings

from .models import Employee, Shift

DEFAULT_SHIFT_START = time(8, 0)
DEFAULT_SHIFT_END = time(17, 0)
DEFAULT_GRACE_MINUTES = 5

@dataclass
class ShiftRule:
    start_time: time
    end_time: time
    grace_minutes: int

def get_applicable_shift(employee: Employee | None) -> ShiftRule:
    if employee is None:
        return ShiftRule(DEFAULT_SHIFT_START, DEFAULT_SHIFT_END, DEFAULT_GRACE_MINUTES)

    s = Shift.objects.filter(applies_to_employee=employee).order_by("-id").first()
    if s:
        return ShiftRule(s.start_time, s.end_time, s.grace_minutes)

    s = Shift.objects.filter(applies_to_department=employee.department, applies_to_employee__isnull=True).order_by("-id").first()
    if s:
        return ShiftRule(s.start_time, s.end_time, s.grace_minutes)

    s = Shift.objects.filter(applies_to_department__isnull=True, applies_to_employee__isnull=True).order_by("-id").first()
    if s:
        return ShiftRule(s.start_time, s.end_time, s.grace_minutes)

    return ShiftRule(DEFAULT_SHIFT_START, DEFAULT_SHIFT_END, DEFAULT_GRACE_MINUTES)

def _shift_bounds_local(dt_utc: datetime, rule: ShiftRule):
    tz = ZoneInfo(getattr(settings, "TIME_ZONE", "UTC") or "UTC")
    dt_local = dt_utc.astimezone(tz)
    shift_start = datetime.combine(dt_local.date(), rule.start_time, tzinfo=tz)
    shift_end = datetime.combine(dt_local.date(), rule.end_time, tzinfo=tz)
    if shift_end <= shift_start:
        shift_end = shift_end + timedelta(days=1)
    grace = timedelta(minutes=int(rule.grace_minutes))
    return shift_start, shift_end, grace

def compute_late_minutes(clock_in_utc: datetime, rule: ShiftRule) -> int:
    shift_start, _shift_end, grace = _shift_bounds_local(clock_in_utc, rule)
    threshold = shift_start + grace
    diff = (clock_in_utc.astimezone(threshold.tzinfo) - threshold).total_seconds() / 60.0
    return int(diff) if diff > 0 else 0

def compute_overtime_minutes(clock_out_utc: datetime, rule: ShiftRule) -> int:
    _shift_start, shift_end, grace = _shift_bounds_local(clock_out_utc, rule)
    threshold = shift_end + grace
    diff = (clock_out_utc.astimezone(threshold.tzinfo) - threshold).total_seconds() / 60.0
    return int(diff) if diff > 0 else 0

def late_deduction_amount(late_minutes: int) -> float:
    return round((max(int(late_minutes), 0) / 60.0) * float(getattr(settings, "LATE_DEDUCTION_PER_HOUR", 0.0)), 2)

def overtime_pay_amount(overtime_minutes: int) -> float:
    return round((max(int(overtime_minutes), 0) / 60.0) * float(getattr(settings, "OVERTIME_PAY_PER_HOUR", 0.0)), 2)
