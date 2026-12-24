"""Fill the Home Assistant of `script/develop` with rooms, screens and accounts.

Everything is invented. It signs in with two accounts, one administrator and one
without rights as a wall tablet has, kept in config/test-accounts.txt of the main
copy, which git ignores. On a new installation it creates them; on one that has
accounts already, write theirs there first.
"""

import argparse
import asyncio
import copy
import json
import os
from pathlib import Path
import secrets
from typing import Any

import aiohttp

from . import load_rich, rich_house

ROOT = Path(__file__).resolve().parent.parent
# Another address, for a Home Assistant started by hand on another port and folder.
ADDRESS = os.environ.get("ZELLIGE_DEV_ADDRESS", "http://127.0.0.1:8123")
CLIENT_ID = f"{ADDRESS}/"
SCREENS = ROOT / "script" / "example_screens.json"
# `--formats`: one screen of each other format (specs/004), added to those above.
FORMAT_SCREENS = ROOT / "script" / "example_screens_formats.json"

AREAS = {
    "Salon": [
        "light.ceiling_lights",
        "light.bed_light",
        "light.living_room_rgbww_lights",
        "light.entrance_color_white_lights",
        "climate.heatpump",
        "switch.decorative_lights",
        "cover.kitchen_window",
        "cover.garage_door",
        "valve.front_garden",
        "media_player.living_room",
        "fan.living_room_fan",
        "humidifier.humidifier",
        "water_heater.demo_water_heater",
        "lock.front_door",
        "siren.siren",
        "number.volume",
        "select.speed",
        "input_select.mood",
        "time.time",
        "input_datetime.wake_up",
        "timer.tea",
        "vacuum.demo_vacuum_0_ground_floor",
        "lawn_mower.my_lawn_mower",
        "camera.demo_camera",
        "calendar.calendar_1",
        "todo.shopping_list",
        "weather.demo_weather_north",
    ],
    "Chambre": [
        "climate.hvac",
        "light.office_rgbw_lights",
        "light.kitchen_lights",
        "switch.ac",
        "alarm_control_panel.security",
        "remote.remote_one",
        "input_boolean.guest_mode",
        "automation.evening_reminder",
        "script.goodnight",
        "scene.cinema",
        "button.push",
        "input_button.ring",
        "input_number.target",
    ],
    # The rooms below have no screen: the editor offers to make theirs. The kitchen
    # has twelve devices that each have one of the demo's own, so that its proposal
    # fills two pages, and the sensors that fill the header of a screen.
    "Cuisine": [
        "cover.hall_window",
        "cover.living_room_window",
        "cover.pergola_roof",
        "cover.bedroom_curtains",
        "cover.front_gate",
        "cover.office_blind",
        "climate.ecobee",
        "valve.orchard",
        "valve.back_garden",
        "valve.trees",
        "vacuum.demo_vacuum_1_first_floor",
        "vacuum.demo_vacuum_2_second_floor",
        "scene.dinner",
        "sensor.outside_temperature",
        "sensor.outside_humidity",
        "sensor.carbon_dioxide",
    ],
    # A room with nothing to propose: a scene, a vacuum hidden and one disabled.
    "Cave": [
        "vacuum.demo_vacuum_3_third_floor",
        "vacuum.demo_vacuum_4_fourth_floor",
        "scene.morning",
    ],
}
# Level two and three of the editor's catalog: a device that is hidden is added by
# hand, one that is disabled is never offered.
HIDDEN = ("vacuum.demo_vacuum_3_third_floor",)
DISABLED = ("vacuum.demo_vacuum_4_fourth_floor",)
# A second entity for the demo device that has a bed light: the light stays the main
# one, this switch is added by hand.
SECOND_ENTITY = {"device": "Bed Light", "name": "Night mode"}
# `--large-room`: a room too full for five pages, of switches that need no device.
LARGE_ROOM = "Atelier"
LARGE_ROOM_SIZE = 70

