"""`zellige/rooms/subscribe`: what the wall shows of the rooms."""

from typing import Any

from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant, callback
import probatio

from .. import rooms
from ..const import DOMAIN
from .common import require_loaded


# For every account: a wall panel has no administrator rights (FR-025).
@websocket_api.websocket_command(
    {probatio.Required("type"): f"{DOMAIN}/rooms/subscribe"}
)
@require_loaded
@callback
def subscribe(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Follow the rooms."""
    sent: rooms.Rooms | None = None

    @callback
    def send() -> None:
        nonlocal sent
        current = rooms.async_snapshot(hass, connection.user)
        # Most registry changes do not touch what the wall shows.
        if current != sent:
            sent = current
            connection.send_event(msg["id"], current)

    connection.subscriptions[msg["id"]] = rooms.async_listen(hass, send)
    connection.send_result(msg["id"])
    send()
