"""`zellige/panels/dissociate`: send a panel back to the list of screens (FR-051)."""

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
        probatio.Required("type"): f"{DOMAIN}/panels/dissociate",
        probatio.Required("panel_id"): probatio.All(str, probatio.Match(PANEL_ID)),
    }
)
@require_loaded
@callback
def dissociate(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Take its screen from it; it stays known."""
    remember(
        connection, msg, lambda: hass.data[MEMORY].async_dissociate(msg["panel_id"])
    )
