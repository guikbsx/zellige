"""Test what the editor remembers: the panels, in `zellige.editor`."""

from datetime import timedelta
from typing import Any
from unittest.mock import patch

from freezegun.api import FrozenDateTimeFactory
from homeassistant.config_entries import ConfigEntryState
from homeassistant.core import HomeAssistant
import pytest
from pytest_homeassistant.common import MockConfigEntry, async_fire_time_changed
from pytest_homeassistant.typing import WebSocketGenerator

from custom_components.zellige.memory import MEMORY

from .helpers import Session, setup_entry
from .panels import KEY, OTHER, PANEL, START, panel, seen, stored
from .screens import LAYOUT_KEY, document, screen

pytestmark = pytest.mark.usefixtures("static_dir")


@pytest.fixture(autouse=True)
def _now(freezer: FrozenDateTimeFactory) -> None:
    freezer.move_to(START)


@pytest.fixture
async def admin(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_ws_client: WebSocketGenerator,
) -> Session:
    """Return an administrator, on a Home Assistant where Zellige is loaded."""
    await setup_entry(hass, config_entry)
    return Session(await hass_ws_client(hass))


async def _pass(
    hass: HomeAssistant, freezer: FrozenDateTimeFactory, seconds: float
) -> None:
    """Let time go by, and the timers that are due fire."""
    freezer.tick(timedelta(seconds=seconds))
    async_fire_time_changed(hass)
    await hass.async_block_till_done()


async def _panels(session: Session) -> list[dict[str, Any]]:
    """Follow the panels and return the ones that are known."""
    assert (await session.call("panels/subscribe"))["success"]
    return (await session.event())["panels"]


async def test_nothing_is_written_until_a_panel_shows_up(
    hass: HomeAssistant,
    admin: Session,
    hass_storage: dict[str, Any],
    freezer: FrozenDateTimeFactory,
) -> None:
    """No panel, no file."""
    await _pass(hass, freezer, 300)

    assert await _panels(admin) == []
    assert KEY not in hass_storage


async def test_a_signal_is_written_after_a_minute(
    hass: HomeAssistant,
    admin: Session,
    hass_storage: dict[str, Any],
    freezer: FrozenDateTimeFactory,
) -> None:
    """The write is delayed (A-19) and keeps id, number, name, screen and time."""
    assert (await admin.call("panels/ping", panel_id=PANEL, screen_id=None))["success"]

    assert KEY not in hass_storage
    await _pass(hass, freezer, 59)
    assert KEY not in hass_storage
    await _pass(hass, freezer, 2)

    assert hass_storage[KEY] == stored([panel(seen_at=seen())], minor=2)


async def test_signals_do_not_push_the_write_back(
    hass: HomeAssistant,
    admin: Session,
    hass_storage: dict[str, Any],
    freezer: FrozenDateTimeFactory,
) -> None:
    """A signal every 30 s must not keep a write that is due from ever being made."""
    await admin.call("panels/ping", panel_id=PANEL, screen_id=None)
    await _pass(hass, freezer, 30)
    await admin.call("panels/ping", panel_id=PANEL, screen_id=None)
    await _pass(hass, freezer, 29)
    await admin.call("panels/ping", panel_id=PANEL, screen_id=None)
    assert KEY not in hass_storage

    await _pass(hass, freezer, 2)

    # The write came at the minute, with the time the panel was last heard.
    assert hass_storage[KEY]["data"]["panels"][0]["seen_at"] == seen(59)

    # The next signal makes the next write.
    await _pass(hass, freezer, 30)
    await admin.call("panels/ping", panel_id=PANEL, screen_id=None)
    await _pass(hass, freezer, 61)
    assert hass_storage[KEY]["data"]["panels"][0]["seen_at"] == seen(91)


async def test_the_panels_survive_a_reload_that_comes_before_the_write(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    admin: Session,
    hass_storage: dict[str, Any],
) -> None:
    """A reload keeps them in memory (A-19): they are not read back from the disk."""
    await admin.call("panels/ping", panel_id=PANEL, screen_id=None)
    assert KEY not in hass_storage

    assert await hass.config_entries.async_reload(config_entry.entry_id)
    await hass.async_block_till_done()

    assert [one["id"] for one in await _panels(admin)] == [PANEL]


async def test_the_panels_survive_a_restart(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_ws_client: WebSocketGenerator,
    hass_storage: dict[str, Any],
) -> None:
    """SC-008: what was written is read back; the next panel takes the next number."""
    hass_storage[KEY] = stored(
        [panel(PANEL, 1, "Cuisine", "kitchen"), panel(OTHER, 3, None, None, seen(50))],
        next_number=4,
    )
    await setup_entry(hass, config_entry)
    session = Session(await hass_ws_client(hass))

    assert await _panels(session) == [
        panel(PANEL, 1, "Cuisine", "kitchen"),
        panel(OTHER, 3, None, None, seen(50)),
    ]
    await session.call("panels/ping", panel_id="a1b2c3d4e5f6g7h8", screen_id=None)
    assert (await session.event())["panels"][-1]["number"] == 4


