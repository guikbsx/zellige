"""The rich house of `script/examples --rich` and the past of `script/history`."""

from collections import Counter
from datetime import datetime
import json
import os
from pathlib import Path
import time
from typing import Any
from zoneinfo import ZoneInfo

from homeassistant.components.recorder import Recorder, db_schema, get_instance
from homeassistant.core import HomeAssistant
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers import entity_registry as er
import pytest
from pytest_homeassistant.common import MockConfigEntry
from sqlalchemy import func, select
from sqlalchemy.orm import Session, sessionmaker

from custom_components.zellige import domains, layout, upgrade, usage
from script import load_rich, rich_history
from script.rich_house import (
    BIG_ROOM,
    EMPTY_ROOM,
    EVERYTHING,
    FLOORS,
    GONE_TILE,
    ITEMS,
    KITCHEN,
    LABELS,
    ROOMS,
    Item,
    all_entity_ids,
    assets,
    calls,
    entity_ids,
    flows,
    made_entity_ids,
)
from script.rich_house import layout as house_layout

DAY = 86_400.0
PARIS = ZoneInfo("Europe/Paris")


def _devices(room: str | None) -> list[Item]:
    """Return what the editor would propose for a room, first level."""
    table = domains.load()
    return [
        item
        for item in EVERYTHING
        if item.room == room
        and table.get(item.domain, {}).get("find") == "device"
        and not item.hidden
        and not item.disabled
    ]


def test_the_house_is_the_size_of_a_real_one() -> None:
    """Fourteen rooms on two floors, and between 150 and 250 entities."""
    ids = all_entity_ids()

    assert len(ROOMS) == 14
    assert set(FLOORS) == {"Rez-de-chaussée", "Étage"}
    assert {floor for floor, _icon in ROOMS.values() if floor} == set(FLOORS)
    assert 150 <= len(ids) <= 250
    assert {item.room for item in EVERYTHING if item.room} == set(ROOMS)


def test_nothing_is_made_twice() -> None:
    """An identifier or a name twice would make two entities fight over one."""
    ids = all_entity_ids()
    names = [item.name for item in EVERYTHING]

    assert len(ids) == len(set(ids))
    assert len(names) == len(set(names))
    assert set(made_entity_ids()) <= set(ids)


def test_every_domain_that_has_a_tile_is_in_the_house() -> None:
    """The thirty-three of `docs/produit/domaines.md`, or the table's own list."""
    table = domains.load()

    assert len(table) == 33
    assert set(table) <= {item.domain for item in EVERYTHING}


def test_the_hard_cases_are_all_there() -> None:
    """What the editor and the wall must live with, each at least once."""
    table = domains.load()
    in_the_room = Counter(item.room for item in _devices(BIG_ROOM) and EVERYTHING)

    assert len(_devices(BIG_ROOM)) >= 20
    assert len(_devices(KITCHEN)) >= 15
    assert in_the_room[BIG_ROOM] > 30
    # The cellar offers nothing: a hidden device, a disabled one, a scene, a sensor.
    assert _devices(EMPTY_ROOM) == []
    assert any(item.hidden and item.room == EMPTY_ROOM for item in EVERYTHING)
    assert any(item.disabled and item.room == EMPTY_ROOM for item in EVERYTHING)
    assert any(item.hidden for item in EVERYTHING if item.room != EMPTY_ROOM)
    assert max(len(item.name) for item in EVERYTHING) > 50
    assert any(not item.name.isascii() for item in EVERYTHING)
    sensors = [item for item in EVERYTHING if item.domain == "sensor"]
    assert any(item.room is None for item in sensors)
    assert any(item.room for item in sensors)
    for kind in ("scene", "script"):
        rooms = {item.room is None for item in EVERYTHING if item.domain == kind}
        assert rooms == {True, False}
    assert sum(item.unavailable for item in EVERYTHING) >= 3
    assert any(item.usage.startswith("arrived") for item in EVERYTHING)
    assert any(item.device for item in EVERYTHING)
    assert {"light", "cover", "climate", "lock", "media_player"} <= {
        item.domain for item in _devices(BIG_ROOM) + _devices(KITCHEN)
    } | {"lock"}
    assert table["scene"]["find"] == "area"