# What the demo does not make: helpers, made through the WebSocket API, and the
# kinds that are only written down in files, made through the configuration API.
HELPERS = {
    "input_boolean": [{"name": "Guest mode"}],
    "input_button": [{"name": "Ring"}],
    "input_datetime": [{"name": "Wake up", "has_time": True, "has_date": False}],
    "input_number": [
        {"name": "Target", "min": 0, "max": 100, "step": 5, "mode": "slider"}
    ],
    "input_select": [{"name": "Mood", "options": ["Calm", "Party", "Reading"]}],
    "timer": [{"name": "Tea", "duration": "0:05:00"}],
}
CONFIGURATIONS = {
    "automation": {
        "evening_reminder": {
            "alias": "Evening reminder",
            "triggers": [{"trigger": "time", "at": "22:00:00"}],
            "actions": [
                {
                    "action": "persistent_notification.create",
                    "data": {"message": "It is late."},
                }
            ],
            "mode": "single",
        }
    },
    "script": {
        "goodnight": {
            "alias": "Goodnight",
            "sequence": [
                {
                    "action": "persistent_notification.create",
                    "data": {"message": "Goodnight."},
                }
            ],
        },
        "tidy": {
            "alias": "Tidy up",
            "sequence": [
                {
                    "action": "persistent_notification.create",
                    "data": {"message": "Tidy up."},
                }
            ],
        },
    },
    # Scenes of a room (cinema, dinner, morning), and a scene and a script that
    # belong to none: the editor never finds them by itself.
    "scene": {
        "cinema": {
            "name": "Cinema",
            "entities": {"light.ceiling_lights": {"state": "off"}},
        },
        "dinner": {
            "name": "Dinner",
            "entities": {"light.ceiling_lights": {"state": "on"}},
        },
        "morning": {
            "name": "Morning",
            "entities": {"light.bed_light": {"state": "on"}},
        },
        "night": {
            "name": "Night",
            "entities": {"light.bed_light": {"state": "off"}},
        },
    },
}


def shared_config(root: Path = ROOT) -> Path:
    """Return the config/ folder all the copies of the repository share."""
    marker = root / ".git"
    if not marker.is_file():
        return root / "config"
    # A worktree: "gitdir: <main copy>/.git/worktrees/<name>".
    gitdir = marker.read_text(encoding="utf-8").removeprefix("gitdir:").strip()
    return (root / gitdir).resolve().parents[2] / "config"


CONFIG = Path(os.environ.get("ZELLIGE_DEV_CONFIG") or shared_config())
ACCOUNTS = CONFIG / "test-accounts.txt"
STORAGE = CONFIG / ".storage" / "zellige.layout"
# The minor version of the file this script writes; Zellige brings it up to date
# at its next start.
CURRENT_MINOR = 3


class Api:
    """Commands of the WebSocket API, one answer at a time."""

    def __init__(self, socket: aiohttp.ClientWebSocketResponse) -> None:
        """Speak over an authenticated socket."""
        self._socket = socket
        self._id = 0

    async def call(self, command: str, **data: Any) -> Any:
        """Send a command and return its result."""
        self._id += 1
        await self._socket.send_json({"id": self._id, "type": command, **data})
        while True:
            answer = await self._socket.receive_json()
            if answer.get("id") == self._id and answer["type"] == "result":
                break
        if not answer["success"]:
            msg = f"{command}: {answer['error']['message']}"
            raise RuntimeError(msg)
        return answer["result"]


def read_accounts() -> dict[str, tuple[str, str]]:
    """Return the accounts written by an earlier run."""
    if not ACCOUNTS.exists():
        return {}
    lines = ACCOUNTS.read_text(encoding="utf-8").splitlines()
    return {
        role: (username, password)
        for role, username, password in (
            line.split() for line in lines if line.strip() and not line.startswith("#")
        )
    }


def write_accounts(accounts: dict[str, tuple[str, str]]) -> None:
    """Keep the invented accounts where only this computer reads them."""
    lines = ["# Test accounts of script/develop: role, user name, password."]
    lines += [f"{role} {name} {word}" for role, (name, word) in accounts.items()]
    ACCOUNTS.parent.mkdir(exist_ok=True)
    ACCOUNTS.write_text("\n".join(lines) + "\n", encoding="utf-8")
    ACCOUNTS.chmod(0o600)


async def post(http: aiohttp.ClientSession, path: str, **kwargs: Any) -> Any:
    """Post to Home Assistant and return what it answers."""
    async with http.post(f"{ADDRESS}{path}", **kwargs) as response:
        response.raise_for_status()
        return await response.json()


