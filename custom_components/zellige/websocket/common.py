"""What the commands share."""

from functools import wraps
from typing import Any

from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant, callback

from ..const import DOMAIN


def require_loaded(
    command: websocket_api.WebSocketCommandHandler,
) -> websocket_api.WebSocketCommandHandler:
    """Answer `not_loaded` while Zellige is unloaded: the command stays (A-21)."""

    @callback
    @wraps(command)
    def checked(
        hass: HomeAssistant,
        connection: websocket_api.ActiveConnection,
        msg: dict[str, Any],
    ) -> None:
        if not hass.config_entries.async_loaded_entries(DOMAIN):
            connection.send_error(msg["id"], "not_loaded", "Zellige is not loaded")
            return
        command(hass, connection, msg)

    return checked
