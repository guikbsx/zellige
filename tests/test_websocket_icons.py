"""Test the icons of Home Assistant that the wall asks for, one command at a time."""

import json
from pathlib import Path
import re
import sys
from typing import Any

from homeassistant.core import HomeAssistant
import pytest
from pytest_homeassistant.common import MockConfigEntry
from pytest_homeassistant.typing import MockHAClientWebSocket, WebSocketGenerator

from custom_components.zellige import mdi

# What SVG path data is made of.
PATH_DATA = re.compile(r"^M[MmZzLlHhVvCcSsQqTtAa0-9 ,.\-]+$")


async def _setup(hass: HomeAssistant, config_entry: MockConfigEntry) -> None:
    config_entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(config_entry.entry_id)
    await hass.async_block_till_done()


async def _get(client: MockHAClientWebSocket, names: object) -> dict[str, Any]:
    await client.send_json_auto_id({"type": "zellige/icons/get", "names": names})
    return await client.receive_json()


def _fake_package(folder: Path, chunks: dict[str, dict[str, str]]) -> None:
    """Write an index and its chunks, `chunks` mapping a first name to icons."""
    folder.mkdir(parents=True, exist_ok=True)
    parts = []
    for number, (start, icons) in enumerate(chunks.items()):
        file = f"chunk{number}"
        (folder / f"{file}.json").write_text(json.dumps(icons))
        parts.append({"start": start, "file": file} if start else {"file": file})
    (folder / "iconMetadata.json").write_text(json.dumps({"parts": parts}))


@pytest.mark.usefixtures("static_dir")
async def test_icons_of_the_installed_package(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_ws_client: WebSocketGenerator,
) -> None:
    """A real icon comes with its path, with or without `mdi:`; others are absent."""
    await _setup(hass, config_entry)
    client = await hass_ws_client(hass)

    response = await _get(
        client, ["lightbulb", "mdi:lightbulb", "mdi:zip-box", "mdi:no-such-icon"]
    )

    assert response["success"]
    icons = response["result"]["icons"]
    assert set(icons) == {"lightbulb", "mdi:lightbulb", "mdi:zip-box"}
    assert PATH_DATA.match(icons["lightbulb"])
    assert icons["mdi:lightbulb"] == icons["lightbulb"]
    assert PATH_DATA.match(icons["mdi:zip-box"])


@pytest.mark.usefixtures("static_dir")
async def test_no_name_asked(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_ws_client: WebSocketGenerator,
) -> None:
    """An empty list is a valid question with no answer."""
    await _setup(hass, config_entry)
    client = await hass_ws_client(hass)

    assert (await _get(client, []))["result"] == {"icons": {}}


@pytest.mark.usefixtures("static_dir")
async def test_a_wall_account_may_ask(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_ws_client: WebSocketGenerator,
    hass_read_only_access_token: str,
) -> None:
    """A tablet at the wall has no administrator rights (FR-025)."""
    await _setup(hass, config_entry)
    client = await hass_ws_client(hass, hass_read_only_access_token)

    response = await _get(client, ["mdi:lightbulb"])

    assert response["success"]
    assert PATH_DATA.match(response["result"]["icons"]["mdi:lightbulb"])


@pytest.mark.parametrize(
    "names",
    [
        "lightbulb",
        None,
        [1],
        [None],
        [["lightbulb"]],
        [""],
        ["mdi:"],
        ["Mdi:lightbulb"],
        ["mdi:Lightbulb"],
        ["hass:lightbulb"],
        ["mdi:mdi:lightbulb"],
        ["light bulb"],
        ["light_bulb"],
        ["-lightbulb"],
        ["lightbulb-"],
        ["../lightbulb"],
        ["lightbulb\n"],
        ["a" * 65],
        [f"icon-{number}" for number in range(201)],
    ],
    ids=lambda names: str(names)[:30],
)
@pytest.mark.usefixtures("static_dir")
async def test_what_is_not_an_icon_name_is_refused(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_ws_client: WebSocketGenerator,
    names: object,
) -> None:
    """A question that is not a list of at most 200 names is a schema error."""
    await _setup(hass, config_entry)
    client = await hass_ws_client(hass)

    response = await _get(client, names)

    assert response["error"]["code"] == "invalid_format"


@pytest.mark.usefixtures("static_dir")
async def test_the_names_are_counted_before_they_are_looked_at(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_ws_client: WebSocketGenerator,
) -> None:
    """A long list of bad names is refused for its length, not name by name."""
    await _setup(hass, config_entry)
    client = await hass_ws_client(hass)

    response = await _get(client, ["Not A Name"] * 5_000)

    assert response["error"]["code"] == "invalid_format"
    assert response["error"]["message"].startswith(
        "length of value must be at most 200 at 'names'"
    )