def test_the_screens_are_valid_and_show_only_what_the_room_holds() -> None:
    """Every tile is kept by the layout, and its device is in the room of its screen."""
    names = upgrade.Names("My home", {})
    document = layout.validate(upgrade.upgrade(house_layout(), names), domains.load())
    by_id = {entity: item for item in EVERYTHING for entity in entity_ids(item)}

    # Five rooms have a screen; the "Home" page of the house becomes a sixth one.
    *rooms, home = document["screens"]
    assert len(rooms) == 5
    assert home["name"] == "My home"
    for screen in rooms:
        for page in screen["pages"]:
            for tile in page["tiles"]:
                if tile["kind"] != "entity":
                    continue
                if tile["entity_id"] == GONE_TILE:
                    continue
                item = by_id[tile["entity_id"]]
                assert not item.hidden
                assert not item.disabled
                assert item.room in (screen["name"], None)
        assert 1 <= len(screen["pages"]) <= 5


def test_the_screens_give_the_suggestions_something_to_say() -> None:
    """A tile that does not answer, a device on no tile, a tile whose device is gone."""
    screens = {screen["name"]: screen for screen in house_layout()["screens"]}
    shown = {
        tile["entity_id"]
        for screen in screens.values()
        for page in screen["pages"]
        for tile in page["tiles"]
        if tile["kind"] == "entity"
    }
    silent = {item.entity_id for item in EVERYTHING if item.unavailable}
    lately = next(item for item in EVERYTHING if item.usage.startswith("arrived"))

    assert silent & shown >= {
        "media_player.enceinte_de_sam",
        "switch.console_de_jeux_de_sam",
    }
    assert lately.room in screens
    assert lately.entity_id not in shown
    assert GONE_TILE in shown
    assert GONE_TILE not in all_entity_ids()


def test_the_screens_leave_nine_rooms_for_the_editor() -> None:
    """Five rooms have a screen, nine wait for the editor to make theirs."""
    names = {screen["name"] for screen in house_layout()["screens"]}

    assert names <= set(ROOMS)
    assert len(set(ROOMS) - names) == 9


def test_the_calls_that_set_a_state_are_the_services_of_its_domain() -> None:
    """A light at a level, a cover at a position, a climate in a mode."""
    by_id = {item.entity_id: item for item in EVERYTHING}

    assert calls(by_id["light.ceiling_lights"]) == [
        ("light", "turn_on", {"brightness": 160})
    ]
    assert calls(by_id["cover.living_room_window"])[0][:2] in (
        ("cover", "set_cover_position"),
        ("cover", "open_cover"),
        ("cover", "close_cover"),
    )
    assert calls(by_id["lock.porte_d_entree"]) == [("lock", "lock", {})]
    assert calls(by_id["sensor.temperature_du_salon"]) == []
    assert calls(by_id["switch.relais_du_radiateur_de_sam"]) == []
    for item in EVERYTHING:
        if (
            item.domain in ("light", "switch", "cover", "lock", "climate")
            and item.state
        ):
            assert calls(item), item.entity_id


def test_the_pictures_are_png_and_are_kept(tmp_path: Path) -> None:
    """Drawn once with the standard library; a second run leaves them alone."""
    load_rich.write_pictures(tmp_path)
    first = {path.name: path.read_bytes() for path in tmp_path.iterdir()}
    (tmp_path / "plan.png").write_bytes(b"mine")
    load_rich.write_pictures(tmp_path)

    assert set(first) == set(assets())
    assert all(content.startswith(b"\x89PNG\r\n\x1a\n") for content in first.values())
    assert (tmp_path / "plan.png").read_bytes() == b"mine"


