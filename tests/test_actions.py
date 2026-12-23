"""Test the row of actions of a screen (specs/006, FR-002 to FR-005).

Also what a 0.3.0 editor left open after the update still sends.
"""

from pathlib import Path
import re
from typing import Any

from homeassistant.core import HomeAssistant
import pytest
from pytest_homeassistant.common import MockConfigEntry
from pytest_homeassistant.typing import WebSocketGenerator

from custom_components.zellige import actions

from .helpers import Session, setup_entry

ACTIONS_TS = Path(__file__).parents[1] / "frontend" / "shared" / "src" / "actions.ts"

pytestmark = pytest.mark.usefixtures("static_dir")

SCREEN: dict[str, Any] = {"name": "Salon", "pages": [{"tiles": []}]}
ROW = [
    {"kind": "lights"},
    {"kind": "covers_open"},
    {"kind": "covers_close", "name": "Volets", "icon": "cover-shutter"},
    {"kind": "media_pause"},
    {"kind": "entity", "entity_id": "scene.cinema"},
    {"kind": "entity", "entity_id": "script.goodnight", "name": "Bonne nuit"},
    {"kind": "entity", "entity_id": "automation.leave"},
    {"kind": "entity", "entity_id": "button.doorbell"},
]
LIGHTS_BUTTON = {"col": 0, "row": 0, "size": "small", "kind": "lights_off"}
LAMP = {
    "col": 1,
    "row": 0,
    "size": "small",
    "kind": "entity",
    "entity_id": "light.lamp",
}


@pytest.fixture
async def admin(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_ws_client: WebSocketGenerator,
) -> Session:
    """Return an administrator, on a Home Assistant where Zellige is loaded."""
    await setup_entry(hass, config_entry)
    session = Session(await hass_ws_client(hass))
    await session.follow()
    return session


async def _screen(session: Session) -> dict[str, Any]:
    """Return the only screen, as the last change told it."""
    return (await session.event())["layout"]["screens"][0]


def test_the_interface_knows_the_same_rules() -> None:
    """One list of what a row may run, kept equal on each side (constitution III)."""
    source = ACTIONS_TS.read_text("utf-8")

    def listed(name: str) -> set[str]:
        found = re.search(
            rf"{name}: readonly string\[\] = \[(.*?)\]", source, re.DOTALL
        )
        assert found, name
        return set(re.findall(r"'(\w+)'", found[1]))

    assert listed("ACTION_DOMAINS") == actions.ACTION_DOMAINS
    assert listed("RISKY_BUTTONS") == actions.RISKY_BUTTONS
    assert f"MAX_ACTIONS = {actions.MAX_ACTIONS};" in source


async def test_a_row_is_given_back_as_it_was_written(admin: Session) -> None:
    """Eight actions, each with the name and icon the person gave."""
    assert (await admin.call("screens/create", screen={**SCREEN, "actions": ROW}))[
        "success"
    ]

    assert (await _screen(admin))["actions"] == ROW


async def test_an_unset_row_stays_unset_and_an_empty_one_empty(
    admin: Session,
) -> None:
    """`null` is the row of its own accord; `[]` is no row at all."""
    await admin.call("screens/create", screen=SCREEN)
    screen = await _screen(admin)
    assert screen["actions"] is None

    await admin.call("screens/save", base_rev=1, screen={**screen, "actions": []})
    screen = await _screen(admin)
    assert screen["actions"] == []

    # Not said: it is kept. `null`: back to the row of its own accord.
    said = {key: value for key, value in screen.items() if key != "actions"}
    await admin.call("screens/save", base_rev=2, screen=said)
    assert (await _screen(admin))["actions"] == []
    await admin.call("screens/save", base_rev=3, screen={**said, "actions": None})
    assert (await _screen(admin))["actions"] is None


