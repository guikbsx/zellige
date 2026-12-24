"""Make the house of `rich_house.py` in the Home Assistant of `script/develop`.

Called by `script/examples --rich`, once the accounts and Zellige are there. It makes
the floors, rooms, labels, helpers and devices through the same doors the interface of
Home Assistant uses (the configuration flows and the WebSocket API), puts everything in
its room and gives each entity the state its past ends in. Running it again makes
nothing twice. Once Home Assistant has the packages of its own components,
nothing here goes to the Internet: the pictures are drawn on the spot.
"""

import asyncio
from collections.abc import Iterable
import json
from pathlib import Path
import struct
from typing import Any, Protocol
import zlib

import aiohttp

from . import load_essais, rich_essais, rich_house
from .rich_house import Item

# Seconds the entities of a new entry have to appear in the registry.
ARRIVAL: float = 30.0
COLORS = (
    (74, 111, 165),
    (106, 153, 78),
    (188, 108, 37),
    (123, 109, 141),
    (42, 157, 143),
)


TEMPLATES_FILE = "zellige_dev_templates.yaml"
# What the house needs that the configuration of a new Home Assistant of
# `script/develop` does not load.
FILES = {
    "scene": "scene: !include scenes.yaml",
    "script": "script: !include scripts.yaml",
    "automation": "automation: !include automations.yaml",
    "template": f"template: !include {TEMPLATES_FILE}",
    "person": "person:",
    "counter": "counter:",
    "energy": "energy:",
    "history": "history:",
    "media_source": "media_source:",
}
# Those whose lines Home Assistant reads again without a restart.
RELOADABLE = {"template"}


def ensure_configuration(config: Path, lines: Iterable[str]) -> list[str]:
    """Add to `configuration.yaml` the blocks that are not there; return their keys.

    A block is told by its first line, its key. Home Assistant reads the file once, at
    its start: what this adds is there after the next restart.
    """
    path = config / "configuration.yaml"
    text = path.read_text(encoding="utf-8") if path.exists() else ""
    keys = {line.partition(":")[0] for line in text.splitlines() if line[:1].isalpha()}
    added = [
        block.splitlines()[0] for block in lines if block.partition(":")[0] not in keys
    ]
    missing = [block for block in lines if block.splitlines()[0] in added]
    if missing:
        separator = "" if text.endswith("\n") or not text else "\n"
        path.write_text(text + separator + "\n".join(missing) + "\n", encoding="utf-8")
    return added


class Api(Protocol):
    """What the loader asks of the WebSocket API: one command, one answer."""

    async def call(self, command: str, **data: Any) -> Any:
        """Send a command and return its result."""


class Problems(list[str]):
    """What did not go as planned: told at the end, never fatal."""


def _png(width: int, height: int, color: tuple[int, int, int]) -> bytes:
    """Return a PNG of one color that is lighter toward the bottom, with the stdlib."""

    def chunk(kind: bytes, data: bytes) -> bytes:
        body = kind + data
        return struct.pack(">I", len(data)) + body + struct.pack(">I", zlib.crc32(body))

    rows = b""
    for y in range(height):
        shade = y * 60 // height
        rows += b"\x00" + bytes(min(255, c + shade) for c in color) * width
    header = struct.pack(">IIBBBBB", width, height, 8, 2, 0, 0, 0)
    return (
        b"\x89PNG\r\n\x1a\n"
        + chunk(b"IHDR", header)
        + chunk(b"IDAT", zlib.compress(rows))
        + chunk(b"IEND", b"")
    )


def write_pictures(folder: Path) -> None:
    """Draw the pictures the cameras and the images show, unless they are there."""
    folder.mkdir(parents=True, exist_ok=True)
    for index, name in enumerate(rich_house.assets()):
        path = folder / name
        if not path.exists():
            path.write_bytes(_png(480, 270, COLORS[index % len(COLORS)]))


async def _snapshot(api: Api) -> tuple[dict[str, dict[str, Any]], list[dict[str, Any]]]:
    entries = {
        entry["entity_id"]: entry
        for entry in await api.call("config/entity_registry/list")
    }
    return entries, await api.call("config/device_registry/list")