async def get(http: aiohttp.ClientSession, path: str, **kwargs: Any) -> Any:
    """Get from Home Assistant and return what it answers."""
    async with http.get(f"{ADDRESS}{path}", **kwargs) as response:
        response.raise_for_status()
        return await response.json()


async def sign_in(
    http: aiohttp.ClientSession, accounts: dict[str, tuple[str, str]]
) -> str:
    """Return an access token of the administrator, created on the first run."""
    async with http.get(f"{ADDRESS}/api/onboarding") as response:
        # Once every step is done, the view is gone.
        steps = await response.json() if response.ok else []
    done = {step["step"]: step["done"] for step in steps}
    if done.get("user", True):
        if "admin" not in accounts:
            msg = (
                f"Home Assistant has accounts already. Write theirs into {ACCOUNTS}: "
                "'admin <user> <password>' and 'wall <user> <password>'."
            )
            raise RuntimeError(msg)
        username, password = accounts["admin"]
        flow = await post(
            http,
            "/auth/login_flow",
            json={
                "client_id": CLIENT_ID,
                "handler": ["homeassistant", None],
                "redirect_uri": CLIENT_ID,
            },
        )
        step = await post(
            http,
            f"/auth/login_flow/{flow['flow_id']}",
            json={
                "client_id": CLIENT_ID,
                "username": username,
                "password": password,
            },
        )
        if step.get("type") != "create_entry":
            msg = f"Home Assistant refused the administrator of {ACCOUNTS}."
            raise RuntimeError(msg)
        code = step["result"]
    else:
        accounts["admin"] = ("essai-admin", secrets.token_urlsafe(12))
        write_accounts(accounts)
        username, password = accounts["admin"]
        created = await post(
            http,
            "/api/onboarding/users",
            json={
                "name": "Essai",
                "username": username,
                "password": password,
                "client_id": CLIENT_ID,
                "language": "fr",
            },
        )
        code = created["auth_code"]
    token = await post(
        http,
        "/auth/token",
        data={
            "grant_type": "authorization_code",
            "code": code,
            "client_id": CLIENT_ID,
        },
    )
    access = token["access_token"]
    if done and not done.get("integration", True):
        await post(
            http,
            "/api/onboarding/integration",
            headers={"Authorization": f"Bearer {access}"},
            json={"client_id": CLIENT_ID, "redirect_uri": CLIENT_ID},
        )
    return access


async def add_zellige(http: aiohttp.ClientSession, access: str) -> None:
    """Add the integration, unless it is there already."""
    headers = {"Authorization": f"Bearer {access}"}
    flow = await post(
        http,
        "/api/config/config_entries/flow",
        headers=headers,
        json={"handler": "zellige"},
    )
    if flow["type"] == "form":
        await post(
            http,
            f"/api/config/config_entries/flow/{flow['flow_id']}",
            headers=headers,
            json={},
        )


async def add_wall_account(api: Api, accounts: dict[str, tuple[str, str]]) -> None:
    """Create the account without rights a wall tablet would use."""
    if "wall" in accounts:
        return
    password = secrets.token_urlsafe(12)
    created = await api.call(
        "config/auth/create", name="Tablette", group_ids=["system-users"]
    )
    await api.call(
        "config/auth_provider/homeassistant/create",
        user_id=created["user"]["id"],
        username="essai-tablette",
        password=password,
    )
    accounts["wall"] = ("essai-tablette", password)
    write_accounts(accounts)


async def make_helpers(api: Api) -> None:
    """Create the helpers the demo has not, unless a run made them already."""
    for domain, helpers in HELPERS.items():
        known = {item["name"] for item in await api.call(f"{domain}/list")}
        for helper in helpers:
            if helper["name"] not in known:
                await api.call(f"{domain}/create", **helper)


async def write_configurations(http: aiohttp.ClientSession, access: str) -> None:
    """Write the automation, the script and the scene: the same each time."""
    headers = {"Authorization": f"Bearer {access}"}
    for kind, items in CONFIGURATIONS.items():
        for name, body in items.items():
            await post(
                http, f"/api/config/{kind}/config/{name}", headers=headers, json=body
            )