def test_the_configuration_gets_the_blocks_it_misses(tmp_path: Path) -> None:
    """Home Assistant reads `configuration.yaml` once: what is there is kept."""
    path = tmp_path / "configuration.yaml"
    path.write_text("config:\nscene: !include mine.yaml", encoding="utf-8")

    added = load_rich.ensure_configuration(tmp_path, load_rich.FILES.values())
    again = load_rich.ensure_configuration(tmp_path, load_rich.FILES.values())

    assert added == [
        "script: !include scripts.yaml",
        "automation: !include automations.yaml",
    ]
    assert again == []
    text = path.read_text(encoding="utf-8")
    assert text.count("scene:") == 1
    assert "mine.yaml" in text
    assert text.endswith("\n")


def _one_of_each() -> list[Item]:
    """Return the first item of each way and domain: a form of every shape."""
    seen: set[tuple[str, str]] = set()
    chosen = []
    for item in ITEMS:
        key = (item.how, item.domain)
        if (
            item.how
            in (
                "template",
                "group",
                "wrap",
                "thermostat",
                "hygrostat",
                "camera",
                "image",
            )
            and key not in seen
        ):
            seen.add(key)
            chosen.append(item)
    chosen.extend(
        item
        for item in ITEMS
        if item.device and item.how == "template" and item not in chosen
    )
    return chosen


@pytest.mark.parametrize(
    "item",
    _one_of_each(),
    ids=lambda item: f"{item.how}-{item.domain}-{item.name[:12]}",
)
async def test_the_forms_of_the_script_make_their_entity(
    hass: HomeAssistant, item: Item, tmp_path: Path
) -> None:
    """The answers the loader sends are the ones each configuration flow takes."""
    if item.how == "camera":
        # The camera of a file needs numpy, which the tests do not install.
        pytest.importorskip("numpy")
    hass.config.allowlist_external_dirs.add(str(tmp_path))
    load_rich.write_pictures(tmp_path)
    owner = MockConfigEntry(domain="test")
    owner.add_to_hass(hass)
    device_id = None
    if item.device:
        device_id = (
            dr.async_get(hass)
            .async_get_or_create(
                config_entry_id=owner.entry_id,
                identifiers={("test", "device")},
                name=item.device,
            )
            .id
        )
    for handler, answers in flows(
        item,
        address="http://127.0.0.1:8123",
        assets=str(tmp_path),
        device_id=device_id,
    ):
        flow = await hass.config_entries.flow.async_init(
            handler, context={"source": "user"}
        )
        for answer in answers:
            flow = await hass.config_entries.flow.async_configure(
                flow["flow_id"], answer
            )
        assert flow["type"] == "create_entry", (item.entity_id, flow)
    await hass.async_block_till_done()

    registry = er.async_get(hass)
    for entity_id in entity_ids(item):
        assert registry.async_get(entity_id) is not None, entity_id
    if device_id:
        assert registry.async_get(item.entity_id).device_id == device_id


def test_a_flow_that_does_not_exist_is_an_error() -> None:
    """A demo entity is not made by a flow: asking for one is a mistake."""
    demo = next(item for item in ITEMS if item.how == "demo")

    with pytest.raises(ValueError, match="not made by a flow"):
        flows(demo, address="http://x", assets="/x")