@pytest.mark.usefixtures("static_dir")
async def test_two_hundred_names_are_allowed(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_ws_client: WebSocketGenerator,
) -> None:
    """The cap is a limit, not a threshold."""
    await _setup(hass, config_entry)
    client = await hass_ws_client(hass)

    response = await _get(client, [f"icon-{number}" for number in range(200)])

    assert response["result"] == {"icons": {}}


@pytest.mark.usefixtures("static_dir")
async def test_the_command_of_an_unloaded_entry(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_ws_client: WebSocketGenerator,
) -> None:
    """The command stays registered, and says Zellige is not there."""
    await _setup(hass, config_entry)
    client = await hass_ws_client(hass)
    assert await hass.config_entries.async_unload(config_entry.entry_id)

    assert (await _get(client, ["lightbulb"]))["error"]["code"] == "not_loaded"


def test_every_icon_of_the_package_is_found() -> None:
    """The way a chunk is chosen holds for every icon: a new layout shows here."""
    folder = mdi._folder()  # noqa: SLF001
    assert folder is not None
    chunks = [
        json.loads((folder / f"{part['file']}.json").read_text())
        for part in json.loads((folder / "iconMetadata.json").read_text())["parts"]
    ]
    names = {name for chunk in chunks for name in chunk}
    assert len(names) > 7000

    found = mdi.read_icons(names)

    assert found == {name: path for chunk in chunks for name, path in chunk.items()}


@pytest.mark.usefixtures("static_dir")
async def test_a_missing_package_gives_no_icon(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_ws_client: WebSocketGenerator,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """The wall draws its own icons: this is an answer, not an error."""
    await _setup(hass, config_entry)
    client = await hass_ws_client(hass)

    with monkeypatch.context() as patch:
        patch.setitem(sys.modules, "hass_frontend", None)
        assert (await _get(client, ["lightbulb"]))["result"] == {"icons": {}}

    assert (await _get(client, ["lightbulb"]))["result"]["icons"]["lightbulb"]


@pytest.mark.usefixtures("static_dir")
async def test_a_folder_that_has_changed_gives_no_icon(
    hass: HomeAssistant,
    config_entry: MockConfigEntry,
    hass_ws_client: WebSocketGenerator,
    monkeypatch: pytest.MonkeyPatch,
    tmp_path: Path,
) -> None:
    """No folder, no index, a broken index or chunk: nothing found, no error."""
    await _setup(hass, config_entry)
    client = await hass_ws_client(hass)
    monkeypatch.setattr(mdi, "_folder", lambda: tmp_path / "mdi")
    ask = ["lightbulb", "zip"]

    assert (await _get(client, ask))["result"] == {"icons": {}}

    folder = tmp_path / "mdi"
    folder.mkdir()
    for index in (
        "",
        "not json",
        "[]",
        '{"parts": 3}',
        '{"parts": [3]}',
        '{"parts": [{"file": "../escape"}]}',
        '{"parts": [{"file": "chunk0", "start": 1}]}',
    ):
        (folder / "iconMetadata.json").write_text(index)
        assert (await _get(client, ask))["result"] == {"icons": {}}

    (folder / "iconMetadata.json").write_text(
        '{"parts": [{"file": "chunk0"}, {"start": "m", "file": "chunk1"}]}'
    )
    (folder / "chunk0.json").write_text("[1, 2]")
    (folder / "chunk1.json").write_text("{truncated")
    assert (await _get(client, ask))["result"] == {"icons": {}}

    (folder / "chunk0.json").write_text(
        '{"lightbulb": "M1 1", "badge": 3, "other": null}'
    )
    assert (await _get(client, [*ask, "badge", "other"]))["result"] == {
        "icons": {"lightbulb": "M1 1"}
    }


def test_a_chunk_is_read_once_and_the_right_one(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> None:
    """The index and each chunk asked for are read once per process."""
    _fake_package(
        tmp_path,
        {
            "": {"apple": "M1", "bread": "M2"},
            "cherry": {"cherry": "M3", "date": "M4"},
            "egg": {"egg": "M5"},
        },
    )
    monkeypatch.setattr(mdi, "_folder", lambda: tmp_path)
    reads: list[str] = []
    read = mdi._read  # noqa: SLF001

    def counting(path: Path) -> object:
        reads.append(path.name)
        return read(path)

    monkeypatch.setattr(mdi, "_read", counting)

    found = mdi.read_icons(
        ["mdi:apple", "bread", "mdi:cherry", "zucchini", "date", "bra"]
    )

    # `zucchini` sorts after `egg`: its chunk has no such icon.
    assert found == {"mdi:apple": "M1", "bread": "M2", "mdi:cherry": "M3", "date": "M4"}
    assert sorted(reads) == [
        "chunk0.json",
        "chunk1.json",
        "chunk2.json",
        "iconMetadata.json",
    ]

    assert mdi.read_icons(["apple", "date", "egg"]) == {
        "apple": "M1",
        "date": "M4",
        "egg": "M5",
    }
    assert len(reads) == 4
