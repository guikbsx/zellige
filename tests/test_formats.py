"""Test what 1.3 adds to a screen: its format and its own colour.

specs/004-screen-formats. A 0.1.0 client sends neither: it must change nothing it
does not know of.
"""

from copy import deepcopy
from pathlib import Path
import re
from typing import Any

from homeassistant.core import HomeAssistant
import pytest
from pytest_homeassistant.common import MockConfigEntry
from pytest_homeassistant.typing import WebSocketGenerator

from custom_components.zellige import layout

from .helpers import Session, setup_entry
from .registry import add_area, add_device, add_entity
from .screens import LAYOUT_KEY, document, screen, tile

FORMATS_TS = Path(__file__).parents[1] / "frontend" / "shared" / "src" / "formats.ts"
NEW = {"name": "Bureau", "pages": [{"tiles": []}]}


def _button(col: int, row: int, size: str = "small") -> dict[str, Any]:
    return {"col": col, "row": row, "size": size, "kind": "lights_off"}


def _to(screen_id: str, col: int = 0, row: int = 0) -> dict[str, Any]:
    return {
        "col": col,
        "row": row,
        "size": "small",
        "kind": "screen",
        "screen_id": screen_id,
    }


def _tablet() -> dict[str, Any]:
    """Return a portrait screen, a square one, and a "Home" page in two formats."""
    stored = document(
        {
            **screen("salon", None, [_button(0, 0), _button(3, 5)]),
            "format": "portrait",
        },
        screen("chambre", None, [_button(3, 2)]),
    )
    stored["minor_version"] = 3
    stored["data"]["home"] = {
        "rev": 2,
        "weather": "weather.home",
        "tiles": [_to("salon"), _button(3, 2)],
        "formats": {"portrait": {"tiles": [_to("salon", 0, 4), _to("chambre", 1, 4)]}},
    }
    return stored


@pytest.fixture
def stored() -> dict[str, Any]:
    """Return the file Zellige starts from."""
    return _tablet()


@pytest.fixture
async def installed(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_storage: dict[str, Any],
    static_dir: object,  # noqa: ARG001
    stored: dict[str, Any],
) -> None:
    """Add Zellige over that file."""
    hass_storage[LAYOUT_KEY] = deepcopy(stored)
    await setup_entry(hass, config_entry)


@pytest.fixture
async def admin(
    installed: None,  # noqa: ARG001
    hass: HomeAssistant,
    hass_ws_client: WebSocketGenerator,
) -> Session:
    """Return an administrator."""
    return Session(await hass_ws_client(hass))


def _file(hass_storage: dict[str, Any]) -> dict[str, Any]:
    return hass_storage[LAYOUT_KEY]["data"]


def _flow(size: str = "small", name: object = "lamp") -> dict[str, Any]:
    """Return a tile of an adaptive page: it has a rank and no place.

    A small one turns the lights off; a larger one, which that does not come in, is a
    light: a screen takes a device once only, so each has a name.
    """
    if size == "small":
        return {"size": size, "kind": "lights_off"}
    return {"size": size, "kind": "entity", "entity_id": f"light.{name}"}


async def _layout(session: Session) -> dict[str, Any]:
    return (await session.follow())["layout"]


def test_the_interface_knows_the_same_formats() -> None:
    """One table of formats on each side, kept equal (constitution III)."""
    source = FORMATS_TS.read_text("utf-8")
    written = re.findall(r"(\w+): \{ columns: (\d+), rows: (\d+) \}", source)
    listed = re.search(r"FORMATS: readonly Format\[\] = \[(.*?)\]", source)
    places = re.search(r"ADAPTIVE_PLACES = (\d+);", source)

    assert {name: (int(columns), int(rows)) for name, columns, rows in written} == {
        name: tuple(grid) for name, grid in layout.GRIDS.items()
    }
    assert {name: tuple(grid) for name, grid in layout.GRIDS.items()} == {
        "square": (4, 3),
        "portrait": (4, 6),
        "landscape": (6, 3),
    }
    assert listed
    assert tuple(re.findall(r"'(\w+)'", listed[1])) == layout.FORMATS
    assert layout.FORMATS == ("square", "portrait", "landscape", "adaptive")
    assert places
    assert int(places[1]) == layout.ADAPTIVE_PLACES == 60


