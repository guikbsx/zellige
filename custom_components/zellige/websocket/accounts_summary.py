"""`zellige/accounts/summary`: whether an account without rights exists."""

from typing import Any

from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant
import probatio

from ..const import DOMAIN
from .common import require_loaded


# Administrators only: a wall panel account has no business knowing of accounts.
@websocket_api.require_admin
@websocket_api.websocket_command(
    {probatio.Required("type"): f"{DOMAIN}/accounts/summary"}
)
@require_loaded
@websocket_api.async_response
async def summary(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Say whether a wall account exists: no name and no list leave (FR-046)."""
    users = await hass.auth.async_get_users()
    connection.send_result(
        msg["id"],
        {
            "has_non_admin": any(
                user.is_active and not user.is_admin and not user.system_generated
                for user in users
            )
        },
    )