def find_entry(
    entries: dict[str, dict[str, Any]], devices: list[dict[str, Any]], item: Item
) -> dict[str, Any] | None:
    """Return the entry of an item made by a flow, whatever id it was given.

    A helper made next to a demo device takes the name of the device and of its room in
    its id: if an earlier run renamed or moved the device, the id is not the one the
    table expects, but the helper is the template entity of that device with that name.
    """
    if item.entity_id in entries:
        return entries[item.entity_id]
    device = next((d for d in devices if d["name"] == item.device), None)
    if device is None:
        return None
    return next(
        (
            entry
            for entry in entries.values()
            if entry["platform"] == "template"
            and entry["device_id"] == device["id"]
            and entry["original_name"] == item.name
        ),
        None,
    )


async def make_rooms(api: Api) -> dict[str, str]:
    """Make the floors and the rooms, or find them; return the room ids by name."""
    floors = {
        floor["name"]: floor["floor_id"]
        for floor in await api.call("config/floor_registry/list")
    }
    for name, level in rich_house.FLOORS.items():
        if name not in floors:
            made = await api.call(
                "config/floor_registry/create", name=name, level=level
            )
            floors[name] = made["floor_id"]
    areas = {area["name"]: area for area in await api.call("config/area_registry/list")}
    for name, (floor, icon) in rich_house.ROOMS.items():
        wanted: dict[str, Any] = {"icon": icon}
        if floor:
            wanted["floor_id"] = floors[floor]
        if name not in areas:
            areas[name] = await api.call(
                "config/area_registry/create", name=name, **wanted
            )
        elif areas[name].get("floor_id") != wanted.get("floor_id"):
            await api.call(
                "config/area_registry/update", area_id=areas[name]["area_id"], **wanted
            )
    return {name: area["area_id"] for name, area in areas.items()}


def write_templates(config: Path, items: Iterable[Item]) -> None:
    """Write the template entities of the house: JSON is YAML too."""
    blocks = rich_essais.blocks(
        [
            (item.domain, item.entity_id, dict(item.options))
            for item in items
            if item.how == "yaml"
        ]
    )
    text = json.dumps(blocks, indent=2, ensure_ascii=False)
    (config / TEMPLATES_FILE).write_text(text + "\n", encoding="utf-8")


async def make_helpers(api: Api, items: Iterable[Item]) -> None:
    """Make the helpers, unless they are there."""
    known: dict[str, set[str]] = {}
    for item in items:
        if item.how != "helper":
            continue
        if item.domain not in known:
            known[item.domain] = {
                entry["name"] for entry in await api.call(f"{item.domain}/list")
            }
        if item.name not in known[item.domain]:
            await api.call(f"{item.domain}/create", **item.options)


async def write_configurations(
    http: aiohttp.ClientSession, address: str, access: str, items: Iterable[Item]
) -> None:
    """Write the scenes, scripts and automations: the same file each time."""
    headers = {"Authorization": f"Bearer {access}"}
    for item in items:
        if item.how != "config":
            continue
        key = item.entity_id.partition(".")[2]
        async with http.post(
            f"{address}/api/config/{item.domain}/config/{key}",
            headers=headers,
            json=dict(item.options),
        ) as response:
            response.raise_for_status()


async def _run_flow(
    http: aiohttp.ClientSession,
    address: str,
    access: str,
    handler: str,
    answers: list[dict[str, Any]],
) -> None:
    """Go through the steps of a configuration flow until it makes its entry."""
    headers = {"Authorization": f"Bearer {access}"}
    async with http.post(
        f"{address}/api/config/config_entries/flow",
        headers=headers,
        json={"handler": handler},
    ) as response:
        response.raise_for_status()
        flow = await response.json()
    for answer in answers:
        async with http.post(
            f"{address}/api/config/config_entries/flow/{flow['flow_id']}",
            headers=headers,
            json=answer,
        ) as response:
            flow = await response.json()
            if response.status >= 400:
                msg = f"{handler}: {flow.get('message', response.status)}"
                raise RuntimeError(msg)
    if flow["type"] != "create_entry":
        errors = flow.get("errors") or flow.get("reason") or flow["type"]
        msg = f"{handler} did not make its entry: {errors}"
        raise RuntimeError(msg)