async def test_a_file_without_the_counter_counts_on_from_the_highest_number(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_ws_client: WebSocketGenerator,
    hass_storage: dict[str, Any],
) -> None:
    """The number is not reused, whatever the file lacks."""
    document = stored([panel(PANEL, 7)])
    del document["data"]["next_number"]
    hass_storage[KEY] = document
    await setup_entry(hass, config_entry)
    session = Session(await hass_ws_client(hass))
    await _panels(session)

    await session.call("panels/ping", panel_id=OTHER, screen_id=None)

    assert (await session.event())["panels"][-1]["number"] == 8


async def test_the_marks_of_the_suggestions_are_written_back_with_the_panels(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_ws_client: WebSocketGenerator,
    hass_storage: dict[str, Any],
    freezer: FrozenDateTimeFactory,
) -> None:
    """The marks live in the same file: a panel that signals does not lose them."""
    marks = {
        "living_room": [
            {"kind": "new_device", "entity_id": "light.shelf", "marked_at": seen()}
        ]
    }
    hass_storage[KEY] = stored([], suggestions=marks)
    hass_storage[LAYOUT_KEY] = document(screen("living_room", None))
    await setup_entry(hass, config_entry)
    session = Session(await hass_ws_client(hass))

    await session.call("panels/ping", panel_id=PANEL, screen_id=None)
    await _pass(hass, freezer, 61)

    assert hass_storage[KEY]["data"]["suggestions"] == marks


@pytest.mark.parametrize(
    "mark",
    [
        pytest.param("light.shelf", id="not a mark"),
        pytest.param(
            {"kind": "other", "entity_id": "a.b", "marked_at": seen()}, id="kind"
        ),
        pytest.param(
            {"kind": "gone", "entity_id": "", "marked_at": seen()}, id="entity"
        ),
        pytest.param({"kind": "gone", "entity_id": "a.b"}, id="no date"),
        pytest.param(
            {"kind": "gone", "entity_id": "a.b", "marked_at": "2026-12-22T09:00:00"},
            id="date without a time zone",
        ),
        pytest.param(
            {
                "kind": "unreachable",
                "entity_id": "a.b",
                "marked_at": seen(),
                "since": 5,
            },
            id="start of the outage",
        ),
    ],
)
async def test_a_mark_that_cannot_be_read_is_left_out_and_said(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_storage: dict[str, Any],
    caplog: pytest.LogCaptureFixture,
    mark: object,
) -> None:
    """A mark is a choice the administrator can make again: no reason to stop."""
    good = {"kind": "gone", "entity_id": "light.a", "marked_at": seen()}
    hass_storage[KEY] = stored(
        [], suggestions={"living_room": [mark, good], "den": "none", "attic": 3}
    )
    hass_storage[LAYOUT_KEY] = document(
        screen("living_room", None), screen("den", None), screen("attic", None)
    )

    await setup_entry(hass, config_entry)

    assert config_entry.state is ConfigEntryState.LOADED
    assert hass.data[MEMORY].marks == {"living_room": [good]}
    assert "A saved mark cannot be read" in caplog.text
    assert "The saved marks of a screen cannot be read" in caplog.text


@pytest.mark.parametrize("marks", [None, [], "none", 5])
async def test_marks_that_are_no_document_start_empty(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_storage: dict[str, Any],
    marks: object,
) -> None:
    """Only a mapping from a screen to a list is a set of marks."""
    hass_storage[KEY] = {**stored([]), "data": {"panels": [], "suggestions": marks}}

    await setup_entry(hass, config_entry)

    assert hass.data[MEMORY].marks == {}


async def test_a_panel_silent_for_ninety_days_is_forgotten_when_read(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_ws_client: WebSocketGenerator,
    hass_storage: dict[str, Any],
) -> None:
    """Only the one that has been heard of within 90 days stays."""
    hass_storage[KEY] = stored(
        [
            panel(PANEL, 1, "Cuisine", None, seen(timedelta(days=-91))),
            panel(OTHER, 2, None, None, seen(timedelta(days=-89))),
        ]
    )
    await setup_entry(hass, config_entry)

    assert [
        one["id"] for one in await _panels(Session(await hass_ws_client(hass)))
    ] == [OTHER]


async def test_removing_zellige_removes_the_memory(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    admin: Session,
    hass_storage: dict[str, Any],
    freezer: FrozenDateTimeFactory,
) -> None:
    """A-14: nothing is left, not even what was waiting to be written."""
    await admin.call("panels/ping", panel_id=PANEL, screen_id=None)
    await _pass(hass, freezer, 61)
    assert KEY in hass_storage
    await admin.call("panels/ping", panel_id=OTHER, screen_id=None)

    assert await hass.config_entries.async_remove(config_entry.entry_id)
    await hass.async_block_till_done()
    await _pass(hass, freezer, 300)

    assert KEY not in hass_storage