async def add_shopping_list(http: aiohttp.ClientSession, access: str) -> None:
    """Add the shopping list, a to-do list that needs nothing from the Internet."""
    headers = {"Authorization": f"Bearer {access}"}
    flow = await post(
        http,
        "/api/config/config_entries/flow",
        headers=headers,
        json={"handler": "shopping_list"},
    )
    if flow["type"] == "form":
        await post(
            http,
            f"/api/config/config_entries/flow/{flow['flow_id']}",
            headers=headers,
            json={},
        )


async def stock_shopping_list(api: Api) -> None:
    """Put a few things on the list, if it is empty."""
    states = {state["entity_id"]: state for state in await api.call("get_states")}
    if states.get("todo.shopping_list", {}).get("state") != "0":
        return
    for item in ("Bread", "Milk", "Lemons"):
        await api.call(
            "call_service",
            domain="todo",
            service="add_item",
            service_data={"item": item},
            target={"entity_id": "todo.shopping_list"},
        )


async def place_in_areas(api: Api) -> None:
    """Put the demo devices in two rooms, the entities that have no device too."""
    areas = {
        area["name"]: area["area_id"]
        for area in await api.call("config/area_registry/list")
    }
    entries = {
        entry["entity_id"]: entry
        for entry in await api.call("config/entity_registry/list")
    }
    for name, entity_ids in AREAS.items():
        if name not in areas:
            created = await api.call("config/area_registry/create", name=name)
            areas[name] = created["area_id"]
        for entity_id in entity_ids:
            entry = entries.get(entity_id)
            # Without a unique id, an entity is nowhere in the registry: a lock of
            # the demo shows on its screen all the same, and has no room.
            if entry is None:
                continue
            if entry["device_id"]:
                # These entities carry the name of their device, which holds the room.
                await api.call(
                    "config/device_registry/update",
                    device_id=entry["device_id"],
                    area_id=areas[name],
                )
            else:
                await api.call(
                    "config/entity_registry/update",
                    entity_id=entity_id,
                    area_id=areas[name],
                )
    await map_vacuum(api, areas["Salon"])


async def hide_and_disable(api: Api) -> None:
    """Hide and disable the entities that show what the editor never offers."""
    for entity_id in HIDDEN:
        await api.call(
            "config/entity_registry/update", entity_id=entity_id, hidden_by="user"
        )
    for entity_id in DISABLED:
        await api.call(
            "config/entity_registry/update", entity_id=entity_id, disabled_by="user"
        )


def template_switch_steps(
    name: str, device_id: str | None = None
) -> list[dict[str, Any]]:
    """Return the answers that make a switch of the template helper, one per step.

    The helper opens on a menu of the kinds it makes, then asks for the switch.
    With `device_id` the switch is a second entity of that device.
    """
    form: dict[str, Any] = {"name": name}
    if device_id:
        form["device_id"] = device_id
    return [{"next_step_id": "switch"}, form]


async def add_template_switch(
    http: aiohttp.ClientSession,
    access: str,
    name: str,
    device_id: str | None = None,
) -> None:
    """Make a switch that has no device of its own, through the helper's flow."""
    headers = {"Authorization": f"Bearer {access}"}
    flow = await post(
        http,
        "/api/config/config_entries/flow",
        headers=headers,
        json={"handler": "template"},
    )
    for answer in template_switch_steps(name, device_id):
        flow = await post(
            http,
            f"/api/config/config_entries/flow/{flow['flow_id']}",
            headers=headers,
            json=answer,
        )
    if flow["type"] != "create_entry":
        msg = f"The template helper did not make {name}: {flow['type']}."
        raise RuntimeError(msg)


async def known_switches(http: aiohttp.ClientSession, access: str) -> set[str]:
    """Return the names of the template helpers made already."""
    entries = await get(
        http,
        "/api/config/config_entries/entry",
        headers={"Authorization": f"Bearer {access}"},
        params={"domain": "template"},
    )
    return {entry["title"] for entry in entries}


async def make_second_entity(
    http: aiohttp.ClientSession, access: str, api: Api
) -> None:
    """Add a switch to the device of the bed light, unless a run did already."""
    if SECOND_ENTITY["name"] in await known_switches(http, access):
        return
    devices = await api.call("config/device_registry/list")
    device = next(
        (item for item in devices if item["name"] == SECOND_ENTITY["device"]), None
    )
    if device is not None:
        await add_template_switch(http, access, SECOND_ENTITY["name"], device["id"])