async def make_with_flows(
    http: aiohttp.ClientSession,
    api: Api,
    address: str,
    access: str,
    config: Path,
    items: Iterable[Item],
    problems: Problems,
) -> None:
    """Make every entity that comes from a configuration flow, in table order."""
    entries, devices = await _snapshot(api)
    assets = str(config / "www" / "zellige-dev")
    for item in items:
        if item.how in ("demo", "helper", "config", "ghost", "yaml") or find_entry(
            entries, devices, item
        ):
            continue
        device_id = None
        if item.device:
            device = next((d for d in devices if d["name"] == item.device), None)
            device_id = device["id"] if device else None
        try:
            for handler, answers in rich_house.flows(
                item, address=address, assets=assets, device_id=device_id
            ):
                await _run_flow(http, address, access, handler, answers)
        except (RuntimeError, aiohttp.ClientError) as err:
            problems.append(f"{item.entity_id}: {err}")


def _arrived(
    entries: dict[str, dict[str, Any]], devices: list[dict[str, Any]], item: Item
) -> bool:
    if item.how == "template" and item.device:
        return find_entry(entries, devices, item) is not None
    return all(entity in entries for entity in rich_house.entity_ids(item))


async def wait_for(api: Api, items: Iterable[Item]) -> None:
    """Wait until the registry holds what the flows made."""
    loop = asyncio.get_running_loop()
    deadline = loop.time() + ARRIVAL
    wanted = [item for item in items if item.how not in ("demo", "ghost")]
    while loop.time() < deadline:
        entries, devices = await _snapshot(api)
        if all(_arrived(entries, devices, item) for item in wanted):
            return
        await asyncio.sleep(0.5)


async def align(api: Api, items: Iterable[Item], problems: Problems) -> None:
    """Give the helpers of the demo devices the id the table expects."""
    entries, devices = await _snapshot(api)
    for item in items:
        if item.how != "template" or not item.device:
            continue
        entry = find_entry(entries, devices, item)
        if entry is None or entry["entity_id"] == item.entity_id:
            continue
        try:
            await api.call(
                "config/entity_registry/update",
                entity_id=entry["entity_id"],
                new_entity_id=item.entity_id,
            )
        except RuntimeError as err:
            problems.append(f"{item.entity_id}: {err}")


async def place(
    api: Api, items: Iterable[Item], rooms: dict[str, str], problems: Problems
) -> None:
    """Put each entity in its room, name the demo's in French, hide and disable."""
    entries, devices = await _snapshot(api)
    by_id = {device["id"]: device for device in devices}
    placed: set[str] = set()
    for item in items:
        room = rooms[item.room] if item.room else None
        for entity_id in rich_house.entity_ids(item):
            entry = entries.get(entity_id)
            if entry is None:
                # A demo entity without an identifier of its own is in no registry.
                if item.how not in ("demo", "ghost"):
                    problems.append(f"{entity_id}: not in the registry")
                continue
            update: dict[str, Any] = {}
            device_id = entry["device_id"]
            if device_id and item.how == "demo":
                # These entities carry the name of their device, which holds the room.
                if room and device_id not in placed and device_id in by_id:
                    placed.add(device_id)
                    await api.call(
                        "config/device_registry/update",
                        device_id=device_id,
                        area_id=room,
                        name_by_user=item.name,
                    )
            elif not device_id:
                if room:
                    update["area_id"] = room
                if item.how in ("demo", "camera"):
                    update["name"] = item.name
            if item.hidden and not entry["hidden_by"]:
                update["hidden_by"] = "user"
            if item.disabled and not entry["disabled_by"]:
                update["disabled_by"] = "user"
            device_class = item.options.get("device_class")
            if item.how == "wrap" and device_class and entity_id == item.entity_id:
                update["device_class"] = device_class
            if update:
                await api.call(
                    "config/entity_registry/update", entity_id=entity_id, **update
                )


