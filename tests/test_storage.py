"""Test that the screens stay in Home Assistant, and leave with Zellige."""

from typing import Any

from homeassistant.config_entries import ConfigEntryState
from homeassistant.core import HomeAssistant
import pytest
from pytest_homeassistant.common import MockConfigEntry
from pytest_homeassistant.typing import WebSocketGenerator

KEY = "zellige.layout"

TILE = {
    "col": 0,
    "row": 0,
    "size": "small",
    "kind": "entity",
    "entity_id": "light.ceiling",
}
BROKEN = {
    "col": 0,
    "row": 0,
    "size": "small",
    "kind": "entity",
    "entity_id": "light.other",
}


def _stored(tiles: list[dict[str, Any]]) -> dict[str, Any]:
    return {
        "version": 1,
        "minor_version": 1,
        "key": KEY,
        "data": {
            "screens": [{"id": "hall", "name": "Entrée", "pages": [{"tiles": tiles}]}]
        },
    }


async def _setup(hass: HomeAssistant, config_entry: MockConfigEntry) -> bool:
    config_entry.add_to_hass(hass)
    done = await hass.config_entries.async_setup(config_entry.entry_id)
    await hass.async_block_till_done()
    return done


async def _read(
    hass_ws_client: WebSocketGenerator, hass: HomeAssistant
) -> dict[str, Any]:
    client = await hass_ws_client(hass)
    await client.send_json_auto_id({"type": "zellige/layout/subscribe"})
    await client.receive_json()
    return (await client.receive_json())["event"]["layout"]


@pytest.mark.usefixtures("static_dir")
async def test_screens_are_written_and_survive_a_reload(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_ws_client: WebSocketGenerator,
    hass_storage: dict[str, Any],
) -> None:
    """The file holds what was saved, and a reload keeps it."""
    assert await _setup(hass, config_entry)
    client = await hass_ws_client(hass)
    layout = {"screens": [{"id": "hall", "name": "Entrée", "pages": [{"tiles": []}]}]}
    await client.send_json_auto_id({"type": "zellige/layout/save", "layout": layout})
    assert (await client.receive_json())["success"]

    assert hass_storage[KEY]["version"] == 1
    assert hass_storage[KEY]["minor_version"] == 1
    assert hass_storage[KEY]["data"]["screens"][0]["id"] == "hall"

    assert await hass.config_entries.async_reload(config_entry.entry_id)
    assert (await _read(hass_ws_client, hass))["screens"][0]["id"] == "hall"


@pytest.mark.usefixtures("static_dir")
async def test_removing_zellige_removes_the_screens(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_ws_client: WebSocketGenerator,
    hass_storage: dict[str, Any],
) -> None:
    """Nothing is left, and a new entry starts empty."""
    hass_storage[KEY] = _stored([TILE])
    assert await _setup(hass, config_entry)

    assert await hass.config_entries.async_remove(config_entry.entry_id)
    await hass.async_block_till_done()

    assert KEY not in hass_storage
    again = MockConfigEntry(domain="zellige", title="Zellige")
    assert await _setup(hass, again)
    assert (await _read(hass_ws_client, hass))["screens"] == []


@pytest.mark.usefixtures("static_dir")
async def test_removing_an_entry_that_never_loaded(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_storage: dict[str, Any],
) -> None:
    """A disabled Zellige still takes its screens with it."""
    hass_storage[KEY] = _stored([TILE])
    config_entry.add_to_hass(hass)

    assert await hass.config_entries.async_remove(config_entry.entry_id)
    await hass.async_block_till_done()

    assert KEY not in hass_storage


@pytest.mark.usefixtures("static_dir")
async def test_a_broken_tile_is_left_out(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_ws_client: WebSocketGenerator,
    hass_storage: dict[str, Any],
    caplog: pytest.LogCaptureFixture,
) -> None:
    """Its place stays empty, the page is shown, and the log says why."""
    hass_storage[KEY] = _stored([TILE, BROKEN])

    assert await _setup(hass, config_entry)
    layout = await _read(hass_ws_client, hass)

    assert layout["screens"][0]["pages"][0]["tiles"] == [TILE]
    assert "overlaps another tile" in caplog.text


@pytest.mark.parametrize(
    "delays",
    [
        pytest.param((100_000, 86_400), id="above the cap"),
        pytest.param((86_400, 86_400), id="at the cap"),
        pytest.param((120, 120), id="below the cap"),
        pytest.param((None, None), id="never"),
    ],
)
@pytest.mark.usefixtures("static_dir")
async def test_a_delay_above_the_cap_is_brought_down_when_read(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_ws_client: WebSocketGenerator,
    hass_storage: dict[str, Any],
    delays: tuple[int | None, int | None],
) -> None:
    """A file written before the cap still loads, and the file is left as it was."""
    stored, expected = delays
    document = _stored([TILE])
    document["data"]["screens"][0]["sleep_after"] = stored
    hass_storage[KEY] = document

    assert await _setup(hass, config_entry)
    layout = await _read(hass_ws_client, hass)

    assert layout["screens"][0]["sleep_after"] == expected
    assert hass_storage[KEY]["data"]["screens"][0]["sleep_after"] == stored


@pytest.mark.parametrize(
    "data",
    [
        pytest.param({"screens": "none"}, id="screens not a list"),
        pytest.param({"screens": [{"id": "hall"}]}, id="screen without a name"),
    ],
)
@pytest.mark.usefixtures("static_dir")
async def test_a_broken_document_stops_the_setup(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_storage: dict[str, Any],
    data: dict[str, Any],
) -> None:
    """A translated error, not a crash, and the file is left as it was."""
    hass_storage[KEY] = {**_stored([]), "data": data}

    assert not await _setup(hass, config_entry)

    assert config_entry.state is ConfigEntryState.SETUP_ERROR
    assert config_entry.error_reason_translation_key == "storage_invalid"
    assert hass_storage[KEY]["data"] == data
