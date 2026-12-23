"""`zellige/panels/forget`: what a 0.3.0 editor calls to remove a panel."""

from typing import Any

from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant, callback
import probatio

from ..const import DOMAIN
from ..memory import MEMORY, PANEL_ID
from .common import remember, require_loaded


@websocket_api.require_admin
@websocket_api.websocket_command(
    {
        probatio.Required("type"): f"{DOMAIN}/panels/forget",
        probatio.Required("panel_id"): probatio.All(str, probatio.Match(PANEL_ID)),
    }
)
@require_loaded
@callback
def forget(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Delete it, as `zellige/panels/delete` does."""
    remember(connection, msg, lambda: hass.data[MEMORY].async_delete(msg["panel_id"]))