@pytest.mark.parametrize(
    ("form", "col", "row"),
    [
        pytest.param(None, 3, 2, id="square without a format"),
        pytest.param("square", 3, 2, id="square"),
        pytest.param("portrait", 3, 5, id="portrait"),
        pytest.param("landscape", 5, 2, id="landscape"),
    ],
)
async def test_the_last_place_of_a_format_takes_a_tile(
    admin: Session, form: str | None, col: int, row: int
) -> None:
    """Each format has its own grid."""
    new = {**NEW, "pages": [{"tiles": [_button(col, row)]}]}
    if form:
        new["format"] = form

    reply = await admin.call("screens/create", screen=new)

    assert reply["success"], reply


@pytest.mark.parametrize(
    ("form", "out"),
    [
        pytest.param("square", _button(0, 3), id="square, a row too far"),
        pytest.param("square", _button(4, 0), id="square, a column too far"),
        pytest.param("portrait", _button(4, 0), id="portrait, a column too far"),
        pytest.param("portrait", _button(0, 5, "large"), id="portrait, over the foot"),
        pytest.param("landscape", _button(0, 3), id="landscape, a row too far"),
        pytest.param("landscape", _button(5, 0, "medium"), id="landscape, over"),
        pytest.param("panorama", _button(0, 0), id="unknown format"),
    ],
)
async def test_a_tile_outside_the_grid_of_its_format_is_refused(
    admin: Session,
    hass_storage: dict[str, Any],
    stored: dict[str, Any],
    form: str,
    out: dict[str, Any],
) -> None:
    """Nothing is written."""
    new = {**NEW, "format": form, "pages": [{"tiles": [out]}]}

    reply = await admin.call("screens/create", screen=new)

    assert reply["error"]["code"] == "invalid_screen"
    assert _file(hass_storage) == stored["data"]


async def test_every_screen_is_told_with_its_format(admin: Session) -> None:
    """A square screen says so too: the interface never has to guess."""
    screens = (await _layout(admin))["screens"]

    assert [one["format"] for one in screens] == ["portrait", "square"]


async def test_the_file_does_not_write_the_square_format(
    admin: Session, hass_storage: dict[str, Any]
) -> None:
    """A file with no new format is one that 0.1.0 reads (specification)."""
    reply = await admin.call("screens/create", screen={**NEW, "format": "square"})
    assert reply["success"]
    wide = {**NEW, "name": "Entrée", "format": "landscape"}
    assert (await admin.call("screens/create", screen=wide))["success"]

    assert [one.get("format") for one in _file(hass_storage)["screens"]] == [
        "portrait",
        None,
        None,
        "landscape",
    ]


async def test_saving_without_a_format_keeps_the_one_of_the_screen(
    admin: Session, hass_storage: dict[str, Any]
) -> None:
    """A client of 0.1.0 renames a portrait screen: it stays portrait."""
    salon = (await _layout(admin))["screens"][0]
    del salon["format"]

    reply = await admin.call(
        "screens/save", base_rev=1, screen={**salon, "name": "Séjour"}
    )

    assert reply["success"], reply
    saved = _file(hass_storage)["screens"][0]
    assert (saved["name"], saved["format"]) == ("Séjour", "portrait")
    assert len(saved["pages"][0]["tiles"]) == 2


@pytest.mark.parametrize("form", ["square", "landscape"])
async def test_a_smaller_format_is_refused_while_a_tile_does_not_fit(
    admin: Session,
    hass_storage: dict[str, Any],
    stored: dict[str, Any],
    form: str,
) -> None:
    """The server never drops nor moves a tile of its own accord (FR-008)."""
    salon = (await _layout(admin))["screens"][0]

    reply = await admin.call(
        "screens/save", base_rev=1, screen={**salon, "format": form}
    )

    assert reply["error"]["code"] == "invalid_screen"
    assert "does not fit" in reply["error"]["message"]
    assert _file(hass_storage) == stored["data"]


