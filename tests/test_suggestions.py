"""Test what the editor may suggest for a screen, and what it keeps set aside."""

from collections.abc import Awaitable, Callable
from copy import deepcopy
from datetime import datetime, timedelta
from typing import Any
from unittest.mock import patch

from freezegun.api import FrozenDateTimeFactory
from homeassistant.core import CoreState, HomeAssistant
from homeassistant.helpers import entity_registry as er
import pytest
from pytest_homeassistant.common import MockConfigEntry, async_fire_time_changed

from custom_components.zellige.memory import MEMORY
from custom_components.zellige.storage import SCREENS
from custom_components.zellige.suggestions import SUGGESTIONS, Suggestions

from .helpers import setup_entry
from .history import ago, record
from .panels import KEY as EDITOR_KEY
from .panels import START, stored
from .registry import add_area, add_device, add_entity
from .screens import LAYOUT_KEY, document
from .screens import screen as _screen
from .screens import tile as _tile

Install = Callable[..., Awaitable[Suggestions]]


def _stamp(moment: datetime) -> str:
    return moment.isoformat(timespec="seconds")


@pytest.fixture
def install(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_storage: dict[str, Any],
    static_dir: object,  # noqa: ARG001
) -> Install:
    """Add Zellige over these screens, and return what it can suggest."""

    async def installed(*screens: dict[str, Any]) -> Suggestions:
        hass_storage[LAYOUT_KEY] = document(*screens)
        await setup_entry(hass, config_entry)
        return hass.data[SUGGESTIONS]

    return installed


def _marks(hass: HomeAssistant) -> dict[str, Any]:
    return {
        screen: [dict(mark) for mark in marks]
        for screen, marks in hass.data[MEMORY].marks.items()
    }


async def test_a_device_that_arrives_in_the_room_is_suggested(
    hass: HomeAssistant, install: Install
) -> None:
    """FR-049: in the room of the screen, and on none of its pages."""
    room = add_area(hass, "Salon")
    add_entity(
        hass, "light.ceiling", device=add_device(hass, "Plafonnier", area_id=room)
    )
    shelf = add_entity(
        hass, "light.shelf", device=add_device(hass, "Etagere", area_id=room)
    )
    add_entity(hass, "light.hall", device=add_device(hass, "Entree"))
    suggestions = await install(_screen("salon", room, [_tile("light.ceiling")]))

    assert await suggestions.async_current() == {
        "suggestions": [
            {
                "screen_id": "salon",
                "kind": "new_device",
                "entity_id": "light.shelf",
                "since": _stamp(shelf.created_at),
                "size": "medium",
                "sizes": ["small", "medium", "tall", "large"],
                "place": {"page": 0, "col": 1, "row": 0},
            }
        ],
        "ignored": [],
    }


async def test_a_device_that_is_on_the_screen_is_no_news(
    hass: HomeAssistant, install: Install
) -> None:
    """Any page of the screen counts, whatever the size of its tile."""
    room = add_area(hass, "Salon")
    for name in ("ceiling", "shelf"):
        add_entity(hass, f"light.{name}", device=add_device(hass, name, area_id=room))
    suggestions = await install(
        _screen("salon", room, [_tile("light.ceiling")], [_tile("light.shelf")])
    )

    assert (await suggestions.async_current())["suggestions"] == []


async def test_a_screen_without_a_room_has_no_suggestion(
    hass: HomeAssistant, install: Install
) -> None:
    """Scenario 11 of story 9, and specs/006, FR-013: nothing arrives nor goes."""
    room = add_area(hass, "Salon")
    add_entity(hass, "light.shelf", device=add_device(hass, "Etagere", area_id=room))
    suggestions = await install(_screen("salon", None, [_tile("light.vanished")]))

    assert (await suggestions.async_current())["suggestions"] == []


