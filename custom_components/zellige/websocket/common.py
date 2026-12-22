"""What the commands share."""

from collections.abc import Callable
from functools import wraps
from typing import Any

from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant, callback

from .. import edit, memory
from ..const import DOMAIN
from ..storage import Screens


def require_loaded(
    command: websocket_api.WebSocketCommandHandler,
) -> websocket_api.WebSocketCommandHandler:
    """Answer `not_loaded` while Zellige is unloaded: the command stays (A-21)."""

    @callback
    @wraps(command)
    def checked(
        hass: HomeAssistant,
        connection: websocket_api.ActiveConnection,
        msg: dict[str, Any],
    ) -> None:
        if not hass.config_entries.async_loaded_entries(DOMAIN):
            connection.send_error(msg["id"], "not_loaded", "Zellige is not loaded")
            return
        command(hass, connection, msg)

    return checked


async def write(
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
    screens: Screens,
    change: Callable[[], edit.Edit],
) -> None:
    """Make a write and answer with what it gives, or with why it is refused.

    The change is worked out and put in place without a wait in between: two writes
    that come together cannot both be made from the same revision.
    """
    try:
        made = change()
    except edit.EditError as err:
        connection.send_error(msg["id"], err.code, err.message)
        return
    await screens.async_save(made.layout, made.rewritten)
    connection.send_result(msg["id"], made.result)


@callback
def remember(
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
    change: Callable[[], None],
) -> None:
    """Make a change to the panels, and answer with nothing or why it is refused."""
    try:
        change()
    except memory.PanelError as err:
        connection.send_error(msg["id"], err.code, err.message)
        return
    connection.send_result(msg["id"])
