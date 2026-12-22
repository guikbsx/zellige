"""Test the proposal of a screen from a room: placement, sizes, reasons."""

from typing import Any

from homeassistant.core import HomeAssistant
import pytest
from pytest_homeassistant.components.recorder.common import async_wait_recording_done

from custom_components.zellige import domains, edit, layout, proposal, sizing
from custom_components.zellige.domains import Domains
from custom_components.zellige.proposal import Proposal, ProposalError

from .history import ago, record
from .registry import add_area, add_entity

# The twelve devices of the living room by name, each at the first place that holds
# it: row by row, left to right, backfilling the hole a larger tile left.
TWELVE = [
    [
        ("cover.bay", "medium", 0, 0),
        ("switch.box", "small", 2, 0),
        ("climate.heating", "medium", 0, 1),
        ("media_player.speaker", "medium", 2, 1),
        ("light.garland", "medium", 0, 2),
        ("light.floor", "medium", 2, 2),
        ("lock.door", "small", 3, 0),
    ],
    [
        ("light.corner", "medium", 0, 0),
        ("light.ceiling", "medium", 2, 0),
        ("switch.tv", "small", 0, 1),
        ("switch.fan", "small", 1, 1),
        ("cover.shutter", "medium", 2, 1),
        ("script.movie", "small", 0, 2),
        ("scene.evening", "small", 1, 2),
        ("lights_off", "small", 2, 2),
    ],
]


@pytest.fixture(name="table", scope="module")
def table_fixture() -> Domains:
    """Return the table of the 33 domains."""
    return domains.load()


async def _propose(
    hass: HomeAssistant,
    table: Domains,
    area_id: str,
    taken: frozenset[str] = frozenset(),
) -> Proposal:
    return await proposal.async_propose(hass, table, area_id, taken)


def _tiles(result: Proposal) -> list[list[tuple[Any, ...]]]:
    """Read the pages as (what, size, col, row) of each tile."""
    return [
        [
            (
                tile.get("entity_id", tile["kind"]),
                tile["size"],
                tile["col"],
                tile["row"],
            )
            for tile in page["tiles"]
        ]
        for page in result["screen"]["pages"]
    ]


def _twelve(hass: HomeAssistant, *, reverse: bool = False) -> str:
    """Make the living room of the examples: twelve devices and two scenes."""
    room = add_area(hass, "Salon")
    devices = (
        ("light.ceiling", "Plafonnier"),
        ("light.floor", "Lampadaire"),
        ("light.corner", "Lampe d'angle"),
        ("light.garland", "Guirlande"),
        ("cover.bay", "Baie vitrée"),
        ("cover.shutter", "Volet"),
        ("climate.heating", "Chauffage"),
        ("media_player.speaker", "Enceinte"),
        ("switch.tv", "Prise TV"),
        ("switch.fan", "Ventilo"),
        ("switch.box", "Box"),
        ("lock.door", "Porte"),
        ("scene.evening", "Soirée"),
        ("script.movie", "Film"),
    )
    for entity_id, name in reversed(devices) if reverse else devices:
        add_entity(hass, entity_id, area_id=room, name=name)
    return room


async def test_twelve_devices_make_two_pages(
    hass: HomeAssistant, table: Domains
) -> None:
    """Twelve devices, two pages: the scenes come after them, the lights button last."""
    room = _twelve(hass)

    result = await _propose(hass, table, room)

    assert result["summary"] == {
        "devices": 12,
        "pages": 2,
        "by_domain": {
            "climate": 1,
            "cover": 2,
            "light": 4,
            "lock": 1,
            "media_player": 1,
            "switch": 3,
        },
    }
    assert result["unplaced"] == []
    assert result["history"] == "none"
    pages = _tiles(result)
    assert len(pages) == 2
    # Every device, two scenes, and the button that turns the lights off.
    assert sum(len(page) for page in pages) == 12 + 2 + 1
    assert pages[-1][-1][:2] == ("lights_off", "small")
    assert [tile[0] for page in pages for tile in page][-3:-1] == [
        "script.movie",
        "scene.evening",
    ]
    # What `zellige/screens/create` takes as it is, tile for tile.
    created = edit.create(layout.empty(), dict(result["screen"]), table)
    assert [len(page["tiles"]) for page in created.layout["screens"][0]["pages"]] == [
        len(page) for page in pages
    ]