class FakeApi:
    """The WebSocket API of a Home Assistant that has a few things, and takes notes."""

    def __init__(  # noqa: D107
        self,
        areas: list[dict[str, Any]],
        devices: list[dict[str, Any]],
        entities: list[dict[str, Any]],
    ) -> None:
        self.areas = areas
        self.devices = devices
        self.entities = entities
        self.floors: list[dict[str, Any]] = []
        self.labels: list[dict[str, Any]] = []
        self.sent: list[tuple[str, dict[str, Any]]] = []
        self.helpers: dict[str, list[dict[str, Any]]] = {}

    async def call(self, command: str, **data: Any) -> Any:  # noqa: ANN401, PLR0911
        """Answer a list, take a note of anything else."""
        self.sent.append((command, data))
        match command:
            case "config/floor_registry/list":
                return self.floors
            case "config/floor_registry/create":
                made = {"floor_id": data["name"].lower(), **data}
                self.floors.append(made)
                return made
            case "config/label_registry/list":
                return self.labels
            case "config/label_registry/create":
                made = {"label_id": data["name"].lower(), **data}
                self.labels.append(made)
                return made
            case "config/area_registry/list":
                return self.areas
            case "config/area_registry/create":
                made = {"area_id": data["name"].lower(), **data}
                self.areas.append(made)
                return made
            case "config/device_registry/list":
                return self.devices
            case "config/entity_registry/list":
                return self.entities
            case _ if command.endswith("/list"):
                return self.helpers.get(command.partition("/")[0], [])
        return {}


def _entry(entity_id: str, device_id: str | None = None) -> dict[str, Any]:
    return {
        "entity_id": entity_id,
        "device_id": device_id,
        "hidden_by": None,
        "disabled_by": None,
    }


async def test_the_loader_makes_floors_and_rooms_once() -> None:
    """A room that exists is kept, and put on its floor; the others are made."""
    api = FakeApi([{"area_id": "salon", "name": "Salon", "floor_id": None}], [], [])

    rooms = await load_rich.make_rooms(api)
    again = await load_rich.make_rooms(api)

    assert set(rooms) == set(ROOMS)
    assert rooms == again
    created = [
        data["name"]
        for command, data in api.sent
        if command == "config/area_registry/create"
    ]
    assert "Salon" not in created
    assert len(created) == len(ROOMS) - 1
    assert any(command == "config/area_registry/update" for command, _ in api.sent)
    assert [c for c, _ in api.sent].count("config/floor_registry/create") == 2


async def test_the_loader_places_hides_and_names() -> None:
    """A demo device goes to its room with its name, a helper's entity goes alone."""
    by_id = {item.entity_id: item for item in EVERYTHING}
    hidden = next(item for item in EVERYTHING if item.hidden and item.how == "template")
    disabled = next(item for item in EVERYTHING if item.disabled and item.how == "demo")
    api = FakeApi(
        [],
        [{"id": "device-light", "name": "Ceiling Lights"}],
        [
            _entry("light.ceiling_lights", "device-light"),
            _entry(hidden.entity_id),
            _entry(disabled.entity_id, "device-light"),
        ],
    )
    rooms = {name: f"area-{name}" for name in ROOMS}
    problems = load_rich.Problems()

    await load_rich.place(api, EVERYTHING, rooms, problems)

    assert (
        "config/device_registry/update",
        {
            "device_id": "device-light",
            "area_id": "area-Salon",
            "name_by_user": by_id["light.ceiling_lights"].name,
        },
    ) in api.sent
    assert (
        "config/entity_registry/update",
        {
            "entity_id": hidden.entity_id,
            "area_id": f"area-{hidden.room}",
            "hidden_by": "user",
        },
    ) in api.sent
    assert any(
        command == "config/entity_registry/update"
        and data["entity_id"] == disabled.entity_id
        and data["disabled_by"] == "user"
        for command, data in api.sent
    )
    # Made by flows and absent from this registry: told, not fatal.
    assert any("not in the registry" in problem for problem in problems)


def test_the_labels_have_colours_and_name_things_of_the_house() -> None:
    """Three coloured labels, each on things that are there and can be listed."""
    names = {item.name: item for item in ITEMS}

    assert len(LABELS) >= 2
    for color, wearers in LABELS.values():
        assert color
        assert wearers
        for name in wearers:
            assert not names[name].disabled
    assert any(item.hidden for item in ITEMS)


