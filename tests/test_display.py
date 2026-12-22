"""Test « Brightness »: a dimming level that Home Assistant keeps and the wall draws."""

from typing import Any

from homeassistant.components.number import NumberExtraStoredData
from homeassistant.const import STATE_UNAVAILABLE
from homeassistant.core import HomeAssistant, State
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers import entity_registry as er
import pytest
from pytest_homeassistant.common import (
    MockConfigEntry,
    mock_restore_cache_with_extra_data,
)
from pytest_homeassistant.typing import WebSocketGenerator

from .helpers import QUIET, Session, setup_entry
from .screens import LAYOUT_KEY, document, screen

NEW_SCREEN: dict[str, Any] = {
    "name": "Pantry",
    "area_id": None,
    "mode": "auto",
    "sleep_after": 60,
    "remind_lights": True,
    "header": {"temperature": None, "humidity": None, "third": None},
    "pages": [{"tiles": []}],
    "home": None,
}
LEVEL = "number.screen_living_brightness"
OTHER_LEVEL = "number.screen_kitchen_brightness"


@pytest.fixture(autouse=True)
def _two_screens(hass_storage: dict[str, Any]) -> None:
    """Start with a screen in the living room and one in the kitchen."""
    hass_storage[LAYOUT_KEY] = document(screen("living", None), screen("kitchen", None))


@pytest.fixture
async def admin(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_ws_client: WebSocketGenerator,
    static_dir: object,  # noqa: ARG001
) -> Session:
    """Return an administrator, on a Home Assistant where Zellige is loaded."""
    await setup_entry(hass, config_entry)
    return Session(await hass_ws_client(hass))


@pytest.fixture
async def wall(
    hass: HomeAssistant,
    admin: Session,  # noqa: ARG001
    hass_ws_client: WebSocketGenerator,
    hass_read_only_access_token: str,
) -> Session:
    """Return a wall panel: an account without administrator rights."""
    return Session(await hass_ws_client(hass, hass_read_only_access_token))


async def _set(hass: HomeAssistant, entity_id: str, value: float) -> None:
    await hass.services.async_call(
        "number",
        "set_value",
        {"entity_id": entity_id, "value": value},
        blocking=True,
    )
    await hass.async_block_till_done()


async def _follow(session: Session) -> dict[str, Any]:
    """Follow the levels and return the first event."""
    assert (await session.call("display/subscribe"))["success"]
    return await session.event()


async def test_a_screen_starts_with_its_light_all_the_way_up(
    hass: HomeAssistant, wall: Session
) -> None:
    """100: nothing is dimmed, until somebody says so."""
    state = hass.states.get(LEVEL)

    assert state is not None
    assert state.state == "100"
    assert state.attributes["min"] == 0
    assert state.attributes["max"] == 100
    assert state.attributes["step"] == 1
    assert state.attributes["unit_of_measurement"] == "%"
    assert await _follow(wall) == {"levels": {"kitchen": 100, "living": 100}}


async def test_an_automation_changes_the_level_and_the_wall_hears_it(
    hass: HomeAssistant, wall: Session
) -> None:
    """The service of every number, and the event of the wall."""
    await _follow(wall)

    await _set(hass, LEVEL, 40)

    assert hass.states.get(LEVEL).state == "40"  # type: ignore[union-attr]
    assert await wall.event() == {"levels": {"kitchen": 100, "living": 40}}
    assert hass.states.get(OTHER_LEVEL).state == "100"  # type: ignore[union-attr]


async def test_the_level_is_whole_and_between_nought_and_a_hundred(
    hass: HomeAssistant, wall: Session
) -> None:
    """Home Assistant refuses the rest before Zellige hears of it."""
    await _follow(wall)

    for value in (-1, 101, 250):
        with pytest.raises(HomeAssistantError):
            await _set(hass, LEVEL, value)

    assert hass.states.get(LEVEL).state == "100"  # type: ignore[union-attr]
    assert await wall.quiet()


async def test_a_value_with_decimals_is_rounded_for_the_wall(
    hass: HomeAssistant, wall: Session
) -> None:
    """The wall is given whole numbers."""
    await _follow(wall)

    await _set(hass, LEVEL, 40.6)

    assert (await wall.event())["levels"]["living"] == 41


async def test_every_account_follows_the_levels(
    hass: HomeAssistant, admin: Session, wall: Session
) -> None:
    """A wall has no administrator rights, and an administrator may follow too."""
    del hass

    assert (await wall.call("display/subscribe"))["success"]
    assert (await admin.call("display/subscribe"))["success"]


async def test_the_command_answers_not_loaded_while_zellige_is_unloaded(
    hass: HomeAssistant,
    wall: Session,
    config_entry: MockConfigEntry,
) -> None:
    """Like every command of Zellige."""
    assert await hass.config_entries.async_unload(config_entry.entry_id)
    await hass.async_block_till_done()

    reply = await wall.call("display/subscribe")

    assert reply["error"]["code"] == "not_loaded"


async def test_the_command_takes_nothing_but_its_type(wall: Session) -> None:
    """No screen to name: the wall picks its own from the levels."""
    reply = await wall.call("display/subscribe", screen_id="living")

    assert reply["error"]["code"] == "invalid_format"


async def test_the_wall_is_not_told_twice_for_the_same_level(
    hass: HomeAssistant, wall: Session
) -> None:
    """Setting what is already there says nothing."""
    await _follow(wall)

    await _set(hass, LEVEL, 100)

    assert await wall.quiet()


