"""Test the downloadable diagnostics."""

import hashlib
from pathlib import Path
import shutil

from homeassistant.core import HomeAssistant
import pytest
from pytest_homeassistant.common import MockConfigEntry
from pytest_homeassistant.components.diagnostics import (
    get_diagnostics_for_config_entry,
)
from pytest_homeassistant.typing import ClientSessionGenerator

from .conftest import ENTRY_SCRIPT, WALL_SCRIPT

NOTHING = {
    "version": "0.0.0",
    "frontend": {"fingerprint": None, "wall_fingerprint": None},
    "storage": {"version": "1.1", "screens": None},
}


@pytest.mark.usefixtures("static_dir")
async def test_diagnostics(
    hass: HomeAssistant,
    hass_client: ClientSessionGenerator,
    config_entry: MockConfigEntry,
) -> None:
    """Versions, what is served and a count of screens, and nothing else."""
    config_entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(config_entry.entry_id)

    diagnostics = await get_diagnostics_for_config_entry(
        hass, hass_client, config_entry
    )

    assert diagnostics == {
        "version": "0.0.0",
        "frontend": {
            "fingerprint": hashlib.sha256(ENTRY_SCRIPT).hexdigest()[:16],
            "wall_fingerprint": hashlib.sha256(WALL_SCRIPT).hexdigest()[:16],
        },
        "storage": {"version": "1.1", "screens": 0},
    }


async def test_diagnostics_when_the_interface_is_missing(
    hass: HomeAssistant,
    hass_client: ClientSessionGenerator,
    config_entry: MockConfigEntry,
    static_dir: Path,
) -> None:
    """They can still be downloaded, and say that nothing is served."""
    shutil.rmtree(static_dir)
    config_entry.add_to_hass(hass)
    assert not await hass.config_entries.async_setup(config_entry.entry_id)

    diagnostics = await get_diagnostics_for_config_entry(
        hass, hass_client, config_entry
    )

    assert diagnostics == NOTHING