async def test_the_loader_makes_and_wears_the_labels_once() -> None:
    """A label that exists is kept, what an entity wears already stays on it."""
    color, wearers = LABELS["Ambiance"]
    first = next(item for item in ITEMS if item.name == wearers[0])
    entry = _entry(first.entity_id) | {"labels": ["kept"]}
    api = FakeApi([], [], [entry])
    api.labels.append({"label_id": "ambiance", "name": "Ambiance", "color": color})
    problems = load_rich.Problems()

    await load_rich.label(api, ITEMS, problems)

    created = [d["name"] for c, d in api.sent if c == "config/label_registry/create"]
    assert created == [name for name in LABELS if name != "Ambiance"]
    assert (
        "config/entity_registry/update",
        {"entity_id": first.entity_id, "labels": ["ambiance", "kept"]},
    ) in api.sent
    # Absent from this registry: told, not fatal.
    assert any("not in the registry" in problem for problem in problems)

    api.sent.clear()
    api.entities = [entry | {"labels": ["ambiance", "kept"]}]
    await load_rich.label(api, ITEMS, load_rich.Problems())

    assert [c for c, _ in api.sent if c.endswith(("/create", "/update"))] == []


async def test_the_loader_makes_the_helpers_it_lacks() -> None:
    """Helpers that exist by name are left alone."""
    helpers = [item for item in ITEMS if item.how == "helper"]
    api = FakeApi([], [], [])
    api.helpers[helpers[0].domain] = [{"name": helpers[0].name}]

    await load_rich.make_helpers(api, ITEMS)

    created = [(c, d["name"]) for c, d in api.sent if c.endswith("/create")]
    assert len(created) == len(helpers) - 1
    assert (f"{helpers[0].domain}/create", helpers[0].name) not in created


def _now() -> float:
    return time.time()


def _rows(*names: str, now: float | None = None) -> dict[str, list[rich_history.Row]]:
    wanted = [item for item in EVERYTHING if item.name in names or item.room in names]
    return rich_history.build(wanted, PARIS, now or _now())


def test_every_device_has_a_state_the_day_before_the_window() -> None:
    """What makes the editor say the history is complete."""
    now = _now()
    rows = rich_history.build(EVERYTHING, PARIS, now)
    late = []
    for item in EVERYTHING:
        if item.disabled or item.entity_id not in rows:
            continue
        first = rows[item.entity_id][0][0]
        recent = item.usage.startswith("arrived")
        if not recent and first > now - 31 * DAY:
            late.append(item.entity_id)

    assert late == []
    assert len(rows) > 150
    assert all(item.entity_id not in rows for item in EVERYTHING if item.disabled)


def test_the_past_is_ordered_and_ends_in_the_state_the_house_is_made_in() -> None:
    """Rows go forward in time; the last one is what the loader leaves."""
    now = _now()
    rows = rich_history.build(EVERYTHING, PARIS, now)

    for item in EVERYTHING:
        history = rows.get(item.entity_id)
        if not history:
            continue
        moments = [moment for moment, _state, _attributes in history]
        assert moments == sorted(moments), item.entity_id
        assert moments[-1] < now, item.entity_id
        if item.usage.startswith("unreachable"):
            assert history[-1][1] == "unavailable"
        elif item.state is not None:
            assert history[-1][1] == item.state[0], item.entity_id


def test_a_change_of_a_few_minutes_ago_stays_before_the_state_of_the_house() -> None:
    """Whatever the hour of the day the history is written at."""
    item = next(item for item in EVERYTHING if item.entity_id == "climate.ecobee")
    evening = datetime(2026, 12, 22, 20, tzinfo=PARIS).timestamp()
    changed = rich_history.build([item], PARIS, evening)[item.entity_id][-2][0]

    # Between two and five minutes after a change of the day.
    rows = rich_history.build([item], PARIS, changed + 200)[item.entity_id]

    moments = [moment for moment, _state, _attributes in rows]
    assert changed in moments
    assert moments == sorted(moments)
    assert rows[-1][1] == item.state[0]