async def test_without_history_every_size_is_the_shape_of_its_domain(
    hass: HomeAssistant, table: Domains
) -> None:
    """Medium for what one reads, small for what one switches, one reason each."""
    room = _twelve(hass)

    result = await _propose(hass, table, room)

    sizes = {
        tile["entity_id"]: tile["size"]
        for page in result["screen"]["pages"]
        for tile in page["tiles"]
        if tile["kind"] == "entity"
    }
    assert sizes["light.ceiling"] == sizes["cover.bay"] == sizes["climate.heating"]
    assert sizes["light.ceiling"] == "medium"
    assert sizes["switch.tv"] == sizes["lock.door"] == sizes["scene.evening"] == "small"
    reasons = {reason["ref"]: reason for reason in result["reasons"]}
    assert len(result["reasons"]) == len(reasons) == 12 + 2 + 1
    assert reasons["light.ceiling"] == {
        "ref": "light.ceiling",
        "code": "domain_shape",
        "count": None,
    }
    assert (
        reasons["scene.evening"]["code"] == reasons["script.movie"]["code"] == "scene"
    )
    assert reasons["lights_off"] == {
        "ref": "lights_off",
        "code": "lights_off",
        "count": 4,
    }


@pytest.mark.parametrize("reverse", [False, True])
async def test_the_same_room_gives_the_same_proposal(
    hass: HomeAssistant, table: Domains, *, reverse: bool
) -> None:
    """Nothing depends on when it is asked, nor on the order the registry holds."""
    room = _twelve(hass, reverse=reverse)

    first = await _propose(hass, table, room)
    again = await _propose(hass, table, room)

    assert again == first
    assert _tiles(first) == TWELVE


async def test_a_room_of_seventy_devices_stops_at_five_pages(
    hass: HomeAssistant, table: Domains
) -> None:
    """Sixty places, and the rest waits: "Pas encore placés"."""
    room = add_area(hass, "Garage")
    for number in range(70):
        add_entity(
            hass, f"switch.plug_{number:02}", area_id=room, name=f"Prise {number:02}"
        )

    result = await _propose(hass, table, room)

    assert result["summary"]["devices"] == 70
    assert result["summary"]["pages"] == 5
    assert len(result["screen"]["pages"]) == 5
    assert all(len(page["tiles"]) == 12 for page in result["screen"]["pages"])
    assert result["unplaced"] == [
        f"switch.plug_{number:02}" for number in range(60, 70)
    ]
    assert len(result["reasons"]) == 60


async def test_a_full_screen_has_no_room_for_the_lights_button(
    hass: HomeAssistant, table: Domains
) -> None:
    """Five pages of sixty places: the button is the one thing left out."""
    room = add_area(hass, "Garage")
    add_entity(hass, "light.lamp", area_id=room, name="Lampe")
    for number in range(60):
        add_entity(
            hass, f"switch.plug_{number:02}", area_id=room, name=f"Prise {number:02}"
        )

    result = await _propose(hass, table, room)

    assert result["summary"]["pages"] == 5
    assert all(reason["ref"] != "lights_off" for reason in result["reasons"])
    assert all(tile[0] != "lights_off" for page in _tiles(result) for tile in page)
    assert len(result["unplaced"]) == 2


async def test_a_device_that_does_not_answer_is_placed_all_the_same(
    hass: HomeAssistant, table: Domains
) -> None:
    """Greyed on the screen, not left out of it."""
    room = add_area(hass, "Salon")
    add_entity(hass, "light.lamp", area_id=room, state="unavailable")

    result = await _propose(hass, table, room)

    assert _tiles(result) == [
        [("light.lamp", "medium", 0, 0), ("lights_off", "small", 2, 0)]
    ]


