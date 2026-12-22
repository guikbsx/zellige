"""Test the commands that write the screens, one subject at a time."""

import asyncio
from collections.abc import Callable
from copy import deepcopy
from typing import Any

from homeassistant.core import HomeAssistant
import pytest
from pytest_homeassistant.common import MockConfigEntry
from pytest_homeassistant.typing import WebSocketGenerator

from .helpers import Session, setup_entry

KEY = "zellige.layout"

SALON: dict[str, Any] = {
    "id": "salon",
    "rev": 3,
    "name": "Salon",
    "area_id": "salon",
    "mode": "dark",
    "sleep_after": None,
    "remind_lights": True,
    "header": {
        "temperature": "sensor.salon_temperature",
        "humidity": None,
        "third": None,
    },
    "pages": [
        {
            "tiles": [
                {
                    "col": 0,
                    "row": 0,
                    "size": "large",
                    "kind": "entity",
                    "entity_id": "light.ceiling",
                },
                {
                    "col": 2,
                    "row": 0,
                    "size": "medium",
                    "kind": "entity",
                    "entity_id": "switch.fan",
                    "name": "Ventilo",
                },
                {"col": 3, "row": 2, "size": "small", "kind": "lights_off"},
            ]
        },
        {
            "tiles": [
                {
                    "col": 0,
                    "row": 0,
                    "size": "medium",
                    "kind": "entity",
                    "entity_id": "cover.shutter",
                }
            ]
        },
    ],
    "home": None,
}
CHAMBRE: dict[str, Any] = {
    "id": "chambre",
    "rev": 1,
    "name": "Chambre",
    "area_id": None,
    "mode": "auto",
    "sleep_after": 60,
    "remind_lights": False,
    "header": {"temperature": None, "humidity": None, "third": None},
    "pages": [
        {
            "tiles": [
                {
                    "col": 0,
                    "row": 0,
                    "size": "small",
                    "kind": "entity",
                    "entity_id": "light.bed",
                }
            ]
        }
    ],
    "home": {
        "weather": "weather.home",
        "tiles": [
            {
                "col": 0,
                "row": 0,
                "size": "medium",
                "kind": "screen",
                "screen_id": "salon",
            },
            {"col": 2, "row": 0, "size": "small", "kind": "lights_off"},
        ],
    },
}
HOME: dict[str, Any] = {
    "rev": 5,
    "weather": "weather.home",
    "tiles": [
        {"col": 0, "row": 0, "size": "medium", "kind": "screen", "screen_id": "salon"},
        {
            "col": 2,
            "row": 0,
            "size": "medium",
            "kind": "screen",
            "screen_id": "chambre",
        },
        {"col": 0, "row": 1, "size": "small", "kind": "lights_off"},
    ],
}
SETTINGS = {"rev": 2, "color": "#FFE14D", "icons": "zellige"}
DOCUMENT: dict[str, Any] = {
    "screens": [SALON, CHAMBRE],
    "home": HOME,
    "settings": SETTINGS,
}

NEW: dict[str, Any] = {
    "name": "Bureau",
    "area_id": None,
    "mode": "auto",
    "sleep_after": 60,
    "remind_lights": True,
    "header": {"temperature": None, "humidity": None, "third": None},
    "pages": [{"tiles": []}],
    "home": None,
}
LIGHT = {"col": 0, "row": 0, "size": "small", "kind": "entity"}


def _told(screen: dict[str, Any]) -> dict[str, Any]:
    """Return a screen of the file as the server tells it: square, no colour."""
    return {"format": "square", "color": None, **screen}


TOLD = {**DOCUMENT, "screens": [_told(SALON), _told(CHAMBRE)]}


@pytest.fixture
async def installed(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_storage: dict[str, Any],
    static_dir: object,  # noqa: ARG001
) -> None:
    """Add Zellige over a 1.2 file with two screens."""
    hass_storage[KEY] = {
        "version": 1,
        "minor_version": 2,
        "key": KEY,
        "data": deepcopy(DOCUMENT),
    }
    await setup_entry(hass, config_entry)


