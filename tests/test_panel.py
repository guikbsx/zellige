"""Test the sidebar tab."""

import hashlib

from homeassistant.components.frontend import DATA_PANELS
from homeassistant.core import HomeAssistant
import pytest
from pytest_homeassistant.common import MockConfigEntry

from .conftest import ENTRY_SCRIPT


@pytest.mark.usefixtures("static_dir")
async def test_register_the_tab(
    hass: HomeAssistant, config_entry: MockConfigEntry
) -> None:
    """Every parameter of the registration, as in contracts/panel.md."""
    config_entry.add_to_hass(hass)

    assert await hass.config_entries.async_setup(config_entry.entry_id)
    await hass.async_block_till_done()

    panel = hass.data[DATA_PANELS]["zellige"]
    fingerprint = hashlib.sha256(ENTRY_SCRIPT).hexdigest()[:16]
    assert panel.component_name == "custom"
    assert panel.frontend_url_path == "zellige"
    assert panel.sidebar_title == "Zellige"
    assert panel.sidebar_icon == "mdi:view-grid"
    assert panel.require_admin is True
    assert panel.config == {
        "version": "0.0.0",
        "_panel_custom": {
            "name": "zellige-panel",
            "embed_iframe": True,
            "trust_external": False,
            "handle_safe_area": False,
            "module_url": (
                f"/api/zellige/static/panel/zellige-panel.js?v={fingerprint}"
            ),
        },
    }
