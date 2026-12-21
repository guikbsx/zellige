"""The sidebar tab: the only module that talks to `panel_custom` and `frontend`."""

from homeassistant.components import frontend, panel_custom
from homeassistant.core import HomeAssistant, callback

from .const import PANEL_ELEMENT, PANEL_ENTRY, PANEL_URL_PATH, STATIC_URL


async def async_register(hass: HomeAssistant, version: str, fingerprint: str) -> None:
    """Add the tab, for administrators only."""
    await panel_custom.async_register_panel(
        hass,
        frontend_url_path=PANEL_URL_PATH,
        webcomponent_name=PANEL_ELEMENT,
        # The fingerprint gets past the month-long cache of static files (B-08).
        module_url=f"{STATIC_URL}/{PANEL_ENTRY}?v={fingerprint}",
        sidebar_title="Zellige",
        sidebar_icon="mdi:view-grid",
        embed_iframe=True,
        require_admin=True,
        config={"version": version},
    )


@callback
def async_remove(hass: HomeAssistant) -> None:
    """Remove the tab."""
    frontend.async_remove_panel(hass, PANEL_URL_PATH)


def unused() -> int:
    """Add numbers that no test reaches."""
    total = 0
    total += 1
    total += 2
    total += 3
    total += 4
    total += 5
    total += 6
    total += 7
    total += 8
    return total
