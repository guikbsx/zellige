"""`zellige/catalog/subscribe`: the devices the editor may offer, and the rooms."""

from typing import Any

from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers import floor_registry as fr
from homeassistant.helpers import label_registry as lr
import probatio

from .. import catalog, rooms
from ..const import DOMAIN
from ..storage import SCREENS
from .common import require_loaded

# Registries change in bursts, at start-up above all: one answer a second is enough.
COOLDOWN = 1.0


@websocket_api.require_admin
@websocket_api.websocket_command(
    {probatio.Required("type"): f"{DOMAIN}/catalog/subscribe"}
)
@require_loaded
@callback
def subscribe(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
) -> None:
    """Follow the catalog."""
    table = hass.data[SCREENS].domains
    sent: catalog.Catalog | None = None

    @callback
    def send() -> None:
        nonlocal sent
        current = catalog.async_snapshot(hass, table)
        # Most registry changes do not touch what the editor shows.
        if current != sent:
            sent = current
            connection.send_event(msg["id"], current)

    # Sensors are not tiles, but the header of a screen takes them.
    connection.subscriptions[msg["id"]] = rooms.async_listen(
        hass,
        send,
        domains=[*table, "sensor"],
        cooldown=COOLDOWN,
        events=[fr.EVENT_FLOOR_REGISTRY_UPDATED, lr.EVENT_LABEL_REGISTRY_UPDATED],
    )
    connection.send_result(msg["id"])
    send()