async def test_lights_off_needs_a_light_of_the_room(
    hass: HomeAssistant, table: Domains
) -> None:
    """A room without a light has no button for them; a hidden one is not counted."""
    room = add_area(hass, "Cave")
    add_entity(hass, "switch.pump", area_id=room)
    add_entity(hass, "light.hidden", area_id=room, hidden=True)
    other = add_area(hass, "Salon")
    add_entity(hass, "light.elsewhere", area_id=other)

    result = await _propose(hass, table, room)

    assert [tile[0] for page in _tiles(result) for tile in page] == ["switch.pump"]
    assert all(reason["code"] != "lights_off" for reason in result["reasons"])


async def test_scenes_come_from_the_room_only(
    hass: HomeAssistant, table: Domains
) -> None:
    """The ones of the room, not the ones without a room nor the hidden ones."""
    room = add_area(hass, "Salon")
    add_entity(hass, "switch.tv", area_id=room)
    add_entity(hass, "scene.mine", area_id=room, name="Ma scène")
    add_entity(hass, "scene.hidden", area_id=room, hidden=True)
    add_entity(hass, "scene.nowhere")
    add_entity(hass, "scene.elsewhere", area_id=add_area(hass, "Chambre"))

    result = await _propose(hass, table, room)

    assert [tile[0] for page in _tiles(result) for tile in page] == [
        "switch.tv",
        "scene.mine",
    ]


async def test_the_header_takes_the_first_sensor_of_each_place(
    hass: HomeAssistant, table: Domains
) -> None:
    """By name, in the room; what the room lacks stays empty."""
    room = add_area(hass, "Salon")
    add_entity(hass, "light.lamp", area_id=room)
    for entity_id, name, device_class in (
        ("sensor.t_b", "Thermomètre B", "temperature"),
        ("sensor.t_a", "Thermomètre A", "temperature"),
        ("sensor.battery", "Batterie", "battery"),
        ("sensor.co2", "CO2", "carbon_dioxide"),
        ("sensor.lux", "Luminosité", "illuminance"),
    ):
        add_entity(hass, entity_id, area_id=room, name=name, device_class=device_class)
    add_entity(
        hass,
        "sensor.elsewhere",
        area_id=add_area(hass, "Bureau"),
        device_class="humidity",
    )

    result = await _propose(hass, table, room)

    assert result["screen"]["header"] == {
        "temperature": "sensor.t_a",
        "humidity": None,
        "third": "sensor.co2",
    }


async def test_the_screen_is_a_new_one_named_after_the_room(
    hass: HomeAssistant, table: Domains
) -> None:
    """It has the defaults of the wall, and a name no other screen has."""
    room = add_area(hass, "Salon")
    add_entity(hass, "light.lamp", area_id=room)

    result = await _propose(hass, table, room, frozenset({"salon"}))

    assert result["screen"] == {
        "name": "Salon 2",
        "area_id": room,
        "format": "square",
        "mode": "auto",
        "sleep_after": 60,
        "remind_lights": True,
        "header": {"temperature": None, "humidity": None, "third": None},
        "pages": result["screen"]["pages"],
        "home": None,
    }
    assert "id" not in result["screen"]
    assert "rev" not in result["screen"]
    later = await _propose(hass, table, room, frozenset({"salon", "salon 2"}))
    assert later["screen"]["name"] == "Salon 3"


async def test_the_name_of_a_long_room_is_cut_to_fit(
    hass: HomeAssistant, table: Domains
) -> None:
    """A hundred characters at most, even with a number at the end."""
    room = add_area(hass, "x" * 150)
    add_entity(hass, "light.lamp", area_id=room)

    first = await _propose(hass, table, room)
    second = await _propose(hass, table, room, frozenset({"x" * 100}))

    assert first["screen"]["name"] == "x" * 100
    assert second["screen"]["name"] == "x" * 98 + " 2"