def large_room_names() -> list[str]:
    """Return the names of the switches of the large room."""
    return [f"Plug {number:02}" for number in range(1, LARGE_ROOM_SIZE + 1)]


async def make_large_room(http: aiohttp.ClientSession, access: str, api: Api) -> None:
    """Make the room of seventy switches: five pages hold sixty of them."""
    names = large_room_names()
    known = await known_switches(http, access)
    for name in names:
        if name not in known:
            await add_template_switch(http, access, name)
    areas = {
        area["name"]: area["area_id"]
        for area in await api.call("config/area_registry/list")
    }
    if LARGE_ROOM not in areas:
        created = await api.call("config/area_registry/create", name=LARGE_ROOM)
        areas[LARGE_ROOM] = created["area_id"]
    for entry in await api.call("config/entity_registry/list"):
        if entry["platform"] == "template" and entry["original_name"] in names:
            await api.call(
                "config/entity_registry/update",
                entity_id=entry["entity_id"],
                area_id=areas[LARGE_ROOM],
            )


async def map_vacuum(api: Api, area_id: str) -> None:
    """Tell the demo vacuum which of its segments is the living room."""
    await api.call(
        "config/entity_registry/update",
        entity_id="vacuum.demo_vacuum_0_ground_floor",
        options_domain="vacuum",
        options={"area_mapping": {area_id: ["1"]}},
    )


def stored_document(screens: dict[str, Any], minor: int) -> dict[str, Any]:
    """Return the file Zellige keeps the screens in, as version 1.`minor` writes it.

    Written here and not by the integration: the old versions are files the
    integration does not write any more, and Home Assistant has to find them on disk.
    Version 1.2 adds `rev` and `remind_lights`, and the own "Home" page of a screen.
    Version 1.3 adds the formats, which a square screen does not write.
    """
    current = minor >= CURRENT_MINOR
    home = {"weather": None, "tiles": [], **screens.get("home", {})}
    settings = {"color": "#FFE14D", "icons": "zellige", **screens.get("settings", {})}
    if current:
        home["rev"] = settings["rev"] = 1
    document = {
        "screens": [
            _complete(screen, current=current) for screen in screens["screens"]
        ],
        "home": home,
        "settings": settings,
    }
    return {
        "version": 1,
        "minor_version": minor,
        "key": "zellige.layout",
        "data": document,
    }


def _complete(screen: dict[str, Any], *, current: bool) -> dict[str, Any]:
    """Write what a screen leaves out with its defaults, as the integration does."""
    header = {"temperature": None, "humidity": None, "third": None}
    complete = {
        "area_id": None,
        "mode": "auto",
        "sleep_after": 60,
        **screen,
        "header": {**header, **screen.get("header", {})},
    }
    return (
        {"rev": 1, "remind_lights": True, "home": None, **complete}
        if current
        else complete
    )


def with_unreadable(screens: dict[str, Any]) -> dict[str, Any]:
    """Return the examples with two tiles on the first screen that cannot be read.

    Two sizes that their domains do not come in: the screen is shown without them.
    """
    document = copy.deepcopy(screens)
    broken = [
        {"col": 0, "row": 0, "size": "large", "kind": "entity", "entity_id": entity}
        for entity in ("lock.front_door", "siren.siren")
    ]
    document["screens"][0]["pages"][0]["tiles"] += broken
    return document


def with_formats(screens: dict[str, Any], formats: dict[str, Any]) -> dict[str, Any]:
    """Return the examples with a screen of each other format, and the way to them."""
    home = screens.get("home", {})
    return {
        **screens,
        "screens": screens["screens"] + formats["screens"],
        "home": {
            **home,
            "tiles": home.get("tiles", []) + formats["home"]["tiles"],
        },
    }


def without_screens(screens: dict[str, Any]) -> dict[str, Any]:
    """Return the examples with no screen, so with no tile that shows one."""
    home = {**screens.get("home", {}), "tiles": []}
    return {**screens, "screens": [], "home": home}


def report(problems: list[str]) -> None:
    """Say what the house could not make, so that it is not lost in the output."""
    count = len(rich_house.all_entity_ids())
    print(f"The house: {count} entities in {len(rich_house.ROOMS)} rooms.")
    if problems:
        print(f"To note ({len(problems)}):")
        for problem in problems:
            print(f"  {problem}")


