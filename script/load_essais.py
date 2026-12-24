"""What `load_rich.py` makes besides entities: people, zones, lists and energy.

Called once the entities are there. Each step looks before it makes, so that a second
run adds nothing. The music of the demo's browsing player is silence written on the
spot; the thirty days of energy are imported as statistics.
"""

from collections.abc import Callable
from datetime import datetime, timedelta
from pathlib import Path
from typing import Any, Final, Protocol
import wave
from zoneinfo import ZoneInfo

from . import rich_energy, rich_essais
from .rich_house import Item

PAST_DAYS: Final = 31
MUSIC: Final = (
    "Radios/Radio des Carreaux",
    "Radios/Ondes du jardin",
    "Musique/Mosaïque",
    "Musique/Faïence",
)


class Api(Protocol):
    """What this module asks of the WebSocket API."""

    async def call(self, command: str, **data: Any) -> Any:
        """Send a command and return its result."""


def write_music(folder: Path) -> None:
    """Write one second of silence under each name, unless it is there."""
    for name in MUSIC:
        path = folder / f"{name}.wav"
        if path.exists():
            continue
        path.parent.mkdir(parents=True, exist_ok=True)
        with wave.open(str(path), "wb") as sound:
            sound.setnchannels(1)
            sound.setsampwidth(2)
            sound.setframerate(8000)
            sound.writeframes(bytes(16000))


async def make_people(api: Api) -> None:
    """Make the zones and the three people, each followed by their telephone."""
    zones = {zone["name"] for zone in await api.call("zone/list")}
    missing = rich_essais.ZONES.keys() - zones
    for name in sorted(missing):
        latitude, longitude, radius = rich_essais.ZONES[name]
        await api.call(
            "zone/create",
            name=name,
            latitude=latitude,
            longitude=longitude,
            radius=radius,
        )
    if missing:
        # The telephones were placed before these zones existed: place them again.
        await api.call(
            "call_service", domain="template", service="reload", service_data={}
        )
    listed = await api.call("person/list")
    people = {p["name"] for group in listed.values() for p in group}
    for name in rich_essais.PEOPLE:
        if name not in people:
            await api.call(
                "person/create",
                name=name,
                user_id=None,
                device_trackers=[rich_essais.tracker_of(name)],
            )


def chores(today: datetime) -> list[dict[str, Any]]:
    """Return the things to do: late, today, to come, without a date, and done."""
    day = today.date()
    return [
        {"item": "Rappeler le plombier", "due_date": str(day - timedelta(days=2))},
        {
            "item": "Purger les radiateurs",
            "due_date": str(day),
            "description": "La clé est dans le tiroir de l'entrée.",
        },
        {"item": "Tailler la haie", "due_date": str(day + timedelta(days=5))},
        {"item": "Changer le joint de la douche"},
        {"item": "Repeindre la porte du cellier", "description": "Vert sauge."},
    ]


def appointments(today: datetime) -> list[dict[str, str]]:
    """Return the appointments of the family, today and the days after."""
    start = today.replace(minute=0, second=0, microsecond=0)

    def timed(days: int, hour: int, hours: int, summary: str, where: str) -> Any:
        begin = start.replace(hour=hour) + timedelta(days=days)
        return {
            "summary": summary,
            "location": where,
            "start_date_time": begin.isoformat(),
            "end_date_time": (begin + timedelta(hours=hours)).isoformat(),
        }

    day = start.date()
    return [
        timed(0, 8, 1, "Déposer Sam à la piscine", "Piscine des Tuiles"),
        timed(0, 18, 2, "Dîner chez les voisins", "Au numéro d'à côté"),
        timed(1, 10, 1, "Dentiste d'Alix", "Cabinet du centre"),
        timed(3, 14, 3, "Anniversaire de Camille", "À la maison"),
        {
            "summary": "Ramassage du verre",
            "start_date": str(day + timedelta(days=2)),
            "end_date": str(day + timedelta(days=3)),
        },
    ]