async def test_an_unknown_room_is_not_found(
    hass: HomeAssistant, table: Domains
) -> None:
    """There is nothing to propose for a room that is gone."""
    with pytest.raises(ProposalError) as raised:
        await _propose(hass, table, "nowhere")

    assert raised.value.code == "not_found"


async def test_a_room_without_a_device_is_empty(
    hass: HomeAssistant, table: Domains
) -> None:
    """Scenes alone do not make a screen; devices of level two or three neither."""
    room = add_area(hass, "Salon")
    add_entity(hass, "scene.evening", area_id=room)
    add_entity(hass, "light.hidden", area_id=room, hidden=True)
    add_entity(hass, "select.mode", area_id=room)
    add_entity(hass, "sensor.temperature", area_id=room, device_class="temperature")

    with pytest.raises(ProposalError) as raised:
        await _propose(hass, table, room)

    assert raised.value.code == "empty_area"


@pytest.mark.usefixtures("recorder_mock")
async def test_the_history_decides_the_sizes_and_the_order(
    hass: HomeAssistant, table: Domains
) -> None:
    """The ones adjusted often are large and first; two large tiles per page."""
    room = add_area(hass, "Salon")
    for entity_id, name in (
        ("light.ceiling", "Plafonnier"),
        ("cover.bay", "Baie vitrée"),
        ("light.corner", "Lampe d'angle"),
        ("climate.heating", "Chauffage"),
        ("switch.tv", "Prise TV"),
        ("switch.fan", "Ventilo"),
    ):
        add_entity(hass, entity_id, area_id=room, name=name, state=None)
    # Forty days of life: a baseline, then gestures far enough apart to count.
    await record(
        hass,
        "light.ceiling",
        (ago(40), "on", {"brightness": 100}),
        *((ago(30 - day), "on", {"brightness": 100 + day}) for day in range(1, 11)),
    )
    await record(
        hass,
        "cover.bay",
        (ago(40), "open", {"current_position": 50}),
        *(
            (ago(25 - day), "open", {"current_position": 50 + day})
            for day in range(1, 9)
        ),
    )
    await record(
        hass,
        "light.corner",
        (ago(40), "on", {"brightness": 10}),
        *((ago(25 - day), "on", {"brightness": 10 + day}) for day in range(1, 13)),
    )
    await record(
        hass,
        "climate.heating",
        (ago(40), "heat", {"temperature": 19}),
        (ago(5), "heat", {"temperature": 20}),
    )
    await record(
        hass,
        "switch.tv",
        (ago(40), "off", {}),
        *((ago(20 - day), "on" if day % 2 else "off", {}) for day in range(1, 7)),
    )
    await record(hass, "switch.fan", (ago(40), "off", {}))
    await async_wait_recording_done(hass)

    result = await _propose(hass, table, room)

    assert result["history"] == "complete"
    sizes = {
        tile["entity_id"]: tile["size"]
        for page in result["screen"]["pages"]
        for tile in page["tiles"]
        if tile["kind"] == "entity"
    }
    assert sizes == {
        "light.ceiling": "large",
        "light.corner": "large",
        # The third large tile of the page comes down to medium, on the same page.
        "cover.bay": "medium",
        "climate.heating": "medium",
        "switch.tv": "small",
        "switch.fan": "small",
    }
    reasons = {reason["ref"]: reason for reason in result["reasons"]}
    assert reasons["light.ceiling"] == {
        "ref": "light.ceiling",
        "code": "adjusted_often",
        "count": 10,
    }
    assert reasons["light.corner"]["code"] == "adjusted_often"
    assert reasons["cover.bay"] == {
        "ref": "cover.bay",
        "code": "large_limit",
        "count": 8,
    }
    assert reasons["climate.heating"] == {
        "ref": "climate.heating",
        "code": "state_glance",
        "count": 1,
    }
    assert reasons["switch.tv"] == {
        "ref": "switch.tv",
        "code": "toggle_only",
        "count": 6,
    }
    assert reasons["switch.fan"]["count"] == 0
    # The most used first.
    order = [
        tile["entity_id"]
        for page in result["screen"]["pages"]
        for tile in page["tiles"]
        if tile["kind"] == "entity"
    ]
    assert order[:3] == ["light.corner", "light.ceiling", "cover.bay"]
    assert order.index("switch.tv") < order.index("switch.fan")


