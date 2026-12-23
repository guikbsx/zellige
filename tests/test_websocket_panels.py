"""Test the panels: the signal a wall sends, and what the editor follows and decides."""

from datetime import timedelta
import json
from pathlib import Path
from typing import Any

from freezegun.api import FrozenDateTimeFactory
from homeassistant.core import HomeAssistant
import pytest
from pytest_homeassistant.common import MockConfigEntry, async_fire_time_changed
from pytest_homeassistant.typing import WebSocketGenerator

from .helpers import Session, setup_entry
from .panels import KEY, OTHER, PANEL, START, THIRD, panel, seen, stored

SCREEN: dict[str, Any] = {
    "name": "Salon",
    "area_ids": [],
    "mode": "auto",
    "sleep_after": 60,
    "remind_lights": True,
    "header": {"temperature": None, "humidity": None, "third": None},
    "pages": [{"tiles": []}],
}


@pytest.fixture(autouse=True)
def _now(freezer: FrozenDateTimeFactory) -> None:
    freezer.move_to(START)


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


async def _pass(
    hass: HomeAssistant, freezer: FrozenDateTimeFactory, seconds: float
) -> None:
    freezer.tick(timedelta(seconds=seconds))
    async_fire_time_changed(hass)
    await hass.async_block_till_done()


async def _follow(session: Session) -> dict[str, Any]:
    assert (await session.call("panels/subscribe"))["success"]
    return await session.event()


async def _nothing(session: Session) -> bool:
    """Return whether no event has come: one more command answers after them.

    `Session.quiet` waits on the clock of the loop, which a frozen time never moves.
    """
    await session.call("accounts/summary")
    return not session.events


async def _ping(
    session: Session, panel_id: str = PANEL, screen_id: str | None = None
) -> dict[str, Any]:
    return await session.call("panels/ping", panel_id=panel_id, screen_id=screen_id)


async def test_a_wall_without_rights_can_say_it_is_there(
    wall: Session, admin: Session
) -> None:
    """The wall runs with an account that is no administrator, and answers nothing."""
    reply = await _ping(wall)

    assert reply["success"]
    assert reply["result"] is None
    assert [one["id"] for one in (await _follow(admin))["panels"]] == [PANEL]


@pytest.mark.parametrize(
    "panel_id",
    [
        pytest.param("a" * 15, id="too short"),
        pytest.param("a" * 33, id="too long"),
        pytest.param("K3m9x2q7v1b8n4c6", id="capital letter"),
        pytest.param("k3m9x2q7-1b8n4c6", id="dash"),
        pytest.param("k3m9x2q7v1b8n4c\u00e9", id="accent"),
        pytest.param("k3m9x2q7v1b8n4c6\n", id="line break"),
        pytest.param("", id="empty"),
        pytest.param(16, id="number"),
        pytest.param(None, id="nothing"),
    ],
)
async def test_the_form_of_the_identifier_is_checked(
    admin: Session, panel_id: object
) -> None:
    """Sixteen to thirty-two characters among `a-z0-9`; no other panel is made."""
    reply = await admin.call("panels/ping", panel_id=panel_id, screen_id=None)

    assert reply["error"]["code"] == "invalid_format"
    assert (await _follow(admin))["panels"] == []


@pytest.mark.parametrize("length", [16, 24, 32])
async def test_the_lengths_it_accepts(admin: Session, length: int) -> None:
    """The ends and the middle of the range."""
    assert (await _ping(admin, "a" * length))["success"]


@pytest.mark.parametrize("screen_id", [16, ["salon"], "x" * 65])
async def test_a_screen_that_is_no_identifier_is_refused(
    admin: Session, screen_id: object
) -> None:
    """The format of the command, before anything else."""
    reply = await admin.call("panels/ping", panel_id=PANEL, screen_id=screen_id)

    assert reply["error"]["code"] == "invalid_format"


async def test_a_screen_that_does_not_exist_is_kept_as_none(admin: Session) -> None:
    """A panel can hold on to a screen that was deleted: it shows the waiting screen."""
    await _ping(admin, PANEL, "attic")

    assert (await _follow(admin))["panels"][0]["screen_id"] is None


