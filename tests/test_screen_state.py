"""Test « Page shown » and « Sleep »: what a wall says of itself, as entities."""

from datetime import timedelta
from typing import Any

from freezegun.api import FrozenDateTimeFactory
from homeassistant.const import STATE_OFF, STATE_ON, STATE_UNAVAILABLE, STATE_UNKNOWN
from homeassistant.core import HomeAssistant
from homeassistant.helpers import entity_registry as er
import pytest
from pytest_homeassistant.common import MockConfigEntry, async_fire_time_changed
from pytest_homeassistant.typing import WebSocketGenerator

from .helpers import Session, setup_entry
from .panels import KEY, OTHER, PANEL, START, panel, seen, stored
from .screens import LAYOUT_KEY, document, screen

PAGE = "sensor.screen_living_page_shown"
ASLEEP = "binary_sensor.screen_living_sleep"
OTHER_PAGE = "sensor.screen_kitchen_page_shown"
OTHER_ASLEEP = "binary_sensor.screen_kitchen_sleep"


@pytest.fixture(autouse=True)
def _now(freezer: FrozenDateTimeFactory) -> None:
    freezer.move_to(START)


@pytest.fixture(autouse=True)
def _two_screens(hass_storage: dict[str, Any]) -> None:
    """Start with a screen in the living room and one in the kitchen."""
    hass_storage[LAYOUT_KEY] = document(screen("living", None), screen("kitchen", None))


@pytest.fixture
async def wall(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_ws_client: WebSocketGenerator,
    hass_read_only_access_token: str,
    static_dir: object,  # noqa: ARG001
) -> Session:
    """Return a wall panel: an account without administrator rights."""
    await setup_entry(hass, config_entry)
    return Session(await hass_ws_client(hass, hass_read_only_access_token))


async def _pass(
    hass: HomeAssistant, freezer: FrozenDateTimeFactory, seconds: float
) -> None:
    freezer.tick(timedelta(seconds=seconds))
    async_fire_time_changed(hass)
    await hass.async_block_till_done()


async def _ping(
    hass: HomeAssistant,
    wall: Session,
    screen_id: str | None = "living",
    *,
    panel_id: str = PANEL,
    **shown: object,
) -> dict[str, Any]:
    """Send a signal, and let the entities take it."""
    reply = await wall.call(
        "panels/ping", panel_id=panel_id, screen_id=screen_id, **shown
    )
    await hass.async_block_till_done()
    return reply


def _state(hass: HomeAssistant, entity_id: str) -> str:
    state = hass.states.get(entity_id)
    assert state is not None
    return state.state


async def test_without_a_panel_both_are_unavailable(
    hass: HomeAssistant, wall: Session
) -> None:
    """Nothing says what is shown: the entity does not make it up."""
    del wall

    assert _state(hass, PAGE) == STATE_UNAVAILABLE
    assert _state(hass, ASLEEP) == STATE_UNAVAILABLE


async def test_the_entities_say_what_the_wall_says(
    hass: HomeAssistant, wall: Session
) -> None:
    """The page and whether the screen sleeps, with the signal."""
    assert (await _ping(hass, wall, page="2", asleep=False))["success"]

    assert _state(hass, PAGE) == "2"
    assert _state(hass, ASLEEP) == STATE_OFF

    await _ping(hass, wall, page="home", asleep=True)

    assert _state(hass, PAGE) == "home"
    assert _state(hass, ASLEEP) == STATE_ON


@pytest.mark.parametrize("page", ["1", "2", "3", "4", "5", "home"])
async def test_the_pages_a_screen_can_show(
    hass: HomeAssistant, wall: Session, page: str
) -> None:
    """One to five, and « Home »; the sensor takes each of them as a state."""
    await _ping(hass, wall, page=page, asleep=False)

    assert _state(hass, PAGE) == page


async def test_the_state_of_the_page_is_one_of_its_options(
    hass: HomeAssistant, wall: Session
) -> None:
    """A sensor of the enumeration kind: the list of what it can say is published."""
    await _ping(hass, wall, page="3", asleep=False)

    state = hass.states.get(PAGE)
    assert state is not None
    assert state.attributes["device_class"] == "enum"
    assert state.attributes["options"] == ["1", "2", "3", "4", "5", "home"]


async def test_a_wall_of_the_old_version_stays_valid(
    hass: HomeAssistant, wall: Session
) -> None:
    """It sends neither: the panel is there, and the entities do not know."""
    assert (await _ping(hass, wall))["success"]

    assert _state(hass, PAGE) == STATE_UNKNOWN
    assert _state(hass, ASLEEP) == STATE_UNKNOWN


async def test_a_wall_that_is_not_on_its_own_pages_has_no_page(
    hass: HomeAssistant, wall: Session
) -> None:
    """It visits another room, or lets the person choose: no page of this screen."""
    await _ping(hass, wall, page="2", asleep=False)
    await _ping(hass, wall, page=None, asleep=False)

    assert _state(hass, PAGE) == STATE_UNKNOWN
    assert _state(hass, ASLEEP) == STATE_OFF