@pytest.mark.usefixtures("recorder_mock")
async def test_a_partial_history_says_so(hass: HomeAssistant, table: Domains) -> None:
    """A new device has no usage: it takes the size of its domain, the others theirs."""
    room = add_area(hass, "Salon")
    add_entity(hass, "light.old", area_id=room, name="Ancienne", state=None)
    add_entity(hass, "light.new", area_id=room, name="Nouvelle", state=None)
    await record(hass, "light.old", (ago(40), "on", {"brightness": 100}))

    result = await _propose(hass, table, room)

    assert result["history"] == "partial"
    reasons = {reason["ref"]: reason["code"] for reason in result["reasons"]}
    assert reasons["light.old"] == "state_glance"
    assert reasons["light.new"] == "domain_shape"


@pytest.mark.parametrize(
    ("form", "pages"),
    [
        pytest.param("square", [12, 12, 12, 12, 12], id="square"),
        pytest.param("portrait", [24, 24, 22], id="portrait"),
        pytest.param("landscape", [18, 18, 18, 16], id="landscape"),
        pytest.param("adaptive", [60, 10], id="adaptive"),
    ],
)
async def test_the_pages_hold_what_the_format_holds(
    hass: HomeAssistant, table: Domains, form: str, pages: list[int]
) -> None:
    """Seventy plugs: as many on a page as the format has places (FR-006)."""
    room = add_area(hass, "Garage")
    for number in range(70):
        add_entity(
            hass, f"switch.plug_{number:02}", area_id=room, name=f"Prise {number:02}"
        )

    result = await proposal.async_propose(hass, table, room, frozenset(), form)

    assert result["screen"]["format"] == form
    assert [len(page["tiles"]) for page in result["screen"]["pages"]] == pages
    placed = {
        "col" in tile and "row" in tile
        for page in result["screen"]["pages"]
        for tile in page["tiles"]
    }
    assert placed == {form != "adaptive"}
    # The server takes it as it is.
    edit.create(layout.empty(), dict(result["screen"]), table)


@pytest.mark.parametrize(
    ("places", "large"),
    [(12, 2), (24, 4), (18, 3), (60, 10)],
)
def test_a_page_takes_one_large_tile_for_six_places(places: int, large: int) -> None:
    """The square keeps its two."""
    assert sizing.large_allowed(places) == large


@pytest.mark.usefixtures("recorder_mock")
async def test_a_large_tile_without_room_goes_to_the_next_page(
    hass: HomeAssistant, table: Domains
) -> None:
    """The limit of two is the page's: a page with room for no large keeps its none."""
    room = add_area(hass, "Salon")
    for number in range(8):
        entity_id = f"switch.plug_{number}"
        add_entity(hass, entity_id, area_id=room, name=f"Prise {number}", state=None)
        await record(
            hass,
            entity_id,
            (ago(40), "off", {}),
            *((ago(20 - day), "on" if day % 2 else "off", {}) for day in range(1, 11)),
        )
    add_entity(hass, "light.lamp", area_id=room, name="Lampe", state=None)
    await record(
        hass,
        "light.lamp",
        (ago(40), "on", {"brightness": 10}),
        *((ago(30 - day), "on", {"brightness": 10 + day}) for day in range(1, 9)),
    )

    result = await _propose(hass, table, room)

    pages = _tiles(result)
    # Row one and row two of the first page are full of plugs: no large fits there,
    # though row three would take a medium one.
    assert [tile[0] for tile in pages[0]] == [
        *(f"switch.plug_{n}" for n in range(8)),
        "lights_off",
    ]
    assert pages[1][0] == ("light.lamp", "large", 0, 0)
    reasons = {reason["ref"]: reason for reason in result["reasons"]}
    assert reasons["light.lamp"]["code"] == "adjusted_often"
