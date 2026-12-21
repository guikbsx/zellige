"""`zellige/layout/save`: replace the screens."""

from typing import Any

from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant
import probatio

from .. import layout
from ..const import DOMAIN
from ..storage import SCREENS
from .common import require_loaded


@websocket_api.require_admin
@websocket_api.websocket_command(
    {
        probatio.Required("type"): f"{DOMAIN}/layout/save",
        probatio.Required("layout"): dict,
    }
)
@require_loaded
@websocket_api.async_response
async def save(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Check the whole document, then keep it."""
    screens = hass.data[SCREENS]
    try:
        document = layout.validate(msg["layout"], screens.domains)
    except probatio.Invalid as err:
        connection.send_error(msg["id"], "invalid_layout", str(err))
        return
    await screens.async_save(document)
    connection.send_result(msg["id"])
