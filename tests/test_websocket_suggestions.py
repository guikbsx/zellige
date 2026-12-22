"""Test what the editor follows, ignores and takes back of the suggestions."""

from datetime import timedelta
from typing import Any

from freezegun.api import FrozenDateTimeFactory
from homeassistant.const import EVENT_HOMEASSISTANT_STARTED
from homeassistant.core import CoreState, HomeAssistant
import pytest
from pytest_homeassistant.common import MockConfigEntry, async_fire_time_changed
from pytest_homeassistant.typing import WebSocketGenerator

from custom_components.zellige.storage import SCREENS

from .helpers import Session, setup_entry
from .history import ago
from .panels import KEY as EDITOR_KEY
from .panels import START
from .registry import add_area, add_device, add_entity
from .screens import LAYOUT_KEY, document, screen, tile

pytestmark = pytest.mark.usefixtures("static_dir")

SHELF = {"screen_id": "salon", "kind": "new_device", "entity_id": "light.shelf"}
FAN = {"screen_id": "salon", "kind": "unreachable", "entity_id": "switch.fan"}
VANISHED = {"screen_id": "salon", "kind": "gone", "entity_id": "light.vanished"}


@pytest.fixture(autouse=True)
def _now(freezer: FrozenDateTimeFactory) -> None:
    freezer.move_to(START)


@pytest.fixture
def room(hass: HomeAssistant) -> str:
    """Return a room with a lamp the screen shows, and a shelf that is new."""
    area = add_area(hass, "Salon")
    add_entity(hass, "light.ceiling", device=add_device(hass, "Plafond", area_id=area))
    add_entity(hass, "light.shelf", device=add_device(hass, "Etagere", area_id=area))
    add_entity(hass, "switch.fan", state=None)
    hass.states.async_set("switch.fan", "unavailable", timestamp=ago(4))
    return area


@pytest.fixture
async def admin(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_storage: dict[str, Any],
    hass_ws_client: WebSocketGenerator,
    room: str,
) -> Session:
    """Return an administrator, with one screen that has the three situations."""
    hass_storage[LAYOUT_KEY] = document(
        screen(
            "salon",
            room,
            [tile("light.ceiling"), tile("switch.fan", 1), tile("light.vanished", 2)],
        )
    )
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


async def _pass(
    hass: HomeAssistant, freezer: FrozenDateTimeFactory, seconds: float
) -> None:
    freezer.tick(timedelta(seconds=seconds))
    async_fire_time_changed(hass)
    await hass.async_block_till_done()


async def _follow(session: Session) -> dict[str, Any]:
    reply = await session.call("suggestions/subscribe")
    assert reply["success"], reply
    assert reply["result"] is None
    return await session.event()


async def _nothing(session: Session) -> bool:
    """Return whether no event has come: one more command answers after them."""
    await session.call("accounts/summary")
    return not session.events


def _cards(event: dict[str, Any], key: str = "suggestions") -> list[tuple[str, str]]:
    return [(card["kind"], card["entity_id"]) for card in event[key]]


async def test_what_there_is_is_sent_after_the_empty_answer(admin: Session) -> None:
    """Scenario 1 of story 9: one card for each of the three situations."""
    event = await _follow(admin)

    assert _cards(event) == [
        ("new_device", "light.shelf"),
        ("unreachable", "switch.fan"),
        ("gone", "light.vanished"),
    ]
    assert event["ignored"] == []
    shelf = event["suggestions"][0]
    assert shelf["screen_id"] == "salon"
    assert shelf["place"] == {"page": 0, "col": 0, "row": 1}
    assert event["suggestions"][1]["since"] == "2026-12-18T09:40:00+00:00"
    assert event["suggestions"][2]["since"] is None


@pytest.mark.parametrize(
    ("command", "data"),
    [
        pytest.param("suggestions/subscribe", {}, id="subscribe"),
        pytest.param("suggestions/ignore", SHELF, id="ignore"),
        pytest.param("suggestions/restore", SHELF, id="restore"),
    ],
)
async def test_only_an_administrator_asks(
    wall: Session, hass_storage: dict[str, Any], command: str, data: dict[str, Any]
) -> None:
    """A wall panel account is refused, and nothing is kept."""
    reply = await wall.call(command, **data)

    assert reply["error"]["code"] == "unauthorized"
    assert EDITOR_KEY not in hass_storage


async def test_a_device_that_arrives_is_sent_once_the_changes_have_settled(
    hass: HomeAssistant, admin: Session, room: str, freezer: FrozenDateTimeFactory
) -> None:
    """Grouped over two seconds: two arrivals, one event."""
    await _follow(admin)

    add_entity(hass, "light.desk", device=add_device(hass, "Bureau", area_id=room))
    await _pass(hass, freezer, 1)
    add_entity(hass, "light.lamp", device=add_device(hass, "Lampe", area_id=room))
    await _pass(hass, freezer, 0.5)
    assert await _nothing(admin)
    await _pass(hass, freezer, 1)

    event = await admin.event()
    assert _cards(event)[:3] == [
        ("new_device", "light.desk"),
        ("new_device", "light.lamp"),
        ("new_device", "light.shelf"),
    ]
    assert await _nothing(admin)