async def test_a_screen_follows_every_one_of_its_rooms(
    hass: HomeAssistant, install: Install
) -> None:
    """A device arrives in any of them; one that moves between them has not left."""
    living, kitchen = add_area(hass, "Salon"), add_area(hass, "Cuisine")
    add_entity(hass, "light.sofa", device=add_device(hass, "Sofa", area_id=living))
    add_entity(hass, "light.sink", device=add_device(hass, "Evier", area_id=kitchen))
    add_entity(hass, "light.moved", device=add_device(hass, "Parti", area_id=kitchen))
    screen = _screen("salon", "salon", [_tile("light.moved")])
    suggestions = await install(screen | {"area_id": None, "area_ids": []})
    screens = hass.data[SCREENS]
    screens.layout["screens"][0]["area_ids"] = [living, kitchen]

    found = (await suggestions.async_current())["suggestions"]

    assert [(one["kind"], one["entity_id"]) for one in found] == [
        ("new_device", "light.sink"),
        ("new_device", "light.sofa"),
    ]


async def test_only_a_device_the_room_would_offer_arrives(
    hass: HomeAssistant, install: Install
) -> None:
    """Level one: the second entity of a device, a hidden or disabled one stay out."""
    room = add_area(hass, "Salon")
    lamp = add_device(hass, "Lampe", area_id=room)
    add_entity(hass, "light.lamp", device=lamp, name="Lampe", has_entity_name=True)
    add_entity(hass, "switch.lamp_plug", device=lamp)
    add_entity(hass, "light.hidden", area_id=room, hidden=True)
    add_entity(hass, "light.off", area_id=room, disabled=True)
    add_entity(hass, "input_boolean.guest", area_id=room)
    suggestions = await install(_screen("salon", room, []))

    found = (await suggestions.async_current())["suggestions"]

    assert [suggestion["entity_id"] for suggestion in found] == ["light.lamp"]


@pytest.mark.parametrize(
    ("tiles", "offer"),
    [
        pytest.param(
            [_tile("light.a", 0, 0), _tile("light.b", 1, 0, "medium")],
            (
                "medium",
                ["small", "medium", "tall", "large"],
                {"page": 0, "col": 0, "row": 1},
            ),
            id="the first free place, row by row",
        ),
        pytest.param(
            [
                _tile("light.a", 0, 0, "large"),
                _tile("light.b", 2, 0, "medium"),
                _tile("light.c", 2, 1, "medium"),
                _tile("light.d", 0, 2, "medium"),
                _tile("light.e", 2, 2),
            ],
            ("small", ["small"], {"page": 0, "col": 3, "row": 2}),
            id="a size that is too big goes down",
        ),
        pytest.param(
            [
                _tile("light.a", 0, 0, "large"),
                _tile("light.b", 2, 0, "large"),
                _tile("light.c", 0, 2, "medium"),
                _tile("light.d", 2, 2, "medium"),
            ],
            ("medium", [], None),
            id="no place left: the editor asks what to do",
        ),
    ],
)
async def test_a_new_device_is_offered_the_size_and_the_place_that_fit(
    hass: HomeAssistant,
    install: Install,
    tiles: list[Any],
    offer: tuple[str, list[str], dict[str, int] | None],
) -> None:
    """The size the domain proposes if it fits, else the largest that does."""
    room = add_area(hass, "Salon")
    add_entity(hass, "light.shelf", device=add_device(hass, "Etagere", area_id=room))
    for tile in tiles:
        add_entity(hass, tile["entity_id"], area_id=room)
    suggestions = await install(_screen("salon", room, tiles))

    (found,) = (await suggestions.async_current())["suggestions"]

    assert (found["size"], found["sizes"], found["place"]) == offer


