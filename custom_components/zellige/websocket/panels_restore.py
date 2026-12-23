"""`zellige/panels/restore`: bring a deleted panel back (FR-050)."""

from typing import Any

from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant, callback
import probatio

from ..const import DOMAIN
from ..memory import MEMORY, PANEL_ID
from .common import remember, require_loaded


# For every account: the wall runs with an account without rights (A-23). It
# knows no identifier but the one it drew itself.
@websocket_api.websocket_command(
    {
        probatio.Required("type"): f"{DOMAIN}/panels/restore",
        probatio.Required("panel_id"): probatio.All(str, probatio.Match(PANEL_ID)),
    }
)
@require_loaded
@callback
def restore(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Take « Le rebrancher »: it comes back with its number and name, no screen."""
    remember(connection, msg, lambda: hass.data[MEMORY].async_restore(msg["panel_id"]))