@pytest.mark.parametrize("page", ["0", "6", "7", "Home", "a", "", 2, True, ["1"]])
async def test_a_page_that_does_not_exist_is_refused(
    hass: HomeAssistant, wall: Session, page: object
) -> None:
    """The form of the command, before anything is kept."""
    reply = await _ping(hass, wall, page=page, asleep=False)

    assert reply["error"]["code"] == "invalid_format"
    assert _state(hass, PAGE) == STATE_UNAVAILABLE


@pytest.mark.parametrize("asleep", ["yes", 1, None, [True]])
async def test_asleep_is_a_yes_or_a_no(
    hass: HomeAssistant, wall: Session, asleep: object
) -> None:
    """Nothing else is taken for it."""
    reply = await _ping(hass, wall, page="1", asleep=asleep)

    assert reply["error"]["code"] == "invalid_format"
    assert _state(hass, ASLEEP) == STATE_UNAVAILABLE


async def test_a_panel_that_says_nothing_for_two_minutes_is_not_there(
    hass: HomeAssistant, wall: Session, freezer: FrozenDateTimeFactory
) -> None:
    """Online for 120 seconds after its last signal, as the editor says it."""
    await _ping(hass, wall, page="2", asleep=False)

    await _pass(hass, freezer, 119)
    assert _state(hass, PAGE) == "2"
    assert _state(hass, ASLEEP) == STATE_OFF

    await _pass(hass, freezer, 1)
    assert _state(hass, PAGE) == STATE_UNAVAILABLE
    assert _state(hass, ASLEEP) == STATE_UNAVAILABLE


async def test_a_new_signal_before_the_end_keeps_it_there(
    hass: HomeAssistant, wall: Session, freezer: FrozenDateTimeFactory
) -> None:
    """Every 30 seconds: the panel never leaves, and nobody has to be told."""
    for _ in range(6):
        await _ping(hass, wall, page="2", asleep=False)
        await _pass(hass, freezer, 30)

    assert _state(hass, PAGE) == "2"
    await _pass(hass, freezer, 91)
    assert _state(hass, PAGE) == STATE_UNAVAILABLE


async def test_a_panel_that_comes_back_makes_them_available_again(
    hass: HomeAssistant, wall: Session, freezer: FrozenDateTimeFactory
) -> None:
    """The same wall, after a pause."""
    await _ping(hass, wall, page="2", asleep=False)
    await _pass(hass, freezer, 130)
    assert _state(hass, PAGE) == STATE_UNAVAILABLE

    await _ping(hass, wall, page="3", asleep=True)

    assert _state(hass, PAGE) == "3"
    assert _state(hass, ASLEEP) == STATE_ON


async def test_the_other_screen_does_not_follow(
    hass: HomeAssistant, wall: Session
) -> None:
    """Each screen has its own device: one panel says one screen."""
    await _ping(hass, wall, "living", page="2", asleep=True)

    assert _state(hass, OTHER_PAGE) == STATE_UNAVAILABLE
    assert _state(hass, OTHER_ASLEEP) == STATE_UNAVAILABLE


async def test_a_panel_given_another_screen_leaves_the_first(
    hass: HomeAssistant, wall: Session
) -> None:
    """The first goes quiet at once; the second says what it shows."""
    await _ping(hass, wall, "living", page="2", asleep=False)
    await _ping(hass, wall, "kitchen", page="1", asleep=False)

    assert _state(hass, PAGE) == STATE_UNAVAILABLE
    assert _state(hass, OTHER_PAGE) == "1"
    assert _state(hass, OTHER_ASLEEP) == STATE_OFF


async def test_the_waiting_screen_shows_no_page(
    hass: HomeAssistant, wall: Session
) -> None:
    """A panel that has none: nothing of any screen is shown."""
    await _ping(hass, wall, "living", page="2", asleep=False)
    await _ping(hass, wall, None, page=None, asleep=False)

    assert _state(hass, PAGE) == STATE_UNAVAILABLE


async def test_a_screen_that_does_not_exist_makes_no_page(
    hass: HomeAssistant, wall: Session
) -> None:
    """It is kept as none: no entity is made for it, and none is moved."""
    await _ping(hass, wall, "attic", page="2", asleep=False)

    assert _state(hass, PAGE) == STATE_UNAVAILABLE
    assert hass.states.get("sensor.screen_attic_page_shown") is None


async def test_the_most_recent_signal_wins_between_two_panels(
    hass: HomeAssistant, wall: Session, freezer: FrozenDateTimeFactory
) -> None:
    """Two panels on one screen: the one that spoke last says it."""
    await _ping(hass, wall, page="1", asleep=False)
    await _pass(hass, freezer, 10)
    await _ping(hass, wall, panel_id=OTHER, page="3", asleep=True)

    assert _state(hass, PAGE) == "3"
    assert _state(hass, ASLEEP) == STATE_ON

    await _pass(hass, freezer, 10)
    await _ping(hass, wall, page="2", asleep=False)

    assert _state(hass, PAGE) == "2"
    assert _state(hass, ASLEEP) == STATE_OFF


