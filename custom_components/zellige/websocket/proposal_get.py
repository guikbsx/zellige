"""`zellige/proposal/get`: the screen some rooms would make; nothing is kept."""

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
    proposal.EMPTY_AREA: "These rooms have no device to propose",
}
_AREA = probatio.All(str, probatio.Length(max=255))


@websocket_api.require_admin
@websocket_api.websocket_command(
    {
        probatio.Required("type"): f"{DOMAIN}/proposal/get",
        probatio.Optional("area_ids"): probatio.All(
            [_AREA], probatio.Length(min=1, max=layout.MAX_ROOMS)
        ),
        # A 0.3.0 editor names its one room this way.
        probatio.Optional("area_id"): _AREA,
        probatio.Optional("format", default=layout.DEFAULT_FORMAT): probatio.In(
            layout.FORMATS
        ),
        probatio.Optional("name"): probatio.All(str, probatio.Length(min=1, max=100)),
    }
)
@require_loaded
@websocket_api.async_response
async def get(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Answer the proposal of the rooms, or why there is none."""
    area_ids = msg.get("area_ids") or ([msg["area_id"]] if "area_id" in msg else [])
    if not area_ids:
        connection.send_error(msg["id"], "invalid_format", "area_ids is required")
        return
    screens = hass.data[SCREENS]
    taken = {fold(screen["name"]) for screen in screens.layout["screens"]}
    try:
        result = await proposal.async_propose(
            hass,
            screens.domains,
            area_ids,
            taken,
            msg["format"],
            name=msg.get("name"),
        )
    except proposal.ProposalError as err:
        connection.send_error(msg["id"], err.code, ERRORS[err.code])
        return
    connection.send_result(msg["id"], result)