async def test_a_tile_that_answers_again_clears_its_card(
    hass: HomeAssistant, admin: Session, freezer: FrozenDateTimeFactory
) -> None:
    """The state of a tile is followed, the registries are not all that is."""
    await _follow(admin)

    hass.states.async_set("switch.fan", "on")
    await _pass(hass, freezer, 2.1)

    assert ("unreachable", "switch.fan") not in _cards(await admin.event())


async def test_a_state_that_changes_for_another_reason_sends_nothing(
    hass: HomeAssistant, admin: Session, freezer: FrozenDateTimeFactory
) -> None:
    """A lamp that is dimmed does not make the editor read everything again."""
    await _follow(admin)

    hass.states.async_set("light.ceiling", "on", {"brightness": 10})
    hass.states.async_set("light.ceiling", "on", {"brightness": 20})
    await _pass(hass, freezer, 5)

    assert await _nothing(admin)


def _screen_with(hass: HomeAssistant, *extra: dict[str, Any]) -> dict[str, Any]:
    """Return the screen as it is, with more tiles on its page."""
    saved = hass.data[SCREENS].layout["screens"][0]
    return {**saved, "pages": [{"tiles": [*saved["pages"][0]["tiles"], *extra]}]}


async def test_the_threshold_of_three_days_is_watched_on_the_clock(
    hass: HomeAssistant, admin: Session, freezer: FrozenDateTimeFactory
) -> None:
    """No state moves when a tile has been down for three days: the clock does."""
    hass.states.async_set("switch.pump", "unavailable")
    await _follow(admin)
    saved = await admin.call(
        "screens/save", base_rev=1, screen=_screen_with(hass, tile("switch.pump", 3))
    )
    assert saved["success"]
    await _pass(hass, freezer, 2.1)
    assert await _nothing(admin)

    await _pass(hass, freezer, 3 * 86_400)

    assert ("unreachable", "switch.pump") in _cards(await admin.event())


async def test_ignoring_sets_the_card_aside_at_once_and_restoring_brings_it_back(
    hass: HomeAssistant, admin: Session, freezer: FrozenDateTimeFactory
) -> None:
    """« Ignorer » and « Garder »: no wait of two seconds for something the user did."""
    await _follow(admin)

    reply = await admin.call("suggestions/ignore", **SHELF)
    assert reply["success"], reply
    assert reply["result"] is None
    event = await admin.event()
    assert ("new_device", "light.shelf") not in _cards(event)
    assert _cards(event, "ignored") == [("new_device", "light.shelf")]
    assert event["ignored"][0]["marked_at"] == "2026-12-22T09:40:00+00:00"

    await _pass(hass, freezer, 3600)
    assert (await admin.call("suggestions/restore", **SHELF))["success"]

    event = await admin.event()
    assert ("new_device", "light.shelf") in _cards(event)
    assert event["ignored"] == []


async def test_repeating_either_command_changes_nothing(
    hass: HomeAssistant,
    admin: Session,
    hass_storage: dict[str, Any],
    freezer: FrozenDateTimeFactory,
) -> None:
    """The mark keeps the time of the first choice, and no event is sent again."""
    await _follow(admin)
    assert (await admin.call("suggestions/restore", **SHELF))["success"]
    assert await _nothing(admin)

    await admin.call("suggestions/ignore", **SHELF)
    first = (await admin.event())["ignored"]
    await _pass(hass, freezer, 3600)
    assert (await admin.call("suggestions/ignore", **SHELF))["success"]

    assert await _nothing(admin)
    await _pass(hass, freezer, 61)
    assert hass_storage[EDITOR_KEY]["data"]["suggestions"] == {
        "salon": [
            {
                "kind": "new_device",
                "entity_id": "light.shelf",
                "marked_at": first[0]["marked_at"],
            }
        ]
    }


async def test_an_ignored_outage_keeps_its_start(
    hass: HomeAssistant,
    admin: Session,
    hass_storage: dict[str, Any],
    freezer: FrozenDateTimeFactory,
) -> None:
    """The mark says which outage it is of: the start is taken from the situation."""
    await admin.call("suggestions/ignore", **FAN)
    await admin.call("suggestions/ignore", **VANISHED)
    await _pass(hass, freezer, 61)

    assert hass_storage[EDITOR_KEY]["data"]["suggestions"]["salon"] == [
        {
            "kind": "unreachable",
            "entity_id": "switch.fan",
            "marked_at": "2026-12-22T09:40:00+00:00",
            "since": "2026-12-18T09:40:00+00:00",
        },
        {
            "kind": "gone",
            "entity_id": "light.vanished",
            "marked_at": "2026-12-22T09:40:00+00:00",
        },
    ]


