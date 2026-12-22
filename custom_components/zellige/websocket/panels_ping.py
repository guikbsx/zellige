"""`zellige/panels/ping`: a wall says it is there, and which screen it shows."""

from typing import Any

from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant, callback
import probatio

from .. import edit
from ..const import DOMAIN
from ..memory import MEMORY, PANEL_ID
from ..storage import SCREENS
from .common import remember, require_loaded


# For every account, with no administrator rights asked: the wall panel runs with an
# account that has none (A-23). It sends nothing but an identifier it drew itself.
@websocket_api.websocket_command(
    {
        probatio.Required("type"): f"{DOMAIN}/panels/ping",
        probatio.Required("panel_id"): probatio.All(str, probatio.Match(PANEL_ID)),
        probatio.Required("screen_id"): probatio.Any(
            None, probatio.All(str, probatio.Length(max=edit.MAX_ID_LENGTH))
        ),
    }
)
@require_loaded
@callback
def ping(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Take the signal; a screen that does not exist is the waiting screen."""
    screen_id = msg["screen_id"]
    if screen_id not in {
        screen["id"] for screen in hass.data[SCREENS].layout["screens"]
    }:
        screen_id = None
    remember(
        connection,
        msg,
        lambda: hass.data[MEMORY].async_ping(msg["panel_id"], screen_id),
    )
