"""The WebSocket commands, one per module (B-17)."""

from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant, callback

from . import (
    accounts_summary,
    home_save,
    icons_get,
    layout_save,
    layout_subscribe,
    rooms_subscribe,
    screens_create,
    screens_delete,
    screens_save,
    settings_save,
)


@callback
def async_register(hass: HomeAssistant) -> None:
    """Register the commands, once per run: they cannot be removed (A-21)."""
    for command in (
        accounts_summary.summary,
        home_save.save,
        icons_get.get,
        layout_save.save,
        layout_subscribe.subscribe,
        rooms_subscribe.subscribe,
        screens_create.create,
        screens_delete.delete,
        screens_save.save,
        settings_save.save,
    ):
        websocket_api.async_register_command(hass, command)