async def test_a_new_entry_starts_without_panels(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_ws_client: WebSocketGenerator,
    admin: Session,
) -> None:
    """What was forgotten with the first entry does not come back with the second."""
    await admin.call("panels/ping", panel_id=PANEL, screen_id=None)
    assert await hass.config_entries.async_remove(config_entry.entry_id)
    await hass.async_block_till_done()

    again = MockConfigEntry(domain="zellige", title="Zellige")
    await setup_entry(hass, again)

    assert await _panels(Session(await hass_ws_client(hass))) == []


async def test_removing_an_entry_that_never_loaded(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_storage: dict[str, Any],
) -> None:
    """A disabled Zellige still takes the memory with it."""
    hass_storage[KEY] = stored([panel()])
    config_entry.add_to_hass(hass)

    assert await hass.config_entries.async_remove(config_entry.entry_id)
    await hass.async_block_till_done()

    assert KEY not in hass_storage


# The file that stays is the one whose removal failed.
KEPT = {"storage": "zellige.layout", "memory": "zellige.editor"}


@pytest.mark.parametrize("failing", KEPT)
async def test_a_file_that_cannot_be_removed_does_not_keep_the_other(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_storage: dict[str, Any],
    caplog: pytest.LogCaptureFixture,
    failing: str,
) -> None:
    """A-14: each step is on its own, and what could not go is the only thing left."""
    hass_storage["zellige.layout"] = {
        "version": 1,
        "minor_version": 2,
        "key": "zellige.layout",
        "data": {"screens": []},
    }
    hass_storage[KEY] = stored([panel()])
    config_entry.add_to_hass(hass)

    with patch(
        f"custom_components.zellige.{failing}.async_remove", side_effect=OSError("busy")
    ):
        assert await hass.config_entries.async_remove(config_entry.entry_id)
        await hass.async_block_till_done()

    assert set(hass_storage) == {KEPT[failing]}
    assert "could not be removed" in caplog.text


async def test_what_cannot_be_read_is_left_out_and_said(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_ws_client: WebSocketGenerator,
    hass_storage: dict[str, Any],
    caplog: pytest.LogCaptureFixture,
) -> None:
    """A panel says itself again within 30 s: a bad line is not worth stopping for."""
    document = stored(
        [
            panel(PANEL, 1),
            {"id": "SHORT", "number": 2},
            "not a panel",
            panel(OTHER, 0),
            {**panel("a" * 16, 3), "number": True},
            {**panel("b" * 16, 3), "seen_at": "yesterday"},
            {**panel("c" * 16, 3), "seen_at": 5},
            {**panel("d" * 16, 3), "seen_at": "2026-12-22T09:00:00"},
            panel(PANEL, 4),
        ]
    )
    document["data"]["next_number"] = "many"
    hass_storage[KEY] = document

    await setup_entry(hass, config_entry)

    assert config_entry.state is ConfigEntryState.LOADED
    session = Session(await hass_ws_client(hass))
    assert [one["id"] for one in await _panels(session)] == [PANEL]
    assert "A saved panel cannot be read" in caplog.text
    await session.call("panels/ping", panel_id=OTHER, screen_id=None)
    assert (await session.event())["panels"][-1]["number"] == 2


@pytest.fixture
def file_data(request: pytest.FixtureRequest, hass_storage: dict[str, Any]) -> object:
    """Put what the test asks for in the file, in place of the panels."""
    hass_storage[KEY] = {**stored([]), "data": request.param}
    return request.param


@pytest.mark.parametrize(
    "file_data", [None, [], "panels", {"panels": "none"}], indirect=True
)
async def test_a_file_that_is_no_document_starts_empty(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_ws_client: WebSocketGenerator,
    caplog: pytest.LogCaptureFixture,
    file_data: object,
) -> None:
    """The setup goes on, with a word in the log."""
    await setup_entry(hass, config_entry)

    assert config_entry.state is ConfigEntryState.LOADED
    assert await _panels(Session(await hass_ws_client(hass))) == []
    if file_data is not None:
        assert "The saved panels cannot be read" in caplog.text


async def test_a_file_of_a_newer_major_version_stops_the_setup(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_storage: dict[str, Any],
) -> None:
    """A translated error that says so, and the file is left as it was."""
    document = {**stored([panel()]), "version": 2, "minor_version": 0}
    hass_storage[KEY] = document
    config_entry.add_to_hass(hass)

    assert not await hass.config_entries.async_setup(config_entry.entry_id)

    assert config_entry.state is ConfigEntryState.SETUP_ERROR
    assert config_entry.error_reason_translation_key == "storage_too_new"
    assert hass_storage[KEY] == document
