"""The script of the dashboard card: the only module adding it to pages (B-38)."""

from functools import partial

from homeassistant.components import frontend
from homeassistant.core import CALLBACK_TYPE, HomeAssistant, callback

from .const import CARD_ENTRY, STATIC_URL


@callback
def async_add(
    hass: HomeAssistant, fingerprint: str, wall_fingerprint: str
) -> CALLBACK_TYPE:
    """Have every page of Home Assistant load the card, until the callback is called.

    The address carries the fingerprint of the wall too: the card imports it, under
    the same address as the panel of the wall, when a first card is drawn.
    """
    url = f"{STATIC_URL}/{CARD_ENTRY}?v={fingerprint}&wall={wall_fingerprint}"
    frontend.add_extra_js_url(hass, url)
    return partial(frontend.remove_extra_js_url, hass, url)