async def test_the_place_is_looked_for_on_the_next_page(
    hass: HomeAssistant, install: Install
) -> None:
    """Pages are read in order: the first one that has a free place takes it."""
    room = add_area(hass, "Salon")
    add_entity(hass, "switch.shelf", device=add_device(hass, "Etagere", area_id=room))
    full = [_tile("light.a", 0, 0, "large"), _tile("light.b", 2, 0, "large")]
    full += [_tile("light.c", 0, 2, "medium"), _tile("light.d", 2, 2, "medium")]
    for tile in full:
        add_entity(hass, tile["entity_id"], area_id=room)
    add_entity(hass, "light.e", area_id=room)
    suggestions = await install(_screen("salon", room, full, [_tile("light.e")]))

    (found,) = (await suggestions.async_current())["suggestions"]

    assert found["place"] == {"page": 1, "col": 1, "row": 0}


async def test_a_tile_that_does_not_answer_for_three_days(
    hass: HomeAssistant, install: Install
) -> None:
    """The start of the outage is the `last_changed` of the state without a history."""
    add_entity(hass, "switch.fan", state=None)
    add_entity(hass, "switch.pump", state=None)
    hass.states.async_set("switch.fan", "unavailable", timestamp=ago(4))
    hass.states.async_set("switch.pump", "unavailable", timestamp=ago(2))
    suggestions = await install(
        _screen("salon", "salon", [_tile("switch.fan"), _tile("switch.pump", 1)])
    )

    current = await suggestions.async_current()

    assert current == {
        "suggestions": [
            {
                "screen_id": "salon",
                "kind": "unreachable",
                "entity_id": "switch.fan",
                "since": _stamp(hass.states.get("switch.fan").last_changed),
            }
        ],
        "ignored": [],
    }


async def test_three_days_go_by_and_the_tile_is_suggested(
    hass: HomeAssistant, install: Install, freezer: FrozenDateTimeFactory
) -> None:
    """The threshold is on the clock: nothing is stored about the outage."""
    freezer.move_to(START)
    add_entity(hass, "switch.fan", state="unavailable")
    suggestions = await install(_screen("salon", "salon", [_tile("switch.fan")]))
    assert (await suggestions.async_current())["suggestions"] == []

    freezer.tick(timedelta(days=3, minutes=1))

    (found,) = (await suggestions.async_current())["suggestions"]
    assert found["since"] == _stamp(START)


@pytest.mark.usefixtures("recorder_mock")
async def test_the_start_of_an_outage_comes_from_the_history(
    hass: HomeAssistant, install: Install
) -> None:
    """A restart resets `last_changed`; the history still knows the first row."""
    add_entity(hass, "switch.fan", state=None)
    await record(
        hass,
        "switch.fan",
        (ago(30), "on", {}),
        (ago(6), "unavailable", {}),
        (ago(1), "unavailable", {"restored": True}),
    )
    suggestions = await install(_screen("salon", "salon", [_tile("switch.fan")]))

    (found,) = (await suggestions.async_current())["suggestions"]

    began = datetime.fromisoformat(found["since"])
    assert began.timestamp() == pytest.approx(ago(6), abs=5)


@pytest.mark.usefixtures("recorder_mock")
async def test_a_history_that_cannot_be_read_falls_back_on_the_state(
    hass: HomeAssistant, install: Install
) -> None:
    """Whatever the recorder says, the state still tells."""
    add_entity(hass, "switch.fan", state=None)
    hass.states.async_set("switch.fan", "unavailable", timestamp=ago(5))
    suggestions = await install(_screen("salon", "salon", [_tile("switch.fan")]))

    with patch(
        "custom_components.zellige.usage.history.get_significant_states",
        side_effect=RuntimeError("database is locked"),
    ):
        (found,) = (await suggestions.async_current())["suggestions"]

    assert datetime.fromisoformat(found["since"]).timestamp() == pytest.approx(
        ago(5), abs=5
    )


