"""Test setting up, reloading and removing Zellige."""

from collections.abc import Callable
import logging
from pathlib import Path
import shutil
from typing import Any

from homeassistant.components.frontend import DATA_PANELS
from homeassistant.config_entries import (
    SOURCE_USER,
    ConfigEntryDisabler,
    ConfigEntryState,
)
from homeassistant.const import EVENT_HOMEASSISTANT_FINAL_WRITE
from homeassistant.core import HomeAssistant
from homeassistant.setup import async_setup_component
import pytest
from pytest_homeassistant.common import MockConfigEntry

from custom_components.zellige.const import DOMAIN


def _remove(static_dir: Path) -> None:
    shutil.rmtree(static_dir)


def _empty(static_dir: Path) -> None:
    (static_dir / "panel" / "zellige-panel.js").write_bytes(b"")


def _no_script(static_dir: Path) -> None:
    (static_dir / "panel" / "zellige-panel.js").unlink()


@pytest.mark.parametrize(
    "break_interface",
    [
        pytest.param(_remove, id="folder absent"),
        pytest.param(_empty, id="script empty"),
        pytest.param(_no_script, id="script absent"),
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
