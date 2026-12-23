"""What the commands share."""

from collections.abc import Callable
from functools import wraps
from typing import Any

from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant, callback
import probatio

from .. import actions, edit, memory
from ..const import DOMAIN
from ..storage import SCREENS, Screens

# What a suggestion is called, when it is set aside or taken back.
MARK = {
    probatio.Required("screen_id"): probatio.All(
        str, probatio.Length(max=edit.MAX_ID_LENGTH)
    ),
    probatio.Required("kind"): probatio.In(memory.KINDS),
    probatio.Required("entity_id"): probatio.All(
        str, probatio.Length(min=1, max=memory.MAX_ENTITY_ID_LENGTH)
    ),
}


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


@callback
def refuse_risky(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
    code: str,
    *rows: object,
) -> bool:
    """Answer `code` and say yes if a row would restart or install at a tap (FR-004)."""
    for row in rows:
        if entity_id := actions.risky_button(hass, row):
            connection.send_error(msg["id"], code, f"{entity_id} cannot be in the row")
            return True
    return False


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


def screen_known(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> bool:
    """Answer `not_found` and say no if the screen is not there."""
    if any(
        screen["id"] == msg["screen_id"]
        for screen in hass.data[SCREENS].layout["screens"]
    ):
        return True
    connection.send_error(msg["id"], "not_found", "This screen does not exist")
    return False
