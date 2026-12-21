"""`zellige/icons/get`: the paths of Home Assistant's icons, for the wall."""

from typing import Any

from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant
import probatio

from .. import mdi
from ..const import DOMAIN
from .common import require_loaded

MAX_NAMES = 200

# `mdi:lightbulb` or `lightbulb`: the names of the icon set, in lowercase.
_NAME = probatio.All(
    str, probatio.Length(max=64), probatio.Match(r"^(mdi:)?[a-z0-9]+(-[a-z0-9]+)*\Z")
)


# For every account: a wall panel has no administrator rights (FR-025).
@websocket_api.websocket_command(
    {
        probatio.Required("type"): f"{DOMAIN}/icons/get",
        # Counted first: a list of a million names is refused before any is looked at.
        probatio.Required("names"): probatio.All(
            probatio.Length(max=MAX_NAMES), [_NAME]
        ),
    }
)
@require_loaded
@websocket_api.async_response
async def get(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Answer the paths found; an icon that is missing is simply absent."""
    icons = await mdi.async_read_icons(hass, msg["names"])
    connection.send_result(msg["id"], {"icons": icons})