async def test_the_screen_that_exists_is_kept(admin: Session) -> None:
    """Its identifier, as the panel gave it."""
    assert (await admin.call("screens/create", screen=SCREEN))["result"][
        "id"
    ] == "salon"
    await _ping(admin, PANEL, "salon")

    assert (await _follow(admin))["panels"][0]["screen_id"] == "salon"


async def test_a_panel_that_sends_nothing_is_not_there(admin: Session) -> None:
    """No signal, no panel."""
    assert await _follow(admin) == {"now": seen(), "panels": []}


async def test_the_server_keeps_the_identifier_the_screen_and_the_time_only(
    hass: HomeAssistant,
    wall: Session,
    admin: Session,
    hass_storage: dict[str, Any],
    freezer: FrozenDateTimeFactory,
) -> None:
    """Nothing of who sent it: no account, no address, no browser."""
    await admin.call("screens/create", screen=SCREEN)
    await wall.call(
        "panels/ping",
        panel_id=PANEL,
        screen_id="salon",
    )
    await _pass(hass, freezer, 61)

    (written,) = hass_storage[KEY]["data"]["panels"]
    assert written == panel(PANEL, 1, None, "salon", seen())
    assert set(written) == {"id", "number", "name", "screen_id", "seen_at"}


async def test_the_first_signal_makes_a_panel_with_the_next_number(
    admin: Session,
) -> None:
    """Number 1, then 2, in the order they arrive; no name."""
    await _follow(admin)
    await _ping(admin, PANEL)
    await _ping(admin, OTHER)

    first = await admin.event()
    second = await admin.event()

    assert first["panels"] == [panel(PANEL, 1)]
    assert second["panels"] == [panel(PANEL, 1), panel(OTHER, 2)]


async def test_a_signal_that_comes_back_within_five_seconds_is_taken_for_nothing(
    hass: HomeAssistant, admin: Session, freezer: FrozenDateTimeFactory
) -> None:
    """Same screen: no new time, no event."""
    await _follow(admin)
    await _ping(admin)
    assert (await admin.event())["panels"][0]["seen_at"] == seen()

    await _pass(hass, freezer, 4)
    assert (await _ping(admin))["success"]
    assert await _nothing(admin)

    await _pass(hass, freezer, 1)
    assert (await _ping(admin))["success"]
    assert (await _follow(admin))["panels"][0]["seen_at"] == seen(5)


async def test_a_signal_for_another_screen_counts_at_once(
    hass: HomeAssistant, admin: Session, freezer: FrozenDateTimeFactory
) -> None:
    """The panel changed its screen: that is worth saying, whatever the delay."""
    await admin.call("screens/create", screen=SCREEN)
    await _ping(admin, PANEL, None)
    await _follow(admin)

    await _pass(hass, freezer, 1)
    await _ping(admin, PANEL, "salon")

    event = await admin.event()
    assert event["panels"] == [panel(PANEL, 1, None, "salon", seen(1))]


async def test_fifty_panels_at_most(admin: Session) -> None:
    """The fifty-first is refused; one of the fifty still says it is there."""
    for number in range(50):
        assert (await _ping(admin, f"{number:016d}"))["success"]

    reply = await _ping(admin, THIRD)

    assert reply["error"]["code"] == "limit_reached"
    assert len((await _follow(admin))["panels"]) == 50
    assert (await _ping(admin, f"{49:016d}", None))["success"]


async def test_a_panel_forgotten_makes_room_for_another(admin: Session) -> None:
    """The limit counts the panels that are known."""
    for number in range(50):
        await _ping(admin, f"{number:016d}")
    await admin.call("panels/forget", panel_id=f"{0:016d}")

    assert (await _ping(admin, THIRD))["success"]


