"""`zellige/suggestions/subscribe`: what the editor may suggest, and the marks."""

import asyncio
from datetime import datetime, timedelta
import logging
from typing import Any

from homeassistant.components import websocket_api
from homeassistant.const import (
    EVENT_HOMEASSISTANT_STARTED,
    EVENT_STATE_CHANGED,
    STATE_UNAVAILABLE,
)
from homeassistant.core import EventStateChangedData, HomeAssistant, callback
from homeassistant.helpers.debounce import Debouncer
from homeassistant.helpers.event import async_track_time_interval
import probatio

from .. import rooms
from ..const import DOMAIN
from ..memory import MEMORY
from ..storage import SCREENS
from ..suggestions import SUGGESTIONS, Current
from .common import require_loaded

_LOGGER = logging.getLogger(__name__)

# What happens to the registries and to the states is sent once it has settled.
GROUP = 2.0
# Three days of outage pass without any state moving: the clock is read at this beat.
BEAT = timedelta(minutes=10)


@websocket_api.require_admin
@websocket_api.websocket_command(
    {probatio.Required("type"): f"{DOMAIN}/suggestions/subscribe"}
)
@require_loaded
@callback
def subscribe(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Follow the suggestions: an event now, then at each change worth one."""
    follower = hass.data[SUGGESTIONS]
    screens = hass.data[SCREENS]
    memory = hass.data[MEMORY]
    sent: Current | None = None
    stopped = False
    # Two answers that are worked out together would not arrive in order.
    lock = asyncio.Lock()

    async def send() -> None:
        nonlocal sent
        async with lock:
            current = await follower.async_current()
            if not stopped and current != sent:
                sent = current
                connection.send_event(msg["id"], current)

    @callback
    def send_now(*_args: object) -> None:
        hass.async_create_task(send(), "Zellige suggestions")

    async def beat(_now: datetime) -> None:
        await send()

    @callback
    def changed_availability(data: EventStateChangedData) -> bool:
        """Keep the changes of a tile from answering to answering not, or back."""
        old, new = data["old_state"], data["new_state"]
        return data["entity_id"] in follower.watched and (
            (old is not None and old.state == STATE_UNAVAILABLE)
            != (new is not None and new.state == STATE_UNAVAILABLE)
        )

    group = Debouncer(hass, _LOGGER, cooldown=GROUP, immediate=False, function=send)

    @callback
    def settle(*_args: object) -> None:
        group.async_schedule_call()

    stops = (
        # What the administrator did is not worth a wait of two seconds.
        memory.async_listen_marks(send_now),
        screens.async_listen(settle),
        rooms.async_listen(hass, settle, domains=screens.domains, cooldown=0.0),
        hass.bus.async_listen(
            EVENT_STATE_CHANGED, settle, event_filter=changed_availability
        ),
        hass.bus.async_listen(EVENT_HOMEASSISTANT_STARTED, send_now),
        async_track_time_interval(hass, beat, BEAT, name="Zellige suggestions beat"),
    )

    @callback
    def unsubscribe() -> None:
        nonlocal stopped
        stopped = True
        group.async_shutdown()
        for stop in stops:
            stop()

    connection.subscriptions[msg["id"]] = unsubscribe
    connection.send_result(msg["id"])
    send_now()
