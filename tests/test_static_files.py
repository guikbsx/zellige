"""Test how the built interface is served."""

import hashlib
from http import HTTPStatus
from pathlib import Path
from unittest.mock import patch

from homeassistant.components.frontend import DATA_PANELS
from homeassistant.components.http import HomeAssistantHTTP
from homeassistant.core import HomeAssistant
import pytest
from pytest_homeassistant.common import MockConfigEntry
from pytest_homeassistant.typing import ClientSessionGenerator

from .conftest import ENTRY_SCRIPT

ENTRY_URL = "/api/zellige/static/panel/zellige-panel.js"


async def test_serve_the_interface_for_a_month(
    hass: HomeAssistant,
    hass_client: ClientSessionGenerator,
    config_entry: MockConfigEntry,
    static_dir: Path,
) -> None:
    """The entry script is served with a long cache and a content fingerprint."""
    config_entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(config_entry.entry_id)
    await hass.async_block_till_done()
    client = await hass_client()

    response = await client.get(ENTRY_URL)

    assert response.status == HTTPStatus.OK
    assert await response.read() == ENTRY_SCRIPT
    assert response.headers["Cache-Control"] == "public, max-age=2678400"
    panel = hass.data[DATA_PANELS]["zellige"]
    fingerprint = hashlib.sha256(ENTRY_SCRIPT).hexdigest()[:16]
    module_url = panel.config["_panel_custom"]["module_url"]
    assert module_url == f"{ENTRY_URL}?v={fingerprint}"
    assert (static_dir / "panel" / "zellige-panel.js").read_bytes() == ENTRY_SCRIPT


@pytest.mark.usefixtures("static_dir")
async def test_register_the_static_path_once(
    hass: HomeAssistant, config_entry: MockConfigEntry
) -> None:
    """Reloading the entry does not register the static path again."""
    config_entry.add_to_hass(hass)

    with patch.object(
        HomeAssistantHTTP,
        "async_register_static_paths",
        autospec=True,
        side_effect=HomeAssistantHTTP.async_register_static_paths,
    ) as register:
        assert await hass.config_entries.async_setup(config_entry.entry_id)
        assert await hass.config_entries.async_reload(config_entry.entry_id)
        await hass.async_block_till_done()

    urls = [
        static_path.url_path
        for call in register.call_args_list
        for static_path in call.args[1]
    ]
    assert urls.count("/api/zellige/static") == 1
