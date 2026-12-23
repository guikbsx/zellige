"""`zellige/panels/follow`: whether a panel was deleted or dissociated."""

from typing import Any

from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant, callback
import probatio

from ..const import DOMAIN
from ..memory import MEMORY, PANEL_ID
from .common import require_loaded


# For every account: the wall runs with an account without rights (A-23). It
# knows no identifier but the one it drew itself.
@websocket_api.websocket_command(
    {
        probatio.Required("type"): f"{DOMAIN}/panels/follow",
        probatio.Required("panel_id"): probatio.All(str, probatio.Match(PANEL_ID)),
    }
)
@require_loaded
@callback
def follow(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Send `linked`, `dissociated` or `deleted`, now and on every change."""
    memory = hass.data[MEMORY]
    sent: str | None = None

    @callback
    def send() -> None:
        nonlocal sent
        state = memory.state_of(msg["panel_id"])
        if state != sent:
            sent = state
            connection.send_event(msg["id"], {"state": state})

    connection.subscriptions[msg["id"]] = memory.async_listen_states(send)
    connection.send_result(msg["id"])
    send()
