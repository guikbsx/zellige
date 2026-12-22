"""`zellige/suggestions/restore`: take a suggestion back into account."""

from typing import Any

from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant, callback
import probatio

from ..const import DOMAIN
from ..memory import MEMORY
from .common import MARK, require_loaded, screen_known


@websocket_api.require_admin
@websocket_api.websocket_command(
    {probatio.Required("type"): f"{DOMAIN}/suggestions/restore", **MARK}
)
@require_loaded
@callback
def restore(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Drop the mark; one that is not there is not an error."""
    if not screen_known(hass, connection, msg):
        return
    hass.data[MEMORY].async_unmark(msg["screen_id"], msg["kind"], msg["entity_id"])
    connection.send_result(msg["id"])