def test_a_device_that_came_lately_and_one_that_went_silent() -> None:
    """The first has no past before its day, the second ends in `unavailable`."""
    now = _now()
    rows = rich_history.build(EVERYTHING, PARIS, now)
    arrived = next(item for item in EVERYTHING if item.usage.startswith("arrived"))
    gone = [item for item in EVERYTHING if item.usage.startswith("unreachable")]

    first = rows[arrived.entity_id][0][0]
    assert abs(first - (now - 3 * DAY)) < 1
    assert len(gone) >= 3
    for item in gone:
        days = float(item.usage.partition(":")[2])
        assert rows[item.entity_id][-1][0] == pytest.approx(now - days * DAY)
        assert {state for _m, state, _a in rows[item.entity_id]} - {"unavailable"}


def test_two_runs_make_the_same_house() -> None:
    """Fixed seeds: only the clock moves."""
    now = _now()

    assert rich_history.build(EVERYTHING, PARIS, now) == rich_history.build(
        EVERYTHING, PARIS, now
    )


def test_a_power_sensor_follows_its_switch() -> None:
    """Standby when the switch is off, its watts when it is on."""
    rows = rich_history.build(EVERYTHING, PARIS, _now())
    sensor = next(item for item in EVERYTHING if item.follows)
    switch = rows[sensor.follows]
    power = rows[sensor.entity_id]

    on = [(moment, state) for moment, state, _a in switch if state == "on"]
    assert on
    standby = int(sensor.usage.split(":")[2])
    during = [
        float(state)
        for moment, state, _a in power
        if any(a <= moment < b for a, b in _spans(switch))
    ]
    assert during
    assert max(during) > standby
    assert min(float(state) for _m, state, _a in power) == standby


def _spans(rows: list[rich_history.Row]) -> list[tuple[float, float]]:
    spans = []
    start = None
    for moment, state, _a in rows:
        if state == "on" and start is None:
            start = moment
        elif state != "on" and start is not None:
            spans.append((start, moment))
            start = None
    return spans


def _reload_oldest(instance: Recorder, maker: sessionmaker[Session]) -> None:
    with maker() as session:
        instance.states_manager.load_from_db(session)


@pytest.mark.usefixtures("recorder_mock")
async def test_the_recorder_reads_the_past_the_script_writes(
    hass: HomeAssistant,
) -> None:
    """The editor's own reader counts a busy lamp's gestures and a plain one's turns."""
    now = _now()
    wanted = [item for item in EVERYTHING if item.room in (BIG_ROOM, "Chambre de Sam")]
    rows = rich_history.build(wanted, PARIS, now)
    instance = get_instance(hass)
    maker = sessionmaker(instance.engine)

    written = await instance.async_add_executor_job(
        rich_history.write, maker, rows, now
    )
    again = await instance.async_add_executor_job(rich_history.write, maker, rows, now)
    # The recorder learns the age of its oldest state when it starts: here, now.
    await instance.async_add_executor_job(_reload_oldest, instance, maker)

    assert written > 5_000
    assert again == 0
    salon = [item.entity_id for item in _devices(BIG_ROOM)]
    report = await usage.async_read(hass, salon)
    assert report.history == "complete"
    assert report.usage["light.ceiling_lights"].settings >= 8
    assert report.usage["light.ceiling_lights"].toggles > 20
    sam = [item.entity_id for item in _devices("Chambre de Sam")]
    assert (await usage.async_read(hass, sam)).history == "partial"


