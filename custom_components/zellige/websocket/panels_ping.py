"""`zellige/panels/ping`: a wall says it is there, which screen it shows, and how."""

from typing import Any

from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant, callback
import probatio

from .. import edit
from ..const import DOMAIN
from ..layout import HOME_SCREEN_ID
from ..memory import MEMORY, PAGES, PANEL_ID
from ..storage import SCREENS
from .common import remember, require_loaded


# For every account, with no administrator rights asked: the wall panel runs with an
# account that has none (A-23). It sends an identifier it drew itself, the screen, and
# the page in front and whether it sleeps: the two last are optional, a wall of the
# version before them does not send them and stays valid (R21).
@websocket_api.websocket_command(
    {
        probatio.Required("type"): f"{DOMAIN}/panels/ping",
        probatio.Required("panel_id"): probatio.All(str, probatio.Match(PANEL_ID)),
        probatio.Required("screen_id"): probatio.Any(
            None, probatio.All(str, probatio.Length(max=edit.MAX_ID_LENGTH))
        ),
        probatio.Optional("page"): probatio.Any(None, probatio.In(PAGES)),
        probatio.Optional("asleep"): bool,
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
    known = {screen["id"] for screen in hass.data[SCREENS].layout["screens"]}
    if screen_id not in {HOME_SCREEN_ID, *known}:
        screen_id = None
    remember(
        connection,
        msg,
        lambda: hass.data[MEMORY].async_ping(
            msg["panel_id"],
            screen_id,
            page=msg.get("page"),
            asleep=msg.get("asleep"),
        ),
    )
