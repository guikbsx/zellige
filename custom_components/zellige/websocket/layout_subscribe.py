"""`zellige/layout/subscribe`: the screens, now and on every change."""

from typing import Any

from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant, callback
import probatio

from ..const import DOMAIN
from ..storage import SCREENS
from .common import require_loaded


# For every account: a wall panel has no administrator rights (FR-025).
@websocket_api.websocket_command(
    {probatio.Required("type"): f"{DOMAIN}/layout/subscribe"}
)
@require_loaded
@callback
def subscribe(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Follow the layout document."""
    screens = hass.data[SCREENS]

    @callback
    def send() -> None:
        connection.send_event(
            msg["id"],
            {
                "layout": screens.layout,
                "wall": screens.wall,
                "unreadable": screens.unreadable,
            },
        )

    connection.subscriptions[msg["id"]] = screens.async_listen(send)
    connection.send_result(msg["id"])
    send()
