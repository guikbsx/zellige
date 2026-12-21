"""Test setting up, reloading and removing Zellige."""

from collections.abc import Callable
from datetime import timedelta
import hashlib
import logging
from pathlib import Path
import shutil
from typing import Any
from unittest.mock import patch

from homeassistant.components.frontend import DATA_PANELS
from homeassistant.config_entries import (
    SOURCE_USER,
    ConfigEntryDisabler,
    ConfigEntryState,
)
from homeassistant.const import EVENT_HOMEASSISTANT_FINAL_WRITE
from homeassistant.core import HomeAssistant
from homeassistant.loader import async_get_integration
from homeassistant.setup import async_setup_component
from homeassistant.util import dt as dt_util
import pytest
from pytest_homeassistant.common import MockConfigEntry, async_fire_time_changed

from custom_components.zellige.const import DOMAIN


def _remove(static_dir: Path) -> None:
    shutil.rmtree(static_dir)


def _empty(static_dir: Path) -> None:
    (static_dir / "panel" / "zellige-panel.js").write_bytes(b"")


def _no_script(static_dir: Path) -> None:
    (static_dir / "panel" / "zellige-panel.js").unlink()


def _no_wall(static_dir: Path) -> None:
    (static_dir / "wall" / "zellige-wall.js").unlink()


@pytest.mark.parametrize(
    "break_interface",
    [
        pytest.param(_remove, id="folder absent"),
        pytest.param(_empty, id="script empty"),
        pytest.param(_no_script, id="script absent"),
        pytest.param(_no_wall, id="wall script absent"),
    ],
)
async def test_missing_interface(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    static_dir: Path,
    break_interface: Callable[[Path], None],
) -> None:
    """A translated error tells what to do, and no dead tab appears."""
    break_interface(static_dir)
    config_entry.add_to_hass(hass)

    assert not await hass.config_entries.async_setup(config_entry.entry_id)
    await hass.async_block_till_done()

    assert config_entry.state is ConfigEntryState.SETUP_ERROR
    assert config_entry.error_reason_translation_key == "frontend_missing"
    assert "zellige" not in hass.data[DATA_PANELS]


async def test_interface_appearing_after_start_needs_a_restart(
    hass: HomeAssistant, config_entry: MockConfigEntry, static_dir: Path
) -> None:
    """The static path is registered at start only: a reload is not enough."""
    script = static_dir / "panel" / "zellige-panel.js"
    content = script.read_bytes()
    shutil.rmtree(static_dir)
    assert await async_setup_component(hass, DOMAIN, {})
    script.parent.mkdir(parents=True)
    script.write_bytes(content)
    config_entry.add_to_hass(hass)

    assert not await hass.config_entries.async_setup(config_entry.entry_id)
    await hass.async_block_till_done()

    assert config_entry.state is ConfigEntryState.SETUP_ERROR
    assert config_entry.error_reason_translation_key == "frontend_missing"
    assert "zellige" not in hass.data[DATA_PANELS]


def _tab(hass: HomeAssistant) -> bool:
    return "zellige" in hass.data[DATA_PANELS]


def _complaints(caplog: pytest.LogCaptureFixture) -> list[str]:
    """Warnings and errors that come from Zellige, or are about it."""
    return [
        record.getMessage()
        for record in caplog.records
        if record.levelno >= logging.WARNING
        and (
            record.name.startswith("custom_components.zellige")
            or "zellige" in record.getMessage()
        )
        # Home Assistant says this of every custom integration it loads.
        and "custom integration zellige which has not been tested"
        not in record.getMessage()
    ]


@pytest.mark.usefixtures("static_dir")
async def test_reload_ten_times(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    caplog: pytest.LogCaptureFixture,
) -> None:
    """The tab survives reloads, without a warning."""
    config_entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(config_entry.entry_id)

    for _ in range(10):
        assert await hass.config_entries.async_reload(config_entry.entry_id)
        await hass.async_block_till_done()
        assert config_entry.state is ConfigEntryState.LOADED
        assert _tab(hass)

    assert not _complaints(caplog)


@pytest.mark.usefixtures("static_dir")
async def test_disable_and_enable(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    caplog: pytest.LogCaptureFixture,
) -> None:
    """Disabling removes the tab, enabling brings it back."""
    config_entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(config_entry.entry_id)

    await hass.config_entries.async_set_disabled_by(
        config_entry.entry_id, ConfigEntryDisabler.USER
    )
    await hass.async_block_till_done()
    assert not _tab(hass)

    await hass.config_entries.async_set_disabled_by(config_entry.entry_id, None)
    await hass.async_block_till_done()
    assert _tab(hass)
    assert not _complaints(caplog)


