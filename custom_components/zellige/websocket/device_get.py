"""`zellige/device/get`: what else the device of an entity has, for its full screen."""

from typing import Any

from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant, callback
import probatio

from .. import siblings
from ..const import DOMAIN
from ..memory import MAX_ENTITY_ID_LENGTH
from .common import require_loaded


# For every account: it only reads, and a wall panel has no administrator rights.
@websocket_api.websocket_command(
    {
        probatio.Required("type"): f"{DOMAIN}/device/get",
        probatio.Required("entity_id"): probatio.All(
            str, probatio.Length(min=1, max=MAX_ENTITY_ID_LENGTH)
        ),
    }
)
@require_loaded
@callback
def get(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Answer the other entities of the device, or `not_found`."""
    entities = siblings.async_of(hass, connection.user, msg["entity_id"])
    if entities is None:
        connection.send_error(msg["id"], "not_found", "This entity does not exist")
        return
    players = siblings.async_players(hass, connection.user, msg["entity_id"])
    connection.send_result(msg["id"], {"entities": entities, "players": players})
