"""Test the proposal of a screen for a room, through the WebSocket command."""

import time
from typing import Any

from homeassistant.core import HomeAssistant
import pytest
from pytest_homeassistant.common import MockConfigEntry
from pytest_homeassistant.typing import MockHAClientWebSocket, WebSocketGenerator

from .history import ago, record
from .registry import add_area, add_entity
from .test_websocket_layout import LAYOUT


async def _setup(hass: HomeAssistant, config_entry: MockConfigEntry) -> None:
    config_entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(config_entry.entry_id)
    await hass.async_block_till_done()


async def _propose(client: MockHAClientWebSocket, area_id: object) -> dict[str, Any]:
    await client.send_json_auto_id({"type": "zellige/proposal/get", "area_id": area_id})
    return await client.receive_json()


def _room(hass: HomeAssistant, devices: int) -> str:
    """Make a room of `devices` lights, named after their number."""
    room = add_area(hass, "Salon")
    for number in range(devices):
        add_entity(
            hass, f"light.lamp_{number:02}", area_id=room, name=f"Lampe {number:02}"
        )
    return room


@pytest.mark.usefixtures("static_dir")
async def test_the_proposal_of_a_room(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_ws_client: WebSocketGenerator,
) -> None:
    """Twelve devices: the screen, the reasons and the line above the pages."""
    room = _room(hass, 12)
    await _setup(hass, config_entry)
    client = await hass_ws_client(hass)

    response = await _propose(client, room)

    assert response["success"]
    result = response["result"]
    assert result["screen"]["name"] == "Salon"
    assert result["screen"]["area_ids"] == [room]
    assert result["summary"] == {"devices": 12, "pages": 2, "by_domain": {"light": 12}}
    assert result["history"] == "none"
    assert result["unplaced"] == []
    assert len(result["reasons"]) == 12


@pytest.mark.usefixtures("static_dir")
async def test_the_same_room_gives_the_same_answer(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_ws_client: WebSocketGenerator,
) -> None:
    """The editor may ask again, to "Régénérer depuis la pièce": same answer."""
    room = _room(hass, 12)
    await _setup(hass, config_entry)
    client = await hass_ws_client(hass)

    first = await _propose(client, room)
    second = await _propose(client, room)

    assert first == second | {"id": first["id"]}


@pytest.mark.usefixtures("static_dir")
async def test_a_proposal_keeps_nothing(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_ws_client: WebSocketGenerator,
    hass_storage: dict[str, Any],
) -> None:
    """It is a draft: the screens, and the file that holds them, do not change."""
    room = _room(hass, 3)
    await _setup(hass, config_entry)
    client = await hass_ws_client(hass)
    await client.send_json_auto_id({"type": "zellige/layout/save", "layout": LAYOUT})
    assert (await client.receive_json())["success"]
    saved = dict(hass_storage["zellige.layout"])

    assert (await _propose(client, room))["success"]

    assert hass_storage["zellige.layout"] == saved


@pytest.mark.usefixtures("static_dir")
async def test_the_name_is_not_one_of_a_screen_that_exists(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_ws_client: WebSocketGenerator,
) -> None:
    """The saved screen is called Salon already: the new one comes after it."""
    room = _room(hass, 2)
    await _setup(hass, config_entry)
    client = await hass_ws_client(hass)
    await client.send_json_auto_id({"type": "zellige/layout/save", "layout": LAYOUT})
    assert (await client.receive_json())["success"]

    response = await _propose(client, room)

    assert response["result"]["screen"]["name"] == "Salon 2"


@pytest.mark.usefixtures("recorder_mock", "static_dir")
async def test_the_history_decides_the_sizes(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_ws_client: WebSocketGenerator,
) -> None:
    """With the recorder, the light adjusted all month long is a large tile."""
    room = add_area(hass, "Salon")
    add_entity(hass, "light.ceiling", area_id=room, name="Plafonnier", state=None)
    await record(
        hass,
        "light.ceiling",
        (ago(40), "on", {"brightness": 10}),
        *((ago(30 - day), "on", {"brightness": 10 + day}) for day in range(1, 11)),
    )
    await _setup(hass, config_entry)
    client = await hass_ws_client(hass)

    result = (await _propose(client, room))["result"]

    assert result["history"] == "complete"
    tile = result["screen"]["pages"][0]["tiles"][0]
    assert (tile["entity_id"], tile["size"]) == ("light.ceiling", "large")
    assert result["reasons"][0] == {
        "ref": "light.ceiling",
        "code": "adjusted_often",
        "count": 10,
    }


@pytest.mark.usefixtures("static_dir")
async def test_a_room_that_does_not_exist(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_ws_client: WebSocketGenerator,
) -> None:
    """Deleted since the editor listed it."""
    await _setup(hass, config_entry)
    client = await hass_ws_client(hass)

    response = await _propose(client, "nowhere")

    assert response["error"]["code"] == "not_found"


