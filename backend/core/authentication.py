from typing import Optional, Tuple
from rest_framework.authentication import BaseAuthentication
from rest_framework.exceptions import AuthenticationFailed
from .models import Device

class DeviceApiKeyAuthentication(BaseAuthentication):
    # Device auth: expects JSON body {device_id, api_key} for the ingest endpoint.
    def authenticate(self, request) -> Optional[Tuple[None, Device]]:
        if request.path.rstrip("/").endswith("/api/device/events/ingest"):
            device_id = request.data.get("device_id")
            api_key = request.data.get("api_key")
            if not device_id or not api_key:
                raise AuthenticationFailed("Missing device_id or api_key")

            try:
                device = Device.objects.get(id=device_id, active=True)
            except Device.DoesNotExist:
                raise AuthenticationFailed("Invalid device")

            if not device.check_api_key(api_key):
                raise AuthenticationFailed("Invalid api_key")

            return (None, device)
        return None
