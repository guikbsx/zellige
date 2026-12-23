"""Test the script of the dashboard card, loaded on every page of Home Assistant."""

import hashlib
from pathlib import Path
import re
from unittest.mock import patch

from homeassistant.core import HomeAssistant
import pytest
from pytest_homeassistant.common import MockConfigEntry
from pytest_homeassistant.typing import ClientSessionGenerator

from .conftest import CARD_SCRIPT, WALL_SCRIPT


def _fingerprint(content: bytes) -> str:
    return hashlib.sha256(content).hexdigest()[:16]


CARD_URL = (
    "/api/zellige/static/card/zellige-card.js"
    f"?v={_fingerprint(CARD_SCRIPT)}&wall={_fingerprint(WALL_SCRIPT)}"
)


async def _extra_modules(hass_client: ClientSessionGenerator) -> list[str]:
    """Return the modules of integrations that the page of Home Assistant imports."""
    client = await hass_client()
    # A new test instance is not onboarded, and would answer with the first-start page.
    with patch(
        "homeassistant.components.onboarding.async_is_onboarded", return_value=True
    ):
        response = await client.get("/")
    page = await response.text()
    return re.findall(r'import\("(/api/zellige/[^"]+)"\)\.catch', page)


@pytest.mark.usefixtures("static_dir")
async def test_every_page_loads_the_card(
    hass: HomeAssistant,
    hass_client: ClientSessionGenerator,
    config_entry: MockConfigEntry,
) -> None:
    """The address carries the fingerprint of the card and that of the wall."""
    config_entry.add_to_hass(hass)

    assert await hass.config_entries.async_setup(config_entry.entry_id)
    await hass.async_block_till_done()

    assert await _extra_modules(hass_client) == [CARD_URL]


@pytest.mark.usefixtures("static_dir")
async def test_unloading_takes_the_card_away(
    hass: HomeAssistant,
    hass_client: ClientSessionGenerator,
    config_entry: MockConfigEntry,
) -> None:
    """A page opened afterwards loads nothing of Zellige, and a reload adds it once."""
    config_entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(config_entry.entry_id)
    assert await hass.config_entries.async_reload(config_entry.entry_id)
    await hass.async_block_till_done()
    assert await _extra_modules(hass_client) == [CARD_URL]

    assert await hass.config_entries.async_unload(config_entry.entry_id)

    assert await _extra_modules(hass_client) == []


async def test_no_card_without_its_script(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    static_dir: Path,
) -> None:
    """An interface built without the card is not served by halves."""
    (static_dir / "card" / "zellige-card.js").unlink()
    config_entry.add_to_hass(hass)

    assert not await hass.config_entries.async_setup(config_entry.entry_id)

    assert config_entry.error_reason_translation_key == "frontend_missing"