async def label(api: Api, items: Iterable[Item], problems: Problems) -> None:
    """Make the coloured labels and put them on what wears them."""
    known = {
        one["name"]: one["label_id"]
        for one in await api.call("config/label_registry/list")
    }
    worn: dict[str, list[str]] = {}
    for name, (color, wearers) in rich_house.LABELS.items():
        if name not in known:
            made = await api.call(
                "config/label_registry/create", name=name, color=color
            )
            known[name] = made["label_id"]
        for wearer in wearers:
            worn.setdefault(wearer, []).append(known[name])
    entries, _devices = await _snapshot(api)
    for item in items:
        if item.name not in worn:
            continue
        entry = entries.get(item.entity_id)
        if entry is None:
            problems.append(f"{item.entity_id}: not in the registry, not labelled")
            continue
        labels = set(entry.get("labels", []))
        if not labels.issuperset(worn[item.name]):
            await api.call(
                "config/entity_registry/update",
                entity_id=item.entity_id,
                labels=sorted(labels.union(worn[item.name])),
            )


async def settle(api: Api, items: Iterable[Item], problems: Problems) -> None:
    """Put every entity in the state its past ends in, with the services that do it."""
    for item in items:
        if item.disabled or item.unavailable:
            continue
        for domain, service, data in rich_house.calls(item):
            try:
                await api.call(
                    "call_service",
                    domain=domain,
                    service=service,
                    service_data=data,
                    target={"entity_id": item.entity_id},
                )
            except RuntimeError as err:
                problems.append(f"{item.entity_id}: {err}")


async def map_vacuum(api: Api, area_id: str, problems: Problems) -> None:
    """Tell the demo vacuum which of its segments is the living room."""
    try:
        await api.call(
            "config/entity_registry/update",
            entity_id="vacuum.demo_vacuum_0_ground_floor",
            options_domain="vacuum",
            options={"area_mapping": {area_id: ["1"]}},
        )
    except RuntimeError as err:
        problems.append(f"the vacuum rooms: {err}")


async def make(
    http: aiohttp.ClientSession,
    api: Api,
    *,
    address: str,
    access: str,
    config: Path,
) -> Problems:
    """Make the house. Return what did not go as planned, to tell at the end."""
    problems = Problems()
    write_pictures(config / "www" / "zellige-dev")
    write_templates(config, rich_house.ITEMS)
    added = ensure_configuration(config, FILES.values())
    waiting_domains = {line.partition(":")[0] for line in added} - RELOADABLE
    if waiting_domains:
        problems.append(
            "configuration.yaml now loads "
            f"{', '.join(sorted(waiting_domains))}: restart Home Assistant, then run "
            "`script/examples --rich` again"
        )
    rooms = await make_rooms(api)
    await make_helpers(
        api, [i for i in rich_house.ITEMS if i.domain not in waiting_domains]
    )
    await write_configurations(http, address, access, rich_house.CONFIGURATIONS)
    await make_with_flows(
        http, api, address, access, config, rich_house.ITEMS, problems
    )
    try:
        await api.call(
            "call_service", domain="template", service="reload", service_data={}
        )
    except RuntimeError as err:
        problems.append(f"the YAML templates: {err}")
    # What `configuration.yaml` did not load yet cannot be placed: said once above.
    ready = [
        item for item in rich_house.EVERYTHING if item.domain not in waiting_domains
    ]
    await wait_for(api, ready)
    await align(api, rich_house.ITEMS, problems)
    await place(api, ready, rooms, problems)
    await label(api, ready, problems)
    await settle(api, ready, problems)
    await map_vacuum(api, rooms[rich_house.BIG_ROOM], problems)
    await load_essais.make(
        api,
        config=config,
        items=rich_house.ITEMS,
        waiting=waiting_domains,
        problems=problems,
    )
    return problems
