"""`zellige/display/subscribe`: the dimming level of each screen, now and later."""

from typing import Any

from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant, callback
import probatio

from ..const import DOMAIN
from ..display import DISPLAY
from .common import require_loaded


# For every account, with no administrator rights asked: the wall runs with an account
# that has none (A-23, R21). It receives the level of every screen and keeps its own.
@websocket_api.websocket_command(
    {probatio.Required("type"): f"{DOMAIN}/display/subscribe"}
)
@require_loaded
@callback
def subscribe(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Follow the levels of the screens that have one."""
    display = hass.data[DISPLAY]

    @callback
    def send() -> None:
        connection.send_event(msg["id"], {"levels": display.levels})

    connection.subscriptions[msg["id"]] = display.async_listen(send)
    connection.send_result(msg["id"])
    send()
