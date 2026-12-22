"""The WebSocket commands, one per module (B-17)."""

from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant, callback

from . import (
    catalog_subscribe,
    icons_get,
    layout_save,
    layout_subscribe,
    proposal_get,
    rooms_subscribe,
)


@callback
def async_register(hass: HomeAssistant) -> None:
    """Register the commands, once per run: they cannot be removed (A-21)."""
    for command in (
        catalog_subscribe.subscribe,
        icons_get.get,
        layout_save.save,
        layout_subscribe.subscribe,
        proposal_get.get,
        rooms_subscribe.subscribe,
    ):
        websocket_api.async_register_command(hass, command)