@pytest.mark.usefixtures("static_dir")
async def test_one_that_has_been_silent_for_ninety_days_makes_room(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_ws_client: WebSocketGenerator,
    hass_storage: dict[str, Any],
    freezer: FrozenDateTimeFactory,
) -> None:
    """Silent for ninety days is as good as forgotten, with no restart."""
    hass_storage[KEY] = stored(
        [panel(f"{number:016d}", number + 1) for number in range(50)]
    )
    await setup_entry(hass, config_entry)
    session = Session(await hass_ws_client(hass))
    assert (await _ping(session, THIRD))["error"]["code"] == "limit_reached"

    await _pass(hass, freezer, 90 * 86400 + 1)

    assert (await _ping(session, THIRD))["success"]


@pytest.mark.parametrize(
    ("command", "data"),
    [
        ("panels/subscribe", {}),
        ("panels/rename", {"panel_id": PANEL, "name": "Cuisine"}),
        ("panels/forget", {"panel_id": PANEL}),
        ("panels/delete", {"panel_id": PANEL}),
        ("panels/dissociate", {"panel_id": PANEL}),
    ],
)
async def test_the_rest_is_for_administrators(
    wall: Session,
    admin: Session,
    command: str,
    data: dict[str, Any],
) -> None:
    """A wall panel account is refused, and nothing changes."""
    await _ping(admin)

    reply = await wall.call(command, **data)

    assert reply["error"]["code"] == "unauthorized"
    panels = (await _follow(admin))["panels"]
    assert panels == [panel()]


@pytest.mark.parametrize(
    ("command", "data"),
    [
        ("panels/ping", {"panel_id": PANEL, "screen_id": None}),
        ("panels/subscribe", {}),
        ("panels/rename", {"panel_id": PANEL, "name": "Cuisine"}),
        ("panels/forget", {"panel_id": PANEL}),
        ("panels/delete", {"panel_id": PANEL}),
        ("panels/dissociate", {"panel_id": PANEL}),
        ("panels/restore", {"panel_id": PANEL}),
        ("panels/follow", {"panel_id": PANEL}),
    ],
)
async def test_an_unloaded_zellige_answers_that_it_is_not_there(
    hass: HomeAssistant, admin: Session, command: str, data: dict[str, Any]
) -> None:
    """The commands stay registered while the entry is unloaded."""
    (entry,) = hass.config_entries.async_entries("zellige")
    assert await hass.config_entries.async_unload(entry.entry_id)

    reply = await admin.call(command, **data)

    assert reply["error"]["code"] == "not_loaded"


async def test_the_editor_follows_the_panels_as_they_come(
    hass: HomeAssistant, admin: Session, freezer: FrozenDateTimeFactory
) -> None:
    """A new panel, a change of screen, a name, an oblivion: each is an event."""
    await admin.call("screens/create", screen=SCREEN)
    assert await _follow(admin) == {"now": seen(), "panels": []}

    await _ping(admin, PANEL)
    assert (await admin.event())["panels"] == [panel()]

    await _pass(hass, freezer, 6)
    await _ping(admin, PANEL, "salon")
    assert (await admin.event())["panels"] == [panel(PANEL, 1, None, "salon", seen(6))]

    await admin.call("panels/rename", panel_id=PANEL, name="Cuisine")
    event = await admin.event()
    assert event["panels"] == [panel(PANEL, 1, "Cuisine", "salon", seen(6))]
    assert event["now"] == seen(6)

    await admin.call("panels/forget", panel_id=PANEL)
    assert (await admin.event())["panels"] == []


async def test_a_signal_that_changes_nothing_is_told_every_fifteen_seconds(
    hass: HomeAssistant, admin: Session, freezer: FrozenDateTimeFactory
) -> None:
    """Heard again on the same screen: the editor learns of it at the next beat."""
    await _follow(admin)
    await _ping(admin)
    await admin.event()

    # A beat with no signal since: nothing to say, the editor counts with its own clock.
    await _pass(hass, freezer, 15)
    assert await _nothing(admin)

    await _pass(hass, freezer, 15)
    await _ping(admin)
    assert await _nothing(admin)

    await _pass(hass, freezer, 15)
    event = await admin.event()
    assert event["now"] == seen(45)
    assert event["panels"][0]["seen_at"] == seen(30)

    await _pass(hass, freezer, 15)
    assert await _nothing(admin)