async def test_when_the_older_panel_leaves_the_other_one_goes_on_speaking(
    hass: HomeAssistant, wall: Session, freezer: FrozenDateTimeFactory
) -> None:
    """The one that went quiet no longer counts, and nothing else changes."""
    await _ping(hass, wall, page="1", asleep=False)
    await _pass(hass, freezer, 60)
    await _ping(hass, wall, panel_id=OTHER, page="3", asleep=True)

    # The first has been silent for 125 seconds, the second for 65.
    await _pass(hass, freezer, 65)
    assert _state(hass, PAGE) == "3"
    assert _state(hass, ASLEEP) == STATE_ON

    await _pass(hass, freezer, 55)
    assert _state(hass, PAGE) == STATE_UNAVAILABLE


async def test_a_change_within_five_seconds_is_taken(
    hass: HomeAssistant, wall: Session, freezer: FrozenDateTimeFactory
) -> None:
    """The finger that turns two pages in a row: the second one counts."""
    await _ping(hass, wall, page="1", asleep=False)
    await _pass(hass, freezer, 2)
    await _ping(hass, wall, page="2", asleep=False)

    assert _state(hass, PAGE) == "2"

    await _pass(hass, freezer, 1)
    await _ping(hass, wall, page="2", asleep=True)

    assert _state(hass, ASLEEP) == STATE_ON


async def test_the_same_signal_within_five_seconds_still_changes_nothing(
    hass: HomeAssistant, wall: Session, freezer: FrozenDateTimeFactory
) -> None:
    """The rule of the panels holds for what has not moved."""
    await _ping(hass, wall, page="1", asleep=False)
    changed = hass.states.get(PAGE).last_changed  # type: ignore[union-attr]
    await _pass(hass, freezer, 3)

    assert (await _ping(hass, wall, page="1", asleep=False))["success"]
    assert hass.states.get(PAGE).last_changed == changed  # type: ignore[union-attr]


async def test_forgetting_a_panel_makes_its_screen_quiet(
    hass: HomeAssistant, wall: Session, hass_ws_client: WebSocketGenerator
) -> None:
    """The editor forgets a panel: nothing is shown any more."""
    admin = Session(await hass_ws_client(hass))
    await _ping(hass, wall, page="2", asleep=False)

    assert (await admin.call("panels/forget", panel_id=PANEL))["success"]
    await hass.async_block_till_done()

    assert _state(hass, PAGE) == STATE_UNAVAILABLE


async def test_the_page_and_the_sleep_are_not_written_in_the_files(
    hass: HomeAssistant,
    wall: Session,
    hass_storage: dict[str, Any],
    freezer: FrozenDateTimeFactory,
) -> None:
    """They are what a panel shows now, not what Home Assistant must remember."""
    before = hass_storage[LAYOUT_KEY]["data"]
    await _ping(hass, wall, page="2", asleep=True)
    await _pass(hass, freezer, 61)

    (written,) = hass_storage[KEY]["data"]["panels"]
    assert written == panel(PANEL, 1, None, "living", seen())
    assert hass_storage[LAYOUT_KEY]["data"] == before


async def test_after_a_restart_they_wait_for_the_next_signal(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_storage: dict[str, Any],
    static_dir: object,  # noqa: ARG001
) -> None:
    """The panel was heard a moment ago: it is there, and says nothing yet."""
    hass_storage[KEY] = stored([panel(PANEL, 1, None, "living", seen())])

    await setup_entry(hass, config_entry)

    assert _state(hass, PAGE) == STATE_UNKNOWN
    assert _state(hass, ASLEEP) == STATE_UNKNOWN


async def test_after_a_longer_stop_they_wait_for_a_panel(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_storage: dict[str, Any],
    static_dir: object,  # noqa: ARG001
) -> None:
    """The panel was heard long ago: nothing is online."""
    hass_storage[KEY] = stored([panel(PANEL, 1, None, "living", seen(-600))])

    await setup_entry(hass, config_entry)

    assert _state(hass, PAGE) == STATE_UNAVAILABLE


async def test_an_unloaded_zellige_holds_no_timer_that_writes_later(
    hass: HomeAssistant,
    wall: Session,
    config_entry: MockConfigEntry,
    freezer: FrozenDateTimeFactory,
) -> None:
    """An unload leaves nothing that wakes later and writes to a removed state."""
    await _ping(hass, wall, page="2", asleep=False)
    assert await hass.config_entries.async_unload(config_entry.entry_id)
    await hass.async_block_till_done()

    await _pass(hass, freezer, 300)

    assert _state(hass, PAGE) == STATE_UNAVAILABLE
    assert er.async_get(hass).async_get(PAGE) is not None