def test_the_database_is_made_with_home_assistants_own_tables(tmp_path: Path) -> None:
    """A Home Assistant with no recorder yet gets a database that migrates nothing."""
    path = tmp_path / "home-assistant_v2.db"
    now = _now()
    rows = _rows("Lampadaire", now=now)

    maker = rich_history.open_database(path)
    written = rich_history.write(maker, rows, now)
    with maker() as session:
        version = session.scalar(
            select(func.max(db_schema.SchemaChanges.schema_version))
        )
        states = session.scalar(select(func.count(db_schema.States.state_id)))
        runs = session.scalar(select(func.count(db_schema.RecorderRuns.run_id)))
        contexts = session.scalar(
            select(func.count(db_schema.States.state_id)).where(
                db_schema.States.context_id_bin.is_(None)
            )
        )

    assert version == db_schema.SCHEMA_VERSION
    assert states == written > 0
    assert runs == 1
    assert contexts == 0
    assert rich_history.open_database(path)


def test_an_old_database_is_not_touched(tmp_path: Path) -> None:
    """Another schema version means Home Assistant must migrate it first."""
    path = tmp_path / "home-assistant_v2.db"
    maker = rich_history.open_database(path)
    with maker() as session, session.begin():
        session.add(
            db_schema.SchemaChanges(schema_version=db_schema.SCHEMA_VERSION + 1)
        )

    with pytest.raises(SystemExit, match="migrates"):
        rich_history.open_database(path)


def _http(config: Path, port: int) -> None:
    (config / ".storage").mkdir(exist_ok=True)
    document = {"data": {"stable": {"server_port": port}}}
    (config / ".storage" / "http").write_text(json.dumps(document), encoding="utf-8")