async def test_a_smaller_format_is_taken_once_what_does_not_fit_is_gone(
    admin: Session, hass_storage: dict[str, Any]
) -> None:
    """One write, made by the editor once the administrator has said yes."""
    salon = (await _layout(admin))["screens"][0]
    salon["pages"][0]["tiles"] = [_button(0, 0)]

    reply = await admin.call(
        "screens/save", base_rev=1, screen={**salon, "format": "square"}
    )

    assert reply["success"], reply
    saved = _file(hass_storage)["screens"][0]
    assert "format" not in saved
    assert saved["pages"][0]["tiles"] == [_button(0, 0)]


async def test_a_larger_format_keeps_every_place(
    admin: Session, hass_storage: dict[str, Any]
) -> None:
    """A square screen made landscape opens places beside its tiles."""
    chambre = (await _layout(admin))["screens"][1]

    reply = await admin.call(
        "screens/save", base_rev=1, screen={**chambre, "format": "landscape"}
    )

    assert reply["success"], reply
    saved = _file(hass_storage)["screens"][1]
    assert saved["format"] == "landscape"
    assert saved["pages"][0]["tiles"] == [_button(3, 2)]


async def test_the_own_home_page_is_in_the_format_of_its_screen(
    admin: Session,
) -> None:
    """A portrait screen has six rows on its own "Home" page too."""
    salon, chambre = (await _layout(admin))["screens"]
    own = {"weather": None, "tiles": [_button(0, 5)]}

    reply = await admin.call("screens/save", base_rev=1, screen={**salon, "home": own})
    assert reply["success"], reply
    reply = await admin.call(
        "screens/save", base_rev=1, screen={**chambre, "home": own}
    )

    assert reply["error"]["code"] == "invalid_screen"


async def test_the_home_page_of_a_format_is_written_beside_the_square_one(
    admin: Session, hass_storage: dict[str, Any], stored: dict[str, Any]
) -> None:
    """The square page does not move; the weather and the revision are shared."""
    page = {"weather": "weather.garden", "tiles": [_button(5, 2)]}

    reply = await admin.call("home/save", base_rev=2, format="landscape", home=page)

    assert reply["result"] == {"rev": 3}
    home = _file(hass_storage)["home"]
    before = stored["data"]["home"]
    assert home["tiles"] == before["tiles"]
    assert home["weather"] == "weather.garden"
    assert home["formats"] == {
        "portrait": before["formats"]["portrait"],
        "landscape": {"tiles": [_button(5, 2)]},
    }
    assert (await _layout(admin))["home"] == home


async def test_a_format_page_saved_without_a_weather_keeps_it(
    admin: Session, hass_storage: dict[str, Any]
) -> None:
    """Only what is said changes."""
    reply = await admin.call(
        "home/save", base_rev=2, format="portrait", home={"tiles": []}
    )

    assert reply["success"], reply
    assert _file(hass_storage)["home"]["weather"] == "weather.home"
    assert _file(hass_storage)["home"]["formats"]["portrait"] == {"tiles": []}


@pytest.mark.parametrize(
    "extra",
    [
        pytest.param({}, id="a client of 0.1.0"),
        pytest.param({"format": "square"}, id="said square"),
    ],
)
async def test_saving_the_square_home_page_keeps_the_others(
    admin: Session,
    hass_storage: dict[str, Any],
    stored: dict[str, Any],
    extra: dict[str, str],
) -> None:
    """What the page was read with is sent back as it was, or not at all."""
    before = stored["data"]["home"]

    reply = await admin.call(
        "home/save", base_rev=2, home={"weather": None, "tiles": []}, **extra
    )
    assert reply["success"], reply
    home = (await _layout(admin))["home"]
    # A 0.1.0 editor spreads the whole page back: its copy of the others is old news.
    echoed = {**home, "formats": {}, "tiles": [_button(0, 0)]}
    reply = await admin.call("home/save", base_rev=3, home=echoed, **extra)

    assert reply["success"], reply
    saved = _file(hass_storage)["home"]
    assert saved["tiles"] == [_button(0, 0)]
    assert saved["formats"] == before["formats"]


