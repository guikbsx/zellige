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
from pytest_homeassistant.typing import ClientSessionGenerator, WebSocketGenerator

from .conftest import ENTRY_SCRIPT, WALL_SCRIPT
from .helpers import Session, setup_entry
from .panels import OTHER, PANEL

NOTHING = {
    "version": "0.0.0",
    "frontend": {"fingerprint": None, "wall_fingerprint": None},
    "storage": {
        "version": "1.2",
        "screens": None,
        "editor": {"version": "1.1", "panels": None},
    },
}


@pytest.mark.usefixtures("static_dir")
async def test_diagnostics(
    hass: HomeAssistant,
    hass_client: ClientSessionGenerator,
    config_entry: MockConfigEntry,
) -> None:
    """Versions, what is served and a count of screens and panels, nothing else."""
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
        "storage": {
            "version": "1.2",
            "screens": 0,
            "editor": {"version": "1.1", "panels": 0},
        },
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


@pytest.mark.usefixtures("static_dir")
async def test_diagnostics_count_the_panels_and_name_none(
    hass: HomeAssistant,
    hass_client: ClientSessionGenerator,
    hass_ws_client: WebSocketGenerator,
    config_entry: MockConfigEntry,
) -> None:
    """A number: neither the name given to a panel nor its identifier leaves."""
    await setup_entry(hass, config_entry)
    session = Session(await hass_ws_client(hass))
    for panel_id in (PANEL, OTHER):
        await session.call("panels/ping", panel_id=panel_id, screen_id=None)
    await session.call("panels/rename", panel_id=PANEL, name="Chambre de Camille")

    diagnostics = await get_diagnostics_for_config_entry(
        hass, hass_client, config_entry
    )

    assert diagnostics["storage"]["editor"] == {"version": "1.1", "panels": 2}
    assert "Camille" not in str(diagnostics)
    assert PANEL not in str(diagnostics)