@pytest.fixture
async def admin(
    installed: None,  # noqa: ARG001
    hass: HomeAssistant,
    hass_ws_client: WebSocketGenerator,
) -> Session:
    """Return an administrator."""
    return Session(await hass_ws_client(hass))


@pytest.fixture
async def other(
    installed: None,  # noqa: ARG001
    hass: HomeAssistant,
    hass_ws_client: WebSocketGenerator,
) -> Session:
    """Return a second administrator, on another connection."""
    return Session(await hass_ws_client(hass))


@pytest.fixture
async def wall(
    installed: None,  # noqa: ARG001
    hass: HomeAssistant,
    hass_ws_client: WebSocketGenerator,
    hass_read_only_access_token: str,
) -> Session:
    """Return a wall panel: an account without rights."""
    return Session(await hass_ws_client(hass, hass_read_only_access_token))


def _stored(hass_storage: dict[str, Any]) -> dict[str, Any]:
    return hass_storage[KEY]["data"]


def _without_rev(value: dict[str, Any]) -> dict[str, Any]:
    return {key: item for key, item in value.items() if key != "rev"}


def _small(*entities: str) -> list[dict[str, Any]]:
    return [
        {**LIGHT, "col": index % 4, "row": index // 4, "entity_id": entity}
        for index, entity in enumerate(entities)
    ]


WRITES = [
    pytest.param("screens/create", {"screen": NEW}, id="screens/create"),
    pytest.param("screens/save", {"base_rev": 3, "screen": SALON}, id="screens/save"),
    pytest.param(
        "screens/delete", {"screen_id": "salon", "base_rev": 3}, id="screens/delete"
    ),
    pytest.param(
        "home/save",
        {"base_rev": 5, "home": {"weather": None, "tiles": []}},
        id="home/save",
    ),
    pytest.param(
        "settings/save",
        {"base_rev": 2, "settings": {"color": "#FFE14D", "icons": "zellige"}},
        id="settings/save",
    ),
    pytest.param("accounts/summary", {}, id="accounts/summary"),
]


@pytest.mark.parametrize(("command", "data"), WRITES)
async def test_only_an_administrator_writes(
    wall: Session,
    hass_storage: dict[str, Any],
    command: str,
    data: dict[str, Any],
) -> None:
    """A wall panel account is refused, and nothing is written."""
    reply = await wall.call(command, **data)

    assert reply["error"]["code"] == "unauthorized"
    assert _stored(hass_storage) == DOCUMENT


@pytest.mark.parametrize(("command", "data"), WRITES)
async def test_an_unloaded_zellige_answers_that_it_is_not_there(
    hass: HomeAssistant,
    admin: Session,
    hass_storage: dict[str, Any],
    command: str,
    data: dict[str, Any],
) -> None:
    """The commands stay registered while the entry is unloaded."""
    (entry,) = hass.config_entries.async_entries("zellige")
    assert await hass.config_entries.async_unload(entry.entry_id)

    reply = await admin.call(command, **data)

    assert reply["error"]["code"] == "not_loaded"
    assert _stored(hass_storage) == DOCUMENT


@pytest.mark.parametrize("base_rev", [0, -1, True, "3", 3.5, None])
async def test_a_revision_that_is_not_a_whole_number_from_one_is_refused(
    admin: Session, base_rev: object
) -> None:
    """The format of the command, before anything else."""
    reply = await admin.call("home/save", base_rev=base_rev, home={"tiles": []})

    assert reply["error"]["code"] == "invalid_format"


async def test_the_follower_sees_every_revision(wall: Session) -> None:
    """The document carries the version of each object it holds."""
    event = await wall.follow()

    assert event["layout"] == TOLD
    assert event["unreadable"] == {"screens": {}, "home": 0}


async def test_creating_a_screen(
    admin: Session, wall: Session, hass_storage: dict[str, Any]
) -> None:
    """The server gives the id and the first revision; the wall follows."""
    await wall.follow()

    reply = await admin.call("screens/create", screen=NEW)

    assert reply["result"] == {"id": "bureau", "rev": 1}
    created = {**NEW, "id": "bureau", "rev": 1}
    event = await wall.event()
    assert event["layout"]["screens"] == [*TOLD["screens"], _told(created)]
    assert event["layout"]["home"] == HOME
    assert event["layout"]["settings"] == SETTINGS
    assert _stored(hass_storage)["screens"][2] == created
    assert hass_storage[KEY]["minor_version"] == 3
    assert await wall.quiet()


async def test_a_screen_may_be_created_with_only_a_name_and_a_page(
    admin: Session, wall: Session
) -> None:
    """What may be left out is written with its default."""
    await wall.follow()

    reply = await admin.call(
        "screens/create", screen={"name": "Bureau", "pages": [{"tiles": []}]}
    )

    assert reply["result"] == {"id": "bureau", "rev": 1}
    assert (await wall.event())["layout"]["screens"][2] == _told(
        {**NEW, "id": "bureau", "rev": 1}
    )


@pytest.mark.parametrize(
    ("name", "expected"),
    [
        pytest.param("Salle à manger", "salle_a_manger", id="accents and spaces"),
        pytest.param("  Cuisine  ", "cuisine", id="spaces around"),
        pytest.param("Chambre d'Alix", "chambre_d_alix", id="apostrophe"),
        pytest.param("Étage -- 2", "etage_2", id="signs in a row"),
        pytest.param("Œuf", "oeuf", id="ligature"),
        pytest.param("☃", "screen", id="nothing a name is made of"),
        pytest.param("a" * 100, "a" * 64, id="cut at 64 characters"),
    ],
)
async def test_the_id_is_drawn_from_the_name(
    admin: Session, name: str, expected: str
) -> None:
    """Lowercase letters, digits and underscores, 64 at most."""
    reply = await admin.call(
        "screens/create", screen={"name": name, "pages": [{"tiles": []}]}
    )

    assert reply["result"] == {"id": expected, "rev": 1}


async def test_two_names_that_draw_the_same_id_get_a_number(admin: Session) -> None:
    """The id is the number of the second screen of the name, and so on."""
    ids = []
    for name in ("Salon!", "Salon?", "Salon ;"):
        reply = await admin.call(
            "screens/create", screen={"name": name, "pages": [{"tiles": []}]}
        )
        ids.append(reply["result"]["id"])

    assert ids == ["salon_2", "salon_3", "salon_4"]


async def test_a_number_never_makes_an_id_longer_than_64_characters(
    admin: Session,
) -> None:
    """The name is cut short to leave the room."""
    first = await admin.call(
        "screens/create", screen={"name": "a" * 100, "pages": [{"tiles": []}]}
    )
    second = await admin.call(
        "screens/create", screen={"name": "a" * 99 + "!", "pages": [{"tiles": []}]}
    )

    assert first["result"]["id"] == "a" * 64
    assert second["result"]["id"] == "a" * 62 + "_2"


async def test_a_deleted_screens_id_may_be_used_again(admin: Session) -> None:
    """Only the screens that exist hold an id."""
    assert (await admin.call("screens/delete", screen_id="salon", base_rev=3))[
        "success"
    ]

    reply = await admin.call(
        "screens/create", screen={"name": "Salon", "pages": [{"tiles": []}]}
    )

    assert reply["result"] == {"id": "salon", "rev": 1}


@pytest.mark.parametrize(
    "name",
    [
        pytest.param("Salon", id="same"),
        pytest.param("salon", id="lowercase"),
        pytest.param("SALON", id="uppercase"),
        pytest.param("  Salon\t", id="spaces around"),
        pytest.param("Sâlon", id="accent"),
        pytest.param("Chambré", id="accent on the other"),
    ],
)
async def test_two_screens_cannot_have_the_same_name(
    admin: Session, hass_storage: dict[str, Any], name: str
) -> None:
    """Case, accents and spaces around do not tell two names apart (FR-014)."""
    reply = await admin.call("screens/create", screen={**NEW, "name": name})

    assert reply["error"]["code"] == "name_taken"
    assert _stored(hass_storage) == DOCUMENT


def _entity_twice(screen: dict[str, Any]) -> None:
    screen["pages"] = [
        {"tiles": _small("light.a")},
        {"tiles": _small("light.a")},
    ]


def _entity_twice_on_a_page(screen: dict[str, Any]) -> None:
    screen["pages"] = [{"tiles": _small("light.a", "light.a")}]


def _unknown_screen(screen: dict[str, Any]) -> None:
    screen["home"] = {
        "weather": None,
        "tiles": [
            {
                "col": 0,
                "row": 0,
                "size": "small",
                "kind": "screen",
                "screen_id": "cave",
            }
        ],
    }


def _thirteen_places(screen: dict[str, Any]) -> None:
    screen["home"] = {
        "weather": None,
        "tiles": [
            {"col": index % 4, "row": index // 4, "size": "small", "kind": "lights_off"}
            for index in range(12)
        ]
        + [{"col": 0, "row": 0, "size": "small", "kind": "lights_off"}],
    }


type Change = Callable[[dict[str, Any]], None]


def _set(**values: object) -> Change:
    def change(screen: dict[str, Any]) -> None:
        screen.update(values)

    return change


INVALID_SCREENS = [
    pytest.param(_set(name=""), "name", id="no name"),
    pytest.param(_set(name="a" * 101), "name", id="name too long"),
    pytest.param(_set(name="   "), "name", id="name made of spaces"),
    pytest.param(_set(pages=[]), "pages", id="no page"),
    pytest.param(_set(pages=[{"tiles": []}] * 6), "pages", id="six pages"),
    pytest.param(_set(mode="dim"), "mode", id="unknown mode"),
    pytest.param(_set(colour="red"), "colour", id="unknown key"),
    pytest.param(_set(remind_lights="yes"), "remind_lights", id="not a boolean"),
    pytest.param(_set(remind_lights=1), "remind_lights", id="number for a boolean"),
    pytest.param(_set(home=3), "home", id="home page that is not one"),
    pytest.param(_entity_twice, "light.a", id="same device on two pages"),
    pytest.param(_entity_twice_on_a_page, "light.a", id="same device twice on a page"),
    pytest.param(_unknown_screen, "screen_id", id="home tile of a missing screen"),
    pytest.param(_thirteen_places, "tiles", id="thirteen places on an own home page"),
    pytest.param(
        _set(
            pages=[
                {
                    "tiles": [
                        {
                            "col": 0,
                            "row": 0,
                            "size": "huge",
                            "kind": "entity",
                            "entity_id": "light.a",
                        }
                    ]
                }
            ]
        ),
        "size",
        id="unknown size",
    ),
]


@pytest.mark.parametrize(("change", "where"), INVALID_SCREENS)
async def test_an_invalid_screen_is_not_created(
    admin: Session,
    wall: Session,
    hass_storage: dict[str, Any],
    change: Change,
    where: str,
) -> None:
    """The first error is refused with where it is; nothing is written."""
    await wall.follow()
    screen = deepcopy(NEW)
    change(screen)

    reply = await admin.call("screens/create", screen=screen)

    assert reply["error"]["code"] == "invalid_screen"
    assert where in reply["error"]["message"]
    assert _stored(hass_storage) == DOCUMENT
    assert await wall.quiet()


@pytest.mark.parametrize("key", ["id", "rev"])
async def test_the_id_and_the_rev_belong_to_the_server(
    admin: Session, hass_storage: dict[str, Any], key: str
) -> None:
    """A screen to create does not bring them."""
    reply = await admin.call(
        "screens/create", screen={**NEW, key: "bureau" if key == "id" else 1}
    )

    assert reply["error"]["code"] == "invalid_screen"
    assert key in reply["error"]["message"]
    assert _stored(hass_storage) == DOCUMENT


async def test_a_device_may_be_on_the_own_home_page_and_on_a_page(
    admin: Session,
) -> None:
    """The home page is another page: the rule is about the pages of a screen."""
    screen = deepcopy(NEW)
    screen["pages"] = [{"tiles": _small("light.a")}]
    screen["home"] = {"weather": None, "tiles": _small("light.a")}

    assert (await admin.call("screens/create", screen=screen))["success"]


async def test_saving_a_screen_raises_its_rev_by_one(
    admin: Session, wall: Session, hass_storage: dict[str, Any]
) -> None:
    """The reply carries the new rev, the wall follows, the others are not touched."""
    await wall.follow()
    screen = {**deepcopy(SALON), "name": "Grand salon", "remind_lights": False}
    screen["pages"][1]["tiles"][0]["size"] = "small"

    reply = await admin.call("screens/save", base_rev=3, screen=screen)

    assert reply["result"] == {"rev": 4}
    written = {**screen, "rev": 4}
    event = await wall.event()
    assert event["layout"]["screens"] == [_told(written), _told(CHAMBRE)]
    assert event["layout"]["home"] == HOME
    assert event["layout"]["settings"] == SETTINGS
    assert _stored(hass_storage)["screens"] == [written, CHAMBRE]


async def test_the_rev_sent_with_a_screen_is_ignored(admin: Session) -> None:
    """Only the server counts."""
    reply = await admin.call(
        "screens/save", base_rev=3, screen={**deepcopy(SALON), "rev": 99}
    )

    assert reply["result"] == {"rev": 4}


async def test_a_save_that_changes_nothing_is_a_save(admin: Session) -> None:
    """The revision still moves, since a save is a write."""
    assert (await admin.call("screens/save", base_rev=3, screen=SALON))["result"] == {
        "rev": 4
    }
    assert (await admin.call("screens/save", base_rev=4, screen=SALON))["result"] == {
        "rev": 5
    }


async def test_a_composite_gesture_is_one_write(admin: Session, wall: Session) -> None:
    """A tile moved to another page is seen by a panel in one piece."""
    await wall.follow()
    screen = deepcopy(SALON)
    moved = screen["pages"][0]["tiles"].pop(1)
    moved["col"] = 2
    screen["pages"][1]["tiles"].append(moved)

    assert (await admin.call("screens/save", base_rev=3, screen=screen))["success"]

    pages = (await wall.event())["layout"]["screens"][0]["pages"]
    assert [len(page["tiles"]) for page in pages] == [2, 2]
    assert await wall.quiet()


async def test_a_stale_revision_is_a_conflict_and_writes_nothing(
    admin: Session, wall: Session, hass_storage: dict[str, Any]
) -> None:
    """Somebody wrote since the editor read: nobody is overwritten."""
    await wall.follow()

    reply = await admin.call(
        "screens/save", base_rev=2, screen={**deepcopy(SALON), "name": "Autre"}
    )

    assert reply["error"]["code"] == "conflict"
    assert _stored(hass_storage) == DOCUMENT
    assert await wall.quiet()


async def test_the_second_of_two_administrators_is_told(
    admin: Session, other: Session, hass_storage: dict[str, Any]
) -> None:
    """Two editors read the same revision; the second to write learns it."""
    first = await admin.call(
        "screens/save", base_rev=3, screen={**deepcopy(SALON), "name": "Premier"}
    )
    second = await other.call(
        "screens/save", base_rev=3, screen={**deepcopy(SALON), "name": "Second"}
    )

    assert first["result"] == {"rev": 4}
    assert second["error"]["code"] == "conflict"
    assert _stored(hass_storage)["screens"][0]["name"] == "Premier"
    # Having read again, the second may write.
    third = await other.call(
        "screens/save", base_rev=4, screen={**deepcopy(SALON), "name": "Second"}
    )
    assert third["result"] == {"rev": 5}


async def test_two_writes_at_once_never_overwrite_each_other(
    admin: Session, other: Session, hass_storage: dict[str, Any]
) -> None:
    """Sent together on two connections: one is accepted, the other is a conflict."""
    replies = await asyncio.gather(
        admin.call(
            "screens/save", base_rev=3, screen={**deepcopy(SALON), "name": "Premier"}
        ),
        other.call(
            "screens/save", base_rev=3, screen={**deepcopy(SALON), "name": "Second"}
        ),
    )

    assert sorted(reply["success"] for reply in replies) == [False, True]
    (refused,) = (reply for reply in replies if not reply["success"])
    assert refused["error"]["code"] == "conflict"
    winner = "Premier" if replies[0]["success"] else "Second"
    assert _stored(hass_storage)["screens"][0]["name"] == winner
    assert _stored(hass_storage)["screens"][0]["rev"] == 4


async def test_the_screens_are_versioned_one_by_one(
    admin: Session, other: Session
) -> None:
    """The Salon of one does not stop the Chambre of the other."""
    assert (
        await admin.call(
            "screens/save", base_rev=3, screen={**deepcopy(SALON), "name": "Salon 2"}
        )
    )["result"] == {"rev": 4}
    assert (
        await other.call(
            "screens/save", base_rev=1, screen={**deepcopy(CHAMBRE), "name": "Nuit"}
        )
    )["result"] == {"rev": 2}


async def test_a_screen_that_does_not_exist_is_not_found(
    admin: Session, hass_storage: dict[str, Any]
) -> None:
    """The id says which screen is written, and it cannot be created by a save."""
    reply = await admin.call(
        "screens/save", base_rev=1, screen={**deepcopy(SALON), "id": "cave"}
    )

    assert reply["error"]["code"] == "not_found"
    assert _stored(hass_storage) == DOCUMENT


async def test_a_screen_without_an_id_cannot_be_saved(admin: Session) -> None:
    """There is no screen to find."""
    screen = deepcopy(SALON)
    del screen["id"]

    reply = await admin.call("screens/save", base_rev=3, screen=screen)

    assert reply["error"]["code"] == "invalid_screen"
    assert "id" in reply["error"]["message"]


async def test_renaming_a_screen_keeps_its_id(
    admin: Session, hass_storage: dict[str, Any]
) -> None:
    """A panel remembers the id, not the name."""
    reply = await admin.call(
        "screens/save", base_rev=3, screen={**deepcopy(SALON), "name": "Séjour"}
    )

    assert reply["result"] == {"rev": 4}
    assert _stored(hass_storage)["screens"][0]["id"] == "salon"
    assert _stored(hass_storage)["home"]["tiles"][0]["screen_id"] == "salon"


@pytest.mark.parametrize("name", ["SALON", "Sâlon", " Salon "])
async def test_a_screen_may_change_how_its_own_name_is_written(
    admin: Session, name: str
) -> None:
    """It does not take its own name from itself."""
    reply = await admin.call(
        "screens/save", base_rev=3, screen={**deepcopy(SALON), "name": name}
    )

    assert reply["result"] == {"rev": 4}


@pytest.mark.parametrize("name", ["chambre", "CHAMBRÉ"])
async def test_a_screen_cannot_take_the_name_of_another(
    admin: Session, hass_storage: dict[str, Any], name: str
) -> None:
    """Rename onto another screen, however it is written."""
    reply = await admin.call(
        "screens/save", base_rev=3, screen={**deepcopy(SALON), "name": name}
    )

    assert reply["error"]["code"] == "name_taken"
    assert _stored(hass_storage) == DOCUMENT


@pytest.mark.parametrize(("change", "where"), INVALID_SCREENS)
async def test_an_invalid_screen_is_not_saved(
    admin: Session,
    wall: Session,
    hass_storage: dict[str, Any],
    change: Change,
    where: str,
) -> None:
    """Refused whole: the screen is as it was, and no panel hears of it."""
    await wall.follow()
    screen = deepcopy(SALON)
    change(screen)

    reply = await admin.call("screens/save", base_rev=3, screen=screen)

    assert reply["error"]["code"] == "invalid_screen"
    assert where in reply["error"]["message"]
    assert _stored(hass_storage) == DOCUMENT
    assert await wall.quiet()


async def test_an_own_home_page_is_written_and_given_back(
    admin: Session, wall: Session
) -> None:
    """A screen may have a page of its own, and go back to the shared one."""
    await wall.follow()
    own = {"weather": None, "tiles": _small("light.a")}

    assert (
        await admin.call(
            "screens/save", base_rev=3, screen={**deepcopy(SALON), "home": own}
        )
    )["result"] == {"rev": 4}
    assert (await wall.event())["layout"]["screens"][0]["home"] == own

    assert (
        await admin.call(
            "screens/save", base_rev=4, screen={**deepcopy(SALON), "home": None}
        )
    )["result"] == {"rev": 5}
    assert (await wall.event())["layout"]["screens"][0]["home"] is None


async def test_a_screen_tile_may_show_a_screen_that_exists(admin: Session) -> None:
    """The check is made on the document as it will be."""
    screen = deepcopy(SALON)
    screen["home"] = {
        "weather": None,
        "tiles": [
            {
                "col": 0,
                "row": 0,
                "size": "medium",
                "kind": "screen",
                "screen_id": "chambre",
            }
        ],
    }

    assert (await admin.call("screens/save", base_rev=3, screen=screen))["success"]


async def test_deleting_a_screen_takes_its_tiles_off_every_home_page(
    admin: Session, wall: Session, hass_storage: dict[str, Any]
) -> None:
    """One write: the screen, and its tiles on the shared page and on own pages."""
    await wall.follow()

    reply = await admin.call("screens/delete", screen_id="salon", base_rev=3)

    assert reply["success"]
    assert reply["result"] is None
    event = await wall.event()
    layout = event["layout"]
    assert [screen["id"] for screen in layout["screens"]] == ["chambre"]
    # The other tiles keep their places: nothing moves by itself.
    assert layout["home"] == {**HOME, "rev": 6, "tiles": HOME["tiles"][1:]}
    chambre = {
        **CHAMBRE,
        "rev": 2,
        "home": {**CHAMBRE["home"], "tiles": CHAMBRE["home"]["tiles"][1:]},
    }
    assert layout["screens"][0] == _told(chambre)
    assert layout["settings"] == SETTINGS
    assert _stored(hass_storage) == {**layout, "screens": [chambre]}
    assert await wall.quiet()


async def test_deleting_a_screen_takes_its_tiles_off_the_pages_too(
    admin: Session, wall: Session
) -> None:
    """A tile that shows a screen would show nothing once it is gone."""
    screen = deepcopy(CHAMBRE)
    screen["pages"][0]["tiles"].append(
        {"col": 2, "row": 0, "size": "small", "kind": "screen", "screen_id": "salon"}
    )
    assert (await admin.call("screens/save", base_rev=1, screen=screen))["success"]
    await wall.follow()

    assert (await admin.call("screens/delete", screen_id="salon", base_rev=3))[
        "success"
    ]

    layout = (await wall.event())["layout"]
    assert len(layout["screens"][0]["pages"][0]["tiles"]) == 1


async def test_deleting_a_screen_that_no_page_shows_touches_only_it(
    admin: Session, wall: Session
) -> None:
    """The revisions of the other objects stay where they are."""
    created = await admin.call("screens/create", screen=NEW)
    await wall.follow()

    assert (await admin.call("screens/delete", screen_id="bureau", base_rev=1))[
        "success"
    ]

    layout = (await wall.event())["layout"]
    assert layout["screens"] == TOLD["screens"]
    assert layout["home"] == HOME
    assert layout["settings"] == SETTINGS
    assert created["result"] == {"id": "bureau", "rev": 1}


async def test_deleting_with_a_stale_revision_is_a_conflict(
    admin: Session, hass_storage: dict[str, Any]
) -> None:
    """A screen changed elsewhere is not deleted blind."""
    reply = await admin.call("screens/delete", screen_id="salon", base_rev=2)

    assert reply["error"]["code"] == "conflict"
    assert _stored(hass_storage) == DOCUMENT


async def test_deleting_a_screen_that_does_not_exist(admin: Session) -> None:
    """Not found, whatever the revision."""
    reply = await admin.call("screens/delete", screen_id="cave", base_rev=1)

    assert reply["error"]["code"] == "not_found"


async def test_saving_the_home_page(
    admin: Session, wall: Session, hass_storage: dict[str, Any]
) -> None:
    """Its own revision rises, and no screen is touched."""
    await wall.follow()
    home = {
        "weather": None,
        "tiles": [{"col": 1, "row": 1, "size": "small", "kind": "lights_off"}],
    }

    reply = await admin.call("home/save", base_rev=5, home={**home, "rev": 99})

    assert reply["result"] == {"rev": 6}
    layout = (await wall.event())["layout"]
    assert layout["home"] == {**home, "rev": 6}
    assert layout["screens"] == TOLD["screens"]
    assert _stored(hass_storage)["home"] == {**home, "rev": 6}


async def test_saving_the_home_page_with_a_stale_revision(
    admin: Session, hass_storage: dict[str, Any]
) -> None:
    """A conflict, nothing written."""
    reply = await admin.call(
        "home/save", base_rev=4, home={"weather": None, "tiles": []}
    )

    assert reply["error"]["code"] == "conflict"
    assert _stored(hass_storage) == DOCUMENT


@pytest.mark.parametrize(
    ("home", "where"),
    [
        pytest.param(
            {
                "tiles": [
                    {
                        "col": 0,
                        "row": 0,
                        "size": "small",
                        "kind": "screen",
                        "screen_id": "cave",
                    }
                ]
            },
            "screen_id",
            id="screen that is not there",
        ),
        pytest.param(
            {
                "tiles": [
                    {"col": 0, "row": 0, "size": "small", "kind": "lights_off"},
                    {"col": 0, "row": 0, "size": "small", "kind": "lights_off"},
                ]
            },
            "tiles",
            id="two tiles on one place",
        ),
        pytest.param(
            {
                "tiles": [
                    {
                        "col": index % 4,
                        "row": index // 4,
                        "size": "small",
                        "kind": "lights_off",
                    }
                    for index in range(12)
                ]
                + [{"col": 3, "row": 2, "size": "small", "kind": "lights_off"}]
            },
            "tiles",
            id="thirteen places",
        ),
        pytest.param(
            {"weather": "sensor.outside", "tiles": []}, "weather", id="weather"
        ),
        pytest.param({"tiles": [], "colour": "red"}, "colour", id="unknown key"),
    ],
)
async def test_an_invalid_home_page_is_refused(
    admin: Session,
    wall: Session,
    hass_storage: dict[str, Any],
    home: dict[str, Any],
    where: str,
) -> None:
    """Nothing is written, and where it broke is said."""
    await wall.follow()

    reply = await admin.call("home/save", base_rev=5, home=home)

    assert reply["error"]["code"] == "invalid_home"
    assert where in reply["error"]["message"]
    assert _stored(hass_storage) == DOCUMENT
    assert await wall.quiet()


async def test_saving_the_settings(
    admin: Session, wall: Session, hass_storage: dict[str, Any]
) -> None:
    """Their own revision rises, and nothing else is touched."""
    await wall.follow()
    settings = {"color": "#4DB6FF", "icons": "home_assistant"}

    reply = await admin.call(
        "settings/save", base_rev=2, settings={**settings, "rev": 99}
    )

    assert reply["result"] == {"rev": 3}
    layout = (await wall.event())["layout"]
    assert layout["settings"] == {**settings, "rev": 3}
    assert layout["screens"] == TOLD["screens"]
    assert layout["home"] == HOME
    assert _stored(hass_storage)["settings"] == {**settings, "rev": 3}


async def test_saving_the_settings_with_a_stale_revision(
    admin: Session, hass_storage: dict[str, Any]
) -> None:
    """A conflict, nothing written."""
    reply = await admin.call(
        "settings/save",
        base_rev=1,
        settings={"color": "#4DB6FF", "icons": "zellige"},
    )

    assert reply["error"]["code"] == "conflict"
    assert _stored(hass_storage) == DOCUMENT


@pytest.mark.parametrize(
    ("settings", "where"),
    [
        pytest.param({"color": "yellow", "icons": "zellige"}, "color", id="by name"),
        pytest.param({"color": "#FFF", "icons": "zellige"}, "color", id="short"),
        pytest.param({"color": "#FFE14D", "icons": "material"}, "icons", id="style"),
        pytest.param(
            {"color": "#FFE14D", "icons": "zellige", "size": 3}, "size", id="key"
        ),
    ],
)
async def test_invalid_settings_are_refused(
    admin: Session,
    hass_storage: dict[str, Any],
    settings: dict[str, Any],
    where: str,
) -> None:
    """The colour is #RRGGBB, the style one of two."""
    reply = await admin.call("settings/save", base_rev=2, settings=settings)

    assert reply["error"]["code"] == "invalid_settings"
    assert where in reply["error"]["message"]
    assert _stored(hass_storage) == DOCUMENT
