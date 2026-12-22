"""`zellige/suggestions/ignore`: set a suggestion aside, « Ignorer » or « Garder »."""

from typing import Any

from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant
import probatio

from .. import suggestions
from ..const import DOMAIN
from ..memory import MEMORY
from .common import MARK, require_loaded, screen_known


@websocket_api.require_admin
@websocket_api.websocket_command(
    {probatio.Required("type"): f"{DOMAIN}/suggestions/ignore", **MARK}
)
@require_loaded
@websocket_api.async_response
async def ignore(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Keep the mark, which is in no screen: no `rev` moves (R6)."""
    if not screen_known(hass, connection, msg):
        return
    since = None
    if msg["kind"] == suggestions.UNREACHABLE:
        # The mark says which outage it is of: the one that holds now.
        for one in await hass.data[suggestions.SUGGESTIONS].async_situations():
            if (one["screen_id"], one["kind"], one["entity_id"]) == (
                msg["screen_id"],
                msg["kind"],
                msg["entity_id"],
            ):
                since = one["since"]
    hass.data[MEMORY].async_mark(msg["screen_id"], msg["kind"], msg["entity_id"], since)
    connection.send_result(msg["id"])