async def test_a_tile_whose_device_has_vanished_or_left_the_room(
    hass: HomeAssistant, install: Install
) -> None:
    """`gone`: not in Home Assistant any more, or in another room."""
    room = add_area(hass, "Salon")
    other = add_area(hass, "Cuisine")
    add_entity(hass, "light.here", device=add_device(hass, "Ici", area_id=room))
    add_entity(hass, "light.moved", device=add_device(hass, "Parti", area_id=other))
    add_entity(hass, "light.off", area_id=room, disabled=True)
    add_entity(hass, "light.floating")
    add_entity(hass, "scene.evening", name="Soir")
    tiles = [
        _tile(entity_id, index % 4, index // 4)
        for index, entity_id in enumerate(
            [
                "light.here",
                "light.moved",
                "light.off",
                "light.missing",
                "light.floating",
                "scene.evening",
            ]
        )
    ]
    suggestions = await install(_screen("salon", room, tiles))

    found = (await suggestions.async_current())["suggestions"]

    assert [(one["kind"], one["entity_id"], one["since"]) for one in found] == [
        ("gone", "light.missing", None),
        ("gone", "light.moved", None),
        ("gone", "light.off", None),
    ]


async def test_the_suggestions_come_in_the_order_of_the_screens_then_the_kinds(
    hass: HomeAssistant, install: Install
) -> None:
    """Stable, so that the editor does not shuffle its cards."""
    room = add_area(hass, "Salon")
    add_entity(hass, "light.b", device=add_device(hass, "B", area_id=room))
    add_entity(hass, "light.a", device=add_device(hass, "A", area_id=room))
    add_entity(hass, "switch.fan", state=None)
    hass.states.async_set("switch.fan", "unavailable", timestamp=ago(4))
    suggestions = await install(
        _screen("chambre", "chambre", [_tile("light.gone")]),
        _screen("salon", room, [_tile("switch.fan"), _tile("light.vanished", 1)]),
    )

    found = (await suggestions.async_current())["suggestions"]

    assert [(one["screen_id"], one["kind"], one["entity_id"]) for one in found] == [
        ("chambre", "gone", "light.gone"),
        ("salon", "new_device", "light.a"),
        ("salon", "new_device", "light.b"),
        ("salon", "unreachable", "switch.fan"),
        ("salon", "gone", "light.vanished"),
    ]


async def test_a_suggestion_goes_when_its_situation_is_resolved(
    hass: HomeAssistant, install: Install
) -> None:
    """The tile answers again, the device is put on the screen, the entity is back."""
    room = add_area(hass, "Salon")
    shelf = add_entity(hass, "light.shelf", device=add_device(hass, "E", area_id=room))
    add_entity(hass, "switch.fan", state=None)
    hass.states.async_set("switch.fan", "unavailable", timestamp=ago(4))
    suggestions = await install(
        _screen("salon", room, [_tile("switch.fan"), _tile("light.vanished", 1)])
    )
    assert len((await suggestions.async_current())["suggestions"]) == 3

    hass.states.async_set("switch.fan", "on")
    hass.states.async_set("light.vanished", "off")
    er.async_get(hass).async_remove(shelf.entity_id)
    hass.states.async_remove(shelf.entity_id)

    assert (await suggestions.async_current())["suggestions"] == []


async def test_a_mark_sets_a_suggestion_aside(
    hass: HomeAssistant, install: Install, freezer: FrozenDateTimeFactory
) -> None:
    """« Ignorer » and « Garder »: the card moves to `ignored`, with its mark."""
    freezer.move_to(START)
    add_entity(hass, "switch.fan", state=None)
    hass.states.async_set("switch.fan", "unavailable", timestamp=ago(4))
    suggestions = await install(
        _screen("salon", "salon", [_tile("switch.fan"), _tile("light.vanished", 1)])
    )
    (fan, vanished) = (await suggestions.async_current())["suggestions"]

    hass.data[MEMORY].async_mark("salon", "gone", "light.vanished", None)
    hass.data[MEMORY].async_mark("salon", "unreachable", "switch.fan", fan["since"])
    current = await suggestions.async_current()

    assert current["suggestions"] == []
    assert current["ignored"] == [
        {**fan, "marked_at": _stamp(START)},
        {**vanished, "marked_at": _stamp(START)},
    ]


async def test_a_mark_goes_with_its_situation_and_the_suggestion_can_return(
    hass: HomeAssistant, install: Install, freezer: FrozenDateTimeFactory
) -> None:
    """FR-051: a kept device comes back only if it answers, then falls again."""
    freezer.move_to(START)
    add_entity(hass, "switch.fan", state=None)
    hass.states.async_set("switch.fan", "unavailable", timestamp=ago(4))
    suggestions = await install(_screen("salon", "salon", [_tile("switch.fan")]))
    (fan,) = (await suggestions.async_current())["suggestions"]
    hass.data[MEMORY].async_mark("salon", "unreachable", "switch.fan", fan["since"])
    assert (await suggestions.async_current())["suggestions"] == []

    # Still down, and a day later: still kept.
    freezer.tick(timedelta(days=1))
    assert (await suggestions.async_current())["suggestions"] == []

    hass.states.async_set("switch.fan", "on")
    assert await suggestions.async_current() == {"suggestions": [], "ignored": []}
    assert _marks(hass) == {}

    # It falls again, for more than three days: a new outage, a new suggestion.
    hass.states.async_set("switch.fan", "unavailable")
    freezer.tick(timedelta(days=4))
    (again,) = (await suggestions.async_current())["suggestions"]
    assert again["since"] > fan["since"]


async def test_a_mark_does_not_hide_an_outage_that_began_after_it(
    hass: HomeAssistant, install: Install, freezer: FrozenDateTimeFactory
) -> None:
    """The device came back while Home Assistant was down: the mark is the old one."""
    freezer.move_to(START)
    add_entity(hass, "switch.fan", state=None)
    hass.states.async_set("switch.fan", "unavailable", timestamp=ago(4))
    suggestions = await install(_screen("salon", "salon", [_tile("switch.fan")]))
    old = _stamp(START - timedelta(days=20))
    hass.data[MEMORY].async_mark("salon", "unreachable", "switch.fan", old)

    current = await suggestions.async_current()

    assert [one["entity_id"] for one in current["suggestions"]] == ["switch.fan"]
    assert current["ignored"] == []


async def test_a_mark_is_replaced_when_the_outage_is_another(
    hass: HomeAssistant, install: Install
) -> None:
    """Marking the same card again keeps one mark, with the start it has now."""
    await install(_screen("salon", "salon", []))
    memory = hass.data[MEMORY]

    memory.async_mark("salon", "unreachable", "switch.fan", "2026-12-01T00:00:00+00:00")
    memory.async_mark("salon", "unreachable", "switch.fan", "2026-12-01T00:00:00+00:00")
    memory.async_mark("salon", "unreachable", "switch.fan", "2026-12-10T00:00:00+00:00")
    memory.async_mark("salon", "gone", "switch.fan", None)

    assert [(mark["kind"], mark.get("since")) for mark in _marks(hass)["salon"]] == [
        ("unreachable", "2026-12-10T00:00:00+00:00"),
        ("gone", None),
    ]
    memory.async_unmark("salon", "gone", "switch.fan")
    memory.async_unmark("salon", "gone", "switch.fan")
    memory.async_unmark("elsewhere", "gone", "switch.fan")
    assert [mark["kind"] for mark in _marks(hass)["salon"]] == ["unreachable"]


async def test_the_marks_survive_a_restart(
    hass: HomeAssistant,
    install: Install,
    hass_storage: dict[str, Any],
    freezer: FrozenDateTimeFactory,
) -> None:
    """SC-008: written within a minute, read back, and still setting the card aside."""
    freezer.move_to(START)
    marks = {
        "salon": [
            {
                "kind": "gone",
                "entity_id": "light.vanished",
                "marked_at": _stamp(START - timedelta(days=2)),
            }
        ]
    }
    hass_storage[EDITOR_KEY] = stored([], suggestions=marks)
    suggestions = await install(_screen("salon", "salon", [_tile("light.vanished")]))

    current = await suggestions.async_current()

    assert current["suggestions"] == []
    assert [one["marked_at"] for one in current["ignored"]] == [
        marks["salon"][0]["marked_at"]
    ]

    hass.data[MEMORY].async_mark("salon", "gone", "light.other", None)
    freezer.tick(timedelta(seconds=61))
    async_fire_time_changed(hass)
    await hass.async_block_till_done()
    written = hass_storage[EDITOR_KEY]["data"]["suggestions"]
    assert [mark["entity_id"] for mark in written["salon"]] == [
        "light.vanished",
        "light.other",
    ]


async def test_the_marks_of_a_deleted_screen_are_forgotten_at_load(
    hass: HomeAssistant,
    install: Install,
    hass_storage: dict[str, Any],
    freezer: FrozenDateTimeFactory,
) -> None:
    """A screen that is no more has no mark to keep: the file is rewritten."""
    freezer.move_to(START)
    mark = {"kind": "gone", "entity_id": "light.a", "marked_at": _stamp(START)}
    hass_storage[EDITOR_KEY] = stored(
        [], suggestions={"salon": [mark], "ghost": [deepcopy(mark)]}
    )
    await install(_screen("salon", "salon", [_tile("light.a")]))

    assert list(_marks(hass)) == ["salon"]
    freezer.tick(timedelta(seconds=61))
    async_fire_time_changed(hass)
    await hass.async_block_till_done()
    assert list(hass_storage[EDITOR_KEY]["data"]["suggestions"]) == ["salon"]


async def test_nothing_is_suggested_nor_forgotten_while_home_assistant_starts(
    hass: HomeAssistant, install: Install
) -> None:
    """The states of the other integrations are not there yet: no mark is lost."""
    suggestions = await install(_screen("salon", "salon", [_tile("light.vanished")]))
    hass.data[MEMORY].async_mark("salon", "gone", "light.vanished", None)
    hass.data[MEMORY].async_mark("salon", "gone", "light.not_yet", None)

    hass.set_state(CoreState.starting)

    assert await suggestions.async_current() == {"suggestions": [], "ignored": []}
    assert len(_marks(hass)["salon"]) == 2


async def test_no_suggestion_changes_a_screen(
    hass: HomeAssistant,
    install: Install,
    hass_storage: dict[str, Any],
    freezer: FrozenDateTimeFactory,
) -> None:
    """FR-006, FR-050, SC-004: the three situations at once, and nothing moves."""
    room = add_area(hass, "Salon")
    add_entity(hass, "light.shelf", device=add_device(hass, "Etagere", area_id=room))
    add_entity(hass, "switch.fan", state=None)
    hass.states.async_set("switch.fan", "unavailable", timestamp=ago(40))
    suggestions = await install(
        _screen(
            "salon",
            room,
            [_tile("switch.fan"), _tile("light.vanished", 1)],
            rev=7,
        )
    )
    before = deepcopy(hass_storage[LAYOUT_KEY])
    layout = deepcopy(hass.data[SCREENS].layout)

    found = await suggestions.async_current()
    freezer.tick(timedelta(days=30))
    async_fire_time_changed(hass)
    await hass.async_block_till_done()
    await suggestions.async_current()

    assert len(found["suggestions"]) == 3
    assert hass.data[SCREENS].layout == layout
    assert hass_storage[LAYOUT_KEY] == before


async def test_a_reading_that_arrives_is_not_suggested(
    hass: HomeAssistant, install: Install
) -> None:
    """FR-031: sensors, detectors, counters and updates are never suggested."""
    room = add_area(hass, "Salon")
    add_entity(hass, "light.ceiling", area_id=room)
    suggestions = await install(_screen("salon", room, [_tile("light.ceiling")]))
    add_entity(hass, "sensor.temperature", area_id=room, device_class="temperature")
    add_entity(hass, "binary_sensor.window", area_id=room, device_class="window")
    add_entity(hass, "counter.coffees", area_id=room)
    add_entity(hass, "update.firmware", area_id=room)

    assert (await suggestions.async_current())["suggestions"] == []
