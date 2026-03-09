from django.contrib import admin
from .models import Department, Employee, RFIDCard, Device, Shift, AttendanceEvent, OvertimeApproval

admin.site.register(Department)
admin.site.register(Employee)
admin.site.register(RFIDCard)
admin.site.register(Device)
admin.site.register(Shift)
admin.site.register(AttendanceEvent)
admin.site.register(OvertimeApproval)
