"""`zellige/proposal/get`: the screen a room would make; nothing is kept."""

from typing import Any

from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant
import probatio

from .. import layout, proposal
from ..const import DOMAIN
from ..storage import SCREENS
from ..text import fold
from .common import require_loaded

# Reads the registries and the history, and keeps nothing.
ERRORS = {
    proposal.NOT_FOUND: "This room does not exist",
    proposal.EMPTY_AREA: "This room has no device to propose",
}


@websocket_api.require_admin
@websocket_api.websocket_command(
    {
        probatio.Required("type"): f"{DOMAIN}/proposal/get",
        probatio.Required("area_id"): probatio.All(str, probatio.Length(max=255)),
        probatio.Optional("format", default=layout.DEFAULT_FORMAT): probatio.In(
            layout.FORMATS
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
    """Answer the proposal of the room, or why there is none."""
    screens = hass.data[SCREENS]
    taken = {fold(screen["name"]) for screen in screens.layout["screens"]}
    try:
        result = await proposal.async_propose(
            hass, screens.domains, msg["area_id"], taken, msg["format"]
        )
    except proposal.ProposalError as err:
        connection.send_error(msg["id"], err.code, ERRORS[err.code])
        return
    connection.send_result(msg["id"], result)
