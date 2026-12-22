"""`zellige/panels/subscribe`: the panels, with the time of the server."""

from datetime import timedelta
from typing import Any

from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.event import async_track_time_interval
from homeassistant.util import dt as dt_util
import probatio

from ..const import DOMAIN
from ..memory import MEMORY
from .common import require_loaded

# How often the time goes out again, while a panel has been heard since the last time.
BEAT = timedelta(seconds=15)


@websocket_api.require_admin
@websocket_api.websocket_command(
    {probatio.Required("type"): f"{DOMAIN}/panels/subscribe"}
)
@require_loaded
@callback
def subscribe(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Follow the panels: at each change, and on a beat while they are being heard.

    The editor tells « online » and « seen 12 s ago » by comparing each `seen_at` with
    `now`, and goes on with its own clock between two events: it does not depend on
    the time of its browser.
    """
    memory = hass.data[MEMORY]
    heard = memory.heard

    @callback
    def send() -> None:
        nonlocal heard
        heard = memory.heard
        connection.send_event(
            msg["id"],
            {
                "now": dt_util.utcnow().isoformat(timespec="seconds"),
                "panels": memory.panels,
            },
        )

    @callback
    def beat(_now: object) -> None:
        # A signal that moves nothing, heard again: the time of the panel has moved.
        if memory.heard != heard:
            send()

    stops = (
        memory.async_listen(send),
        async_track_time_interval(hass, beat, BEAT, name="Zellige panels beat"),
    )

    @callback
    def unsubscribe() -> None:
        for stop in stops:
            stop()

    connection.subscriptions[msg["id"]] = unsubscribe
    connection.send_result(msg["id"])
    send()