@pytest.mark.parametrize(
    ("data", "code"),
    [
        pytest.param(
            {"format": "portrait", "home": {"tiles": [_button(4, 0)]}},
            "invalid_home",
            id="outside the grid",
        ),
        pytest.param(
            {"format": "portrait", "home": {"tiles": [], "colour": "red"}},
            "invalid_home",
            id="unknown key",
        ),
        pytest.param(
            {"format": "panorama", "home": {"tiles": []}},
            "invalid_format",
            id="unknown format",
        ),
    ],
)
async def test_an_invalid_home_page_of_a_format_is_refused(
    admin: Session,
    hass_storage: dict[str, Any],
    stored: dict[str, Any],
    data: dict[str, Any],
    code: str,
) -> None:
    """Nothing is written."""
    reply = await admin.call("home/save", base_rev=2, **data)

    assert reply["error"]["code"] == code
    assert _file(hass_storage) == stored["data"]


async def test_deleting_a_screen_takes_it_off_the_home_page_of_every_format(
    admin: Session, hass_storage: dict[str, Any]
) -> None:
    """No page is left with a tile that leads nowhere (FR-010)."""
    reply = await admin.call("screens/delete", screen_id="salon", base_rev=1)

    assert reply["success"], reply
    home = _file(hass_storage)["home"]
    assert home["rev"] == 3
    assert home["tiles"] == [_button(3, 2)]
    assert home["formats"]["portrait"]["tiles"] == [_to("chambre", 1, 4)]


@pytest.mark.parametrize(
    "sent",
    [
        pytest.param(("salon", "chambre"), id="every screen"),
        pytest.param(("salon",), id="a screen is left out"),
    ],
)
async def test_a_tool_of_0_1_0_replaces_the_document_and_loses_no_format(
    admin: Session,
    hass_storage: dict[str, Any],
    stored: dict[str, Any],
    sent: tuple[str, ...],
) -> None:
    """`layout/save` with no format anywhere keeps them all."""
    old = deepcopy(await _layout(admin))
    old["screens"] = [
        {key: value for key, value in one.items() if key != "format"}
        for one in old["screens"]
        if one["id"] in sent
    ]
    del old["home"]["formats"]
    old["home"]["tiles"] = [_to("salon")]

    reply = await admin.call("layout/save", layout=old)

    assert reply["success"], reply
    data = _file(hass_storage)
    assert data["screens"][0]["format"] == "portrait"
    # A tile of a screen that is gone goes from the page the tool knows nothing of.
    kept = stored["data"]["home"]["formats"]["portrait"]["tiles"]
    assert data["home"]["formats"]["portrait"]["tiles"] == [
        one for one in kept if one["screen_id"] in sent
    ]


@pytest.mark.parametrize(
    "screens",
    [
        pytest.param("none", id="not a list"),
        pytest.param(["salon"], id="not a screen"),
        pytest.param([{"id": ["salon"]}], id="no identifier to look up"),
    ],
)
async def test_a_document_that_is_none_is_refused_as_before(
    admin: Session,
    hass_storage: dict[str, Any],
    stored: dict[str, Any],
    screens: object,
) -> None:
    """Looking up what it does not say never gets in the way of checking it."""
    reply = await admin.call("layout/save", layout={"screens": screens})

    assert reply["error"]["code"] == "invalid_layout"
    assert _file(hass_storage) == stored["data"]


async def test_a_document_that_says_its_formats_replaces_them(
    admin: Session, hass_storage: dict[str, Any]
) -> None:
    """What is said wins: an empty `formats` takes the pages of the formats away."""
    new = deepcopy(await _layout(admin))
    new["home"]["formats"] = {}

    assert (await admin.call("layout/save", layout=new))["success"]

    assert "formats" not in _file(hass_storage)["home"]


@pytest.mark.parametrize(
    "stored",
    [
        pytest.param(
            {**_tablet(), "minor_version": 2},
            id="rewritten as 1.2 by a return to 0.1.0",
        )
    ],
)
async def test_the_formats_survive_a_return_to_0_1_0(
    admin: Session, hass_storage: dict[str, Any], stored: dict[str, Any]
) -> None:
    """0.1.0 sets the header back to 1.2 and keeps the content: nothing is lost."""
    assert hass_storage[LAYOUT_KEY]["minor_version"] == 3
    assert _file(hass_storage) == stored["data"]
    assert [one["format"] for one in (await _layout(admin))["screens"]] == [
        "portrait",
        "square",
    ]


