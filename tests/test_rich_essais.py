"""What the rich house adds to try every screen: YAML entities, energy and people."""

from datetime import datetime
import json
from pathlib import Path
from typing import Any
from zoneinfo import ZoneInfo

from freezegun.api import FrozenDateTimeFactory
from homeassistant.components.energy.data import (
    DEVICE_CONSUMPTION_SCHEMA,
    ENERGY_SOURCE_SCHEMA,
)
from homeassistant.core import HomeAssistant
from homeassistant.helpers.template import Template
from homeassistant.setup import async_setup_component
import pytest

from script import load_essais, load_rich, rich_energy, rich_essais
from script.rich_house import EVERYTHING, ITEMS

PARIS = ZoneInfo("Europe/Paris")
NOW = datetime(2026, 12, 24, 13, 30, tzinfo=PARIS)
YAML = [item for item in ITEMS if item.how == "yaml"]


# The templates that read the clock keep a timer running.
@pytest.mark.parametrize("expected_lingering_timers", [True])
async def test_every_yaml_entity_is_made(hass: HomeAssistant, tmp_path: Path) -> None:
    """Home Assistant takes every block of the file the loader writes."""
    load_rich.write_templates(tmp_path, ITEMS)
    blocks = json.loads((tmp_path / load_rich.TEMPLATES_FILE).read_text("utf-8"))

    assert await async_setup_component(hass, "template", {"template": blocks})
    await hass.async_block_till_done()
    await hass.async_start()
    await hass.async_block_till_done()

    assert [i.entity_id for i in YAML if not hass.states.get(i.entity_id)] == []


@pytest.mark.parametrize("name", list(rich_energy.METERS))
async def test_a_meter_reads_the_same_in_the_template_and_the_past(
    hass: HomeAssistant, freezer: FrozenDateTimeFactory, name: str
) -> None:
    """What the statistics end on is where the live sensor starts."""
    await hass.config.async_set_time_zone("Europe/Paris")
    freezer.move_to(NOW)
    profile = rich_energy.METERS[name][0]

    shown = Template(rich_energy.meter_template(profile), hass).async_render()

    assert float(shown) == pytest.approx(rich_energy.meter_value(profile, NOW))


def test_the_past_of_a_meter_only_goes_up_to_zero() -> None:
    """The sum ends at zero, where the recorder starts a new entity."""
    profile = rich_energy.METERS["Compteur solaire"][0]

    rows = rich_energy.statistics(profile, NOW, 3, total=True)

    sums = [row["sum"] for row in rows]
    assert len(rows) == 72
    assert sums == sorted(sums)
    assert sums[-1] == 0


@pytest.mark.parametrize("situation", list(rich_energy.SITUATIONS))
async def test_the_powers_add_up_in_every_situation(
    hass: HomeAssistant, freezer: FrozenDateTimeFactory, situation: str
) -> None:
    """The house takes what the sun, the battery and the grid give."""
    await hass.config.async_set_time_zone("Europe/Paris")
    freezer.move_to(NOW)
    hass.states.async_set(rich_energy.SITUATION, situation)
    watts = {
        name: float(Template(state, hass).async_render())
        for name, (state, _k, _u, _p) in rich_energy.powers().items()
    }

    assert watts["Puissance de la maison"] == pytest.approx(
        watts["Puissance solaire"]
        + watts["Puissance de la batterie"]
        + watts["Puissance du réseau"],
        abs=1,
    )
    level = Template(rich_energy.level_template(), hass).async_render()
    assert 0 <= float(level) <= 100


def test_the_energy_dashboard_is_told_of_sensors_of_the_house() -> None:
    """Home Assistant takes the preferences, and every id is one of the house."""
    ids = {item.name: item.entity_id for item in ITEMS}

    prefs = rich_energy.preferences(ids.__getitem__)

    ENERGY_SOURCE_SCHEMA(prefs["energy_sources"])
    for device in prefs["device_consumption"]:
        DEVICE_CONSUMPTION_SCHEMA(device)


def test_the_trials_are_in_their_room_and_on_their_screen() -> None:
    """Each switch of Essais drives a sensor, each script of it can be tapped."""
    by_name = {item.name: item for item in EVERYTHING}

    for switch, sensor, room, _kind in rich_essais.TRIGGERS:
        assert by_name[switch].room == rich_essais.ROOM
        assert by_name[sensor].room == room
        assert by_name[switch].entity_id in by_name[sensor].options["config"]["state"]
    assert by_name["Tout remettre au calme"].domain == "script"


def test_the_past_of_a_meter_leads_to_what_the_recorder_has() -> None:
    """An entity made days ago has a sum of its own: the past joins it."""
    profile = rich_energy.METERS["Compteur solaire"][0]
    reading = rich_energy.meter_value(profile, NOW.replace(minute=0))

    rows = rich_energy.statistics(profile, NOW, 2, total=True, anchor=(reading, 40.0))

    assert rows[-1]["state"] == pytest.approx(reading)
    assert rows[-1]["sum"] == pytest.approx(40.0)


class FakeApi:
    """A Home Assistant that has some zones, people and lists, and takes notes."""

    def __init__(self, *, filled: bool) -> None:  # noqa: D107
        self.filled = filled
        self.sent: list[tuple[str, dict[str, Any]]] = []

    async def call(self, command: str, **data: Any) -> Any:  # noqa: ANN401, PLR0911
        """Answer what is there, take a note of the rest."""
        self.sent.append((command, data))
        filled = self.filled
        match command:
            case "zone/list":
                return [{"name": name} for name in rich_essais.ZONES] if filled else []
            case "person/list":
                names = rich_essais.PEOPLE if filled else ()
                return {"storage": [{"name": name} for name in names], "config": []}
            case "get_config":
                return {"time_zone": "Europe/Paris"}
            case "todo/item/list":
                return {"items": [{}] if filled else []}
            case "call_service" if data["service"] == "get_events":
                events = [{}] if filled else []
                return {"response": {"calendar.famille": {"events": events}}}
            case "recorder/statistics_during_period":
                # A past imported long ago.
                return {key: [{"start": 0}] for key in data["statistic_ids"] if filled}
        return {}


@pytest.mark.parametrize("filled", [False, True])
async def test_the_loader_makes_people_lists_and_energy_once(
    tmp_path: Path, *, filled: bool
) -> None:
    """What is there already is left alone."""
    api = FakeApi(filled=filled)
    problems: list[str] = []

    await load_essais.make(
        api,
        config=tmp_path,
        items=ITEMS,
        waiting=set(),
        problems=problems,
    )

    commands = [command for command, _data in api.sent]
    made = [c for c in commands if c.endswith(("/create", "import_statistics"))]
    assert problems == []
    assert "energy/save_prefs" in commands
    assert bool(made) is not filled
    assert len(list((tmp_path / "media").rglob("*.wav"))) == len(load_essais.MUSIC)


async def test_the_loader_waits_for_what_is_not_loaded(tmp_path: Path) -> None:
    """A domain that needs a restart is not asked for."""
    api = FakeApi(filled=False)

    await load_essais.make(
        api,
        config=tmp_path,
        items=ITEMS,
        waiting={"person", "todo", "energy"},
        problems=[],
    )

    assert [command for command, _data in api.sent] == ["get_config"]
