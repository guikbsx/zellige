"""`zellige/screens/create`: add a screen, to which the server gives an id."""

from typing import Any

from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant
import probatio

from .. import edit
from ..const import DOMAIN
from ..storage import SCREENS
from .common import refuse_risky, require_loaded, write


@websocket_api.require_admin
@websocket_api.websocket_command(
    {
        probatio.Required("type"): f"{DOMAIN}/screens/create",
        probatio.Required("screen"): dict,
    }
)
@require_loaded
@websocket_api.async_response
async def create(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Check the whole document with the new screen, then keep it."""
    screens = hass.data[SCREENS]
    row = msg["screen"].get("actions")
    if refuse_risky(hass, connection, msg, "invalid_screen", row):
        return
    await write(
        connection,
        msg,
        screens,
        lambda: edit.create(screens.layout, msg["screen"], screens.domains),
    )