@pytest.mark.parametrize(
    "stored",
    [
        pytest.param(
            {
                **document(
                    {**screen("salon", None, [_button(0, 4), _button(0, 0)])},
                    {
                        **screen("chambre", None, [_button(4, 0), _button(5, 2)]),
                        "format": "landscape",
                    },
                ),
                "minor_version": 3,
            },
            id="tiles outside their grid",
        )
    ],
)
async def test_a_saved_tile_outside_its_grid_is_left_out_and_kept_in_the_file(
    admin: Session, hass_storage: dict[str, Any], stored: dict[str, Any]
) -> None:
    """It is counted, and stays in the file until its screen is written."""
    event = await admin.follow()

    assert event["unreadable"] == {"screens": {"salon": 1}, "home": 0}
    first, second = event["layout"]["screens"]
    assert first["pages"][0]["tiles"] == [_button(0, 0)]
    assert second["pages"][0]["tiles"] == [_button(4, 0), _button(5, 2)]
    assert _file(hass_storage) == stored["data"]


@pytest.mark.parametrize(
    "stored",
    [pytest.param(document(screen("salon", None, [])), id="one square screen")],
)
@pytest.mark.parametrize("form", ["portrait", "landscape"])
async def test_a_new_device_is_offered_a_place_in_the_grid_of_the_format(
    hass: HomeAssistant,
    admin: Session,
    form: str,
) -> None:
    """A page that is full as a square still has places in a larger format."""
    room = add_area(hass, "Salon")
    add_entity(hass, "switch.shelf", device=add_device(hass, "Etagère", area_id=room))
    taken = [f"switch.plug_{n}" for n in range(12)]
    for entity_id in taken:
        add_entity(hass, entity_id, area_id=room)
    full = [tile(one, n % 4, n // 4) for n, one in enumerate(taken)]
    salon = (await _layout(admin))["screens"][0]
    salon.update(area_id=room, format=form, pages=[{"tiles": full}])
    assert (await admin.call("screens/save", base_rev=1, screen=salon))["success"]
    # The layout it follows was told of the write: that is not what comes next.
    admin.events.clear()

    assert (await admin.call("suggestions/subscribe"))["success"]
    (found,) = (await admin.event())["suggestions"]

    expected = {"col": 0, "row": 3} if form == "portrait" else {"col": 4, "row": 0}
    assert found["place"] == {"page": 0, **expected}


@pytest.mark.parametrize(
    "stored",
    [
        pytest.param(
            {
                **document(
                    {**screen("salon", None, []), "color": "#9B6BFF"},
                    screen("chambre", None, []),
                ),
                "minor_version": 3,
            },
            id="one screen with its colour",
        )
    ],
)
class TestColour:
    """A screen may have a colour of its own; without one it follows the settings."""

    async def test_every_screen_is_told_with_its_colour(self, admin: Session) -> None:
        """`None` says that the screen follows the settings."""
        screens = (await _layout(admin))["screens"]

        assert [one["color"] for one in screens] == ["#9B6BFF", None]

    async def test_the_file_writes_only_a_colour_that_is_chosen(
        self, admin: Session, hass_storage: dict[str, Any]
    ) -> None:
        """A file with no new field is one that 0.1.0 reads."""
        new = {**NEW, "color": "#FF7A59"}
        assert (await admin.call("screens/create", screen=new))["success"]
        plain = {**NEW, "name": "Entrée", "color": None}
        assert (await admin.call("screens/create", screen=plain))["success"]

        assert [one.get("color") for one in _file(hass_storage)["screens"]] == [
            "#9B6BFF",
            None,
            "#FF7A59",
            None,
        ]
        assert "color" not in _file(hass_storage)["screens"][3]

    async def test_saving_without_a_colour_keeps_the_one_of_the_screen(
        self, admin: Session, hass_storage: dict[str, Any]
    ) -> None:
        """A client of 0.1.0 does not send the field."""
        salon = (await _layout(admin))["screens"][0]
        del salon["color"]

        reply = await admin.call("screens/save", base_rev=1, screen=salon)

        assert reply["success"], reply
        assert _file(hass_storage)["screens"][0]["color"] == "#9B6BFF"

    async def test_saving_no_colour_goes_back_to_the_settings(
        self, admin: Session, hass_storage: dict[str, Any]
    ) -> None:
        """`None` is said, unlike a field that is not sent."""
        salon = (await _layout(admin))["screens"][0]

        reply = await admin.call(
            "screens/save", base_rev=1, screen={**salon, "color": None}
        )

        assert reply["success"], reply
        assert "color" not in _file(hass_storage)["screens"][0]

    async def test_a_tool_of_0_1_0_keeps_the_colours(
        self, admin: Session, hass_storage: dict[str, Any]
    ) -> None:
        """`layout/save` with no colour anywhere."""
        old = deepcopy(await _layout(admin))
        for one in old["screens"]:
            del one["color"]

        assert (await admin.call("layout/save", layout=old))["success"]

        assert _file(hass_storage)["screens"][0]["color"] == "#9B6BFF"

    @pytest.mark.parametrize("colour", ["red", "#12345", "#GGGGGG", 16711680])
    async def test_a_colour_that_is_none_is_refused(
        self,
        admin: Session,
        hass_storage: dict[str, Any],
        stored: dict[str, Any],
        colour: object,
    ) -> None:
        """Six hexadecimal digits after a `#`, as for the settings."""
        reply = await admin.call("screens/create", screen={**NEW, "color": colour})

        assert reply["error"]["code"] == "invalid_screen"
        assert _file(hass_storage) == stored["data"]


@pytest.mark.parametrize(
    ("asked", "given"),
    [
        pytest.param({}, "square", id="a client of 0.1.0"),
        pytest.param({"format": "landscape"}, "landscape", id="landscape"),
        pytest.param({"format": "adaptive"}, "adaptive", id="adaptive"),
    ],
)
async def test_the_proposal_is_made_in_the_format_asked(
    hass: HomeAssistant, admin: Session, asked: dict[str, str], given: str
) -> None:
    """Without one, it is square."""
    room = add_area(hass, "Salon")
    add_entity(hass, "light.lamp", area_id=room)

    reply = await admin.call("proposal/get", area_id=room, **asked)

    assert reply["result"]["screen"]["format"] == given


class TestAdaptive:
    """An adaptive screen orders its tiles: the window decides the columns and rows."""

    async def test_the_tiles_are_kept_in_their_order_without_a_place(
        self, admin: Session, hass_storage: dict[str, Any]
    ) -> None:
        """The order of the list is what the administrator decides."""
        tiles = [_flow("large"), _flow(), _flow("medium", "desk")]
        new = {**NEW, "format": "adaptive", "pages": [{"tiles": tiles}]}

        reply = await admin.call("screens/create", screen=new)

        assert reply["success"], reply
        saved = _file(hass_storage)["screens"][2]
        assert saved["format"] == "adaptive"
        assert saved["pages"] == [{"tiles": tiles}]
        assert (await _layout(admin))["screens"][2]["pages"] == [{"tiles": tiles}]

    @pytest.mark.parametrize(
        ("case", "why"),
        [
            pytest.param(("adaptive", [_button(0, 0)]), "no place", id="a place"),
            pytest.param(("square", [_flow()]), "required", id="a grid without"),
            pytest.param(
                ("portrait", [{**_flow(), "col": 0}]), "required", id="no row"
            ),
            pytest.param(("adaptive", [_flow()] * 61), "full", id="61 places"),
            pytest.param(
                ("adaptive", [*(_flow("large", n) for n in range(15)), _flow()]),
                "full",
                id="past 15 large",
            ),
        ],
    )
    async def test_a_page_that_does_not_follow_its_format_is_refused(
        self,
        admin: Session,
        hass_storage: dict[str, Any],
        stored: dict[str, Any],
        case: tuple[str, list[dict[str, Any]]],
        why: str,
    ) -> None:
        """A grid places its tiles, an adaptive page orders them, up to sixty."""
        form, tiles = case
        new = {**NEW, "format": form, "pages": [{"tiles": tiles}]}

        reply = await admin.call("screens/create", screen=new)

        assert reply["error"]["code"] == "invalid_screen"
        assert why in reply["error"]["message"]
        assert _file(hass_storage) == stored["data"]

    @pytest.mark.parametrize(
        "tiles",
        [
            pytest.param([_flow()] * 60, id="sixty small"),
            pytest.param([_flow("large", n) for n in range(15)], id="fifteen large"),
            pytest.param([], id="nothing"),
        ],
    )
    async def test_a_page_holds_sixty_places(
        self, admin: Session, tiles: list[dict[str, Any]]
    ) -> None:
        """Enough for a whole square screen on one page."""
        new = {**NEW, "format": "adaptive", "pages": [{"tiles": tiles}]}

        assert (await admin.call("screens/create", screen=new))["success"]

    async def test_the_home_page_has_an_adaptive_version(
        self,
        admin: Session,
        hass_storage: dict[str, Any],
        stored: dict[str, Any],
    ) -> None:
        """An ordered list too, beside the pages of the other formats."""
        tiles = [_flow("medium"), _flow()]

        reply = await admin.call(
            "home/save", base_rev=2, format="adaptive", home={"tiles": tiles}
        )

        assert reply["success"], reply
        home = _file(hass_storage)["home"]
        assert home["formats"]["adaptive"] == {"tiles": tiles}
        assert home["tiles"] == stored["data"]["home"]["tiles"]

    async def test_deleting_a_screen_cleans_the_adaptive_home_page(
        self, admin: Session, hass_storage: dict[str, Any]
    ) -> None:
        """Its tile goes there too."""
        room = {"size": "medium", "kind": "screen", "screen_id": "chambre"}
        reply = await admin.call(
            "home/save", base_rev=2, format="adaptive", home={"tiles": [room, _flow()]}
        )
        assert reply["success"], reply

        reply = await admin.call("screens/delete", screen_id="chambre", base_rev=1)

        assert reply["success"], reply
        home = _file(hass_storage)["home"]
        assert home["formats"]["adaptive"] == {"tiles": [_flow()]}

    @pytest.mark.parametrize(
        "stored",
        [
            pytest.param(
                {
                    **document(
                        {
                            **screen("salon", None, [_flow()] * 61),
                            "format": "adaptive",
                        }
                    ),
                    "minor_version": 3,
                },
                id="a tile too many",
            )
        ],
    )
    async def test_a_saved_page_past_sixty_places_keeps_them_in_the_file(
        self, admin: Session, hass_storage: dict[str, Any], stored: dict[str, Any]
    ) -> None:
        """The sixty first are shown, the other is counted and stays in the file."""
        event = await admin.follow()

        assert event["unreadable"] == {"screens": {"salon": 1}, "home": 0}
        assert len(event["layout"]["screens"][0]["pages"][0]["tiles"]) == 60
        assert _file(hass_storage) == stored["data"]

    @pytest.mark.parametrize(
        ("pages", "offered"), [(1, 0), (2, 1)], ids=["room", "full"]
    )
    @pytest.mark.parametrize(
        "stored",
        [pytest.param(document(screen("salon", None, [])), id="one square screen")],
    )
    async def test_a_new_device_is_offered_a_rank_and_no_place(
        self, hass: HomeAssistant, admin: Session, pages: int, offered: int
    ) -> None:
        """The first page that has room takes it at its end."""
        room = add_area(hass, "Salon")
        add_entity(
            hass, "switch.shelf", device=add_device(hass, "Etagère", area_id=room)
        )
        salon = (await _layout(admin))["screens"][0]
        salon.update(area_id=room, format="adaptive")
        # With two pages, the first one is full.
        if pages > 1:
            salon["pages"] = [{"tiles": [_flow()] * 60}, {"tiles": []}]
        assert (await admin.call("screens/save", base_rev=1, screen=salon))["success"]
        admin.events.clear()

        assert (await admin.call("suggestions/subscribe"))["success"]
        (found,) = (await admin.event())["suggestions"]

        assert found["place"] == {"page": offered}
