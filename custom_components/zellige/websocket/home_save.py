"""`zellige/home/save`: what is chosen for the generated "Home" screen."""

from typing import Any

from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant
import probatio

from .. import edit, layout
from ..const import DOMAIN
from ..storage import SCREENS
from .common import refuse_risky, require_loaded, write


@websocket_api.require_admin
@websocket_api.websocket_command(
    {
        probatio.Required("type"): f"{DOMAIN}/home/save",
        probatio.Required("base_rev"): layout.REVISION,
        probatio.Required("home"): dict,
        # A 0.3.0 editor names the format of the page it kept: there is none any more.
        probatio.Optional("format"): probatio.In(layout.FORMATS),
    }
)
@require_loaded
@websocket_api.async_response
async def save(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Check the whole document with the choices as they will be, then keep it."""
    screens = hass.data[SCREENS]
    row = msg["home"].get("actions")
    if refuse_risky(hass, connection, msg, "invalid_home", row):
        return
    await write(
        connection,
        msg,
        screens,
        lambda: edit.save_home(
            screens.layout, msg["base_rev"], msg["home"], screens.domains
        ),
    )