@pytest.mark.parametrize(
    "action",
    [
        pytest.param({"kind": "entity", "entity_id": "lock.door"}, id="lock"),
        pytest.param({"kind": "entity", "entity_id": "cover.garage"}, id="cover"),
        pytest.param({"kind": "entity", "entity_id": "valve.gas"}, id="valve"),
        pytest.param(
            {"kind": "entity", "entity_id": "alarm_control_panel.house"}, id="alarm"
        ),
        pytest.param({"kind": "entity", "entity_id": "siren.roof"}, id="siren"),
        pytest.param({"kind": "entity", "entity_id": "light.lamp"}, id="light"),
        pytest.param({"kind": "unlock"}, id="unknown kind"),
        pytest.param({"kind": ["lights"]}, id="kind that is no word"),
        pytest.param({"kind": "lights", "entity_id": "light.lamp"}, id="one too many"),
        pytest.param({"kind": "entity"}, id="no entity"),
    ],
)
async def test_what_may_not_be_in_a_row_is_refused(
    admin: Session, action: dict[str, Any]
) -> None:
    """Never a lock, a garage, a valve, an alarm or a siren (FR-004)."""
    reply = await admin.call("screens/create", screen={**SCREEN, "actions": [action]})

    assert reply["error"]["code"] == "invalid_screen"
    assert "actions" in reply["error"]["message"]
    assert await admin.quiet()


ROUTER = [{"kind": "entity", "entity_id": "button.router"}]
# Each way of writing a row, with the code it answers.
WRITES = {
    "screens/create": ({"screen": {**SCREEN, "actions": ROUTER}}, "invalid_screen"),
    "home/save": ({"base_rev": 1, "home": {"actions": ROUTER}}, "invalid_home"),
    "layout/save": (
        {"layout": {"screens": [{**SCREEN, "id": "salon", "actions": ROUTER}]}},
        "invalid_layout",
    ),
}


@pytest.mark.parametrize("command", WRITES)
@pytest.mark.parametrize("device_class", ["restart", "update"])
async def test_a_button_that_restarts_or_installs_is_refused(
    hass: HomeAssistant, admin: Session, command: str, device_class: str
) -> None:
    """The wall asks to confirm those on a full screen: never from a capsule."""
    hass.states.async_set("button.router", "unknown", {"device_class": device_class})
    data, code = WRITES[command]

    reply = await admin.call(command, **data)

    assert reply["error"]["code"] == code
    assert "button.router" in reply["error"]["message"]


async def test_the_same_action_is_not_twice_in_a_row(admin: Session) -> None:
    """Nor the same scene under two names."""
    row = [
        {"kind": "entity", "entity_id": "scene.cinema", "name": "Film"},
        {"kind": "entity", "entity_id": "scene.cinema"},
    ]

    reply = await admin.call("screens/create", screen={**SCREEN, "actions": row})

    assert reply["error"]["code"] == "invalid_screen"
    assert "scene.cinema" in reply["error"]["message"]


@pytest.mark.parametrize(
    ("sent", "row"),
    [
        pytest.param(LIGHTS_BUTTON, None, id="as it came"),
        pytest.param(
            {**LIGHTS_BUTTON, "name": "Tout"},
            [{"kind": "lights", "name": "Tout"}],
            id="renamed",
        ),
    ],
)
async def test_the_lights_button_of_0_3_0_is_taken_as_the_row(
    admin: Session, sent: dict[str, Any], row: list[Any] | None
) -> None:
    """Its place is left free, and the other tiles keep theirs."""
    screen = {**SCREEN, "area_id": "salon", "pages": [{"tiles": [sent, LAMP]}]}

    assert (await admin.call("screens/create", screen=screen))["success"]

    told = await _screen(admin)
    assert told["pages"] == [{"tiles": [LAMP]}]
    assert told["actions"] == row
    assert told["area_ids"] == ["salon"]


