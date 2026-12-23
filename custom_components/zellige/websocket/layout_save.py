"""`zellige/layout/save`: replace the whole document, for the tools."""

from typing import Any

from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant
import probatio

from .. import edit, layout, upgrade
from ..const import DOMAIN
from ..storage import SCREENS
from .common import refuse_risky, require_loaded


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
    """Check the whole document, then keep it, whoever wrote what since."""
    screens = hass.data[SCREENS]
    names = await upgrade.async_names(hass)
    try:
        # A tool may send a document of 0.3.0: it is taken as the store would.
        document = layout.validate(
            upgrade.upgrade(edit.keep_unsaid(screens.layout, msg["layout"]), names),
            screens.domains,
        )
    except probatio.Invalid as err:
        connection.send_error(msg["id"], "invalid_layout", str(err))
        return
    rows = [screen["actions"] for screen in document["screens"]]
    if refuse_risky(
        hass, connection, msg, "invalid_layout", document["home"]["actions"], *rows
    ):
        return
    # The revisions are the server's, whatever the document says.
    await screens.async_save(edit.keep_revisions(screens.layout, document))
    connection.send_result(msg["id"])
