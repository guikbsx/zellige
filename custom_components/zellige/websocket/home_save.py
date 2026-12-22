"""`zellige/home/save`: replace the shared "Home" page of one format."""

from typing import Any

from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant
import probatio

from .. import edit, layout
from ..const import DOMAIN
from ..storage import SCREENS
from .common import require_loaded, write


@websocket_api.require_admin
@websocket_api.websocket_command(
    {
        probatio.Required("type"): f"{DOMAIN}/home/save",
        probatio.Required("base_rev"): layout.REVISION,
        probatio.Required("home"): dict,
        # A client of 0.1.0 sends none: it writes the square page.
        probatio.Optional("format", default=layout.DEFAULT_FORMAT): probatio.In(
            layout.FORMATS
        ),
    }
)
@require_loaded
@websocket_api.async_response
async def save(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Check the whole document with the page as it will be, then keep it."""
    screens = hass.data[SCREENS]
    await write(
        connection,
        msg,
        screens,
        lambda: edit.save_home(
            screens.layout,
            msg["base_rev"],
            msg["home"],
            screens.domains,
            msg["format"],
        ),
    )