async def fill_lists(api: Api, now: datetime) -> None:
    """Put things in the to-do list and the calendar, unless they hold some."""

    async def call(service: str, entity_id: str, data: dict[str, Any]) -> None:
        domain, _, name = service.partition(".")
        await api.call(
            "call_service",
            domain=domain,
            service=name,
            service_data=data,
            target={"entity_id": entity_id},
        )

    held = await api.call("todo/item/list", entity_id="todo.travaux")
    if not held["items"]:
        for chore in chores(now):
            await call("todo.add_item", "todo.travaux", chore)
        await call(
            "todo.update_item",
            "todo.travaux",
            {"item": "Changer le joint de la douche", "status": "completed"},
        )
    found = await api.call(
        "call_service",
        domain="calendar",
        service="get_events",
        service_data={"duration": {"days": 7}},
        target={"entity_id": "calendar.famille"},
        return_response=True,
    )
    if not found["response"]["calendar.famille"]["events"]:
        for event in appointments(now):
            await call("calendar.create_event", "calendar.famille", event)


async def make_energy(api: Api, entity: Callable[[str], str], now: datetime) -> None:
    """Tell the energy dashboard what to read, and give it its past, once."""
    await api.call("energy/save_prefs", **rich_energy.preferences(entity))
    past: list[tuple[str, str, str, tuple[float, ...], bool]] = [
        (entity(name), kind, unit, profile, True)
        for name, (profile, kind, unit) in rich_energy.METERS.items()
    ]
    past += [
        (entity(name), kind, unit, watts, False)
        for name, (_state, kind, unit, watts) in rich_energy.powers().items()
    ]
    held = await _held(api, [statistic for statistic, *_rest in past], now, "hour")
    recent = await _held(api, [statistic for statistic, *_rest in past], now, "5minute")
    units = {"energy": "energy", "power": "power", "gas": "volume", "water": "volume"}
    for statistic, kind, unit, profile, total in past:
        rows = held.get(statistic) or recent.get(statistic) or []
        first = (
            datetime.fromtimestamp(rows[0]["start"] / 1000, now.tzinfo) if rows else now
        )
        # A past that was imported already starts long before today.
        if now - first > timedelta(days=2):
            continue
        anchor = None
        if rows and total:
            anchor = (rows[0]["state"], rows[0]["sum"])
        await api.call(
            "recorder/import_statistics",
            metadata={
                "has_sum": total,
                "mean_type": 0 if total else 1,
                "name": None,
                "source": "recorder",
                "statistic_id": statistic,
                "unit_class": units.get(kind),
                "unit_of_measurement": unit,
            },
            stats=rich_energy.statistics(
                profile, first, PAST_DAYS, total=total, anchor=anchor
            ),
        )


async def _held(
    api: Api, statistics: list[str], now: datetime, period: str
) -> dict[str, list[dict[str, Any]]]:
    """Return what the recorder has of these, the oldest first."""
    return await api.call(
        "recorder/statistics_during_period",
        start_time=(now - timedelta(days=PAST_DAYS)).isoformat(),
        statistic_ids=statistics,
        period=period,
        types=["state", "sum", "mean"],
    )


async def make(
    api: Api,
    *,
    config: Path,
    items: tuple[Item, ...],
    waiting: set[str],
    problems: list[str],
) -> None:
    """Make all of it; what cannot be made is told, and does not stop the rest."""
    write_music(config / "media")
    ids = {item.name: item.entity_id for item in items}
    now = datetime.now(ZoneInfo((await api.call("get_config"))["time_zone"]))
    steps = [
        ("person", "the people", lambda: make_people(api)),
        ("todo", "the lists", lambda: fill_lists(api, now)),
        ("energy", "the energy", lambda: make_energy(api, ids.__getitem__, now)),
    ]
    for domain, what, step in steps:
        if domain in waiting:
            continue
        try:
            await step()
        except RuntimeError as err:
            problems.append(f"{what}: {err}")
