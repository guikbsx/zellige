"""`zellige/home/subscribe`: the generated "Home" screen, now and on every change."""

import asyncio
from typing import Any

from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant, callback
import probatio

from .. import home, rooms
from ..catalog import SENSOR
from ..const import DOMAIN
from ..storage import SCREENS
from .common import require_loaded

# Registries and states change in bursts, at start-up above all.
COOLDOWN = 1.0


# For every account: a wall panel has no administrator rights (FR-025). What is
# sent holds only what the account may read.
@websocket_api.websocket_command(
    {probatio.Required("type"): f"{DOMAIN}/home/subscribe"}
)
@require_loaded
@callback
def subscribe(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Follow the rooms of the "Home" screen and their recommended devices."""
    screens = hass.data[SCREENS]
    # Composing may wait for the history: one at a time, and the last one wins.
    lock = asyncio.Lock()
    sent: home.Composed | None = None
    closed = False

    async def send() -> None:
        nonlocal sent
        async with lock:
            if closed:
                return
            current = await home.async_compose(
                hass,
                screens.domains,
                connection.user,
                screens.layout["home"]["hidden_areas"],
            )
            # Most changes do not touch what the screen shows.
            if not closed and current != sent:
                sent = current
                connection.send_event(msg["id"], current)

    @callback
    def changed() -> None:
        hass.async_create_task(send(), "Zellige home screen")

    stops = (
        rooms.async_listen(
            hass, changed, [*screens.domains, SENSOR], cooldown=COOLDOWN
        ),
        screens.async_listen(changed),
    )

    @callback
    def unsubscribe() -> None:
        nonlocal closed
        closed = True
        for stop in stops:
            stop()

    connection.subscriptions[msg["id"]] = unsubscribe
    connection.send_result(msg["id"])
    changed()