@pytest.mark.usefixtures("static_dir")
async def test_a_room_without_a_device(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_ws_client: WebSocketGenerator,
) -> None:
    """The editor says "0 appareil" and offers nothing."""
    room = add_area(hass, "Cave")
    add_entity(hass, "scene.lights", area_id=room)
    await _setup(hass, config_entry)
    client = await hass_ws_client(hass)

    response = await _propose(client, room)

    assert response["error"]["code"] == "empty_area"


@pytest.mark.usefixtures("static_dir")
@pytest.mark.parametrize("area_id", [None, 5, ["a"], "x" * 300])
async def test_a_room_that_is_no_identifier(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_ws_client: WebSocketGenerator,
    area_id: object,
) -> None:
    """Refused before anything is read."""
    await _setup(hass, config_entry)
    client = await hass_ws_client(hass)

    response = await _propose(client, area_id)

    assert response["error"]["code"] == "invalid_format"


@pytest.mark.usefixtures("static_dir")
async def test_only_an_administrator_asks_for_a_proposal(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_ws_client: WebSocketGenerator,
    hass_read_only_access_token: str,
) -> None:
    """The proposal reads the history of every device of a room."""
    room = _room(hass, 2)
    await _setup(hass, config_entry)
    client = await hass_ws_client(hass, hass_read_only_access_token)

    response = await _propose(client, room)

    assert response["error"]["code"] == "unauthorized"


@pytest.mark.usefixtures("static_dir")
async def test_a_proposal_of_an_unloaded_entry(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_ws_client: WebSocketGenerator,
) -> None:
    """The command stays registered, and says Zellige is not there."""
    room = _room(hass, 2)
    await _setup(hass, config_entry)
    client = await hass_ws_client(hass)
    assert await hass.config_entries.async_unload(config_entry.entry_id)

    response = await _propose(client, room)

    assert response["error"]["code"] == "not_loaded"


@pytest.mark.usefixtures("recorder_mock", "static_dir")
async def test_twelve_devices_and_a_month_of_adjustments_answer_in_three_seconds(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_ws_client: WebSocketGenerator,
) -> None:
    """SC-002: forty settings a device, five rows each, and the answer is not late."""
    room = add_area(hass, "Salon")
    for number in range(12):
        entity_id = f"light.lamp_{number:02}"
        add_entity(hass, entity_id, area_id=room, name=f"Lampe {number:02}", state=None)
        await record(
            hass,
            entity_id,
            (ago(31), "on", {"brightness": 100}),
            *(
                (ago(30 - day * 0.7, burst * 2), "on", {"brightness": 1 + day + burst})
                for day in range(40)
                for burst in range(5)
            ),
        )
    await _setup(hass, config_entry)
    client = await hass_ws_client(hass)

    started = time.monotonic()
    response = await _propose(client, room)
    elapsed = time.monotonic() - started

    assert response["success"]
    assert response["result"]["history"] == "complete"
    assert {reason["code"] for reason in response["result"]["reasons"]} >= {
        "adjusted_often"
    }
    assert elapsed < 3


@pytest.mark.usefixtures("static_dir")
async def test_the_proposal_of_several_rooms_and_its_name(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_ws_client: WebSocketGenerator,
) -> None:
    """The editor writes the name in the language of the person (FR-012)."""
    living, kitchen = add_area(hass, "Salon"), add_area(hass, "Cuisine")
    add_entity(hass, "light.sofa", area_id=living)
    add_entity(hass, "light.sink", area_id=kitchen)
    await _setup(hass, config_entry)
    client = await hass_ws_client(hass)

    await client.send_json_auto_id(
        {
            "type": "zellige/proposal/get",
            "area_ids": [living, kitchen],
            "name": "Salon et cuisine",
        }
    )
    screen = (await client.receive_json())["result"]["screen"]

    assert screen["name"] == "Salon et cuisine"
    assert screen["area_ids"] == [living, kitchen]
    assert len(screen["pages"]) == 2


@pytest.mark.parametrize(
    "rooms",
    [
        pytest.param({}, id="neither"),
        pytest.param({"area_ids": []}, id="none"),
        pytest.param({"area_ids": ["a"] * 21}, id="too many"),
        pytest.param({"area_ids": "salon"}, id="not a list"),
    ],
)
@pytest.mark.usefixtures("static_dir")
async def test_a_proposal_needs_one_to_twenty_rooms(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_ws_client: WebSocketGenerator,
    rooms: dict[str, Any],
) -> None:
    """A screen without a room is created empty, not proposed."""
    await _setup(hass, config_entry)
    client = await hass_ws_client(hass)

    await client.send_json_auto_id({"type": "zellige/proposal/get", **rooms})

    assert (await client.receive_json())["error"]["code"] == "invalid_format"