async def test_the_beat_stops_with_the_subscription(
    hass: HomeAssistant, admin: Session, freezer: FrozenDateTimeFactory
) -> None:
    """Nothing is sent to a window that has gone: its timer is stopped."""
    subscribed = await admin.call("panels/subscribe")
    await admin.event()
    await _ping(admin)
    await admin.event()
    await admin.client.send_json_auto_id(
        {"type": "unsubscribe_events", "subscription": subscribed["id"]}
    )
    assert (await admin.client.receive_json())["success"]

    await _pass(hass, freezer, 6)
    await _ping(admin)
    await _pass(hass, freezer, 30)

    assert await _nothing(admin)


async def test_a_name_is_given_and_taken_back(admin: Session) -> None:
    """A name of one to forty characters; `null` goes back to « Panel N »."""
    await _ping(admin)
    await _follow(admin)

    assert (await admin.call("panels/rename", panel_id=PANEL, name="Cuisine"))[
        "success"
    ]
    assert (await admin.event())["panels"][0]["name"] == "Cuisine"
    assert (await admin.call("panels/rename", panel_id=PANEL, name="é" * 40))["success"]
    assert (await admin.event())["panels"][0]["name"] == "é" * 40
    assert (await admin.call("panels/rename", panel_id=PANEL, name=None))["success"]
    assert (await admin.event())["panels"][0]["name"] is None


@pytest.mark.parametrize("name", ["", "x" * 41, "   ", 5, ["Cuisine"]])
async def test_a_name_that_is_not_a_name_is_refused(
    admin: Session, name: object
) -> None:
    """Nothing is changed."""
    await _ping(admin)

    reply = await admin.call("panels/rename", panel_id=PANEL, name=name)

    assert reply["error"]["code"] == "invalid_format"
    assert (await _follow(admin))["panels"][0]["name"] is None


@pytest.mark.parametrize(
    ("command", "data"),
    [
        ("panels/rename", {"name": "Cuisine"}),
        ("panels/forget", {}),
        ("panels/delete", {}),
        ("panels/dissociate", {}),
    ],
)
async def test_a_panel_that_is_not_known_cannot_be_changed(
    admin: Session, command: str, data: dict[str, Any]
) -> None:
    """`not_found`, and no panel is made by asking."""
    reply = await admin.call(command, panel_id=PANEL, **data)

    assert reply["error"]["code"] == "not_found"
    assert (await _follow(admin))["panels"] == []


async def _states(wall: Session) -> list[str]:
    """Return the states the wall was told since the last look."""
    # Restoring a panel nobody deleted does nothing: it only answers after the events.
    await wall.call("panels/restore", panel_id=THIRD)
    states = [event["event"]["state"] for event in wall.events]
    wall.events.clear()
    return states


async def _follow_state(wall: Session, panel_id: str = PANEL) -> str:
    assert (await wall.call("panels/follow", panel_id=panel_id))["success"]
    return (await wall.event())["state"]


@pytest.mark.parametrize("command", ["panels/delete", "panels/forget"])
async def test_a_deleted_panel_does_not_come_back_by_itself(
    admin: Session, command: str
) -> None:
    """Online or not; its signal is taken for nothing, its number is never reused."""
    await _ping(admin, PANEL)
    await _ping(admin, OTHER)
    assert (await admin.call(command, panel_id=OTHER))["success"]
    await _follow(admin)

    assert (await _ping(admin, OTHER))["success"]
    assert await _nothing(admin)
    await _ping(admin, THIRD)

    assert (await admin.event())["panels"] == [panel(PANEL, 1), panel(THIRD, 3)]


