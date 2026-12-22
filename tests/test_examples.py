"""The screens `script/examples` loads into the Home Assistant of development."""

import json
from pathlib import Path
from typing import Any

import pytest

from custom_components.zellige import domains, layout, storage
from script.load_examples import (
    AREAS,
    SCREENS,
    shared_config,
    stored_document,
    with_unreadable,
    without_screens,
    write_storage,
)


def test_the_example_screens_are_valid() -> None:
    """Every tile is kept, and every device it shows is placed in its room."""
    document = layout.validate(
        json.loads(Path(SCREENS).read_text(encoding="utf-8")), domains.load()
    )

    for screen in document["screens"]:
        shown = {
            tile["entity_id"]
            for page in screen["pages"]
            for tile in page["tiles"]
            if tile["kind"] == "entity"
        }
        assert shown <= set(AREAS[screen["name"]])


def test_the_example_screens_cover_the_domains() -> None:
    """FR-030: every domain shows, but the one the demo makes no device of."""
    table = domains.load()
    document = layout.validate(
        json.loads(Path(SCREENS).read_text(encoding="utf-8")), table
    )
    shown = {
        tile["entity_id"].partition(".")[0]
        for screen in document["screens"]
        for page in screen["pages"]
        for tile in page["tiles"]
        if tile["kind"] == "entity"
    }

    # The demo makes no `image`, and one that comes from the Internet is no example.
    assert set(table) - shown == {"image"}


def test_all_the_copies_share_the_config_of_the_main_one(tmp_path: Path) -> None:
    """A worktree is a copy whose `.git` is a file that leads to the main one."""
    main = tmp_path.resolve() / "main"
    worktree = tmp_path.resolve() / "worktree"
    worktree.mkdir()
    (worktree / ".git").write_text(f"gitdir: {main}/.git/worktrees/worktree\n")

    assert shared_config(worktree) == main / "config"
    assert shared_config(main) == main / "config"


def _examples() -> dict[str, Any]:
    return json.loads(Path(SCREENS).read_text(encoding="utf-8"))


def test_the_legacy_file_has_the_shape_the_published_version_wrote() -> None:
    """Version 1.1: the fields of the reference file, and none that 1.2 adds."""
    reference = json.loads(
        (Path(__file__).parent / "data" / "layout_1_1.json").read_text(encoding="utf-8")
    )

    stored = stored_document(_examples(), minor=1)

    assert {key: stored[key] for key in ("version", "minor_version", "key")} == {
        key: reference[key] for key in ("version", "minor_version", "key")
    }
    data = stored["data"]
    assert set(data) == set(reference["data"])
    assert set(data["screens"][0]) == set(reference["data"]["screens"][0])
    assert set(data["home"]) == set(reference["data"]["home"])
    assert set(data["settings"]) == set(reference["data"]["settings"])


def test_the_legacy_file_reads_as_the_examples_do() -> None:
    """What 1.1 wrote and what the server migrates is the same screens."""
    table = domains.load()
    examples = layout.validate(_examples(), table)

    migrated = layout.validate(
        storage.migrate(stored_document(_examples(), 1)["data"]), table
    )

    assert migrated == examples


def test_the_current_file_is_the_examples_written_in_full() -> None:
    """Version 1.2 is what the server keeps, defaults and revisions included."""
    table = domains.load()

    stored = stored_document(_examples(), minor=2)

    assert stored["minor_version"] == 2
    assert stored["data"] == layout.validate(_examples(), table)


def test_the_unreadable_file_has_two_tiles_that_cannot_be_read() -> None:
    """On the first screen: a size the domain has not, and one that does not fit."""
    document = stored_document(with_unreadable(_examples()), minor=2)["data"]

    loaded, problems = layout.load(document, domains.load())

    assert len(problems) == 2
    assert layout.unreadable(loaded, problems) == {loaded["screens"][0]["id"]: 2}


def test_no_screens_keeps_the_settings_and_the_weather() -> None:
    """The empty state of the editor: nothing to show, nothing to point to."""
    document = without_screens({**_examples(), "settings": {"color": "#3366FF"}})

    assert document["screens"] == []
    assert document["home"]["tiles"] == []
    assert document["home"]["weather"] == _examples()["home"]["weather"]
    assert document["settings"] == {"color": "#3366FF"}
    layout.validate(document, domains.load())


def test_the_file_is_written_where_zellige_keeps_it(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    """In the `.storage` folder of the development config, with a note to restart."""
    target = tmp_path / ".storage" / "zellige.layout"
    monkeypatch.setattr("script.load_examples.STORAGE", target)

    write_storage(_examples(), minor=1)

    assert json.loads(target.read_text(encoding="utf-8")) == stored_document(
        _examples(), minor=1
    )
    assert "Restart Home Assistant" in capsys.readouterr().out
