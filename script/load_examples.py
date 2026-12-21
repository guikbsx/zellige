"""Fill the Home Assistant of `script/develop` with rooms, screens and accounts.

Everything is invented. It signs in with two accounts, one administrator and one
without rights as a wall tablet has, kept in config/test-accounts.txt of the main
copy, which git ignores. On a new installation it creates them; on one that has
accounts already, write theirs there first.
"""

import argparse
import asyncio
import json
from pathlib import Path
import secrets
from typing import Any

import aiohttp

ROOT = Path(__file__).resolve().parent.parent
ADDRESS = "http://127.0.0.1:8123"
CLIENT_ID = f"{ADDRESS}/"
SCREENS = ROOT / "script" / "example_screens.json"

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
}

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
        }
    },
    "scene": {
        "cinema": {
            "name": "Cinema",
            "entities": {"light.ceiling_lights": {"state": "off"}},
        }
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


ACCOUNTS = shared_config() / "test-accounts.txt"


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


async def map_vacuum(api: Api, area_id: str) -> None:
    """Tell the demo vacuum which of its segments is the living room."""
    await api.call(
        "config/entity_registry/update",
        entity_id="vacuum.demo_vacuum_0_ground_floor",
        options_domain="vacuum",
        options={"area_mapping": {area_id: ["1"]}},
    )


def arguments() -> argparse.Namespace:
    """Read what the installation looks like, if it is not the default."""
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--color", help="the colour of the installation, as #RRGGBB")
    parser.add_argument(
        "--icons",
        choices=["zellige", "home_assistant"],
        help="the style of the icons of the installation",
    )
    return parser.parse_args()


async def main() -> None:
    """Do all of it."""
    options = arguments()
    accounts = read_accounts()
    screens = json.loads(SCREENS.read_text(encoding="utf-8"))
    if options.color:
        screens.setdefault("settings", {})["color"] = options.color
    if options.icons:
        screens.setdefault("settings", {})["icons"] = options.icons
    async with aiohttp.ClientSession() as http:
        access = await sign_in(http, accounts)
        await add_zellige(http, access)
        await add_shopping_list(http, access)
        await write_configurations(http, access)
        async with http.ws_connect(f"{ADDRESS}/api/websocket") as socket:
            await socket.receive_json()
            await socket.send_json({"type": "auth", "access_token": access})
            if (await socket.receive_json())["type"] != "auth_ok":
                msg = "Home Assistant refused the token."
                raise RuntimeError(msg)
            api = Api(socket)
            await add_wall_account(api, accounts)
            await make_helpers(api)
            await place_in_areas(api)
            await stock_shopping_list(api)
            await api.call("zellige/layout/save", layout=screens)
    print(f"Done. The wall: {ADDRESS}/zellige_wall. The accounts: {ACCOUNTS}")


if __name__ == "__main__":
    asyncio.run(main())