async def test_a_wall_learns_that_it_was_deleted_and_comes_back_when_asked(
    admin: Session, wall: Session
) -> None:
    """« Le rebrancher » gives it back its number and name, with no screen."""
    await admin.call("screens/create", screen=SCREEN)
    await _ping(wall, PANEL, "salon")
    await admin.call("panels/rename", panel_id=PANEL, name="Cuisine")
    assert await _follow_state(wall) == "linked"

    await admin.call("panels/delete", panel_id=PANEL)
    assert await _states(wall) == ["deleted"]
    assert (await _follow(admin))["panels"] == []

    assert (await wall.call("panels/restore", panel_id=PANEL))["success"]
    assert await _states(wall) == ["linked"]
    assert (await admin.event())["panels"] == [panel(PANEL, 1, "Cuisine")]


async def test_a_dissociated_wall_keeps_its_place_and_loses_its_screen(
    hass: HomeAssistant,
    admin: Session,
    wall: Session,
    freezer: FrozenDateTimeFactory,
) -> None:
    """Its old screen is not taken back until it has said it shows none."""
    await admin.call("screens/create", screen=SCREEN)
    await _ping(wall, PANEL, "salon")
    assert await _follow_state(wall) == "linked"

    await admin.call("panels/dissociate", panel_id=PANEL)
    assert await _states(wall) == ["dissociated"]
    assert (await _follow(admin))["panels"] == [panel(PANEL, 1)]

    # It had not heard yet.
    await _pass(hass, freezer, 30)
    await _ping(wall, PANEL, "salon")
    assert await _states(wall) == []
    await _pass(hass, freezer, 1)
    await _ping(wall, PANEL, None)
    assert await _states(wall) == ["linked"]

    await _pass(hass, freezer, 6)
    admin.events.clear()
    await _ping(wall, PANEL, "salon")
    assert (await admin.event())["panels"][0]["screen_id"] == "salon"


async def test_a_panel_may_show_the_home_screen(admin: Session) -> None:
    """The generated screen is one a panel can be given."""
    await _ping(admin, PANEL, "_home")

    assert (await _follow(admin))["panels"][0]["screen_id"] == "_home"


@pytest.mark.usefixtures("static_dir")
async def test_the_panels_of_0_3_0_are_read_and_a_deletion_is_kept(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_ws_client: WebSocketGenerator,
    hass_storage: dict[str, Any],
    freezer: FrozenDateTimeFactory,
) -> None:
    """The file of version 1.1 loads as it is; version 1.2 adds the mark."""
    published = json.loads(
        (Path(__file__).parent / "data" / "editor_1_1.json").read_text("utf-8")
    )
    hass_storage[KEY] = published
    await setup_entry(hass, config_entry)
    session = Session(await hass_ws_client(hass))
    first, second = published["data"]["panels"]

    assert (await _follow(session))["panels"] == [first, second]
    await session.call("panels/delete", panel_id=second["id"])
    await _pass(hass, freezer, 61)

    assert hass_storage[KEY]["minor_version"] == 2
    assert [p.get("deleted") for p in hass_storage[KEY]["data"]["panels"]] == [
        None,
        True,
    ]
    assert await hass.config_entries.async_reload(config_entry.entry_id)
    again = Session(await hass_ws_client(hass))
    assert (await _follow(again))["panels"] == [first]


async def test_the_name_is_kept_when_the_panel_says_it_is_there_again(
    hass: HomeAssistant, admin: Session, freezer: FrozenDateTimeFactory
) -> None:
    """A signal does not touch the name nor the number."""
    await _ping(admin)
    await admin.call("panels/rename", panel_id=PANEL, name="Cuisine")
    await _pass(hass, freezer, 31)

    await _ping(admin)

    assert (await _follow(admin))["panels"] == [
        panel(PANEL, 1, "Cuisine", None, seen(31))
    ]


async def test_a_screen_that_is_deleted_leaves_its_panel_where_it_was(
    admin: Session,
) -> None:
    """The panel says what it shows at its next signal: `null` when it is gone."""
    assert (await admin.call("screens/create", screen=SCREEN))["success"]
    await _ping(admin, PANEL, "salon")
    assert (await admin.call("screens/delete", screen_id="salon", base_rev=1))[
        "success"
    ]

    await _ping(admin, OTHER, "salon")

    panels = (await _follow(admin))["panels"]
    assert [one["screen_id"] for one in panels] == ["salon", None]