async def test_a_0_3_0_editor_adds_the_button_back_to_an_empty_row(
    admin: Session,
) -> None:
    """A button added again is wanted again, before the other actions."""
    row = [{"kind": "media_pause"}]
    await admin.call("screens/create", screen={**SCREEN, "actions": row})
    screen = await _screen(admin)
    screen["pages"] = [{"tiles": [LIGHTS_BUTTON]}]

    await admin.call("screens/save", base_rev=1, screen=screen)

    assert (await _screen(admin))["actions"] == [{"kind": "lights"}, *row]


async def test_a_0_3_0_editor_changes_the_room(admin: Session) -> None:
    """Its `area_id` wins over the list of rooms it sends back."""
    await admin.call("screens/create", screen={**SCREEN, "area_ids": ["salon"]})
    screen = await _screen(admin)

    await admin.call(
        "screens/save", base_rev=1, screen={**screen, "area_id": "kitchen"}
    )
    screen = await _screen(admin)
    assert screen["area_ids"] == ["kitchen"]

    await admin.call("screens/save", base_rev=2, screen={**screen, "area_id": None})
    assert (await _screen(admin))["area_ids"] == []


@pytest.mark.parametrize(
    "rooms",
    [
        pytest.param(["salon", "salon"], id="twice the same"),
        pytest.param([f"room_{index}" for index in range(21)], id="too many"),
        pytest.param([""], id="no name"),
    ],
)
async def test_the_rooms_of_a_screen_are_a_short_list_of_rooms(
    admin: Session, rooms: list[str]
) -> None:
    """None to twenty, each once."""
    reply = await admin.call("screens/create", screen={**SCREEN, "area_ids": rooms})

    assert reply["error"]["code"] == "invalid_screen"
    assert "area_ids" in reply["error"]["message"]


async def test_no_screen_takes_the_id_of_the_home_screen(admin: Session) -> None:
    """A name that draws it gets another, and a tool cannot give it."""
    reply = await admin.call("screens/create", screen={**SCREEN, "name": "_Home_"})
    assert reply["result"]["id"] == "home"

    reply = await admin.call(
        "layout/save", layout={"screens": [{**SCREEN, "id": "_home"}]}
    )
    assert reply["error"]["code"] == "invalid_layout"


async def test_unreadable_actions_are_counted_and_kept(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_ws_client: WebSocketGenerator,
    hass_storage: dict[str, Any],
) -> None:
    """Like a tile: left out, said, and written back until its object is."""
    stored = {
        "version": 1,
        "minor_version": 4,
        "key": "zellige.layout",
        "data": {
            "screens": [
                {
                    **SCREEN,
                    "id": "salon",
                    "area_id": None,
                    "actions": [{"kind": "lights"}, {"kind": "dance"}],
                }
            ],
            "home": {"rev": 1, "actions": [{"kind": "dance"}], "tiles": []},
        },
    }
    hass_storage["zellige.layout"] = stored
    await setup_entry(hass, config_entry)
    session = Session(await hass_ws_client(hass))

    event = await session.follow()

    assert event["unreadable"] == {"screens": {"salon": 1}, "home": 1}
    assert event["layout"]["screens"][0]["actions"] == [{"kind": "lights"}]
    assert event["layout"]["home"]["actions"] == []
    await session.call("settings/save", base_rev=1, settings={})
    data = hass_storage["zellige.layout"]["data"]
    assert data["screens"] == stored["data"]["screens"]
    assert data["home"] == stored["data"]["home"]


async def test_saving_a_screen_refuses_a_button_that_restarts_too(
    hass: HomeAssistant, admin: Session
) -> None:
    """A row cannot take one later either."""
    await admin.call("screens/create", screen=SCREEN)
    screen = await _screen(admin)
    hass.states.async_set("button.router", "unknown", {"device_class": "restart"})

    reply = await admin.call(
        "screens/save", base_rev=1, screen={**screen, "actions": ROUTER}
    )

    assert reply["error"]["code"] == "invalid_screen"