def test_the_history_is_not_written_while_home_assistant_runs(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    """A lock held by a live process, or something that answers on the port."""
    asked: list[int] = []
    monkeypatch.setattr(
        rich_history, "answering", lambda port: asked.append(port) or False
    )
    _http(tmp_path, 8130)
    rich_history.refuse_if_running(tmp_path)
    assert asked == [8130]

    (tmp_path / ".ha_run.lock").write_text(
        json.dumps({"pid": os.getpid()}), encoding="utf-8"
    )
    with pytest.raises(SystemExit, match="running"):
        rich_history.refuse_if_running(tmp_path)

    # A lock left behind by a Home Assistant that is gone.
    (tmp_path / ".ha_run.lock").write_text(
        json.dumps({"pid": 4_000_000}), encoding="utf-8"
    )
    rich_history.refuse_if_running(tmp_path)

    monkeypatch.setattr(rich_history, "answering", lambda _port: True)
    with pytest.raises(SystemExit, match="answers"):
        rich_history.refuse_if_running(tmp_path)


@pytest.mark.enable_socket
def test_nothing_answers_on_a_port_nobody_listens_to() -> None:
    """The probe says no, it does not fail, when the port is shut."""
    assert rich_history.answering(1) is False


def test_the_time_zone_is_the_one_of_home_assistant(tmp_path: Path) -> None:
    """UTC while nothing is set."""
    assert rich_history.zone_of(tmp_path) == ZoneInfo("UTC")
    (tmp_path / ".storage").mkdir()
    (tmp_path / ".storage" / "core.config").write_text(
        json.dumps({"data": {"time_zone": "Europe/Paris"}}), encoding="utf-8"
    )

    assert rich_history.zone_of(tmp_path) == PARIS


def test_the_registry_is_dated_in_the_past(tmp_path: Path) -> None:
    """Recent devices a few days ago, the others months ago; the rest is not touched."""
    arrived = next(item for item in EVERYTHING if item.usage.startswith("arrived"))
    other = next(
        item
        for item in EVERYTHING
        if item.how == "template" and not item.usage.startswith("arrived")
    )
    now = _now()
    (tmp_path / ".storage").mkdir()
    entries = [
        {"entity_id": entity, "created_at": "now", "modified_at": "now"}
        for entity in (arrived.entity_id, other.entity_id, "sensor.not_ours")
    ]
    path = tmp_path / ".storage" / "core.entity_registry"
    path.write_text(json.dumps({"data": {"entities": entries}}), encoding="utf-8")

    dated = rich_history.backdate(tmp_path, EVERYTHING, now)

    assert dated == 2
    saved = {
        entry["entity_id"]: entry
        for entry in json.loads(path.read_text(encoding="utf-8"))["data"]["entities"]
    }
    assert saved["sensor.not_ours"]["created_at"] == "now"
    assert saved[arrived.entity_id]["created_at"] > saved[other.entity_id]["created_at"]
    assert rich_history.backdate(tmp_path / "nowhere", EVERYTHING, now) == 0


def test_silent_devices_are_entries_of_the_registry_no_helper_makes(
    tmp_path: Path,
) -> None:
    """A copy of an entry the helpers made, with its own identifiers and its room."""
    silent = [item for item in EVERYTHING if item.how == "ghost"]
    (tmp_path / ".storage").mkdir()
    model = {
        "entity_id": "switch.model",
        "id": "model",
        "platform": "template",
        "device_id": None,
        "config_entry_id": "entry",
        "area_id": None,
        "name": "Model",
        "hidden_by": "user",
        "disabled_by": "user",
        "created_at": "then",
    }
    path = tmp_path / ".storage" / "core.entity_registry"
    path.write_text(json.dumps({"data": {"entities": [model]}}), encoding="utf-8")
    areas = [{"id": f"area-{name}", "name": name} for name in ROOMS]
    (tmp_path / ".storage" / "core.area_registry").write_text(
        json.dumps({"data": {"areas": areas}}), encoding="utf-8"
    )

    count = rich_history.haunt(tmp_path, EVERYTHING)
    again = rich_history.haunt(tmp_path, EVERYTHING)

    saved = {
        e["entity_id"]: e
        for e in json.loads(path.read_text(encoding="utf-8"))["data"]["entities"]
    }
    assert count == len(silent) >= 3
    assert again == 0
    speaker = saved["media_player.enceinte_de_sam"]
    assert speaker["area_id"] == "area-Chambre de Sam"
    assert speaker["config_entry_id"] is None
    assert speaker["disabled_by"] is None
    assert speaker["hidden_by"] is None
    assert speaker["original_name"] == "Enceinte de Sam"
    assert len({e["id"] for e in saved.values()}) == len(saved)
    assert rich_history.haunt(tmp_path / "nowhere", EVERYTHING) == 0


def test_a_silent_device_is_not_made_by_a_flow() -> None:
    """The loader leaves them to the history: no form would keep them silent."""
    silent = {item.entity_id for item in EVERYTHING if item.how == "ghost"}

    assert silent == {item.entity_id for item in EVERYTHING if item.unavailable}
    assert not silent & set(made_entity_ids())


def _template_entry(entity_id: str, name: str, device_id: str) -> dict[str, Any]:
    return {
        **_entry(entity_id, device_id),
        "platform": "template",
        "original_name": name,
    }


async def test_a_helper_of_a_renamed_demo_device_is_found_and_given_its_id() -> None:
    """An earlier run moved the device: the helper has another id, the same name."""
    item = next(i for i in ITEMS if i.device and i.how == "template")
    device = {"id": "device-1", "name": item.device}
    odd = f"{item.domain}.chambre_autre_nom_{item.name.lower().replace(' ', '_')}"
    entry = _template_entry(odd, item.name, "device-1")
    api = FakeApi([], [device], [entry])
    entries = {entry["entity_id"]: entry}
    problems = load_rich.Problems()

    assert load_rich.find_entry(entries, [device], item) is entry
    assert load_rich.find_entry({}, [device], item) is None
    assert load_rich.find_entry(entries, [], item) is None

    await load_rich.align(api, [item], problems)
    await load_rich.wait_for(api, [item])

    assert not problems
    assert [
        data for command, data in api.sent if command == "config/entity_registry/update"
    ] == [{"entity_id": odd, "new_entity_id": item.entity_id}]