@pytest.mark.usefixtures("static_dir")
async def test_add_reload_and_remove_ten_times(
    hass: HomeAssistant,
    hass_storage: dict[str, Any],
    caplog: pytest.LogCaptureFixture,
) -> None:
    """Nothing of Zellige is left behind, and nothing needs a restart."""
    for _ in range(10):
        result = await hass.config_entries.flow.async_init(
            DOMAIN, context={"source": SOURCE_USER}
        )
        result = await hass.config_entries.flow.async_configure(result["flow_id"], {})
        await hass.async_block_till_done()
        entry = result["result"]
        assert entry.state is ConfigEntryState.LOADED
        assert _tab(hass)

        assert await hass.config_entries.async_reload(entry.entry_id)
        await hass.config_entries.async_remove(entry.entry_id)
        await hass.async_block_till_done()
        assert not _tab(hass)

    # Let the delayed writes reach the storage.
    hass.bus.async_fire(EVENT_HOMEASSISTANT_FINAL_WRITE)
    await hass.async_block_till_done()
    assert not [key for key in hass_storage if key.startswith(DOMAIN)]
    entries = hass_storage["core.config_entries"]["data"]["entries"]
    assert not [entry for entry in entries if entry["domain"] == DOMAIN]
    assert not _complaints(caplog)


REBUILT = b"// rebuilt panel\n"


def _address(hass: HomeAssistant) -> str:
    return hass.data[DATA_PANELS]["zellige"].config["_panel_custom"]["module_url"]


async def _wait_for_the_watch(hass: HomeAssistant) -> None:
    async_fire_time_changed(hass, dt_util.utcnow() + timedelta(seconds=3))
    # Timers run in background tasks, which are not waited for by default.
    await hass.async_block_till_done(wait_background_tasks=True)


async def test_rebuilt_interface_changes_the_address(
    hass: HomeAssistant, config_entry: MockConfigEntry, static_dir: Path
) -> None:
    """In development, a new build is picked up without a restart."""
    config_entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(config_entry.entry_id)
    before = _address(hass)

    await _wait_for_the_watch(hass)
    assert _address(hass) == before

    (static_dir / "panel" / "zellige-panel.js").write_bytes(REBUILT)
    await _wait_for_the_watch(hass)

    assert _address(hass).endswith(hashlib.sha256(REBUILT).hexdigest()[:16])


@pytest.mark.parametrize(
    "break_interface",
    [
        pytest.param(_remove, id="folder absent"),
        pytest.param(_empty, id="script empty"),
    ],
)
async def test_tab_stays_while_the_interface_is_being_built(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    static_dir: Path,
    break_interface: Callable[[Path], None],
) -> None:
    """A build empties the folder first: nothing changes until it is written."""
    config_entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(config_entry.entry_id)
    before = _address(hass)

    break_interface(static_dir)
    await _wait_for_the_watch(hass)

    assert config_entry.state is ConfigEntryState.LOADED
    assert _address(hass) == before


async def test_published_version_is_not_watched(
    hass: HomeAssistant, config_entry: MockConfigEntry, static_dir: Path
) -> None:
    """A release only changes with a restart."""
    integration = await async_get_integration(hass, DOMAIN)
    with patch.dict(integration.manifest, {"version": "1.2.0"}):
        config_entry.add_to_hass(hass)
        assert await hass.config_entries.async_setup(config_entry.entry_id)
        before = _address(hass)

        (static_dir / "panel" / "zellige-panel.js").write_bytes(REBUILT)
        await _wait_for_the_watch(hass)

        assert _address(hass) == before


async def test_watch_stops_on_unload(
    hass: HomeAssistant, config_entry: MockConfigEntry, static_dir: Path
) -> None:
    """An unloaded entry is not brought back by a new build."""
    config_entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(config_entry.entry_id)
    assert await hass.config_entries.async_unload(config_entry.entry_id)

    (static_dir / "panel" / "zellige-panel.js").write_bytes(REBUILT)
    await _wait_for_the_watch(hass)

    assert config_entry.state is ConfigEntryState.NOT_LOADED
    assert not _tab(hass)


async def test_rebuilt_wall_changes_its_address(
    hass: HomeAssistant, config_entry: MockConfigEntry, static_dir: Path
) -> None:
    """A new build of the wall alone is picked up too."""
    config_entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(config_entry.entry_id)

    (static_dir / "wall" / "zellige-wall.js").write_bytes(REBUILT)
    await _wait_for_the_watch(hass)

    panel = hass.data[DATA_PANELS]["zellige_wall"]
    module_url = panel.config["_panel_custom"]["module_url"]
    assert module_url.endswith(hashlib.sha256(REBUILT).hexdigest()[:16])
