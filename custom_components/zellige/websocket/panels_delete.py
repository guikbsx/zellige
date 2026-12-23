"""`zellige/panels/delete`: remove a panel, even one that is online (FR-050)."""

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
        probatio.Required("type"): f"{DOMAIN}/panels/delete",
        probatio.Required("panel_id"): probatio.All(str, probatio.Match(PANEL_ID)),
    }
)
@require_loaded
@callback
def delete(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Mark it deleted: its wall says so, and it does not come back by itself."""
    remember(connection, msg, lambda: hass.data[MEMORY].async_delete(msg["panel_id"]))