@pytest.mark.parametrize("command", ["ignore", "restore"])
async def test_an_unknown_screen_is_not_found(admin: Session, command: str) -> None:
    """Nothing is kept for a screen that is not there."""
    reply = await admin.call(f"suggestions/{command}", **{**SHELF, "screen_id": "x"})

    assert reply["error"]["code"] == "not_found"


@pytest.mark.parametrize("command", ["ignore", "restore"])
@pytest.mark.parametrize(
    "change",
    [
        pytest.param({"kind": "other"}, id="kind"),
        pytest.param({"kind": None}, id="no kind"),
        pytest.param({"entity_id": ""}, id="empty entity"),
        pytest.param({"entity_id": "l" * 256}, id="long entity"),
        pytest.param({"screen_id": 5}, id="screen"),
    ],
)
async def test_the_form_of_the_request_is_checked(
    admin: Session, command: str, change: dict[str, Any]
) -> None:
    """Only the three situations, and the identifiers of a screen and an entity."""
    reply = await admin.call(f"suggestions/{command}", **{**SHELF, **change})

    assert reply["error"]["code"] == "invalid_format"


async def test_a_mark_never_moves_a_screen(
    hass: HomeAssistant,
    admin: Session,
    hass_storage: dict[str, Any],
    freezer: FrozenDateTimeFactory,
) -> None:
    """R6, R13: the marks are in another file, and raise no `rev`."""
    await admin.follow()
    before = hass_storage[LAYOUT_KEY]["data"]

    for command in ("ignore", "restore", "ignore"):
        assert (await admin.call(f"suggestions/{command}", **SHELF))["success"]
    await _pass(hass, freezer, 61)

    assert await _nothing(admin)
    assert EDITOR_KEY in hass_storage
    assert hass_storage[LAYOUT_KEY]["data"] == before


async def test_a_change_of_a_screen_is_followed(
    hass: HomeAssistant, admin: Session, freezer: FrozenDateTimeFactory
) -> None:
    """The administrator puts the new device on the screen: the card is no more."""
    await _follow(admin)
    screen_with_shelf = _screen_with(hass, tile("light.shelf", 3))

    saved = await admin.call("screens/save", base_rev=1, screen=screen_with_shelf)
    assert saved["success"]
    await _pass(hass, freezer, 2.1)

    assert ("new_device", "light.shelf") not in _cards(await admin.event())


async def test_deleting_a_screen_forgets_its_marks(
    hass: HomeAssistant,
    admin: Session,
    hass_storage: dict[str, Any],
    freezer: FrozenDateTimeFactory,
) -> None:
    """Contract of `screens/delete`: the marks go with the screen."""
    await admin.call("suggestions/ignore", **SHELF)
    await _pass(hass, freezer, 61)
    assert hass_storage[EDITOR_KEY]["data"]["suggestions"]

    assert (await admin.call("screens/delete", screen_id="salon", base_rev=1))[
        "success"
    ]
    await _pass(hass, freezer, 61)

    assert hass_storage[EDITOR_KEY]["data"]["suggestions"] == {}


async def test_what_is_followed_stops_with_the_subscription(
    hass: HomeAssistant, admin: Session, room: str, freezer: FrozenDateTimeFactory
) -> None:
    """After `unsubscribe_events`, no event, no timer and no listener is left."""
    reply = await admin.call("suggestions/subscribe")
    await admin.event()
    await admin.client.send_json_auto_id(
        {"type": "unsubscribe_events", "subscription": reply["id"]}
    )
    assert (await admin.client.receive_json())["success"]

    hass.states.async_set("switch.fan", "on")
    add_entity(hass, "light.desk", area_id=room)
    await _pass(hass, freezer, 4 * 86_400)

    assert await _nothing(admin)


async def test_a_subscription_made_while_home_assistant_starts_waits_for_it(
    hass: HomeAssistant, admin: Session
) -> None:
    """Nothing is read in states that are not all there: the card comes once started."""
    hass.set_state(CoreState.starting)
    assert await _follow(admin) == {"suggestions": [], "ignored": []}

    hass.set_state(CoreState.running)
    hass.bus.async_fire(EVENT_HOMEASSISTANT_STARTED)
    await hass.async_block_till_done()

    assert len((await admin.event())["suggestions"]) == 3


async def test_while_zellige_is_unloaded_the_commands_say_so(
    hass: HomeAssistant, config_entry: MockConfigEntry, admin: Session
) -> None:
    """The commands stay registered (A-21): they answer `not_loaded`."""
    assert await hass.config_entries.async_unload(config_entry.entry_id)
    await hass.async_block_till_done()

    for command, data in (
        ("subscribe", {}),
        ("ignore", SHELF),
        ("restore", SHELF),
    ):
        reply = await admin.call(f"suggestions/{command}", **data)
        assert reply["error"]["code"] == "not_loaded"