async def test_the_level_is_never_written_in_the_document_of_the_screens(
    hass: HomeAssistant,
    admin: Session,
    wall: Session,
    hass_storage: dict[str, Any],
) -> None:
    """Not the file, not the revision, not the event of the layout (R6, R21)."""
    layout_before = hass_storage[LAYOUT_KEY]["data"]
    assert (await admin.call("layout/subscribe"))["success"]
    first = await admin.event()
    del wall

    await _set(hass, LEVEL, 30)

    assert hass_storage[LAYOUT_KEY]["data"] == layout_before
    assert "30" not in str(hass_storage[LAYOUT_KEY])
    assert await admin.quiet()
    assert all("brightness" not in str(screen) for screen in first["layout"]["screens"])
    assert [s["rev"] for s in first["layout"]["screens"]] == [1, 1]


async def test_an_administrator_who_edits_never_meets_a_conflict_for_it(
    hass: HomeAssistant, admin: Session
) -> None:
    """The level changes between the reading of a screen and its writing."""
    saved = screen("living", None)
    saved["sleep_after"] = 300

    await _set(hass, LEVEL, 20)
    reply = await admin.call("screens/save", base_rev=1, screen=saved)

    assert reply["success"]
    assert reply["result"] == {"rev": 2}
    assert hass.states.get(LEVEL).state == "20"  # type: ignore[union-attr]


async def test_the_level_comes_back_after_a_restart(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_ws_client: WebSocketGenerator,
    hass_read_only_access_token: str,
    static_dir: object,  # noqa: ARG001
) -> None:
    """Home Assistant restores what the entity was, and the wall hears it at once."""
    mock_restore_cache_with_extra_data(
        hass,
        [
            (
                State(LEVEL, "30"),
                NumberExtraStoredData(100, 0, 1, "%", 30).as_dict(),
            )
        ],
    )
    await setup_entry(hass, config_entry)
    wall = Session(await hass_ws_client(hass, hass_read_only_access_token))

    assert hass.states.get(LEVEL).state == "30"  # type: ignore[union-attr]
    assert await _follow(wall) == {"levels": {"kitchen": 100, "living": 30}}


@pytest.mark.parametrize(
    ("restored", "level"),
    [(250.0, "100"), (-5.0, "0"), (None, "100"), (12.4, "12")],
)
async def test_a_restored_level_is_brought_back_in_range(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    static_dir: object,  # noqa: ARG001
    restored: float | None,
    level: str,
) -> None:
    """A file that was edited by hand does not break the wall."""
    mock_restore_cache_with_extra_data(
        hass,
        [
            (
                State(LEVEL, "unknown"),
                NumberExtraStoredData(100, 0, 1, "%", restored).as_dict(),
            )
        ],
    )

    await setup_entry(hass, config_entry)

    assert hass.states.get(LEVEL).state == level  # type: ignore[union-attr]


async def test_a_reload_does_not_light_the_wall_up(
    hass: HomeAssistant,
    wall: Session,
    config_entry: MockConfigEntry,
) -> None:
    """The level goes on through the unload and the load: no 100 in between."""
    await _set(hass, LEVEL, 30)
    await _follow(wall)

    assert await hass.config_entries.async_reload(config_entry.entry_id)
    await hass.async_block_till_done()

    assert hass.states.get(LEVEL).state == "30"  # type: ignore[union-attr]
    assert await wall.quiet()


async def _drain(session: Session) -> list[dict[str, Any]]:
    """Return the events that came, once nothing more arrives."""
    events = [one["event"] for one in session.events]
    session.events.clear()
    while True:
        try:
            message = await session.client.receive_json(timeout=QUIET)
        except TimeoutError:
            return events
        events.append(message["event"])


async def test_a_deleted_screen_has_no_level_any_more(
    hass: HomeAssistant, admin: Session, wall: Session
) -> None:
    """Its entity is gone, and the wall hears that no level is left for it."""
    await _set(hass, LEVEL, 30)
    await _follow(wall)

    assert (await admin.call("screens/delete", screen_id="living", base_rev=1))[
        "success"
    ]
    await hass.async_block_till_done()

    assert hass.states.get(LEVEL) is None
    assert (await _drain(wall))[-1] == {"levels": {"kitchen": 100}}


async def test_a_screen_made_later_has_a_level_at_once(
    hass: HomeAssistant, admin: Session, wall: Session
) -> None:
    """It is told to the wall with the others."""
    await _follow(wall)
    created = await admin.call("screens/create", screen=NEW_SCREEN)
    await hass.async_block_till_done()

    assert created["success"]
    assert hass.states.get("number.screen_pantry_brightness").state == "100"  # type: ignore[union-attr]
    assert (await _drain(wall))[-1]["levels"]["pantry"] == 100


async def test_disabling_the_entity_lights_the_wall_up(
    hass: HomeAssistant, wall: Session
) -> None:
    """No number, no dimming: the wall goes back to full light, and says so."""
    await _set(hass, LEVEL, 30)
    await _follow(wall)

    er.async_get(hass).async_update_entity(
        LEVEL, disabled_by=er.RegistryEntryDisabler.USER
    )
    await hass.async_block_till_done()

    assert (await _drain(wall))[-1] == {"levels": {"kitchen": 100}}


async def test_the_level_is_available_without_a_panel(
    hass: HomeAssistant,
    admin: Session,  # noqa: ARG001
) -> None:
    """It is a setting Home Assistant keeps, not what a panel shows."""
    assert hass.states.get(LEVEL).state != STATE_UNAVAILABLE  # type: ignore[union-attr]
