"""`zellige/panels/rename`: give a panel a name, or take it back."""

from typing import Any

from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant, callback
import probatio

from ..const import DOMAIN
from ..memory import MEMORY, NAME_MAX_LENGTH, PANEL_ID
from .common import remember, require_loaded


def _not_blank(value: str) -> str:
    if not value.strip():
        msg = "a name is not made of spaces"
        raise probatio.Invalid(msg)
    return value


@websocket_api.require_admin
@websocket_api.websocket_command(
    {
        probatio.Required("type"): f"{DOMAIN}/panels/rename",
        probatio.Required("panel_id"): probatio.All(str, probatio.Match(PANEL_ID)),
        # `None` goes back to « Panel N ».
        probatio.Required("name"): probatio.Any(
            None,
            probatio.All(str, probatio.Length(min=1, max=NAME_MAX_LENGTH), _not_blank),
        ),
    }
)
@require_loaded
@callback
def rename(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Change the name, and tell who follows."""
    remember(
        connection,
        msg,
        lambda: hass.data[MEMORY].async_rename(msg["panel_id"], msg["name"]),
    )