def arguments() -> argparse.Namespace:
    """Read what the installation looks like, if it is not the default."""
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--color", help="the colour of the installation, as #RRGGBB")
    parser.add_argument(
        "--large-room",
        action="store_true",
        help=f"make a room of {LARGE_ROOM_SIZE} switches, more than five pages hold",
    )
    parser.add_argument(
        "--rich",
        action="store_true",
        help="make a whole invented house with a room of switches to try it by hand, "
        "instead of the few examples; script/history gives it a past",
    )
    parser.add_argument(
        "--formats",
        action="store_true",
        help="add a portrait, a landscape and an adaptive screen to the few examples",
    )
    parser.add_argument(
        "--icons",
        choices=["zellige", "home_assistant"],
        help="the style of the icons of the installation",
    )
    state = parser.add_mutually_exclusive_group()
    state.add_argument(
        "--no-screens",
        action="store_true",
        help="save no screen: the state of an installation that has just begun",
    )
    state.add_argument(
        "--legacy",
        action="store_true",
        help="write the screens as version 1.1 of Zellige kept them, to try the "
        "migration; restart Home Assistant to have it read",
    )
    state.add_argument(
        "--unreadable",
        action="store_true",
        help="write a screen with two tiles that cannot be read; restart Home "
        "Assistant to have it read",
    )
    options = parser.parse_args()
    # The rich house has screens of its own; version 1.1 knew no format; and there is
    # nothing to add to no screen.
    if options.formats and (options.rich or options.legacy or options.no_screens):
        parser.error("--formats adds to the few example screens only")
    return options


def write_storage(screens: dict[str, Any], *, minor: int) -> None:
    """Put the file of an older or damaged document where Zellige keeps its own.

    Home Assistant reads it when it starts: the running Zellige keeps the screens it
    has, and a save made before the restart writes them over this file.
    """
    stored = stored_document(screens, minor)
    STORAGE.parent.mkdir(exist_ok=True)
    text = json.dumps(stored, indent=2, ensure_ascii=False)
    STORAGE.write_text(text + "\n", encoding="utf-8")
    print(f"Written: {STORAGE}. Restart Home Assistant (script/develop) to read it.")


async def main() -> None:
    """Do all of it."""
    options = arguments()
    accounts = read_accounts()
    screens = (
        rich_house.layout()
        if options.rich
        else json.loads(SCREENS.read_text(encoding="utf-8"))
    )
    if options.formats:
        screens = with_formats(
            screens, json.loads(FORMAT_SCREENS.read_text(encoding="utf-8"))
        )
    if options.color:
        screens.setdefault("settings", {})["color"] = options.color
    if options.icons:
        screens.setdefault("settings", {})["icons"] = options.icons
    async with aiohttp.ClientSession() as http:
        access = await sign_in(http, accounts)
        await add_zellige(http, access)
        await add_shopping_list(http, access)
        if not options.rich:
            await write_configurations(http, access)
        async with http.ws_connect(f"{ADDRESS}/api/websocket") as socket:
            await socket.receive_json()
            await socket.send_json({"type": "auth", "access_token": access})
            if (await socket.receive_json())["type"] != "auth_ok":
                msg = "Home Assistant refused the token."
                raise RuntimeError(msg)
            api = Api(socket)
            await add_wall_account(api, accounts)
            if options.rich:
                await stock_shopping_list(api)
                problems = await load_rich.make(
                    http, api, address=ADDRESS, access=access, config=CONFIG
                )
                report(problems)
            else:
                await make_helpers(api)
                await place_in_areas(api)
                await hide_and_disable(api)
                await make_second_entity(http, access, api)
            if options.large_room:
                await make_large_room(http, access, api)
            if not options.rich:
                await stock_shopping_list(api)
            if options.legacy or options.unreadable:
                write_storage(
                    with_unreadable(screens) if options.unreadable else screens,
                    minor=1 if options.legacy else CURRENT_MINOR,
                )
            else:
                await api.call(
                    "zellige/layout/save",
                    layout=without_screens(screens) if options.no_screens else screens,
                )
    print(f"Done. The wall: {ADDRESS}/zellige_wall. The accounts: {ACCOUNTS}")


if __name__ == "__main__":
    asyncio.run(main())
