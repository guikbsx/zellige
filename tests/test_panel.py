"""Test the sidebar tab."""

import hashlib

from homeassistant.components.frontend import DATA_PANELS
from homeassistant.core import HomeAssistant
import pytest
from pytest_homeassistant.common import MockConfigEntry

from .conftest import ENTRY_SCRIPT, WALL_SCRIPT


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


@pytest.mark.usefixtures("static_dir")
async def test_register_the_wall(
    hass: HomeAssistant, config_entry: MockConfigEntry
) -> None:
    """Every parameter of the wall, as in contracts/wall.md of the wall display."""
    config_entry.add_to_hass(hass)

    assert await hass.config_entries.async_setup(config_entry.entry_id)
    await hass.async_block_till_done()

    panel = hass.data[DATA_PANELS]["zellige_wall"]
    fingerprint = hashlib.sha256(WALL_SCRIPT).hexdigest()[:16]
    assert panel.component_name == "custom"
    assert panel.frontend_url_path == "zellige_wall"
    # No title: the sidebar does not list it.
    assert panel.sidebar_title is None
    assert panel.sidebar_icon is None
    assert panel.require_admin is False
    assert panel.config == {
        "version": "0.0.0",
        "_panel_custom": {
            "name": "zellige-wall",
            "embed_iframe": True,
            "trust_external": False,
            "handle_safe_area": False,
            "module_url": f"/api/zellige/static/wall/zellige-wall.js?v={fingerprint}",
        },
    }


@pytest.mark.usefixtures("static_dir")
async def test_unloading_removes_both_panels(
    hass: HomeAssistant, config_entry: MockConfigEntry
) -> None:
    """Nothing of Zellige stays reachable."""
    config_entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(config_entry.entry_id)

    assert await hass.config_entries.async_unload(config_entry.entry_id)

    assert "zellige" not in hass.data[DATA_PANELS]
    assert "zellige_wall" not in hass.data[DATA_PANELS]
