"""The two panels: the only module that talks to `panel_custom` and `frontend`."""

from homeassistant.components import frontend, panel_custom
from homeassistant.core import HomeAssistant, callback

from .const import (
    PANEL_ELEMENT,
    PANEL_ENTRY,
    PANEL_URL_PATH,
    STATIC_URL,
    WALL_ELEMENT,
    WALL_ENTRY,
    WALL_URL_PATH,
)


async def async_register_tab(
    hass: HomeAssistant, version: str, fingerprint: str
) -> None:
    """Add the tab of the sidebar, for administrators only."""
    await panel_custom.async_register_panel(
        hass,
        frontend_url_path=PANEL_URL_PATH,
        webcomponent_name=PANEL_ELEMENT,
        module_url=_module_url(PANEL_ENTRY, fingerprint),
        sidebar_title="Zellige",
        sidebar_icon="mdi:view-grid",
        embed_iframe=True,
        require_admin=True,
        config={"version": version},
    )


async def async_register_wall(
    hass: HomeAssistant, version: str, fingerprint: str
) -> None:
    """Add the address of the wall, for every account."""
    await panel_custom.async_register_panel(
        hass,
        frontend_url_path=WALL_URL_PATH,
        webcomponent_name=WALL_ELEMENT,
        module_url=_module_url(WALL_ENTRY, fingerprint),
        # No title, so no line in the sidebar. The documentation does not say
        # so: if Home Assistant changes, the wall only gains an entry there.
        embed_iframe=True,
        require_admin=False,
        config={"version": version},
        # Home Assistant keeps the safe areas of the panel around the wall.
        handle_safe_area=False,
    )


@callback
def async_remove(hass: HomeAssistant) -> None:
    """Remove both panels."""
    for path in (PANEL_URL_PATH, WALL_URL_PATH):
        frontend.async_remove_panel(hass, path, warn_if_unknown=False)


def _module_url(entry: str, fingerprint: str) -> str:
    # The fingerprint gets past the month-long cache of static files (B-08).
    return f"{STATIC_URL}/{entry}?v={fingerprint}"
