"""The WebSocket commands, one per module (B-17)."""

from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant, callback

from . import (
    accounts_summary,
    catalog_subscribe,
    device_get,
    display_subscribe,
    home_save,
    home_subscribe,
    icons_get,
    layout_save,
    layout_subscribe,
    panels_delete,
    panels_dissociate,
    panels_follow,
    panels_forget,
    panels_ping,
    panels_rename,
    panels_restore,
    panels_subscribe,
    proposal_get,
    rooms_subscribe,
    screens_create,
    screens_delete,
    screens_save,
    settings_save,
    suggestions_ignore,
    suggestions_restore,
    suggestions_subscribe,
)


@callback
def async_register(hass: HomeAssistant) -> None:
    """Register the commands, once per run: they cannot be removed (A-21)."""
    for command in (
        accounts_summary.summary,
        catalog_subscribe.subscribe,
        device_get.get,
        display_subscribe.subscribe,
        home_save.save,
        home_subscribe.subscribe,
        icons_get.get,
        layout_save.save,
        layout_subscribe.subscribe,
        panels_delete.delete,
        panels_dissociate.dissociate,
        panels_follow.follow,
        panels_forget.forget,
        panels_ping.ping,
        panels_rename.rename,
        panels_restore.restore,
        panels_subscribe.subscribe,
        proposal_get.get,
        rooms_subscribe.subscribe,
        screens_create.create,
        screens_delete.delete,
        screens_save.save,
        settings_save.save,
        suggestions_ignore.ignore,
        suggestions_restore.restore,
        suggestions_subscribe.subscribe,
    ):
        websocket_api.async_register_command(hass, command)
